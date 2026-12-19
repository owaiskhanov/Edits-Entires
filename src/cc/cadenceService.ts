import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../utils/firebaseError';
import {
  buildPresetBrands,
  generateCadenceId,
  validateBrandForm,
  validateReelTitle,
} from './cadenceUtils';
import {
  PRESET_BRANDS,
  type CadenceBrand,
  type CadenceReel,
  type CadenceThemeId,
  type ReelStage,
} from './types';

const LS_BRANDS_KEY = 'cadence_brands_v1';
const LS_REELS_KEY = 'cadence_reels_v1';
const MAX_BRANDS_LIMIT = 100;
const MAX_REELS_PER_BRAND = 500;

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
    title: typeof data.title === 'string' ? data.title : 'Untitled Reel',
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
      .filter((item): item is CadenceBrand => Boolean(item && typeof item === 'object' && 'brandId' in item))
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
    const raw = localStorage.getItem(LS_REELS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CadenceReel => Boolean(item && typeof item === 'object' && 'reelId' in item)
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

// --- Cloud Firestore Persistence (verified Google Sign-In) ---

export function subscribeCadenceBrands(
  ownerId: string,
  onChange: (brands: CadenceBrand[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'brands';
  const q = query(
    collection(db, path),
    where('ownerId', '==', ownerId),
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
  ownerId: string,
  brandId: string,
  onChange: (reels: CadenceReel[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = `brands/${brandId}/reels`;
  const q = query(
    collection(db, 'brands', brandId, 'reels'),
    where('ownerId', '==', ownerId),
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

export async function fetchBrandMonthCounts(
  ownerId: string,
  brands: CadenceBrand[],
  monthKey: string
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!ownerId || brands.length === 0) return counts;

  await Promise.all(
    brands.map(async (brand) => {
      const path = `brands/${brand.brandId}/reels`;
      try {
        const q = query(
          collection(db, 'brands', brand.brandId, 'reels'),
          where('ownerId', '==', ownerId),
          limit(MAX_REELS_PER_BRAND)
        );
        const snap = await getDocs(q);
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
        counts.set(brand.brandId, count);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    })
  );

  return counts;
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

export async function deleteCloudBrand(ownerId: string, brandId: string): Promise<void> {
  const reelsPath = `brands/${brandId}/reels`;
  try {
    // Delete nested reels first so parent ownership rule remains valid for every delete
    const snap = await getDocs(
      query(
        collection(db, 'brands', brandId, 'reels'),
        where('ownerId', '==', ownerId),
        limit(MAX_REELS_PER_BRAND)
      )
    );
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((reelDoc) => batch.delete(reelDoc.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'brands', brandId));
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

export async function createCloudReel(
  ownerId: string,
  brandId: string,
  rawTitle: string,
  dateStr: string
): Promise<string> {
  const checked = validateReelTitle(rawTitle);
  if (!checked.valid || !checked.title) {
    throw new Error(checked.error || 'Enter a name for this Reel.');
  }
  const monthKey = dateStr.slice(0, 7);
  const reelId = generateCadenceId('reel');
  const path = `brands/${brandId}/reels/${reelId}`;
  try {
    await setDoc(doc(db, 'brands', brandId, 'reels', reelId), {
      reelId,
      brandId,
      ownerId,
      title: checked.title,
      date: dateStr,
      monthKey,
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
  updates: { title: string; stage: ReelStage }
): Promise<void> {
  const checked = validateReelTitle(updates.title);
  if (!checked.valid || !checked.title) {
    throw new Error(checked.error || 'Enter a name for this Reel.');
  }
  const path = `brands/${brandId}/reels/${reelId}`;
  try {
    await updateDoc(doc(db, 'brands', brandId, 'reels', reelId), {
      title: checked.title,
      stage: updates.stage,
      updatedAt: serverTimestamp(),
    });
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
