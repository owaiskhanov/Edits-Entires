import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../utils/firebaseError';
import { isAdminEmail } from '../utils/ledger';
import {
  buildBrandMatchKey,
  buildLedgerSyncPayload,
  buildPresetBrands,
  buildReelDedupeKey,
  findMatchingRegisteredEditor,
  generateCadenceId,
  normalizeContentType,
  shouldSyncEntryToLedger,
  validateBrandForm,
  validateReelForm,
} from './cadenceUtils';
import {
  PRESET_BRANDS,
  type CadenceBrand,
  type CadenceReel,
  type CadenceReelFormInput,
  type CadenceThemeId,
  type ReelStage,
  type RegisteredEditorOption,
} from './types';

const LS_BRANDS_KEY = 'cadence_brands_v1';
const LS_REELS_KEY = 'cadence_reels_v1';
const LS_EDITORS_KEY = 'cadence_editors_v1';
const LS_CLEARED_ENTRIES_SENTINEL = 'stalite_cc_entries_cleared_v1';
const MAX_BRANDS_LIMIT = 100;
const MAX_REELS_PER_BRAND = 500;
const MAX_USERS_LIMIT = 200;

function toMillis(value: unknown, fallback = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback;
}

function mapBrandDoc(id: string, data: Record<string, unknown>): CadenceBrand {
  return {
    brandId: typeof data.brandId === 'string' ? data.brandId : id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    name: typeof data.name === 'string' ? data.name : 'Untitled Brand',
    logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl : '',
    theme: (typeof data.theme === 'string' ? data.theme : 'sage') as CadenceThemeId,
    orderIndex: typeof data.orderIndex === 'number' ? data.orderIndex : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapReelDoc(
  id: string,
  brandId: string,
  data: Record<string, unknown>
): CadenceReel {
  const date = typeof data.date === 'string' ? data.date : '';
  const monthKey =
    typeof data.monthKey === 'string' && data.monthKey.length === 7
      ? data.monthKey
      : date.slice(0, 7);
  const stage: ReelStage =
    data.stage === 'Filmed' || data.stage === 'Posted' ? data.stage : 'Planned';
  return {
    reelId: typeof data.reelId === 'string' ? data.reelId : id,
    brandId: typeof data.brandId === 'string' ? data.brandId : brandId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    title: typeof data.title === 'string' ? data.title : 'Untitled Entry',
    contentType: normalizeContentType(data.contentType),
    link: typeof data.link === 'string' ? data.link : '',
    editorName: typeof data.editorName === 'string' ? data.editorName : '',
    editorUid: typeof data.editorUid === 'string' ? data.editorUid : '',
    linkedSubmissionId:
      typeof data.linkedSubmissionId === 'string' ? data.linkedSubmissionId : '',
    date,
    monthKey,
    stage,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

// --- Local Storage Persistence (works immediately before sign-in) ---

export function loadLocalBrands(): CadenceBrand[] {
  try {
    const raw = localStorage.getItem(LS_BRANDS_KEY);
    if (raw === null) {
      const seeded = buildPresetBrands('local');
      localStorage.setItem(LS_BRANDS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      const seeded = buildPresetBrands('local');
      localStorage.setItem(LS_BRANDS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed
      .filter((item): item is CadenceBrand =>
        Boolean(item && typeof item === 'object' && 'brandId' in item)
      )
      .sort((a, b) => a.orderIndex - b.orderIndex || a.createdAtMs - b.createdAtMs);
  } catch {
    return buildPresetBrands('local');
  }
}

export function saveLocalBrands(brands: CadenceBrand[]): void {
  try {
    localStorage.setItem(LS_BRANDS_KEY, JSON.stringify(brands));
  } catch {
    // Storage quota or privacy mode; keep in-memory state working
  }
}

export function loadLocalReels(): CadenceReel[] {
  try {
    // One-time clean reset of scheduled entries without touching brands, logos, or editors
    if (localStorage.getItem(LS_CLEARED_ENTRIES_SENTINEL) !== '1') {
      localStorage.setItem(LS_REELS_KEY, JSON.stringify([]));
      localStorage.setItem(LS_CLEARED_ENTRIES_SENTINEL, '1');
      return [];
    }
    const raw = localStorage.getItem(LS_REELS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object' && 'reelId' in item)
      )
      .map((item) =>
        mapReelDoc(
          String(item.reelId ?? ''),
          String(item.brandId ?? ''),
          item
        )
      );
  } catch {
    return [];
  }
}

export function saveLocalReels(reels: CadenceReel[]): void {
  try {
    localStorage.setItem(LS_REELS_KEY, JSON.stringify(reels));
  } catch {
    // Storage quota or privacy mode; keep in-memory state working
  }
}

export function loadLocalEditors(): string[] {
  try {
    const raw = localStorage.getItem(LS_EDITORS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  } catch {
    return [];
  }
}

export function saveLocalEditors(editors: string[]): void {
  try {
    localStorage.setItem(LS_EDITORS_KEY, JSON.stringify(editors));
  } catch {
    // Ignore storage failures
  }
}

// --- Cloud Firestore Persistence (verified Google Sign-In) ---

export function subscribeRegisteredEditors(
  onChange: (editors: RegisteredEditorOption[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), limit(MAX_USERS_LIMIT));
  return onSnapshot(
    q,
    (snap) => {
      const list: RegisteredEditorOption[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            uid: typeof data.uid === 'string' ? data.uid : d.id,
            displayName: typeof data.displayName === 'string' ? data.displayName : 'Editor',
            email: typeof data.email === 'string' ? data.email : '',
            role: typeof data.role === 'string' ? data.role : 'editor',
          };
        })
        .filter((u) => u.role !== 'admin' && !isAdminEmail(u.email))
        .map(({ uid, displayName, email }) => ({ uid, displayName, email }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }));
      onChange(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeCadenceBrands(
  onChange: (brands: CadenceBrand[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'brands';
  const q = query(
    collection(db, path),
    limit(MAX_BRANDS_LIMIT)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapBrandDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.orderIndex - b.orderIndex || a.createdAtMs - b.createdAtMs);
      onChange(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeBrandReels(
  brandId: string,
  onChange: (reels: CadenceReel[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `brands/${brandId}/reels`;
  const q = query(
    collection(db, 'brands', brandId, 'reels'),
    limit(MAX_REELS_PER_BRAND)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapReelDoc(d.id, brandId, d.data() as Record<string, unknown>))
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onChange(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function fetchBrandEntryTotals(
  brands: CadenceBrand[],
  monthKey: string
): Promise<{ monthCounts: Map<string, number>; totalCount: number }> {
  const monthCounts = new Map<string, number>();
  let totalCount = 0;
  if (brands.length === 0) return { monthCounts, totalCount };

  await Promise.all(
    brands.map(async (brand) => {
      const path = `brands/${brand.brandId}/reels`;
      try {
        const q = query(
          collection(db, 'brands', brand.brandId, 'reels'),
          limit(MAX_REELS_PER_BRAND)
        );
        const snap = await getDocs(q);
        totalCount += snap.size;
        let count = 0;
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          const dMonth =
            typeof data.monthKey === 'string' && data.monthKey.length === 7
              ? data.monthKey
              : typeof data.date === 'string'
                ? data.date.slice(0, 7)
                : '';
          if (dMonth === monthKey) count += 1;
        }
        monthCounts.set(brand.brandId, count);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    })
  );

  return { monthCounts, totalCount };
}

export async function fetchBrandMonthCounts(
  brands: CadenceBrand[],
  monthKey: string
): Promise<Map<string, number>> {
  const { monthCounts } = await fetchBrandEntryTotals(brands, monthKey);
  return monthCounts;
}

export async function createCloudBrand(
  ownerId: string,
  input: { name: string; logoUrl: string; theme: CadenceThemeId },
  orderIndex: number
): Promise<string> {
  const checked = validateBrandForm(input);
  if (!checked.valid || !checked.sanitized) {
    throw new Error(checked.errors.name || checked.errors.logoUrl || 'Invalid brand details.');
  }
  const brandId = generateCadenceId('brand');
  const path = `brands/${brandId}`;
  try {
    await setDoc(doc(db, 'brands', brandId), {
      brandId,
      ownerId,
      name: checked.sanitized.name,
      logoUrl: checked.sanitized.logoUrl,
      theme: checked.sanitized.theme,
      orderIndex: Math.max(0, Math.min(10000, Math.floor(orderIndex))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return brandId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudBrand(
  brandId: string,
  input: { name: string; logoUrl: string; theme: CadenceThemeId }
): Promise<void> {
  const checked = validateBrandForm(input);
  if (!checked.valid || !checked.sanitized) {
    throw new Error(checked.errors.name || checked.errors.logoUrl || 'Invalid brand details.');
  }
  const path = `brands/${brandId}`;
  try {
    await updateDoc(doc(db, 'brands', brandId), {
      name: checked.sanitized.name,
      logoUrl: checked.sanitized.logoUrl,
      theme: checked.sanitized.theme,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function collectUniqueSubmissionIds(
  docs: Array<{ data: () => Record<string, unknown> }>
): string[] {
  const ids = new Set<string>();
  for (const d of docs) {
    const raw = d.data().linkedSubmissionId;
    if (typeof raw === 'string' && raw.trim()) {
      ids.add(raw.trim());
    }
  }
  return Array.from(ids);
}

async function batchDeleteSubmissionDocs(submissionIds: string[]): Promise<number> {
  if (submissionIds.length === 0) return 0;
  const chunkSize = 400;
  let deleted = 0;
  for (let i = 0; i < submissionIds.length; i += chunkSize) {
    const chunk = submissionIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((id) => batch.delete(doc(db, 'submissions', id)));
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

export async function deleteLedgerSubmissionSafe(submissionId: string): Promise<boolean> {
  const trimmed = submissionId.trim();
  if (!trimmed) return false;
  const path = `submissions/${trimmed}`;
  try {
    await deleteDoc(doc(db, 'submissions', trimmed));
    return true;
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === 'not-found') return false;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteCloudBrand(
  brandId: string,
  alsoDeleteLinkedSubmissions = false
): Promise<number> {
  const reelsPath = `brands/${brandId}/reels`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'brands', brandId, 'reels'),
        limit(MAX_REELS_PER_BRAND)
      )
    );
    let submissionsDeleted = 0;
    if (!snap.empty) {
      if (alsoDeleteLinkedSubmissions) {
        const linkedIds = collectUniqueSubmissionIds(snap.docs);
        submissionsDeleted = await batchDeleteSubmissionDocs(linkedIds);
      }
      const chunkSize = 400;
      for (let i = 0; i < snap.docs.length; i += chunkSize) {
        const batch = writeBatch(db);
        snap.docs.slice(i, i + chunkSize).forEach((reelDoc) => batch.delete(reelDoc.ref));
        await batch.commit();
      }
    }
    await deleteDoc(doc(db, 'brands', brandId));
    return submissionsDeleted;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, reelsPath);
  }
}

export async function seedPresetBrandsCloud(ownerId: string): Promise<void> {
  const path = 'brands';
  try {
    const batch = writeBatch(db);
    PRESET_BRANDS.forEach((preset, idx) => {
      const brandId = generateCadenceId(`brand${String(idx + 1).padStart(2, '0')}`);
      batch.set(doc(db, 'brands', brandId), {
        brandId,
        ownerId,
        name: preset.name,
        logoUrl: '',
        theme: preset.theme,
        orderIndex: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function importBrandsToCloud(
  ownerId: string,
  sourceBrands: CadenceBrand[]
): Promise<number> {
  const path = 'brands';
  if (sourceBrands.length === 0) return 0;
  try {
    const validBrands = sourceBrands
      .slice(0, MAX_BRANDS_LIMIT)
      .map((brand, idx) => {
        const checked = validateBrandForm({
          name: brand.name,
          logoUrl: brand.logoUrl,
          theme: brand.theme,
        });
        if (!checked.valid || !checked.sanitized) return null;
        return {
          ...checked.sanitized,
          orderIndex: idx,
        };
      })
      .filter((b): b is { name: string; logoUrl: string; theme: CadenceThemeId; orderIndex: number } => b !== null);

    if (validBrands.length === 0) return 0;
    const batch = writeBatch(db);
    validBrands.forEach((b, idx) => {
      const brandId = generateCadenceId(`brand${String(idx + 1).padStart(2, '0')}`);
      batch.set(doc(db, 'brands', brandId), {
        brandId,
        ownerId,
        name: b.name,
        logoUrl: b.logoUrl,
        theme: b.theme,
        orderIndex: Math.max(0, Math.min(10000, Math.floor(b.orderIndex))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return validBrands.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteAllCloudReels(
  brands: CadenceBrand[],
  alsoDeleteLinkedSubmissions = false
): Promise<{ reelsDeleted: number; submissionsDeleted: number }> {
  let reelsDeleted = 0;
  let submissionsDeleted = 0;
  for (const brand of brands) {
    const path = `brands/${brand.brandId}/reels`;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'brands', brand.brandId, 'reels'),
          limit(MAX_REELS_PER_BRAND)
        )
      );
      if (snap.empty) continue;
      if (alsoDeleteLinkedSubmissions) {
        const linkedIds = collectUniqueSubmissionIds(snap.docs);
        submissionsDeleted += await batchDeleteSubmissionDocs(linkedIds);
      }
      const chunkSize = 400;
      for (let i = 0; i < snap.docs.length; i += chunkSize) {
        const batch = writeBatch(db);
        snap.docs.slice(i, i + chunkSize).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      reelsDeleted += snap.docs.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }
  return { reelsDeleted, submissionsDeleted };
}

export async function deleteRequestedTestCloudReels(
  brands: CadenceBrand[],
  alsoDeleteLinkedSubmissions = false
): Promise<{ reelsDeleted: number; submissionsDeleted: number }> {
  let reelsDeleted = 0;
  let submissionsDeleted = 0;
  const targetBrandNames = new Set(['green leaf banquet', 'skin vibes']);
  const matchingBrands = brands.filter((b) =>
    targetBrandNames.has(b.name.trim().toLowerCase())
  );

  for (const brand of matchingBrands) {
    const brandName = brand.name.trim().toLowerCase();
    const expectedTitle = brandName === 'green leaf banquet' ? 'green reel' : 'skin care';
    const path = `brands/${brand.brandId}/reels`;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'brands', brand.brandId, 'reels'),
          limit(MAX_REELS_PER_BRAND)
        )
      );
      const matches = snap.docs.filter((d) => {
        const data = d.data() as Record<string, unknown>;
        const date = typeof data.date === 'string' ? data.date.trim() : '';
        const title = typeof data.title === 'string' ? data.title.trim().toLowerCase() : '';
        return date === '2026-12-01' && title === expectedTitle;
      });
      if (matches.length === 0) continue;
      if (alsoDeleteLinkedSubmissions) {
        const linkedIds = collectUniqueSubmissionIds(matches);
        submissionsDeleted += await batchDeleteSubmissionDocs(linkedIds);
      }
      const batch = writeBatch(db);
      matches.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      reelsDeleted += matches.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  return { reelsDeleted, submissionsDeleted };
}

export async function importLocalEntriesToCloud(params: {
  ownerId: string;
  cloudBrands: CadenceBrand[];
  localBrands: CadenceBrand[];
  localReels: CadenceReel[];
  registeredEditors: RegisteredEditorOption[];
}): Promise<{
  importedReels: number;
  skippedDuplicates: number;
  createdBrands: number;
  syncedToLedger: number;
}> {
  if (params.localReels.length === 0) {
    return { importedReels: 0, skippedDuplicates: 0, createdBrands: 0, syncedToLedger: 0 };
  }

  const localBrandById = new Map<string, CadenceBrand>(
    params.localBrands.map((b) => [b.brandId, b])
  );
  const cloudBrandByKey = new Map<string, CadenceBrand>();
  let nextOrderIndex = 0;
  for (const b of params.cloudBrands) {
    cloudBrandByKey.set(buildBrandMatchKey(b.name), b);
    nextOrderIndex = Math.max(nextOrderIndex, b.orderIndex + 1);
  }

  const existingKeysByBrandId = new Map<string, Set<string>>();
  let importedReels = 0;
  let skippedDuplicates = 0;
  let createdBrands = 0;
  let syncedToLedger = 0;

  for (const localReel of params.localReels) {
    const localBrand = localBrandById.get(localReel.brandId);
    const brandName = localBrand?.name?.trim() || 'Untitled Brand';
    const matchKey = buildBrandMatchKey(brandName);

    let targetBrand = cloudBrandByKey.get(matchKey);
    if (!targetBrand) {
      const checkedBrand = validateBrandForm({
        name: brandName,
        logoUrl: localBrand?.logoUrl ?? '',
        theme: localBrand?.theme ?? 'sage',
      });
      const safeName = checkedBrand.sanitized?.name ?? brandName.slice(0, 60);
      const safeLogoUrl = checkedBrand.sanitized?.logoUrl ?? '';
      const safeTheme = checkedBrand.sanitized?.theme ?? 'sage';
      const createdId = await createCloudBrand(
        params.ownerId,
        { name: safeName, logoUrl: safeLogoUrl, theme: safeTheme },
        nextOrderIndex
      );
      nextOrderIndex += 1;
      createdBrands += 1;
      targetBrand = {
        brandId: createdId,
        ownerId: params.ownerId,
        name: safeName,
        logoUrl: safeLogoUrl,
        theme: safeTheme,
        orderIndex: nextOrderIndex - 1,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      cloudBrandByKey.set(matchKey, targetBrand);
    }

    let seenKeys = existingKeysByBrandId.get(targetBrand.brandId);
    if (!seenKeys) {
      seenKeys = new Set<string>();
      const snap = await getDocs(
        query(
          collection(db, 'brands', targetBrand.brandId, 'reels'),
          limit(MAX_REELS_PER_BRAND)
        )
      );
      for (const d of snap.docs) {
        const data = d.data() as Record<string, unknown>;
        const existingDate = typeof data.date === 'string' ? data.date : '';
        const existingTitle = typeof data.title === 'string' ? data.title : '';
        seenKeys.add(buildReelDedupeKey(targetBrand.name, existingDate, existingTitle));
      }
      existingKeysByBrandId.set(targetBrand.brandId, seenKeys);
    }

    const dedupeKey = buildReelDedupeKey(targetBrand.name, localReel.date, localReel.title);
    if (seenKeys.has(dedupeKey)) {
      skippedDuplicates += 1;
      continue;
    }

    const matchedEditor = localReel.editorUid
      ? params.registeredEditors.find((e) => e.uid === localReel.editorUid) ?? null
      : findMatchingRegisteredEditor(localReel.editorName, params.registeredEditors);

    const formInput: CadenceReelFormInput = {
      contentType: localReel.contentType,
      title: localReel.title,
      link: localReel.link,
      editorName: matchedEditor?.displayName ?? localReel.editorName,
      editorUid: matchedEditor?.uid ?? '',
      date: localReel.date,
    };

    let linkedSubmissionId = '';
    const syncMode = shouldSyncEntryToLedger({
      isAdmin: true,
      link: formInput.link,
      editorUid: formInput.editorUid,
    });
    if (syncMode === 'create') {
      const syncResult = await upsertLedgerSubmissionFromCalendar({
        brandName: targetBrand.name,
        editorUid: formInput.editorUid,
        editorName: formInput.editorName,
        contentType: formInput.contentType,
        title: formInput.title,
        link: formInput.link,
        date: formInput.date,
      });
      linkedSubmissionId = syncResult.submissionId;
      syncedToLedger += 1;
    }

    const newReelId = await createCloudReel(
      params.ownerId,
      targetBrand.brandId,
      formInput,
      linkedSubmissionId
    );
    if (localReel.stage !== 'Planned') {
      await updateCloudReel(targetBrand.brandId, newReelId, {
        ...formInput,
        stage: localReel.stage,
        linkedSubmissionId,
      });
    }
    seenKeys.add(dedupeKey);
    importedReels += 1;
  }

  saveLocalReels([]);
  return { importedReels, skippedDuplicates, createdBrands, syncedToLedger };
}

export async function createLedgerSubmissionFromCalendar(params: {
  brandName: string;
  editorUid: string;
  editorName: string;
  contentType: CadenceReelFormInput['contentType'];
  title: string;
  link: string;
  date: string;
}): Promise<string> {
  const submissionId = generateCadenceId('vid');
  const path = `submissions/${submissionId}`;
  const payload = buildLedgerSyncPayload({
    brandName: params.brandName,
    contentType: params.contentType,
    title: params.title,
    link: params.link,
    date: params.date,
  });

  try {
    await setDoc(doc(db, 'submissions', submissionId), {
      submissionId,
      editorUid: params.editorUid,
      editorName: (params.editorName.trim() || 'Editor').slice(0, 80),
      title: payload.title,
      clientOrBrand: payload.clientOrBrand,
      format: payload.format,
      videoUrl: payload.videoUrl,
      durationSec: 0,
      deliveredDate: payload.deliveredDate,
      monthKey: payload.monthKey,
      status: 'Pending',
      payrollStatus: 'Unpaid',
      paidDate: '',
      editorNote: 'Synced from Content Calendar',
      adminNote: '',
      approvedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return submissionId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateLedgerSubmissionFromCalendar(
  submissionId: string,
  params: {
    brandName: string;
    contentType: CadenceReelFormInput['contentType'];
    title: string;
    link: string;
    date: string;
  }
): Promise<void> {
  const path = `submissions/${submissionId}`;
  const payload = buildLedgerSyncPayload({
    brandName: params.brandName,
    contentType: params.contentType,
    title: params.title,
    link: params.link,
    date: params.date,
  });

  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      title: payload.title,
      clientOrBrand: payload.clientOrBrand,
      format: payload.format,
      videoUrl: payload.videoUrl,
      deliveredDate: payload.deliveredDate,
      monthKey: payload.monthKey,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertLedgerSubmissionFromCalendar(params: {
  existingSubmissionId?: string;
  brandName: string;
  editorUid: string;
  editorName: string;
  contentType: CadenceReelFormInput['contentType'];
  title: string;
  link: string;
  date: string;
}): Promise<{ submissionId: string; action: 'created' | 'updated' | 'recreated' }> {
  const existingId = params.existingSubmissionId?.trim() || '';
  if (existingId) {
    const existingSnap = await getDoc(doc(db, 'submissions', existingId));
    if (existingSnap.exists()) {
      await updateLedgerSubmissionFromCalendar(existingId, {
        brandName: params.brandName,
        contentType: params.contentType,
        title: params.title,
        link: params.link,
        date: params.date,
      });
      return { submissionId: existingId, action: 'updated' };
    }
    // Linked doc was previously deleted/cleared in Ledger: recreate if we have a valid editorUid
    if (!params.editorUid.trim()) {
      throw new Error('Select a registered editor to recreate this Ledger entry.');
    }
    const newId = await createLedgerSubmissionFromCalendar({
      brandName: params.brandName,
      editorUid: params.editorUid,
      editorName: params.editorName,
      contentType: params.contentType,
      title: params.title,
      link: params.link,
      date: params.date,
    });
    return { submissionId: newId, action: 'recreated' };
  }

  const createdId = await createLedgerSubmissionFromCalendar({
    brandName: params.brandName,
    editorUid: params.editorUid,
    editorName: params.editorName,
    contentType: params.contentType,
    title: params.title,
    link: params.link,
    date: params.date,
  });
  return { submissionId: createdId, action: 'created' };
}

export async function createCloudReel(
  ownerId: string,
  brandId: string,
  input: CadenceReelFormInput,
  linkedSubmissionId = ''
): Promise<string> {
  const checked = validateReelForm(input);
  if (!checked.valid || !checked.sanitized) {
    throw new Error(
      checked.errors.title ||
        checked.errors.link ||
        checked.errors.date ||
        checked.errors.editorName ||
        'Enter valid entry details.'
    );
  }
  const s = checked.sanitized;
  const reelId = generateCadenceId('reel');
  const path = `brands/${brandId}/reels/${reelId}`;
  try {
    await setDoc(doc(db, 'brands', brandId, 'reels', reelId), {
      reelId,
      brandId,
      ownerId,
      title: s.title,
      contentType: s.contentType,
      link: s.link,
      editorName: s.editorName,
      editorUid: s.editorUid,
      linkedSubmissionId,
      date: s.date,
      monthKey: s.monthKey,
      stage: 'Planned' as ReelStage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reelId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudReel(
  brandId: string,
  reelId: string,
  input: CadenceReelFormInput & { stage: ReelStage; linkedSubmissionId?: string }
): Promise<void> {
  const checked = validateReelForm(input);
  if (!checked.valid || !checked.sanitized) {
    throw new Error(
      checked.errors.title ||
        checked.errors.link ||
        checked.errors.date ||
        checked.errors.editorName ||
        'Enter valid entry details.'
    );
  }
  const s = checked.sanitized;
  const path = `brands/${brandId}/reels/${reelId}`;
  try {
    const patch: Record<string, unknown> = {
      title: s.title,
      contentType: s.contentType,
      link: s.link,
      editorName: s.editorName,
      editorUid: s.editorUid,
      date: s.date,
      monthKey: s.monthKey,
      stage: input.stage,
      updatedAt: serverTimestamp(),
    };
    if (input.linkedSubmissionId !== undefined) {
      patch.linkedSubmissionId = input.linkedSubmissionId;
    }
    await updateDoc(doc(db, 'brands', brandId, 'reels', reelId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudReel(brandId: string, reelId: string): Promise<void> {
  const path = `brands/${brandId}/reels/${reelId}`;
  try {
    await deleteDoc(doc(db, 'brands', brandId, 'reels', reelId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
