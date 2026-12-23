import {
  CADENCE_THEMES,
  CONTENT_TYPES,
  PRESET_BRANDS,
  type CadenceBrand,
  type CadenceReel,
  type CadenceReelFormInput,
  type CadenceTheme,
  type CadenceThemeId,
  type CalendarDayCell,
  type ContentType,
  type ReelStage,
  type ReelStageFilter,
} from './types';

export const CADENCE_LIMITS = {
  brandNameMax: 60,
  logoUrlMax: 500,
  reelTitleMax: 120,
  reelLinkMax: 500,
  editorNameMax: 80,
} as const;

const HTTP_URL_REGEX = /^https?:\/\/.+/i;
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const THEME_MAP = new Map<CadenceThemeId, CadenceTheme>(
  CADENCE_THEMES.map((t) => [t.id, t])
);

export function getCadenceTheme(themeId: string): CadenceTheme {
  return THEME_MAP.get(themeId as CadenceThemeId) ?? CADENCE_THEMES[0];
}

export function generateCadenceId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function buildPresetBrands(ownerId = 'local'): CadenceBrand[] {
  const now = Date.now();
  return PRESET_BRANDS.map((preset, idx) => ({
    brandId: `brand_preset_${String(idx + 1).padStart(2, '0')}`,
    ownerId,
    name: preset.name,
    logoUrl: '',
    theme: preset.theme,
    orderIndex: idx,
    createdAtMs: now + idx,
    updatedAtMs: now + idx,
  }));
}

export function formatReelCountLabel(count: number): string {
  const safe = Math.max(0, Math.floor(count));
  return safe === 1 ? '1 reel this month' : `${safe} reels this month`;
}

export function toDateStr(year: number, monthZeroBased: number, day: number): string {
  const y = String(year);
  const m = String(monthZeroBased + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayStr(): string {
  const now = new Date();
  return toDateStr(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getMonthKey(year: number, monthZeroBased: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}`;
}

export function formatMonthHeading(year: number, monthZeroBased: number): string {
  const dt = new Date(year, monthZeroBased, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatReadableDate(dateStr: string): string {
  if (!DATE_REGEX.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
  });
}

export function shiftMonth(
  year: number,
  monthZeroBased: number,
  delta: number
): { year: number; month: number } {
  const dt = new Date(year, monthZeroBased + delta, 1);
  return { year: dt.getFullYear(), month: dt.getMonth() };
}

// Always returns a clean 7-column grid (35 or 42 cells starting on Sunday)
export function buildCalendarMonthGrid(
  year: number,
  monthZeroBased: number,
  todayStr = getTodayStr()
): CalendarDayCell[] {
  const firstDayOfWeek = new Date(year, monthZeroBased, 1).getDay();
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthZeroBased, 0).getDate();
  const totalSlots = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const dayOffset = i - firstDayOfWeek + 1;
    if (dayOffset <= 0) {
      const prev = shiftMonth(year, monthZeroBased, -1);
      const dayNumber = prevMonthDays + dayOffset;
      const dateStr = toDateStr(prev.year, prev.month, dayNumber);
      cells.push({
        dateStr,
        dayNumber,
        inCurrentMonth: false,
        isToday: dateStr === todayStr,
      });
    } else if (dayOffset > daysInMonth) {
      const next = shiftMonth(year, monthZeroBased, 1);
      const dayNumber = dayOffset - daysInMonth;
      const dateStr = toDateStr(next.year, next.month, dayNumber);
      cells.push({
        dateStr,
        dayNumber,
        inCurrentMonth: false,
        isToday: dateStr === todayStr,
      });
    } else {
      const dateStr = toDateStr(year, monthZeroBased, dayOffset);
      cells.push({
        dateStr,
        dayNumber: dayOffset,
        inCurrentMonth: true,
        isToday: dateStr === todayStr,
      });
    }
  }
  return cells;
}

export function isValidLogoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed === '') return true;
  if (trimmed.length > CADENCE_LIMITS.logoUrlMax) return false;
  if (!HTTP_URL_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateBrandForm(input: {
  name: string;
  logoUrl: string;
  theme: CadenceThemeId;
}): {
  valid: boolean;
  errors: { name?: string; logoUrl?: string };
  sanitized?: { name: string; logoUrl: string; theme: CadenceThemeId };
} {
  const errors: { name?: string; logoUrl?: string } = {};
  const name = input.name.trim();
  const logoUrl = input.logoUrl.trim();

  if (!name) {
    errors.name = 'Brand name is required.';
  } else if (name.length > CADENCE_LIMITS.brandNameMax) {
    errors.name = `Keep brand name under ${CADENCE_LIMITS.brandNameMax} characters.`;
  }

  if (logoUrl && !isValidLogoUrl(logoUrl)) {
    errors.logoUrl = 'Enter a valid http:// or https:// image URL (max 500 chars).';
  }

  const theme = THEME_MAP.has(input.theme) ? input.theme : 'sage';

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, errors: {}, sanitized: { name, logoUrl, theme } };
}

export function normalizeContentType(raw: unknown): ContentType {
  if (typeof raw === 'string' && (CONTENT_TYPES as readonly string[]).includes(raw)) {
    return raw as ContentType;
  }
  return 'Reel';
}

export function isValidEntryLink(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed === '') return true;
  if (trimmed.length > CADENCE_LIMITS.reelLinkMax) return false;
  if (!HTTP_URL_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export type MediaEmbedProvider = 'instagram' | 'youtube' | 'gdrive' | 'video' | 'link';

export interface MediaEmbedInfo {
  provider: MediaEmbedProvider;
  label: string;
  originalUrl: string;
  embedUrl: string | null;
  aspect: 'portrait' | 'landscape' | 'card';
}

const SAFE_MEDIA_ID_REGEX = /^[A-Za-z0-9_-]{4,80}$/;
const DIRECT_VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;

export function parseMediaEmbed(rawUrl: string): MediaEmbedInfo | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isValidEntryLink(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathParts = parsed.pathname.split('/').filter(Boolean);

  // Instagram: /reel/CODE, /reels/CODE, /p/CODE, /tv/CODE, or /:username/(reel|p|tv)/CODE
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    const validKinds = new Set(['reel', 'reels', 'p', 'tv']);
    let kind = '';
    let code = '';
    if (pathParts.length >= 2 && validKinds.has(pathParts[0].toLowerCase())) {
      kind = pathParts[0].toLowerCase();
      code = pathParts[1];
    } else if (pathParts.length >= 3 && validKinds.has(pathParts[1].toLowerCase())) {
      kind = pathParts[1].toLowerCase();
      code = pathParts[2];
    }
    if (kind && SAFE_MEDIA_ID_REGEX.test(code)) {
      const normalizedKind = kind === 'reels' ? 'reel' : kind;
      return {
        provider: 'instagram',
        label: normalizedKind === 'p' ? 'Instagram Post' : 'Instagram Reel',
        originalUrl: parsed.toString(),
        embedUrl: `https://www.instagram.com/${normalizedKind}/${code}/embed/`,
        aspect: 'portrait',
      };
    }
    return {
      provider: 'link',
      label: 'Instagram Link',
      originalUrl: parsed.toString(),
      embedUrl: null,
      aspect: 'card',
    };
  }

  // YouTube & YouTube Shorts
  if (host === 'youtu.be' && pathParts[0] && SAFE_MEDIA_ID_REGEX.test(pathParts[0])) {
    return {
      provider: 'youtube',
      label: 'YouTube',
      originalUrl: parsed.toString(),
      embedUrl: `https://www.youtube.com/embed/${pathParts[0]}`,
      aspect: 'landscape',
    };
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host.endsWith('.youtube.com')) {
    let ytId = '';
    let isShort = false;
    if (pathParts[0] === 'shorts' && pathParts[1]) {
      ytId = pathParts[1];
      isShort = true;
    } else if (pathParts[0] === 'embed' && pathParts[1]) {
      ytId = pathParts[1];
    } else {
      ytId = parsed.searchParams.get('v') ?? '';
    }
    if (SAFE_MEDIA_ID_REGEX.test(ytId)) {
      return {
        provider: 'youtube',
        label: isShort ? 'YouTube Short' : 'YouTube',
        originalUrl: parsed.toString(),
        embedUrl: `https://www.youtube.com/embed/${ytId}`,
        aspect: isShort ? 'portrait' : 'landscape',
      };
    }
  }

  // Google Drive video preview
  if (host === 'drive.google.com') {
    const fileIdx = pathParts.indexOf('d');
    const fileId = fileIdx >= 0 ? pathParts[fileIdx + 1] ?? '' : '';
    if (fileId && SAFE_MEDIA_ID_REGEX.test(fileId)) {
      return {
        provider: 'gdrive',
        label: 'Google Drive',
        originalUrl: parsed.toString(),
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        aspect: 'landscape',
      };
    }
  }

  // Direct video file URL
  if (DIRECT_VIDEO_EXT_REGEX.test(parsed.pathname)) {
    return {
      provider: 'video',
      label: 'Video',
      originalUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      aspect: 'landscape',
    };
  }

  return {
    provider: 'link',
    label: host || 'External Link',
    originalUrl: parsed.toString(),
    embedUrl: null,
    aspect: 'card',
  };
}

export function validateReelTitle(rawTitle: string): {
  valid: boolean;
  error?: string;
  title?: string;
} {
  const title = rawTitle.trim();
  if (!title) {
    return { valid: false, error: 'Enter a title.' };
  }
  if (title.length > CADENCE_LIMITS.reelTitleMax) {
    return {
      valid: false,
      error: `Keep the title under ${CADENCE_LIMITS.reelTitleMax} characters.`,
    };
  }
  return { valid: true, title };
}

export function validateReelForm(input: CadenceReelFormInput): {
  valid: boolean;
  errors: { title?: string; link?: string; date?: string; editorName?: string };
  sanitized?: {
    contentType: ContentType;
    title: string;
    link: string;
    editorName: string;
    editorUid: string;
    date: string;
    monthKey: string;
  };
} {
  const errors: { title?: string; link?: string; date?: string; editorName?: string } = {};
  const contentType = normalizeContentType(input.contentType);
  const titleCheck = validateReelTitle(input.title);
  if (!titleCheck.valid) errors.title = titleCheck.error;

  const link = input.link.trim();
  if (link && !isValidEntryLink(link)) {
    errors.link = 'Enter a valid http:// or https:// link (max 500 chars).';
  }

  const editorName = input.editorName.trim();
  if (editorName.length > CADENCE_LIMITS.editorNameMax) {
    errors.editorName = `Keep editor name under ${CADENCE_LIMITS.editorNameMax} characters.`;
  }

  const editorUid = input.editorUid.trim();

  const date = input.date.trim();
  if (!DATE_REGEX.test(date)) {
    errors.date = 'Choose a valid date.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      contentType,
      title: titleCheck.title!,
      link,
      editorName,
      editorUid,
      date,
      monthKey: date.slice(0, 7),
    },
  };
}

export function shouldSyncEntryToLedger(params: {
  isAdmin: boolean;
  link: string;
  editorUid: string;
  existingLinkedSubmissionId?: string;
}): 'create' | 'update' | 'none' {
  if (!params.isAdmin) return 'none';
  const hasExisting = Boolean(params.existingLinkedSubmissionId?.trim());
  const trimmedLink = params.link.trim();
  const validLinkOrBlank = trimmedLink === '' || isValidEntryLink(trimmedLink);
  const hasRegisteredEditor = Boolean(params.editorUid.trim());

  if (hasExisting) {
    return 'update';
  }
  if (hasRegisteredEditor && validLinkOrBlank) {
    return 'create';
  }
  return 'none';
}

export function findMatchingRegisteredEditor<
  T extends { uid: string; displayName: string; email: string }
>(rawNameOrEmail: string, registeredEditors: readonly T[]): T | null {
  const needle = rawNameOrEmail.trim().toLowerCase();
  if (!needle) return null;
  const exact = registeredEditors.find(
    (e) =>
      e.displayName.trim().toLowerCase() === needle ||
      e.email.trim().toLowerCase() === needle
  );
  if (exact) return exact;
  return null;
}

export function formatReadableSyncError(err: unknown, fallback = 'Could not save entry.'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return fallback;
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Permission denied while syncing to Ledger. Make sure you are signed in as an admin and the selected editor has signed into Stalite Ledger at least once.';
  }
  if (raw.includes('not-found')) {
    return 'Linked Ledger entry was missing. Save again to recreate it.';
  }
  if (raw.includes('offline') || raw.includes('unavailable')) {
    return 'Network unavailable. Check your connection and try again.';
  }
  // Avoid dumping serialized JSON diagnostics into the UI modal
  if (raw.trim().startsWith('{') && raw.includes('"authInfo"')) {
    return fallback;
  }
  return raw;
}

export function buildLedgerSyncPayload(params: {
  brandName: string;
  contentType: ContentType;
  title: string;
  link: string;
  date: string;
}): {
  title: string;
  clientOrBrand: string;
  format: ContentType;
  videoUrl: string;
  deliveredDate: string;
  monthKey: string;
} {
  const safeBrand = params.brandName.trim().slice(0, 80) || 'Brand';
  const safeTitle =
    params.title.trim().length >= 2
      ? params.title.trim().slice(0, 140)
      : `${params.title.trim()} ${params.contentType}`.slice(0, 140);
  const cleanedLink = params.link.trim();
  const safeVideoUrl =
    cleanedLink && isValidEntryLink(cleanedLink)
      ? cleanedLink.slice(0, CADENCE_LIMITS.reelLinkMax)
      : '';
  return {
    title: safeTitle,
    clientOrBrand: safeBrand,
    format: normalizeContentType(params.contentType),
    videoUrl: safeVideoUrl,
    deliveredDate: params.date,
    monthKey: params.date.slice(0, 7),
  };
}

export function mergeEditorOptions(...lists: Array<readonly string[]>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const cleaned = raw.trim().slice(0, CADENCE_LIMITS.editorNameMax);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

export function computeStageCounts(reels: CadenceReel[]): Record<ReelStageFilter, number> {
  const counts: Record<ReelStageFilter, number> = {
    All: reels.length,
    Planned: 0,
    Filmed: 0,
    Posted: 0,
  };
  for (const reel of reels) {
    if (reel.stage === 'Planned') counts.Planned += 1;
    else if (reel.stage === 'Filmed') counts.Filmed += 1;
    else if (reel.stage === 'Posted') counts.Posted += 1;
  }
  return counts;
}

export function filterReelsByStage(
  reels: CadenceReel[],
  filter: ReelStageFilter
): CadenceReel[] {
  if (filter === 'All') return reels;
  return reels.filter((r) => r.stage === filter);
}

export function groupReelsByDate(reels: CadenceReel[]): Map<string, CadenceReel[]> {
  const map = new Map<string, CadenceReel[]>();
  const sorted = [...reels].sort((a, b) => a.createdAtMs - b.createdAtMs);
  for (const reel of sorted) {
    const existing = map.get(reel.date);
    if (existing) existing.push(reel);
    else map.set(reel.date, [reel]);
  }
  return map;
}

export function countBrandReelsForMonth(
  reels: CadenceReel[],
  monthKey: string
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reel of reels) {
    if (reel.monthKey === monthKey) {
      counts.set(reel.brandId, (counts.get(reel.brandId) ?? 0) + 1);
    }
  }
  return counts;
}

export function isCadencePath(pathname: string): boolean {
  const clean = pathname.toLowerCase().replace(/\/+$/, '');
  return clean === '/cc' || clean.startsWith('/cc/');
}

export function hasCustomLocalBrands(brands: CadenceBrand[]): boolean {
  if (brands.length !== PRESET_BRANDS.length) return brands.length > 0;
  return brands.some((brand, idx) => {
    const preset = PRESET_BRANDS[idx];
    if (!preset) return true;
    return (
      Boolean(brand.logoUrl && brand.logoUrl.trim().length > 0) ||
      brand.name !== preset.name ||
      brand.theme !== preset.theme
    );
  });
}

export function buildBrandMatchKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildReelDedupeKey(brandName: string, date: string, title: string): string {
  return [
    buildBrandMatchKey(brandName),
    date.trim(),
    title.trim().toLowerCase().replace(/\s+/g, ' '),
  ].join('|');
}

export function formatAuthSignInError(err: unknown): string | null {
  const code = (err as { code?: string } | null)?.code ?? '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
    return null;
  }
  if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
    return null;
  }
  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Allow pop-ups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    return 'This domain is not authorized for Google Sign-In yet. Add it under Firebase Console, Authentication, Settings, Authorized domains.';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'Network error while signing in. Check your connection and try again.';
  }
  return 'Sign-in was interrupted. Please try again.';
}
