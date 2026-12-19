import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Calendar, LogOut } from 'lucide-react';
import { AdminReviewModal } from './components/AdminReviewModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExportHistorySheet } from './components/ExportHistorySheet';
import { LandingPreview } from './components/LandingPreview';
import { MobileBottomDock } from './components/MobileBottomDock';
import { MonthlyCountSheet } from './components/MonthlyCountSheet';
import { PayrollSheet } from './components/PayrollSheet';
import { SubmissionModal } from './components/SubmissionModal';
import { SubmissionsSheet } from './components/SubmissionsSheet';
import { auth, googleProvider, testConnection } from './firebase';
import {
  adminBulkUpdateSubmissions,
  adminReviewSubmission,
  adminUpdateEditorRate,
  createSubmission,
  deleteAllSubmissions,
  deleteSubmissionRecord,
  editorUpdateSubmission,
  ensureUserProfile,
  recordPayrollBatch,
  subscribeAllUsers,
  subscribePayrollBatches,
  subscribeSubmissions,
} from './services/firestoreService';
import {
  PRIMARY_ADMIN_EMAIL,
  SUBMISSION_STATUSES,
  type AdminGroupMode,
  type PayrollBatch,
  type PayrollStatus,
  type SortDirection,
  type SortKey,
  type SubmissionStatus,
  type UserProfile,
  type VideoSubmission,
} from './types/ledger';
import {
  buildLineItemsCsv,
  buildPayrollSummaryCsv,
  collectAvailableBrands,
  collectAvailableMonths,
  computeEditorPayrollRows,
  computeMonthlyEditorBreakdown,
  computeSheetTotals,
  filterSubmissions,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthKey,
  isAdminEmail,
  sortSubmissions,
  triggerCsvDownload,
} from './utils/ledger';

type AdminTab = 'videos' | 'payroll' | 'exports';
type EditorTab = 'videos' | 'monthly';

function LedgerApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Admin can preview standard editor UI without changing DB role
  const [previewAsEditor, setPreviewAsEditor] = useState(false);

  // Navigation tabs & Admin grouping mode
  const [adminTab, setAdminTab] = useState<AdminTab>('videos');
  const [editorTab, setEditorTab] = useState<EditorTab>('videos');
  const [adminGroupMode, setAdminGroupMode] = useState<AdminGroupMode>('editor');

  // Firestore live state
  const [submissions, setSubmissions] = useState<VideoSubmission[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [batches, setBatches] = useState<PayrollBatch[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [hasLoadedSubmissions, setHasLoadedSubmissions] = useState(false);
  const [dataError, setDataError] = useState('');

  // Filters & sorting
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubmissionStatus>('ALL');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [editorFilter, setEditorFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('deliveredDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals & action feedback
  const [submissionModalOpen, setSubmissionModalOpen] = useState(false);
  const [editingSubmission, setEditingSubmission] = useState<VideoSubmission | null>(null);
  const [reviewingSubmission, setReviewingSubmission] = useState<VideoSubmission | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const cleanupStartedRef = useRef(false);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 4000);
  };

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError('');
      setDataError('');

      if (!user) {
        setProfile(null);
        setSubmissions([]);
        setAllUsers([]);
        setBatches([]);
        setHasLoadedSubmissions(false);
        setPreviewAsEditor(false);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setAuthError('Your Google account email must be verified to access Stalite Ledger.');
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const ensured = await ensureUserProfile(user);
        setProfile(ensured);
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Unable to initialize your account profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const isActualAdmin = Boolean(
    profile && (profile.role === 'admin' || isAdminEmail(authUser?.email))
  );
  const isAdminView = isActualAdmin && !previewAsEditor;

  const uid = authUser?.uid;
  const emailVerified = authUser?.emailVerified === true;

  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !profile) return;
    setDataLoading(true);
    setDataError('');

    const unsubs: Array<() => void> = [];

    unsubs.push(
      subscribeSubmissions(
        uid,
        isActualAdmin,
        (rows) => {
          setSubmissions(rows);
          setDataLoading(false);
          setHasLoadedSubmissions(true);
        },
        (err) => {
          setDataLoading(false);
          setDataError(err instanceof Error ? err.message : 'Unable to load submissions.');
        }
      )
    );

    if (isActualAdmin) {
      unsubs.push(
        subscribeAllUsers(
          (users) => setAllUsers(users),
          (err) => setDataError(err instanceof Error ? err.message : 'Unable to load editor directory.')
        )
      );
      unsubs.push(
        subscribePayrollBatches(
          (items) => setBatches(items),
          (err) => setDataError(err instanceof Error ? err.message : 'Unable to load export history.')
        )
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, uid, emailVerified, profile, isActualAdmin]);

  // One-time admin cleanup for the two requested test entries synced on Dec 01, 2026
  // Wait strictly for hasLoadedSubmissions so the sentinel never fires on an empty initial state
  useEffect(() => {
    const SENTINEL = 'stalite_removed_dec01_test_entries_v2';
    if (!authReady || !isActualAdmin || !uid || !emailVerified || !hasLoadedSubmissions) return;
    if (cleanupStartedRef.current) return;
    try {
      if (localStorage.getItem(SENTINEL) === '1') return;
    } catch {
      // Proceed without localStorage gate check if blocked
    }

    const targets = submissions.filter((row) => {
      if (row.editorNote !== 'Synced from Content Calendar') return false;
      if (row.deliveredDate !== '2026-12-01') return false;
      const brand = row.clientOrBrand.trim().toLowerCase();
      const title = row.title.trim().toLowerCase();
      return (
        (brand === 'green leaf banquet' && title === 'green reel') ||
        (brand === 'skin vibes' && title === 'skin care')
      );
    });

    if (targets.length === 0) {
      try {
        localStorage.setItem(SENTINEL, '1');
      } catch {
        // Ignore storage errors
      }
      return;
    }

    cleanupStartedRef.current = true;
    const targetIds = targets.map((t) => t.submissionId);
    void deleteAllSubmissions(targetIds)
      .then((count) => {
        try {
          localStorage.setItem(SENTINEL, '1');
        } catch {
          // Ignore storage errors
        }
        showNotice(
          `Removed ${count} test ${count === 1 ? 'entry' : 'entries'} from Stalite Ledger.`
        );
      })
      .catch((err) => {
        cleanupStartedRef.current = false;
        setDataError(
          err instanceof Error ? err.message : 'Could not remove the test entries.'
        );
      });
  }, [authReady, isActualAdmin, uid, emailVerified, hasLoadedSubmissions, submissions]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const scopedSubmissions = useMemo(() => {
    if (isAdminView) return submissions;
    if (!uid) return [];
    return submissions.filter((row) => row.editorUid === uid);
  }, [isAdminView, submissions, uid]);

  const availableMonths = useMemo(
    () => collectAvailableMonths(scopedSubmissions),
    [scopedSubmissions]
  );

  const availableBrands = useMemo(
    () => collectAvailableBrands(scopedSubmissions),
    [scopedSubmissions]
  );

  const visibleRows = useMemo(() => {
    const filtered = filterSubmissions(scopedSubmissions, {
      search,
      monthKey,
      status: statusFilter,
      brand: brandFilter,
      editorUid: isAdminView ? editorFilter : 'ALL',
    });
    return sortSubmissions(filtered, sortKey, sortDirection);
  }, [scopedSubmissions, search, monthKey, statusFilter, brandFilter, isAdminView, editorFilter, sortKey, sortDirection]);

  const periodSummary = useMemo(() => {
    const monthScoped =
      monthKey === 'ALL'
        ? scopedSubmissions
        : scopedSubmissions.filter((r) => r.monthKey === monthKey);
    const brands = new Set<string>();
    const editors = new Set<string>();
    const months = new Set<string>();
    let withLink = 0;
    for (const r of monthScoped) {
      const brand = r.clientOrBrand.trim().toLowerCase();
      if (brand) brands.add(brand);
      const editorKey = r.editorUid || r.editorName.trim().toLowerCase();
      if (editorKey) editors.add(editorKey);
      if (r.monthKey) months.add(r.monthKey);
      if (r.videoUrl.trim()) withLink += 1;
    }
    return {
      totalVideos: monthScoped.length,
      activeBrands: brands.size,
      activeEditors: editors.size,
      activeMonths: months.size,
      withLink,
    };
  }, [monthKey, scopedSubmissions]);

  const payrollRows = useMemo(
    () => computeEditorPayrollRows(submissions, allUsers, monthKey),
    [submissions, allUsers, monthKey]
  );

  const monthlyEditorRows = useMemo(
    () => computeMonthlyEditorBreakdown(scopedSubmissions),
    [scopedSubmissions]
  );

  const editorOptions = useMemo(() => {
    const adminUids = new Set(
      allUsers.filter((u) => u.role === 'admin' || isAdminEmail(u.email)).map((u) => u.uid)
    );
    const map = new Map<string, string>();
    for (const u of allUsers) {
      if (u.role === 'editor' && !isAdminEmail(u.email)) map.set(u.uid, u.displayName);
    }
    for (const s of submissions) {
      if (!map.has(s.editorUid) && !adminUids.has(s.editorUid)) {
        map.set(s.editorUid, s.editorName);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [allUsers, submissions]);

  const handleToggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection(key === 'deliveredDate' ? 'desc' : 'asc');
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    const allVisibleSelected =
      visibleRows.length > 0 && visibleRows.every((r) => selectedIds.has(r.submissionId));
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleRows.map((r) => r.submissionId)));
    }
  };

  const handleSaveSubmissionForm = async (sanitized: {
    title: string;
    clientOrBrand: string;
    format: string;
    videoUrl: string;
    durationSec: number;
    deliveredDate: string;
    monthKey: string;
    editorNote: string;
  }) => {
    if (!profile) return;
    setIsSaving(true);
    try {
      if (editingSubmission) {
        await editorUpdateSubmission(editingSubmission.submissionId, sanitized);
        showNotice('Video entry updated and queued for review.');
      } else {
        await createSubmission(profile, sanitized);
        setMonthKey(sanitized.monthKey);
        showNotice('Video logged for approval.');
      }
      setEditingSubmission(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickApprove = async (row: VideoSubmission) => {
    if (!profile) return;
    setIsSaving(true);
    try {
      await adminReviewSubmission(row.submissionId, profile.uid, {
        status: 'Approved',
        adminNote: row.adminNote,
        payrollStatus: row.payrollStatus,
      });
      showNotice(`Approved "${row.title}".`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickTogglePaid = async (row: VideoSubmission) => {
    if (!profile) return;
    const nextPayroll: PayrollStatus = row.payrollStatus === 'Paid' ? 'Unpaid' : 'Paid';
    setIsSaving(true);
    try {
      await adminReviewSubmission(row.submissionId, profile.uid, {
        status: row.status,
        adminNote: row.adminNote,
        payrollStatus: nextPayroll,
      });
      showNotice(`Marked "${row.title}" as ${nextPayroll}.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAdminReview = async (update: {
    status: SubmissionStatus;
    adminNote: string;
    payrollStatus: PayrollStatus;
  }) => {
    if (!profile || !reviewingSubmission) return;
    setIsSaving(true);
    try {
      await adminReviewSubmission(reviewingSubmission.submissionId, profile.uid, update);
      showNotice(`Updated "${reviewingSubmission.title}" to ${update.status}.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSubmission = async (submissionId: string) => {
    setIsSaving(true);
    try {
      await deleteSubmissionRecord(submissionId);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(submissionId);
        return next;
      });
      showNotice('Removed video entry.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkAction = async (mode: 'approve' | 'mark_paid' | 'mark_unpaid') => {
    if (!profile || selectedIds.size === 0) return;
    const targetIds = Array.from(selectedIds);
    setIsSaving(true);
    try {
      if (mode === 'mark_paid') {
        const approvedOnly = submissions
          .filter((s) => targetIds.includes(s.submissionId) && s.status === 'Approved')
          .map((s) => s.submissionId);
        await adminBulkUpdateSubmissions(approvedOnly, profile.uid, 'mark_paid');
        showNotice(`Marked ${approvedOnly.length} approved videos as Paid.`);
      } else {
        await adminBulkUpdateSubmissions(targetIds, profile.uid, mode);
        showNotice(
          mode === 'approve'
            ? `Approved ${targetIds.length} videos.`
            : `Marked ${targetIds.length} videos as Unpaid.`
        );
      }
      setSelectedIds(new Set());
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateEditorRate = async (editorUid: string, rate: number, currency: string) => {
    await adminUpdateEditorRate(editorUid, rate, currency);
    showNotice(`Updated rate to ${formatCurrency(rate, currency)} per video.`);
  };

  const handleExportSummaryCsv = async () => {
    if (!profile) return;
    const safeMonth = monthKey === 'ALL' ? getCurrentMonthKey() : monthKey;
    const csv = buildPayrollSummaryCsv(payrollRows, monthKey);
    triggerCsvDownload(`stalite-payroll-summary-${monthKey.toLowerCase()}.csv`, csv);

    const uniqueCurrencies = Array.from(new Set(payrollRows.map((r) => r.currency || 'USD')));
    const totalApprovedCount = payrollRows.reduce((a, r) => a + r.approvedCount, 0);
    const totalAmount = payrollRows.reduce((a, r) => a + r.totalApprovedValue, 0);

    await recordPayrollBatch(profile, {
      monthKey: safeMonth,
      exportType: 'Summary CSV',
      totalApprovedCount,
      totalEditors: payrollRows.length,
      totalAmount,
      currency: uniqueCurrencies.length === 1 ? uniqueCurrencies[0] : 'USD',
      note: `Exported summary for ${formatMonthLabel(monthKey)}`,
    });
    showNotice(`Exported payroll summary CSV (${totalApprovedCount} approved).`);
  };

  const handleExportLineItemsCsv = async () => {
    if (!profile) return;
    const safeMonth = monthKey === 'ALL' ? getCurrentMonthKey() : monthKey;
    const scoped =
      monthKey === 'ALL'
        ? submissions
        : submissions.filter((s) => s.monthKey === monthKey);
    const csv = buildLineItemsCsv(scoped, allUsers, monthKey);
    triggerCsvDownload(`stalite-video-line-items-${monthKey.toLowerCase()}.csv`, csv);

    const approvedCount = scoped.filter((s) => s.status === 'Approved').length;
    const uniqueCurrencies = Array.from(new Set(payrollRows.map((r) => r.currency || 'USD')));
    const totalAmount = payrollRows.reduce((a, r) => a + r.totalApprovedValue, 0);

    await recordPayrollBatch(profile, {
      monthKey: safeMonth,
      exportType: 'Line Items CSV',
      totalApprovedCount: approvedCount,
      totalEditors: new Set(scoped.map((s) => s.editorUid)).size,
      totalAmount,
      currency: uniqueCurrencies.length === 1 ? uniqueCurrencies[0] : 'USD',
      note: `Exported ${scoped.length} video rows for ${formatMonthLabel(monthKey)}`,
    });
    showNotice(`Exported ${scoped.length} line items to CSV.`);
  };

  const handleMarkMonthPaid = async () => {
    if (!profile) return;
    const unpaidApproved = submissions.filter(
      (s) =>
        s.status === 'Approved' &&
        s.payrollStatus === 'Unpaid' &&
        (monthKey === 'ALL' || s.monthKey === monthKey)
    );
    if (unpaidApproved.length === 0) return;
    const safeMonth = monthKey === 'ALL' ? getCurrentMonthKey() : monthKey;
    setIsSaving(true);
    try {
      await adminBulkUpdateSubmissions(
        unpaidApproved.map((s) => s.submissionId),
        profile.uid,
        'mark_paid'
      );
      const uniqueCurrencies = Array.from(new Set(payrollRows.map((r) => r.currency || 'USD')));
      const totalAmount = payrollRows.reduce((a, r) => a + r.payoutDue, 0);
      await recordPayrollBatch(profile, {
        monthKey: safeMonth,
        exportType: 'Marked Paid',
        totalApprovedCount: unpaidApproved.length,
        totalEditors: new Set(unpaidApproved.map((s) => s.editorUid)).size,
        totalAmount,
        currency: uniqueCurrencies.length === 1 ? uniqueCurrencies[0] : 'USD',
        note: `Settled ${unpaidApproved.length} approved edits for ${formatMonthLabel(monthKey)}`,
      });
      showNotice(`Marked ${unpaidApproved.length} approved edits as Paid.`);
    } finally {
      setIsSaving(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F8FD] flex items-center justify-center p-6">
        <div className="text-sm text-[#5C728F]">Loading Stalite Ledger...</div>
      </div>
    );
  }

  if (!authUser || !profile) {
    return (
      <LandingPreview
        authError={authError || dataError}
        isSigningIn={isSigningIn}
        onSignIn={() => void handleSignIn()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F8FD] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE6F4] no-print">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => (isAdminView ? setAdminTab('videos') : setEditorTab('videos'))}
            className="font-display text-lg font-semibold tracking-tight text-[#0F1E33] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Stalite Ledger
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="Worksheets">
            {isAdminView ? (
              <>
                <button
                  type="button"
                  onClick={() => setAdminTab('videos')}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    adminTab === 'videos'
                      ? 'border-[#2563EB] text-[#0F1E33]'
                      : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                  }`}
                >
                  All Videos
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('payroll')}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    adminTab === 'payroll'
                      ? 'border-[#2563EB] text-[#0F1E33]'
                      : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                  }`}
                >
                  Editor Counts
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('exports')}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    adminTab === 'exports'
                      ? 'border-[#2563EB] text-[#0F1E33]'
                      : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                  }`}
                >
                  Exports
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditorTab('videos')}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    editorTab === 'videos'
                      ? 'border-[#2563EB] text-[#0F1E33]'
                      : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                  }`}
                >
                  My Videos
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab('monthly')}
                  className={`py-1 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    editorTab === 'monthly'
                      ? 'border-[#2563EB] text-[#0F1E33]'
                      : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                  }`}
                >
                  Monthly Count
                </button>
              </>
            )}
          </nav>

          {isAdminView ? (
            <button
              type="button"
              onClick={() => void handleExportLineItemsCsv()}
              className="px-3.5 md:px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Export CSV
            </button>
          ) : (
            <span className="hidden md:inline-block text-xs text-[#5C728F] whitespace-nowrap shrink-0">
              View only
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-8">
        {/* Context Heading & Account Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE6F4] no-print">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F1E33]">
              {isAdminView
                ? adminTab === 'videos'
                  ? 'All Videos'
                  : adminTab === 'payroll'
                  ? 'Editor Counts'
                  : 'Export History'
                : editorTab === 'videos'
                ? 'My Video Log'
                : 'Monthly Edit Counts'}
            </h1>
            <p className="mt-1 text-xs text-[#5C728F] flex flex-wrap items-center gap-x-2">
              <span>{profile.displayName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{profile.email}</span>
              <span aria-hidden="true">·</span>
              <span>{isAdminView ? 'Admin' : 'Editor'}</span>
              {!isAdminView && profile.payRatePerVideo > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(profile.payRatePerVideo, profile.currency)} / video
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            {isAdminView && (
              <a
                href="/cc"
                className="md:hidden inline-flex items-center gap-1.5 font-medium text-[#2563EB] hover:text-[#1D4ED8] underline underline-offset-4 whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                Content Calendar
              </a>
            )}
            {isActualAdmin && (
              <button
                type="button"
                onClick={() => {
                  setPreviewAsEditor((v) => !v);
                  setSelectedIds(new Set());
                }}
                className="text-[#3E536E] hover:text-[#0F1E33] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                {previewAsEditor ? 'Return to Admin view' : 'Preview Editor view'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 text-[#3E536E] hover:text-[#0F1E33] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>

        {/* Minimal Period Count Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[#DCE6F4] bg-white border-x mb-6">
          <div className="px-5 py-4 border-r border-b sm:border-b-0 border-[#DCE6F4]">
            <div className="text-xs text-[#5C728F]">Total Videos</div>
            <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#0F1E33]">
              {periodSummary.totalVideos}
            </div>
          </div>
          <div className="px-5 py-4 sm:border-r border-b sm:border-b-0 border-[#DCE6F4]">
            <div className="text-xs text-[#5C728F]">Active Brands</div>
            <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#0F1E33]">
              {periodSummary.activeBrands}
            </div>
          </div>
          <div className="px-5 py-4 border-r border-[#DCE6F4]">
            <div className="text-xs text-[#5C728F]">
              {isAdminView ? 'Active Editors' : 'Active Months'}
            </div>
            <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#2563EB]">
              {isAdminView ? periodSummary.activeEditors : periodSummary.activeMonths}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs text-[#5C728F]">With Link</div>
            <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#3E536E]">
              {periodSummary.withLink}
            </div>
          </div>
        </div>

        {/* Notices & Errors */}
        {notice && (
          <div
            role="status"
            className="mb-4 px-4 py-2.5 text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] no-print"
          >
            {notice}
          </div>
        )}
        {dataError && (
          <div
            role="alert"
            className="mb-4 px-4 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] no-print"
          >
            {dataError}
          </div>
        )}

        {/* Workspace Toolbar */}
        {((isAdminView && adminTab !== 'exports') || (!isAdminView && editorTab === 'videos')) && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Admin View Grouping Selector: All Rows / Editor Wise / Brand Wise */}
              {isAdminView && adminTab === 'videos' && (
                <div
                  className="inline-flex items-center p-0.5 bg-[#EAF2FC] border border-[#C3D4EC]"
                  role="group"
                  aria-label="Sort entries layout"
                >
                  {(
                    [
                      ['editor', 'Editor Wise'],
                      ['brand', 'Brand Wise'],
                      ['flat', 'All Rows'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAdminGroupMode(mode)}
                      className={`px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        adminGroupMode === mode
                          ? 'bg-white text-[#2563EB] shadow-xs'
                          : 'text-[#3E536E] hover:text-[#0F1E33]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <label htmlFor="period-select" className="sr-only">
                Select month
              </label>
              <select
                id="period-select"
                value={monthKey}
                onChange={(e) => {
                  setMonthKey(e.target.value);
                  setSelectedIds(new Set());
                }}
                className="px-3 py-1.5 text-xs font-mono text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="ALL">All Months</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              {((isAdminView && adminTab === 'videos') || (!isAdminView && editorTab === 'videos')) && (
                <>
                  <label htmlFor="brand-select" className="sr-only">
                    Filter brand
                  </label>
                  <select
                    id="brand-select"
                    value={brandFilter}
                    onChange={(e) => setBrandFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
                  >
                    <option value="ALL">All Brands</option>
                    {availableBrands.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>

                  {isAdminView && (
                    <>
                      <label htmlFor="editor-select" className="sr-only">
                        Filter editor
                      </label>
                      <select
                        id="editor-select"
                        value={editorFilter}
                        onChange={(e) => setEditorFilter(e.target.value)}
                        className="px-3 py-1.5 text-xs text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
                      >
                        <option value="ALL">All Editors</option>
                        {editorOptions.map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </>
              )}
            </div>

            {((isAdminView && adminTab === 'videos') || (!isAdminView && editorTab === 'videos')) && (
              <>
                <label htmlFor="sheet-search" className="sr-only">
                  Search videos
                </label>
                <input
                  id="sheet-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isAdminView ? 'Search title, brand, editor...' : 'Search title, brand...'}
                  className="w-full lg:w-64 px-3 py-1.5 text-xs text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
                />
              </>
            )}
          </div>
        )}


        {!dataLoading &&
          monthKey !== 'ALL' &&
          scopedSubmissions.length > 0 &&
          visibleRows.length === 0 &&
          ((isAdminView && adminTab === 'videos') || (!isAdminView && editorTab === 'videos')) && (
            <div className="mb-3 px-4 py-3 bg-[#EAF2FC] border border-[#C3D4EC] flex flex-wrap items-center justify-between gap-3 text-xs text-[#0F1E33] no-print">
              <span>
                No entries in {formatMonthLabel(monthKey)}. You have {scopedSubmissions.length}{' '}
                {scopedSubmissions.length === 1 ? 'entry' : 'entries'} in other months.
              </span>
              <button
                type="button"
                onClick={() => setMonthKey('ALL')}
                className="font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                Show all months
              </button>
            </div>
          )}

        {/* Main Worksheet Viewport */}
        {dataLoading ? (
          <div className="bg-white border border-[#DCE6F4] p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 bg-[#EAF2FC] animate-pulse" />
            ))}
          </div>
        ) : isAdminView ? (
          adminTab === 'videos' ? (
            <SubmissionsSheet
              rows={visibleRows}
              isAdmin
              currentUid={profile.uid}
              groupMode={adminGroupMode}
              sortKey={sortKey}
              sortDirection={sortDirection}
              selectedIds={selectedIds}
              onToggleSort={handleToggleSort}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onQuickApprove={(row) => void handleQuickApprove(row)}
              onQuickTogglePaid={(row) => void handleQuickTogglePaid(row)}
              onOpenReview={(row) => setReviewingSubmission(row)}
            />
          ) : adminTab === 'payroll' ? (
            <PayrollSheet
              rows={payrollRows}
              monthKey={monthKey}
              onUpdateRate={handleUpdateEditorRate}
              onExportSummaryCsv={() => void handleExportSummaryCsv()}
              onExportLineItemsCsv={() => void handleExportLineItemsCsv()}
              onMarkMonthPaid={() => void handleMarkMonthPaid()}
            />
          ) : (
            <ExportHistorySheet batches={batches} />
          )
        ) : editorTab === 'videos' ? (
          <SubmissionsSheet
            rows={visibleRows}
            isAdmin={false}
            currentUid={profile.uid}
            sortKey={sortKey}
            sortDirection={sortDirection}
            selectedIds={new Set()}
            onToggleSort={handleToggleSort}
            onToggleSelect={() => {}}
            onToggleSelectAll={() => {}}
          />
        ) : (
          <MonthlyCountSheet rows={monthlyEditorRows} />
        )}
      </main>

      <footer className="hidden md:block border-t border-[#DCE6F4] bg-white no-print">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#5C728F]">
          <div className="flex items-center gap-4">
            <span>Stalite Ledger</span>
            {isAdminView && (
              <>
                <span aria-hidden="true" className="text-[#C3D4EC]">·</span>
                <a
                  href="/cc"
                  className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline underline-offset-4 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  Content Calendar
                </a>
              </>
            )}
          </div>
          <span>Admin: {PRIMARY_ADMIN_EMAIL}</span>
        </div>
      </footer>

      <MobileBottomDock
        isAdminView={isAdminView}
        adminTab={adminTab}
        editorTab={editorTab}
        onSelectAdminTab={(tab) => {
          setAdminTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectEditorTab={(tab) => {
          setEditorTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onExportCsv={() => void handleExportLineItemsCsv()}
        onNewEntry={() => {
          if (!isAdminView) return;
          setEditingSubmission(null);
          setSubmissionModalOpen(true);
        }}
      />

      <SubmissionModal
        open={submissionModalOpen}
        editingSubmission={editingSubmission}
        isSubmitting={isSaving}
        onClose={() => {
          setSubmissionModalOpen(false);
          setEditingSubmission(null);
        }}
        onSubmit={handleSaveSubmissionForm}
      />

      <AdminReviewModal
        submission={reviewingSubmission}
        isSaving={isSaving}
        onClose={() => setReviewingSubmission(null)}
        onSave={handleSaveAdminReview}
        onDelete={handleDeleteSubmission}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerApp />
    </ErrorBoundary>
  );
}
