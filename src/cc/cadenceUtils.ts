import {
  CADENCE_THEMES,
  PRESET_BRANDS,
  type CadenceBrand,
  type CadenceReel,
  type CadenceTheme,
  type CadenceThemeId,
  type CalendarDayCell,
  type ReelStage,
  type ReelStageFilter,
} from './types';

export const CADENCE_LIMITS = {
  brandNameMax: 60,
  logoUrlMax: 500,
  reelTitleMax: 120,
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

export function validateReelTitle(rawTitle: string): {
  valid: boolean;
  error?: string;
  title?: string;
} {
  const title = rawTitle.trim();
  if (!title) {
    return { valid: false, error: 'Enter a name for this Reel.' };
  }
  if (title.length > CADENCE_LIMITS.reelTitleMax) {
    return {
      valid: false,
      error: `Keep the name under ${CADENCE_LIMITS.reelTitleMax} characters.`,
    };
  }
  return { valid: true, title };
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
