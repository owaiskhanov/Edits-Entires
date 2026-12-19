import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ArrowLeft, MoreHorizontal, Plus } from 'lucide-react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { auth, googleProvider } from '../firebase';
import { isAdminEmail } from '../utils/ledger';
import { AddReelModal } from './AddReelModal';
import { BrandCalendarView } from './BrandCalendarView';
import { BrandLogo } from './BrandLogo';
import { BrandModal } from './BrandModal';
import { ensureUserProfile } from '../services/firestoreService';
import {
  createCloudBrand,
  createCloudReel,
  deleteAllCloudReels,
  deleteCloudBrand,
  deleteCloudReel,
  deleteLedgerSubmissionSafe,
  deleteRequestedTestCloudReels,
  fetchBrandEntryTotals,
  importBrandsToCloud,
  loadLocalBrands,
  loadLocalEditors,
  loadLocalReels,
  saveLocalBrands,
  saveLocalEditors,
  saveLocalReels,
  seedPresetBrandsCloud,
  subscribeBrandReels,
  subscribeCadenceBrands,
  subscribeRegisteredEditors,
  updateCloudBrand,
  updateCloudReel,
  upsertLedgerSubmissionFromCalendar,
} from './cadenceService';
import {
  countBrandReelsForMonth,
  findMatchingRegisteredEditor,
  formatReadableSyncError,
  formatReelCountLabel,
  generateCadenceId,
  getCadenceTheme,
  getMonthKey,
  getTodayStr,
  hasCustomLocalBrands,
  mergeEditorOptions,
  shiftMonth,
  shouldSyncEntryToLedger,
} from './cadenceUtils';
import { DeleteBrandModal } from './DeleteBrandModal';
import { EditReelModal } from './EditReelModal';
import type {
  CadenceBrand,
  CadenceReel,
  CadenceReelFormInput,
  CadenceThemeId,
  ReelStage,
  ReelStageFilter,
  RegisteredEditorOption,
} from './types';

function CadenceShell() {
  const now = useMemo(() => new Date(), []);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [brands, setBrands] = useState<CadenceBrand[]>([]);
  const [localReels, setLocalReels] = useState<CadenceReel[]>([]);
  const [activeBrandReels, setActiveBrandReels] = useState<CadenceReel[]>([]);
  const [registeredEditors, setRegisteredEditors] = useState<RegisteredEditorOption[]>([]);
  const [manualEditors, setManualEditors] = useState<string[]>(() => loadLocalEditors());
  const [cloudMonthCounts, setCloudMonthCounts] = useState<Map<string, number>>(new Map());
  const [cloudTotalEntries, setCloudTotalEntries] = useState(0);
  const [loadingBrands, setLoadingBrands] = useState(true);
  const [loadingReels, setLoadingReels] = useState(false);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const [activeBrandId, setActiveBrandId] = useState<string | null>(null);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [stageFilter, setStageFilter] = useState<ReelStageFilter>('All');

  const [openMenuBrandId, setOpenMenuBrandId] = useState<string | null>(null);
  const [brandModalState, setBrandModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    brand: CadenceBrand | null;
  }>({ open: false, mode: 'create', brand: null });
  const [brandToDelete, setBrandToDelete] = useState<CadenceBrand | null>(null);
  const [addEntryModal, setAddEntryModal] = useState<{ open: boolean; defaultDate: string }>({
    open: false,
    defaultDate: getTodayStr(),
  });
  const [editingReel, setEditingReel] = useState<CadenceReel | null>(null);
  const [clearEntriesOpen, setClearEntriesOpen] = useState(false);
  const [busySaving, setBusySaving] = useState(false);
  const [syncingUnsynced, setSyncingUnsynced] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const testCleanupStartedRef = useRef(false);

  const isCloud = Boolean(authUser && authUser.emailVerified);
  const isAdmin = Boolean(isCloud && isAdminEmail(authUser?.email));
  const currentMonthKey = getMonthKey(viewYear, viewMonth);
  const activeBrand = useMemo(
    () => brands.find((b) => b.brandId === activeBrandId) ?? null,
    [brands, activeBrandId]
  );

  const showToast = useCallback((tone: 'error' | 'success', text: string) => {
    setNotice({ tone, text });
    if (tone === 'success') {
      window.setTimeout(() => {
        setNotice((prev) => (prev?.text === text ? null : prev));
      }, 4500);
    }
  }, []);

  // Sync document title for /cc without affecting Stalite Ledger at /
  useEffect(() => {
    const prevTitle = document.title;
    document.title = activeBrand
      ? `${activeBrand.name} | Stalite Content Calendar`
      : 'Stalite Content Calendar';
    return () => {
      document.title = prevTitle;
    };
  }, [activeBrand]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      setNotice(null);
    });
    return unsub;
  }, []);

  // Load registered Stalite Ledger editors for verified admins and ensure admin profile exists
  useEffect(() => {
    if (!authReady || !isCloud || !authUser) {
      setRegisteredEditors([]);
      return;
    }
    void ensureUserProfile(authUser).catch(() => {
      // Directory error below will surface if permissions fail
    });
    if (!isAdmin) {
      setRegisteredEditors([]);
      return;
    }
    const unsub = subscribeRegisteredEditors(
      (list) => setRegisteredEditors(list),
      (err) => {
        showToast(
          'error',
          formatReadableSyncError(err, 'Unable to load registered editors from Stalite Ledger.')
        );
      }
    );
    return unsub;
  }, [authReady, isCloud, authUser, isAdmin, showToast]);

  // Load brands from Firestore (cloud admin) or localStorage (signed out)
  useEffect(() => {
    if (!authReady) return;
    if (isCloud && authUser) {
      if (!isAdmin) {
        setBrands([]);
        setActiveBrandReels([]);
        setCloudMonthCounts(new Map());
        setCloudTotalEntries(0);
        setLoadingBrands(false);
        return;
      }
      setLoadingBrands(true);
      const unsub = subscribeCadenceBrands(
        authUser.uid,
        (nextBrands) => {
          setBrands(nextBrands);
          setLoadingBrands(false);
        },
        (err) => {
          setLoadingBrands(false);
          showToast(
            'error',
            err instanceof Error ? 'Unable to load your synced brands right now.' : 'Sync error.'
          );
        }
      );
      return unsub;
    } else {
      setBrands(loadLocalBrands());
      setLocalReels(loadLocalReels());
      setLoadingBrands(false);
    }
  }, [authReady, isCloud, isAdmin, authUser, showToast]);

  // Load active brand reels live in cloud mode
  useEffect(() => {
    if (!isCloud || !authUser || !activeBrandId) {
      setActiveBrandReels([]);
      setLoadingReels(false);
      return;
    }
    setLoadingReels(true);
    const unsub = subscribeBrandReels(
      authUser.uid,
      activeBrandId,
      (nextReels) => {
        setActiveBrandReels(nextReels);
        setLoadingReels(false);
        const count = nextReels.filter((r) => r.monthKey === currentMonthKey).length;
        setCloudMonthCounts((prev) => {
          if (prev.get(activeBrandId) === count) return prev;
          const copy = new Map(prev);
          copy.set(activeBrandId, count);
          return copy;
        });
      },
      () => {
        setLoadingReels(false);
        showToast('error', 'Unable to load entries for this brand.');
      }
    );
    return unsub;
  }, [isCloud, authUser, activeBrandId, currentMonthKey, showToast]);

  // Refresh grid month counts and total entries across all months in cloud mode
  useEffect(() => {
    if (!isCloud || !isAdmin || !authUser || activeBrandId || brands.length === 0) return;
    let cancelled = false;
    const thisMonthKey = getMonthKey(now.getFullYear(), now.getMonth());
    fetchBrandEntryTotals(authUser.uid, brands, thisMonthKey)
      .then(({ monthCounts, totalCount }) => {
        if (!cancelled) {
          setCloudMonthCounts(monthCounts);
          setCloudTotalEntries(totalCount);
        }
      })
      .catch(() => {
        // Keep last visible counts quietly
      });
    return () => {
      cancelled = true;
    };
  }, [isCloud, isAdmin, authUser, activeBrandId, brands, now]);

  // One-time admin cleanup for the two requested Dec 01, 2026 test entries on /cc
  useEffect(() => {
    const SENTINEL = 'stalite_cc_removed_dec01_test_entries_v2';
    if (!authReady || !isCloud || !isAdmin || !authUser || loadingBrands || brands.length === 0) {
      return;
    }
    if (testCleanupStartedRef.current) return;
    try {
      if (localStorage.getItem(SENTINEL) === '1') return;
    } catch {
      // Continue if storage is blocked
    }

    testCleanupStartedRef.current = true;
    void deleteRequestedTestCloudReels(authUser.uid, brands, true)
      .then(({ reelsDeleted, submissionsDeleted }) => {
        try {
          localStorage.setItem(SENTINEL, '1');
        } catch {
          // Ignore storage errors
        }
        if (reelsDeleted > 0) {
          setCloudMonthCounts(new Map());
          setCloudTotalEntries((prev) => Math.max(0, prev - reelsDeleted));
          const ledgerPart = submissionsDeleted > 0 ? ' and Stalite Ledger' : '';
          showToast(
            'success',
            `Removed ${reelsDeleted} test ${reelsDeleted === 1 ? 'entry' : 'entries'} from Content Calendar${ledgerPart}.`
          );
        }
      })
      .catch(() => {
        testCleanupStartedRef.current = false;
      });
  }, [authReady, isCloud, isAdmin, authUser, loadingBrands, brands, showToast]);

  // Close open brand card menu on outside click or Escape
  useEffect(() => {
    if (!openMenuBrandId) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuBrandId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuBrandId(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuBrandId]);

  // Reset activeBrandId if brand was deleted
  useEffect(() => {
    if (activeBrandId && !brands.some((b) => b.brandId === activeBrandId)) {
      setActiveBrandId(null);
    }
  }, [brands, activeBrandId]);

  const currentCalendarMonthKey = getMonthKey(now.getFullYear(), now.getMonth());
  const localMonthCounts = useMemo(
    () => countBrandReelsForMonth(localReels, currentCalendarMonthKey),
    [localReels, currentCalendarMonthKey]
  );

  const visibleBrandReels = useMemo(() => {
    if (!activeBrandId) return [];
    if (isCloud) return activeBrandReels;
    return localReels.filter((r) => r.brandId === activeBrandId);
  }, [activeBrandId, isCloud, activeBrandReels, localReels]);

  const unsyncedEligibleReels = useMemo(() => {
    if (!isCloud || !isAdmin) return [];
    return activeBrandReels
      .map((reel) => {
        if (reel.linkedSubmissionId) return null;
        const matched = reel.editorUid
          ? registeredEditors.find((e) => e.uid === reel.editorUid) ?? null
          : findMatchingRegisteredEditor(reel.editorName, registeredEditors);
        if (!matched) return null;
        return { reel, editor: matched };
      })
      .filter(
        (item): item is { reel: CadenceReel; editor: RegisteredEditorOption } => item !== null
      );
  }, [isCloud, isAdmin, activeBrandReels, registeredEditors]);

  const savedLocalBrandsForImport = useMemo(() => {
    if (!isCloud || brands.length > 0) return [];
    const local = loadLocalBrands();
    return hasCustomLocalBrands(local) ? local : [];
  }, [isCloud, brands.length]);

  const hasAnyEntries = useMemo(() => {
    if (!isCloud) return localReels.length > 0;
    if (cloudTotalEntries > 0 || activeBrandReels.length > 0) return true;
    for (const c of cloudMonthCounts.values()) {
      if (c > 0) return true;
    }
    return false;
  }, [isCloud, localReels.length, cloudTotalEntries, activeBrandReels.length, cloudMonthCounts]);

  // Escape-to-close for clear entries modal
  useEffect(() => {
    if (!clearEntriesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busySaving) setClearEntriesOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearEntriesOpen, busySaving]);

  const handleAddManualEditor = useCallback((name: string) => {
    setManualEditors((prev) => {
      const next = mergeEditorOptions(prev, [name]);
      saveLocalEditors(next);
      return next;
    });
  }, []);

  const handleSignIn = useCallback(async () => {
    setNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveBrandId(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('error', 'Sign-in was interrupted. Please try again.');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    setNotice(null);
    await signOut(auth);
    setActiveBrandId(null);
    setOpenMenuBrandId(null);
  }, []);

  const handleSaveBrand = useCallback(
    async (values: { name: string; logoUrl: string; theme: CadenceThemeId }) => {
      setBusySaving(true);
      setNotice(null);
      try {
        if (brandModalState.mode === 'edit' && brandModalState.brand) {
          const targetId = brandModalState.brand.brandId;
          if (isCloud && authUser) {
            await updateCloudBrand(targetId, values);
          } else {
            const next = brands.map((b) =>
              b.brandId === targetId
                ? { ...b, ...values, updatedAtMs: Date.now() }
                : b
            );
            setBrands(next);
            saveLocalBrands(next);
          }
        } else {
          if (isCloud && authUser) {
            const maxOrder = brands.reduce((m, b) => Math.max(m, b.orderIndex), -1);
            await createCloudBrand(authUser.uid, values, maxOrder + 1);
          } else {
            const stamp = Date.now();
            const newBrand: CadenceBrand = {
              brandId: generateCadenceId('brand'),
              ownerId: 'local',
              name: values.name,
              logoUrl: values.logoUrl,
              theme: values.theme,
              orderIndex: brands.reduce((m, b) => Math.max(m, b.orderIndex), -1) + 1,
              createdAtMs: stamp,
              updatedAtMs: stamp,
            };
            const next = [...brands, newBrand];
            setBrands(next);
            saveLocalBrands(next);
          }
        }
        setBrandModalState({ open: false, mode: 'create', brand: null });
        if (!isCloud) {
          showToast(
            'success',
            'Saved in this browser. Sign in to keep your brands and logos synced across code updates and devices.'
          );
        }
      } finally {
        setBusySaving(false);
      }
    },
    [brandModalState, isCloud, authUser, brands, showToast]
  );

  const handleConfirmDeleteBrand = useCallback(
    async (brand: CadenceBrand) => {
      setBusySaving(true);
      setNotice(null);
      try {
        if (isCloud && authUser) {
          const removedSubmissions = await deleteCloudBrand(authUser.uid, brand.brandId, isAdmin);
          if (removedSubmissions > 0) {
            showToast(
              'success',
              `Deleted ${brand.name} and removed ${removedSubmissions} linked ${removedSubmissions === 1 ? 'entry' : 'entries'} from Stalite Ledger.`
            );
          }
        } else {
          const nextBrands = brands.filter((b) => b.brandId !== brand.brandId);
          const nextReels = localReels.filter((r) => r.brandId !== brand.brandId);
          setBrands(nextBrands);
          setLocalReels(nextReels);
          saveLocalBrands(nextBrands);
          saveLocalReels(nextReels);
        }
        if (activeBrandId === brand.brandId) setActiveBrandId(null);
        setBrandToDelete(null);
      } catch {
        showToast('error', 'Could not delete brand. Please try again.');
      } finally {
        setBusySaving(false);
      }
    },
    [isCloud, isAdmin, authUser, brands, localReels, activeBrandId, showToast]
  );

  const handleSeedCloudBrands = useCallback(async () => {
    if (!authUser) return;
    setSeedingCloud(true);
    setNotice(null);
    try {
      await seedPresetBrandsCloud(authUser.uid);
    } catch {
      showToast('error', 'Could not load preset brands. Please try again.');
    } finally {
      setSeedingCloud(false);
    }
  }, [authUser, showToast]);

  const handleImportLocalBrands = useCallback(async () => {
    if (!authUser || savedLocalBrandsForImport.length === 0) return;
    setSeedingCloud(true);
    setNotice(null);
    try {
      const count = await importBrandsToCloud(authUser.uid, savedLocalBrandsForImport);
      showToast(
        'success',
        `Imported ${count} saved ${count === 1 ? 'brand' : 'brands'} (with logos & colors) to your cloud workspace.`
      );
    } catch {
      showToast('error', 'Could not import saved brands. Please try again.');
    } finally {
      setSeedingCloud(false);
    }
  }, [authUser, savedLocalBrandsForImport, showToast]);

  const handleConfirmClearEntries = useCallback(async () => {
    setBusySaving(true);
    setNotice(null);
    try {
      if (isCloud && authUser) {
        const { reelsDeleted, submissionsDeleted } = await deleteAllCloudReels(
          authUser.uid,
          brands,
          isAdmin
        );
        setActiveBrandReels([]);
        setCloudMonthCounts(new Map());
        setCloudTotalEntries(0);
        const ledgerSuffix =
          submissionsDeleted > 0
            ? ` Also removed ${submissionsDeleted} linked ${submissionsDeleted === 1 ? 'entry' : 'entries'} from Stalite Ledger.`
            : '';
        showToast(
          'success',
          reelsDeleted > 0
            ? `Cleared ${reelsDeleted} calendar ${reelsDeleted === 1 ? 'entry' : 'entries'}.${ledgerSuffix} All brands, logos, and colors are saved.`
            : 'No calendar entries to clear. All brands and logos are saved.'
        );
      } else {
        setLocalReels([]);
        saveLocalReels([]);
        showToast('success', 'Cleared all calendar entries. All brands, logos, and colors are saved.');
      }
      setClearEntriesOpen(false);
    } catch {
      showToast('error', 'Could not clear entries. Please try again.');
    } finally {
      setBusySaving(false);
    }
  }, [isCloud, isAdmin, authUser, brands, showToast]);

  const handleAddReel = useCallback(
    async (values: CadenceReelFormInput) => {
      if (!activeBrand) return;
      setBusySaving(true);
      try {
        if (isCloud && authUser) {
          const matchedEditor = values.editorUid
            ? registeredEditors.find((e) => e.uid === values.editorUid) ?? null
            : findMatchingRegisteredEditor(values.editorName, registeredEditors);
          const resolvedValues: CadenceReelFormInput = matchedEditor
            ? {
                ...values,
                editorUid: matchedEditor.uid,
                editorName: matchedEditor.displayName,
              }
            : values;

          let linkedSubmissionId = '';
          const syncMode = shouldSyncEntryToLedger({
            isAdmin,
            link: resolvedValues.link,
            editorUid: resolvedValues.editorUid,
          });
          if (syncMode === 'create') {
            const syncResult = await upsertLedgerSubmissionFromCalendar({
              brandName: activeBrand.name,
              editorUid: resolvedValues.editorUid,
              editorName: resolvedValues.editorName,
              contentType: resolvedValues.contentType,
              title: resolvedValues.title,
              link: resolvedValues.link,
              date: resolvedValues.date,
            });
            linkedSubmissionId = syncResult.submissionId;
          }
          await createCloudReel(
            authUser.uid,
            activeBrand.brandId,
            resolvedValues,
            linkedSubmissionId
          );
          if (linkedSubmissionId) {
            showToast(
              'success',
              `Saved and added to ${resolvedValues.editorName}'s Stalite Ledger as Pending.`
            );
          } else if (isAdmin && resolvedValues.editorName && !resolvedValues.editorUid) {
            showToast(
              'success',
              `Saved on calendar only. ${resolvedValues.editorName} is not a registered Stalite Ledger editor yet.`
            );
          }
        } else {
          const stamp = Date.now();
          const newReel: CadenceReel = {
            reelId: generateCadenceId('reel'),
            brandId: activeBrand.brandId,
            ownerId: 'local',
            title: values.title,
            contentType: values.contentType,
            link: values.link,
            editorName: values.editorName,
            editorUid: values.editorUid,
            linkedSubmissionId: '',
            date: values.date,
            monthKey: values.date.slice(0, 7),
            stage: 'Planned',
            createdAtMs: stamp,
            updatedAtMs: stamp,
          };
          const next = [...localReels, newReel];
          setLocalReels(next);
          saveLocalReels(next);
          if (values.editorName) {
            showToast(
              'success',
              'Saved in this browser only. Sign in as admin to sync entries to Stalite Ledger.'
            );
          }
        }
        const [y, m] = values.date.split('-').map(Number);
        if (y && m) {
          setViewYear(y);
          setViewMonth(m - 1);
        }
        setSelectedDate(values.date);
        setAddEntryModal((prev) => ({ ...prev, open: false }));
      } finally {
        setBusySaving(false);
      }
    },
    [activeBrand, isCloud, isAdmin, authUser, registeredEditors, localReels, showToast]
  );

  const handleSaveReelEdit = useCallback(
    async (reel: CadenceReel, updates: CadenceReelFormInput & { stage: ReelStage }) => {
      if (!activeBrand) return;
      setBusySaving(true);
      try {
        if (isCloud && authUser) {
          const matchedEditor = updates.editorUid
            ? registeredEditors.find((e) => e.uid === updates.editorUid) ?? null
            : findMatchingRegisteredEditor(updates.editorName, registeredEditors);
          const resolvedUpdates: CadenceReelFormInput & { stage: ReelStage } = matchedEditor
            ? {
                ...updates,
                editorUid: matchedEditor.uid,
                editorName: matchedEditor.displayName,
              }
            : updates;

          let linkedSubmissionId = reel.linkedSubmissionId;
          const syncMode = shouldSyncEntryToLedger({
            isAdmin,
            link: resolvedUpdates.link,
            editorUid: resolvedUpdates.editorUid,
            existingLinkedSubmissionId: reel.linkedSubmissionId,
          });
          let syncAction: 'created' | 'updated' | 'recreated' | null = null;

          if (syncMode === 'create' || syncMode === 'update') {
            const syncResult = await upsertLedgerSubmissionFromCalendar({
              existingSubmissionId: reel.linkedSubmissionId,
              brandName: activeBrand.name,
              editorUid: resolvedUpdates.editorUid,
              editorName: resolvedUpdates.editorName,
              contentType: resolvedUpdates.contentType,
              title: resolvedUpdates.title,
              link: resolvedUpdates.link,
              date: resolvedUpdates.date,
            });
            linkedSubmissionId = syncResult.submissionId;
            syncAction = syncResult.action;
          }

          await updateCloudReel(reel.brandId, reel.reelId, {
            ...resolvedUpdates,
            linkedSubmissionId,
          });

          if (syncAction === 'created' || syncAction === 'recreated') {
            showToast(
              'success',
              `Saved and added to ${resolvedUpdates.editorName}'s Stalite Ledger as Pending.`
            );
          } else if (syncAction === 'updated') {
            showToast(
              'success',
              `Updated calendar entry and ${resolvedUpdates.editorName || reel.editorName || 'editor'}'s Ledger.`
            );
          } else if (isAdmin && resolvedUpdates.editorName && !resolvedUpdates.editorUid) {
            showToast(
              'success',
              `Saved on calendar only. ${resolvedUpdates.editorName} is not a registered Stalite Ledger editor yet.`
            );
          }
        } else {
          const next = localReels.map((r) =>
            r.reelId === reel.reelId
              ? {
                  ...r,
                  title: updates.title,
                  contentType: updates.contentType,
                  link: updates.link,
                  editorName: updates.editorName,
                  editorUid: updates.editorUid,
                  date: updates.date,
                  monthKey: updates.date.slice(0, 7),
                  stage: updates.stage,
                  updatedAtMs: Date.now(),
                }
              : r
          );
          setLocalReels(next);
          saveLocalReels(next);
          if (updates.editorName) {
            showToast(
              'success',
              'Saved in this browser only. Sign in as admin to sync entries to Stalite Ledger.'
            );
          }
        }

        const [y, m] = updates.date.split('-').map(Number);
        if (y && m) {
          setViewYear(y);
          setViewMonth(m - 1);
        }
        setSelectedDate(updates.date);
        setEditingReel(null);
      } finally {
        setBusySaving(false);
      }
    },
    [activeBrand, isCloud, isAdmin, authUser, registeredEditors, localReels, showToast]
  );

  const handleSyncUnsynced = useCallback(async () => {
    if (!activeBrand || !isCloud || !isAdmin || unsyncedEligibleReels.length === 0) return;
    setSyncingUnsynced(true);
    setNotice(null);
    let syncedCount = 0;
    try {
      for (const { reel, editor } of unsyncedEligibleReels) {
        const res = await upsertLedgerSubmissionFromCalendar({
          brandName: activeBrand.name,
          editorUid: editor.uid,
          editorName: editor.displayName,
          contentType: reel.contentType,
          title: reel.title,
          link: reel.link,
          date: reel.date,
        });
        await updateCloudReel(reel.brandId, reel.reelId, {
          contentType: reel.contentType,
          title: reel.title,
          link: reel.link,
          editorName: editor.displayName,
          editorUid: editor.uid,
          date: reel.date,
          stage: reel.stage,
          linkedSubmissionId: res.submissionId,
        });
        syncedCount += 1;
      }
      showToast(
        'success',
        `Synced ${syncedCount} ${syncedCount === 1 ? 'entry' : 'entries'} to Stalite Ledger as Pending.`
      );
    } catch (err) {
      showToast(
        'error',
        formatReadableSyncError(err, 'Could not sync all entries to Stalite Ledger.')
      );
    } finally {
      setSyncingUnsynced(false);
    }
  }, [activeBrand, isCloud, isAdmin, unsyncedEligibleReels, showToast]);

  const handleDeleteReel = useCallback(
    async (reel: CadenceReel) => {
      setBusySaving(true);
      try {
        if (isCloud && authUser) {
          let deletedFromLedger = false;
          if (isAdmin && reel.linkedSubmissionId) {
            deletedFromLedger = await deleteLedgerSubmissionSafe(reel.linkedSubmissionId);
          }
          await deleteCloudReel(reel.brandId, reel.reelId);
          showToast(
            'success',
            deletedFromLedger
              ? 'Deleted entry from calendar and Stalite Ledger.'
              : 'Deleted entry from calendar.'
          );
        } else {
          const next = localReels.filter((r) => r.reelId !== reel.reelId);
          setLocalReels(next);
          saveLocalReels(next);
        }
        setEditingReel(null);
      } finally {
        setBusySaving(false);
      }
    },
    [isCloud, isAdmin, authUser, localReels, showToast]
  );

  const handleOpenBrand = (brandId: string) => {
    setOpenMenuBrandId(null);
    setStageFilter('All');
    setActiveBrandId(brandId);
  };

  const handleShiftMonth = (delta: number) => {
    const next = shiftMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const today = getTodayStr();
    const targetMonthKey = getMonthKey(next.year, next.month);
    if (today.startsWith(targetMonthKey)) {
      setSelectedDate(today);
    } else {
      setSelectedDate(`${targetMonthKey}-01`);
    }
  };

  const handleJumpToday = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(getTodayStr());
  };

  const handleHeaderAddEntry = () => {
    setAddEntryModal({ open: true, defaultDate: getTodayStr() });
  };

  if (authReady && isCloud && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9F8] px-4 py-12 font-['DM_Sans',system-ui,sans-serif] text-[#1F2421]">
        <div className="w-full max-w-[440px] rounded-xl border border-[#E2E6E2] bg-white p-8 text-center">
          <h1 className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[20px] font-semibold tracking-[-0.015em] text-[#1F2421]">
            Admin access only
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-[#525B55]">
            Stalite Content Calendar is managed by admins. You can view your assigned video entries in Stalite Ledger.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href="/"
              className="rounded-lg bg-[#1F2421] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#313834]"
            >
              Open Stalite Ledger
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#4A534D] transition-colors duration-150 hover:bg-[#F4F6F4]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9F8] font-['DM_Sans',system-ui,sans-serif] text-[#1F2421]">
      {/* Minimal calm top header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E6E2] bg-[#F8F9F8]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center">
            {activeBrand ? (
              <button
                type="button"
                onClick={() => setActiveBrandId(null)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[14px] font-medium text-[#37403A] transition-colors duration-150 hover:bg-[#ECEFED] hover:text-[#1F2421]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Brands</span>
              </button>
            ) : (
              <span className="truncate font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[15px] font-semibold tracking-[-0.02em] text-[#1F2421] sm:text-[18px]">
                Stalite Content Calendar
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {hasAnyEntries && (
              <button
                type="button"
                onClick={() => setClearEntriesOpen(true)}
                className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[#7A5158] transition-colors duration-150 hover:bg-[#F9F1F2] hover:text-[#6B2F39] sm:text-[13px]"
              >
                Clear entries
              </button>
            )}

            {isCloud ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#525B55] transition-colors duration-150 hover:bg-[#ECEFED] hover:text-[#1F2421]"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                title="Sign in to save brands, logos, and entries in the cloud across devices and code updates"
                className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#525B55] transition-colors duration-150 hover:bg-[#ECEFED] hover:text-[#1F2421]"
              >
                Sign in
              </button>
            )}

            {activeBrand && (
              <button
                type="button"
                onClick={handleHeaderAddEntry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F2421] px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#313834]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Entry</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {notice && (
        <div className="mx-auto max-w-[1280px] px-4 pt-4 sm:px-6 lg:px-8">
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-4 rounded-lg border px-4 py-2.5 text-[13px] ${
              notice.tone === 'error'
                ? 'border-[#EBD3D7] bg-[#F9F1F2] text-[#7F3844]'
                : 'border-[#C1DEC9] bg-[#E7F4EC] text-[#1C4D32]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="shrink-0 font-medium underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeBrand ? (
          <BrandCalendarView
            brand={activeBrand}
            reels={visibleBrandReels}
            loadingReels={loadingReels}
            viewYear={viewYear}
            viewMonth={viewMonth}
            selectedDate={selectedDate}
            stageFilter={stageFilter}
            onChangeStageFilter={setStageFilter}
            onSelectDate={setSelectedDate}
            onShiftMonth={handleShiftMonth}
            onJumpToday={handleJumpToday}
            onEditBrand={() =>
              setBrandModalState({ open: true, mode: 'edit', brand: activeBrand })
            }
            onAddReelForDate={(dateStr) =>
              setAddEntryModal({ open: true, defaultDate: dateStr })
            }
            onEditReel={(reel) => setEditingReel(reel)}
            unsyncedCount={unsyncedEligibleReels.length}
            syncingToLedger={syncingUnsynced}
            onSyncUnsynced={() => void handleSyncUnsynced()}
          />
        ) : (
          <section className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
            {loadingBrands ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[112px] animate-pulse rounded-xl border border-[#E2E6E2] bg-white/70"
                  />
                ))}
              </div>
            ) : isCloud && brands.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D3D9D4] bg-white px-6 py-16 text-center">
                <h1 className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold text-[#1F2421]">
                  No brands yet
                </h1>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {savedLocalBrandsForImport.length > 0 && (
                    <button
                      type="button"
                      onClick={handleImportLocalBrands}
                      disabled={seedingCloud}
                      className="rounded-lg bg-[#1F2421] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#313834] disabled:opacity-60"
                    >
                      {seedingCloud
                        ? 'Importing…'
                        : `Import my ${savedLocalBrandsForImport.length} saved brands`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSeedCloudBrands}
                    disabled={seedingCloud}
                    className={
                      savedLocalBrandsForImport.length > 0
                        ? 'rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#37403A] transition-colors duration-150 hover:bg-[#F3F5F3] disabled:opacity-60'
                        : 'rounded-lg bg-[#1F2421] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#313834] disabled:opacity-60'
                    }
                  >
                    {seedingCloud ? 'Loading…' : 'Load my 15 brands'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBrandModalState({ open: true, mode: 'create', brand: null })
                    }
                    className="rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#37403A] transition-colors duration-150 hover:bg-[#F3F5F3]"
                  >
                    Add brand
                  </button>
                </div>
              </div>
            ) : (
              <div
                ref={menuContainerRef}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              >
                {brands.map((brand) => {
                  const palette = getCadenceTheme(brand.theme);
                  const monthCount = isCloud
                    ? (cloudMonthCounts.get(brand.brandId) ?? 0)
                    : (localMonthCounts.get(brand.brandId) ?? 0);
                  const menuOpen = openMenuBrandId === brand.brandId;

                  return (
                    <div
                      key={brand.brandId}
                      className="group relative rounded-xl border transition-transform duration-150 ease-out hover:-translate-y-0.5"
                      style={{
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenBrand(brand.brandId)}
                        className="flex h-full w-full flex-col items-start justify-between gap-4 rounded-xl p-5 pr-11 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30"
                      >
                        <BrandLogo
                          name={brand.name}
                          logoUrl={brand.logoUrl}
                          theme={brand.theme}
                          size="md"
                        />
                        <div className="min-w-0 w-full">
                          <h2 className="truncate font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[16px] font-semibold tracking-[-0.015em] text-[#1F2421]">
                            {brand.name}
                          </h2>
                          <p className="mt-1 text-[13px] text-[#525B55] tabular-nums">
                            {formatReelCountLabel(monthCount)}
                          </p>
                        </div>
                      </button>

                      {/* Subtle top-right overflow menu */}
                      <button
                        type="button"
                        aria-label={`Actions for ${brand.name}`}
                        aria-expanded={menuOpen}
                        aria-haspopup="menu"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuBrandId((prev) =>
                            prev === brand.brandId ? null : brand.brandId
                          );
                        }}
                        className={`absolute right-2.5 top-2.5 rounded-md p-1.5 text-[#525B55] transition-opacity duration-150 hover:bg-white/70 hover:text-[#1F2421] focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30 ${
                          menuOpen
                            ? 'opacity-100'
                            : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
                        }`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {menuOpen && (
                        <div
                          role="menu"
                          className="absolute right-2.5 top-10 z-20 min-w-[140px] rounded-lg border border-[#E2E6E2] bg-white py-1 shadow-sm"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuBrandId(null);
                              setBrandModalState({ open: true, mode: 'edit', brand });
                            }}
                            className="flex w-full items-center px-3.5 py-2 text-left text-[13px] font-medium text-[#1F2421] transition-colors duration-150 hover:bg-[#F3F5F3]"
                          >
                            Edit brand
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuBrandId(null);
                              setBrandToDelete(brand);
                            }}
                            className="flex w-full items-center px-3.5 py-2 text-left text-[13px] font-medium text-[#A35864] transition-colors duration-150 hover:bg-[#F9F1F2]"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Dashed Add Brand card */}
                <button
                  type="button"
                  onClick={() =>
                    setBrandModalState({ open: true, mode: 'create', brand: null })
                  }
                  className="flex min-h-[132px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#CCD3CD] bg-transparent p-5 text-[14px] font-medium text-[#525B55] transition-colors duration-150 hover:border-[#9BA59D] hover:bg-white/70 hover:text-[#1F2421] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30"
                >
                  <Plus className="h-5 w-5" />
                  <span>Add brand</span>
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {isAdmin && (
        <footer className="border-t border-[#E2E6E2] bg-[#F8F9F8]">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[12px] text-[#525B55] sm:px-6 lg:px-8">
            <span>Stalite Content Calendar</span>
            <a
              href="/"
              className="font-medium text-[#1F2421] underline underline-offset-4 transition-colors duration-150 hover:text-[#4A7859]"
            >
              Stalite Ledger
            </a>
          </div>
        </footer>
      )}

      {/* Modals */}
      <BrandModal
        open={brandModalState.open}
        mode={brandModalState.mode}
        initialBrand={brandModalState.brand}
        saving={busySaving}
        onClose={() => setBrandModalState({ open: false, mode: 'create', brand: null })}
        onSubmit={handleSaveBrand}
      />

      <DeleteBrandModal
        brand={brandToDelete}
        deleting={busySaving}
        onClose={() => setBrandToDelete(null)}
        onConfirm={handleConfirmDeleteBrand}
      />

      <AddReelModal
        open={addEntryModal.open}
        defaultDate={addEntryModal.defaultDate}
        isAdmin={isAdmin}
        registeredEditors={registeredEditors}
        manualEditors={manualEditors}
        saving={busySaving}
        onAddManualEditor={handleAddManualEditor}
        onClose={() => setAddEntryModal((prev) => ({ ...prev, open: false }))}
        onSubmit={handleAddReel}
      />

      <EditReelModal
        reel={editingReel}
        isAdmin={isAdmin}
        registeredEditors={registeredEditors}
        manualEditors={manualEditors}
        saving={busySaving}
        onAddManualEditor={handleAddManualEditor}
        onClose={() => setEditingReel(null)}
        onSave={handleSaveReelEdit}
        onDelete={handleDeleteReel}
      />

      {clearEntriesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/30 px-4 py-6 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busySaving) setClearEntriesOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-entries-title"
        >
          <div className="w-full max-w-[400px] rounded-xl border border-[#E2E6E2] bg-white p-6">
            <h2
              id="clear-entries-title"
              className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-[#1F2421]"
            >
              Remove all calendar entries?
            </h2>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[#525B55]">
              This removes all scheduled entries across every brand{isAdmin ? ' and their linked entries in Stalite Ledger' : ''}. Your brands, logos, colors, and saved editor names will remain untouched.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setClearEntriesOpen(false)}
                disabled={busySaving}
                className="rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#4A534D] transition-colors duration-150 hover:bg-[#F4F6F4] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmClearEntries()}
                disabled={busySaving}
                className="rounded-lg bg-[#A35864] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#8E4A55] disabled:opacity-60"
              >
                {busySaving ? 'Removing…' : 'Remove all entries'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CadenceApp() {
  return (
    <ErrorBoundary>
      <CadenceShell />
    </ErrorBoundary>
  );
}
