import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  ExportType,
  PayrollBatch,
  PayrollStatus,
  SubmissionStatus,
  UserProfile,
  VideoSubmission,
} from '../types/ledger';
import { OperationType, handleFirestoreError } from '../utils/firebaseError';
import {
  deriveMonthKey,
  generateSafeId,
  getTodayDateString,
  isAdminEmail,
} from '../utils/ledger';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  return 0;
}

function mapUserProfile(data: Record<string, unknown>, id: string): UserProfile {
  return {
    uid: String(data.uid ?? id),
    displayName: String(data.displayName ?? 'Editor'),
    email: String(data.email ?? ''),
    photoURL: String(data.photoURL ?? ''),
    role: data.role === 'admin' ? 'admin' : 'editor',
    payRatePerVideo: Number(data.payRatePerVideo ?? 0),
    currency: String(data.currency ?? 'USD'),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapSubmission(data: Record<string, unknown>, id: string): VideoSubmission {
  return {
    submissionId: String(data.submissionId ?? id),
    editorUid: String(data.editorUid ?? ''),
    editorName: String(data.editorName ?? 'Editor'),
    title: String(data.title ?? ''),
    clientOrBrand: String(data.clientOrBrand ?? ''),
    format: String(data.format ?? 'Video'),
    videoUrl: String(data.videoUrl ?? ''),
    durationSec: Number(data.durationSec ?? 0),
    deliveredDate: String(data.deliveredDate ?? ''),
    monthKey: String(data.monthKey ?? deriveMonthKey(String(data.deliveredDate ?? ''))),
    status: (String(data.status ?? 'Pending') as SubmissionStatus),
    payrollStatus: (String(data.payrollStatus ?? 'Unpaid') as PayrollStatus),
    paidDate: String(data.paidDate ?? ''),
    editorNote: String(data.editorNote ?? ''),
    adminNote: String(data.adminNote ?? ''),
    approvedByUid: String(data.approvedByUid ?? ''),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapPayrollBatch(data: Record<string, unknown>, id: string): PayrollBatch {
  return {
    batchId: String(data.batchId ?? id),
    monthKey: String(data.monthKey ?? ''),
    exportedByUid: String(data.exportedByUid ?? ''),
    exportedByEmail: String(data.exportedByEmail ?? ''),
    exportType: (String(data.exportType ?? 'Summary CSV') as ExportType),
    totalApprovedCount: Number(data.totalApprovedCount ?? 0),
    totalEditors: Number(data.totalEditors ?? 0),
    totalAmount: Number(data.totalAmount ?? 0),
    currency: String(data.currency ?? 'USD'),
    note: String(data.note ?? ''),
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function ensureUserProfile(authUser: User): Promise<UserProfile> {
  const path = `users/${authUser.uid}`;
  const ref = doc(db, 'users', authUser.uid);
  const email = (authUser.email ?? '').trim();
  const displayName = (authUser.displayName || email.split('@')[0] || 'Editor').slice(0, 80);
  const photoURL = (authUser.photoURL ?? '').slice(0, 500);
  const shouldBeAdmin = isAdminEmail(email);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        uid: authUser.uid,
        displayName,
        email,
        photoURL,
        role: shouldBeAdmin ? 'admin' : 'editor',
        payRatePerVideo: 0,
        currency: 'USD',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return {
        uid: authUser.uid,
        displayName,
        email,
        photoURL,
        role: shouldBeAdmin ? 'admin' : 'editor',
        payRatePerVideo: 0,
        currency: 'USD',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    }

    const existing = mapUserProfile(snap.data(), snap.id);
    // Sync role upgrade for designated admin emails if previously created as editor
    if (shouldBeAdmin && existing.role !== 'admin') {
      await updateDoc(ref, {
        role: 'admin',
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
      return { ...existing, role: 'admin', displayName, photoURL };
    }
    return existing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const users = snapshot.docs.map((d) => mapUserProfile(d.data(), d.id));
      users.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(users);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSubmissions(
  uid: string,
  isAdmin: boolean,
  onData: (rows: VideoSubmission[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'submissions';
  const q = isAdmin
    ? query(collection(db, path), orderBy('deliveredDate', 'desc'), limit(500))
    : query(
        collection(db, path),
        where('editorUid', '==', uid),
        limit(300)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => mapSubmission(d.data(), d.id));
      onData(rows);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePayrollBatches(
  onData: (batches: PayrollBatch[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'payrollBatches';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapPayrollBatch(d.data(), d.id)));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createSubmission(
  editor: UserProfile,
  data: {
    title: string;
    clientOrBrand: string;
    format: string;
    videoUrl: string;
    durationSec: number;
    deliveredDate: string;
    monthKey: string;
    editorNote: string;
  }
): Promise<string> {
  const submissionId = generateSafeId('vid');
  const path = `submissions/${submissionId}`;
  try {
    await setDoc(doc(db, 'submissions', submissionId), {
      submissionId,
      editorUid: editor.uid,
      editorName: editor.displayName.slice(0, 80),
      title: data.title,
      clientOrBrand: data.clientOrBrand,
      format: data.format,
      videoUrl: data.videoUrl,
      durationSec: data.durationSec,
      deliveredDate: data.deliveredDate,
      monthKey: data.monthKey,
      status: 'Pending',
      payrollStatus: 'Unpaid',
      paidDate: '',
      editorNote: data.editorNote,
      adminNote: '',
      approvedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return submissionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editorUpdateSubmission(
  submissionId: string,
  data: {
    title: string;
    clientOrBrand: string;
    format: string;
    videoUrl: string;
    durationSec: number;
    deliveredDate: string;
    monthKey: string;
    editorNote: string;
  }
): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      title: data.title,
      clientOrBrand: data.clientOrBrand,
      format: data.format,
      videoUrl: data.videoUrl,
      durationSec: data.durationSec,
      deliveredDate: data.deliveredDate,
      monthKey: data.monthKey,
      editorNote: data.editorNote,
      status: 'Pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminReviewSubmission(
  submissionId: string,
  adminUid: string,
  update: {
    status: SubmissionStatus;
    adminNote: string;
    payrollStatus?: PayrollStatus;
    paidDate?: string;
  }
): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    const payload: Record<string, unknown> = {
      status: update.status,
      adminNote: update.adminNote.trim().slice(0, 500),
      approvedByUid: update.status === 'Approved' ? adminUid : '',
      updatedAt: serverTimestamp(),
    };
    if (update.payrollStatus !== undefined) {
      payload.payrollStatus = update.payrollStatus;
      payload.paidDate = update.payrollStatus === 'Paid' ? (update.paidDate || getTodayDateString()) : '';
    }
    await updateDoc(doc(db, 'submissions', submissionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminBulkUpdateSubmissions(
  submissionIds: string[],
  adminUid: string,
  mode: 'approve' | 'mark_paid' | 'mark_unpaid'
): Promise<void> {
  if (submissionIds.length === 0) return;
  const path = 'submissions (batch)';
  try {
    const chunkSize = 400;
    const today = getTodayDateString();
    for (let i = 0; i < submissionIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of submissionIds.slice(i, i + chunkSize)) {
        const ref = doc(db, 'submissions', id);
        if (mode === 'approve') {
          batch.update(ref, {
            status: 'Approved',
            approvedByUid: adminUid,
            updatedAt: serverTimestamp(),
          });
        } else if (mode === 'mark_paid') {
          batch.update(ref, {
            payrollStatus: 'Paid',
            paidDate: today,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(ref, {
            payrollStatus: 'Unpaid',
            paidDate: '',
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSubmissionRecord(submissionId: string): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'submissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllSubmissions(submissionIds: string[]): Promise<number> {
  if (submissionIds.length === 0) return 0;
  const path = 'submissions (clear all)';
  try {
    const chunkSize = 400;
    for (let i = 0; i < submissionIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of submissionIds.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'submissions', id));
      }
      await batch.commit();
    }
    return submissionIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateEditorRate(
  editorUid: string,
  payRatePerVideo: number,
  currency: string
): Promise<void> {
  const path = `users/${editorUid}`;
  try {
    await updateDoc(doc(db, 'users', editorUid), {
      payRatePerVideo,
      currency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordPayrollBatch(
  admin: UserProfile,
  data: {
    monthKey: string;
    exportType: ExportType;
    totalApprovedCount: number;
    totalEditors: number;
    totalAmount: number;
    currency: string;
    note: string;
  }
): Promise<void> {
  const batchId = generateSafeId('pay');
  const path = `payrollBatches/${batchId}`;
  try {
    await setDoc(doc(db, 'payrollBatches', batchId), {
      batchId,
      monthKey: data.monthKey,
      exportedByUid: admin.uid,
      exportedByEmail: admin.email,
      exportType: data.exportType,
      totalApprovedCount: Math.round(data.totalApprovedCount),
      totalEditors: Math.round(data.totalEditors),
      totalAmount: Math.round(data.totalAmount * 100) / 100,
      currency: data.currency,
      note: data.note.trim().slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
