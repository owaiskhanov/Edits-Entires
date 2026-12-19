import {
  ADMIN_EMAILS,
  BRANDS,
  DEFAULT_BRAND_STYLE,
  type BrandStyle,
  type EditorPayrollRow,
  type GroupedSubmissionSection,
  type MonthlyBreakdownRow,
  type SheetTotals,
  type SortDirection,
  type SortKey,
  type SubmissionFilters,
  type SubmissionFormInput,
  type UserProfile,
  type VideoSubmission,
} from '../types/ledger';

// Blueprint-synced limits
export const FIELD_LIMITS = {
  displayNameMax: 80,
  titleMin: 2,
  titleMax: 140,
  clientMax: 80,
  urlMax: 500,
  durationMin: 0,
  durationMax: 3600,
  noteMax: 500,
  batchNoteMax: 240,
  payRateMax: 100000,
} as const;

export const URL_PATTERN = /^https?:\/\/.+/i;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const MONTH_PATTERN = /^[0-9]{4}-[0-9]{2}$/;
export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

const BRAND_MAP = new Map<string, BrandStyle>(
  BRANDS.map((b) => [b.name.toLowerCase(), b])
);

export function getBrandStyle(brandName: string): BrandStyle {
  const key = brandName.trim().toLowerCase();
  return BRAND_MAP.get(key) ?? { ...DEFAULT_BRAND_STYLE, name: brandName || 'Unassigned' };
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function deriveMonthKey(deliveredDate: string): string {
  const trimmed = deliveredDate.trim();
  if (!DATE_PATTERN.test(trimmed)) return '';
  return trimmed.slice(0, 7);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayDateString().slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'ALL') return 'All Months';
  if (!MONTH_PATTERN.test(monthKey)) return monthKey;
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  const names = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${names[monthIdx] ?? monthStr} ${yearStr}`;
}

export function formatShortDate(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[(m ?? 1) - 1]} ${String(d).padStart(2, '0')}, ${y}`;
}

export function formatDuration(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  if (safe === 0) return '-';
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatTotalDuration(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  if (safe === 0) return '0m';
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const safeCode = /^[A-Z]{3}$/.test(currency) ? currency : 'USD';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${safeCode} ${safeAmount.toFixed(2)}`;
  }
}

export function extractDomainLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, '');
    if (host.includes('drive.google')) return 'Google Drive';
    if (host.includes('frame.io')) return 'Frame.io';
    if (host.includes('dropbox')) return 'Dropbox';
    if (host.includes('youtube') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('tiktok')) return 'TikTok';
    if (host.includes('vimeo')) return 'Vimeo';
    if (host.includes('loom')) return 'Loom';
    return host;
  } catch {
    return 'Link';
  }
}

export function generateSafeId(prefix = 'sub'): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof SubmissionFormInput, string>>;
  sanitized?: {
    title: string;
    clientOrBrand: string;
    format: string;
    videoUrl: string;
    durationSec: number;
    deliveredDate: string;
    monthKey: string;
    editorNote: string;
  };
}

export function validateSubmissionInput(input: SubmissionFormInput): ValidationResult {
  const errors: Partial<Record<keyof SubmissionFormInput, string>> = {};

  const title = input.title.trim();
  if (title.length < FIELD_LIMITS.titleMin) {
    errors.title = `Enter a title of at least ${FIELD_LIMITS.titleMin} characters.`;
  } else if (title.length > FIELD_LIMITS.titleMax) {
    errors.title = `Keep title under ${FIELD_LIMITS.titleMax} characters.`;
  }

  const clientOrBrand = input.clientOrBrand.trim();
  if (!clientOrBrand) {
    errors.clientOrBrand = 'Select a brand.';
  } else if (clientOrBrand.length > FIELD_LIMITS.clientMax) {
    errors.clientOrBrand = `Keep brand name under ${FIELD_LIMITS.clientMax} characters.`;
  }

  // Video URL is now optional; if provided, must be http:// or https://
  const videoUrl = input.videoUrl.trim();
  if (videoUrl !== '') {
    if (videoUrl.length > FIELD_LIMITS.urlMax) {
      errors.videoUrl = `Keep URL under ${FIELD_LIMITS.urlMax} characters.`;
    } else if (!URL_PATTERN.test(videoUrl)) {
      errors.videoUrl = 'Enter a valid http:// or https:// link, or leave blank.';
    } else {
      try {
        const parsed = new URL(videoUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.videoUrl = 'Only http:// and https:// links are allowed.';
        }
      } catch {
        errors.videoUrl = 'Enter a valid link URL, or leave blank.';
      }
    }
  }

  let durationSec = 0;
  const rawDur = String(input.durationSec ?? '').trim();
  if (rawDur !== '') {
    const parsedDur = Number(rawDur);
    if (!Number.isFinite(parsedDur) || parsedDur < FIELD_LIMITS.durationMin || parsedDur > FIELD_LIMITS.durationMax) {
      errors.durationSec = 'Duration must be between 0 and 3600 seconds.';
    } else {
      durationSec = Math.round(parsedDur);
    }
  }

  const deliveredDate = input.deliveredDate.trim();
  if (!DATE_PATTERN.test(deliveredDate)) {
    errors.deliveredDate = 'Use date format YYYY-MM-DD.';
  }

  const editorNote = input.editorNote.trim();
  if (editorNote.length > FIELD_LIMITS.noteMax) {
    errors.editorNote = `Keep notes under ${FIELD_LIMITS.noteMax} characters.`;
  }

  const valid = Object.keys(errors).length === 0;
  if (!valid) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      title,
      clientOrBrand,
      format: 'Video',
      videoUrl,
      durationSec,
      deliveredDate,
      monthKey: deriveMonthKey(deliveredDate),
      editorNote,
    },
  };
}

export function sanitizeRate(raw: string | number): number | null {
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num < 0 || num > FIELD_LIMITS.payRateMax) return null;
  return Math.round(num * 100) / 100;
}

export function canEditorEditSubmission(submission: VideoSubmission, uid: string): boolean {
  return submission.editorUid === uid && submission.status !== 'Approved';
}

export function canEditorDeleteSubmission(submission: VideoSubmission, uid: string): boolean {
  return submission.editorUid === uid && submission.status === 'Pending';
}

export function collectAvailableMonths(submissions: VideoSubmission[]): string[] {
  const set = new Set<string>();
  set.add(getCurrentMonthKey());
  for (const sub of submissions) {
    if (MONTH_PATTERN.test(sub.monthKey)) {
      set.add(sub.monthKey);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function collectAvailableBrands(submissions: VideoSubmission[]): string[] {
  const map = new Map<string, string>();
  for (const brand of BRANDS) {
    map.set(brand.name.toLowerCase(), brand.name);
  }
  for (const sub of submissions) {
    const trimmed = sub.clientOrBrand.trim();
    if (trimmed && !map.has(trimmed.toLowerCase())) {
      map.set(trimmed.toLowerCase(), trimmed);
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
}

export function filterSubmissions(
  submissions: VideoSubmission[],
  filters: SubmissionFilters
): VideoSubmission[] {
  const needle = filters.search.trim().toLowerCase();
  const brandNeedle = filters.brand.trim().toLowerCase();
  return submissions.filter((row) => {
    if (filters.monthKey !== 'ALL' && row.monthKey !== filters.monthKey) return false;
    if (filters.status !== 'ALL' && row.status !== filters.status) return false;
    if (filters.brand !== 'ALL' && row.clientOrBrand.trim().toLowerCase() !== brandNeedle) return false;
    if (filters.editorUid !== 'ALL' && row.editorUid !== filters.editorUid) return false;
    if (needle) {
      const hay = `${row.title} ${row.editorName} ${row.clientOrBrand} ${row.editorNote} ${row.adminNote}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

export function sortSubmissions(
  submissions: VideoSubmission[],
  sortKey: SortKey,
  direction: SortDirection
): VideoSubmission[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...submissions].sort((a, b) => {
    let cmp = 0;
    if (sortKey === 'durationSec') {
      cmp = a.durationSec - b.durationSec;
    } else {
      cmp = String(a[sortKey]).localeCompare(String(b[sortKey]), undefined, { sensitivity: 'base' });
    }
    if (cmp === 0) {
      cmp = a.createdAtMs - b.createdAtMs;
    }
    return cmp * factor;
  });
}

export function computeSheetTotals(submissions: VideoSubmission[]): SheetTotals {
  let pendingCount = 0;
  let changesCount = 0;
  let approvedCount = 0;
  let unpaidApprovedCount = 0;
  let paidApprovedCount = 0;
  let totalDurationSec = 0;

  for (const row of submissions) {
    totalDurationSec += row.durationSec || 0;
    if (row.status === 'Pending') {
      pendingCount += 1;
    } else if (row.status === 'Changes Requested') {
      changesCount += 1;
    } else if (row.status === 'Approved') {
      approvedCount += 1;
      if (row.payrollStatus === 'Paid') {
        paidApprovedCount += 1;
      } else {
        unpaidApprovedCount += 1;
      }
    }
  }

  return {
    rowCount: submissions.length,
    pendingCount,
    changesCount,
    approvedCount,
    unpaidApprovedCount,
    paidApprovedCount,
    totalDurationSec,
  };
}

export function groupSubmissionsByEditor(
  submissions: VideoSubmission[]
): GroupedSubmissionSection[] {
  const map = new Map<string, { label: string; rows: VideoSubmission[] }>();
  for (const row of submissions) {
    const key = row.editorUid || row.editorName || 'unknown';
    const existing = map.get(key);
    if (existing) {
      existing.rows.push(row);
    } else {
      map.set(key, { label: row.editorName || 'Editor', rows: [row] });
    }
  }
  return Array.from(map.entries())
    .map(([key, value]) => ({
      key,
      label: value.label,
      rows: value.rows,
      totals: computeSheetTotals(value.rows),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

export function groupSubmissionsByBrand(
  submissions: VideoSubmission[]
): GroupedSubmissionSection[] {
  const map = new Map<string, { label: string; rows: VideoSubmission[] }>();
  for (const row of submissions) {
    const label = row.clientOrBrand.trim() || 'Unassigned';
    const key = label.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.rows.push(row);
    } else {
      map.set(key, { label, rows: [row] });
    }
  }
  return Array.from(map.entries())
    .map(([key, value]) => ({
      key,
      label: value.label,
      rows: value.rows,
      totals: computeSheetTotals(value.rows),
      brandStyle: getBrandStyle(value.label),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}

export function computeEditorPayrollRows(
  submissions: VideoSubmission[],
  users: UserProfile[],
  monthKey: string
): EditorPayrollRow[] {
  const userMap = new Map<string, UserProfile>();
  for (const user of users) {
    userMap.set(user.uid, user);
  }

  const scoped = monthKey === 'ALL'
    ? submissions
    : submissions.filter((row) => row.monthKey === monthKey);

  const grouped = new Map<string, EditorPayrollRow>();

  const ensureRow = (uid: string, fallbackName: string): EditorPayrollRow => {
    const existing = grouped.get(uid);
    if (existing) return existing;
    const profile = userMap.get(uid);
    const created: EditorPayrollRow = {
      editorUid: uid,
      editorName: profile?.displayName ?? fallbackName,
      email: profile?.email ?? '',
      currency: profile?.currency ?? 'USD',
      payRatePerVideo: profile?.payRatePerVideo ?? 0,
      submittedCount: 0,
      pendingCount: 0,
      changesCount: 0,
      approvedCount: 0,
      unpaidApprovedCount: 0,
      paidApprovedCount: 0,
      payoutDue: 0,
      paidAmount: 0,
      totalApprovedValue: 0,
    };
    grouped.set(uid, created);
    return created;
  };

  for (const user of users) {
    if (user.role === 'editor' && !isAdminEmail(user.email)) {
      ensureRow(user.uid, user.displayName);
    }
  }

  for (const sub of scoped) {
    const row = ensureRow(sub.editorUid, sub.editorName);
    row.submittedCount += 1;
    if (sub.status === 'Pending') {
      row.pendingCount += 1;
    } else if (sub.status === 'Changes Requested') {
      row.changesCount += 1;
    } else if (sub.status === 'Approved') {
      row.approvedCount += 1;
      if (sub.payrollStatus === 'Paid') {
        row.paidApprovedCount += 1;
      } else {
        row.unpaidApprovedCount += 1;
      }
    }
  }

  const result = Array.from(grouped.values()).map((row) => {
    const rate = Number.isFinite(row.payRatePerVideo) ? row.payRatePerVideo : 0;
    const payoutDue = Math.round(row.unpaidApprovedCount * rate * 100) / 100;
    const paidAmount = Math.round(row.paidApprovedCount * rate * 100) / 100;
    const totalApprovedValue = Math.round(row.approvedCount * rate * 100) / 100;
    return {
      ...row,
      payoutDue,
      paidAmount,
      totalApprovedValue,
    };
  });

  return result.sort((a, b) => {
    if (b.approvedCount !== a.approvedCount) return b.approvedCount - a.approvedCount;
    if (b.submittedCount !== a.submittedCount) return b.submittedCount - a.submittedCount;
    return a.editorName.localeCompare(b.editorName);
  });
}

export function computeMonthlyEditorBreakdown(submissions: VideoSubmission[]): MonthlyBreakdownRow[] {
  const map = new Map<string, MonthlyBreakdownRow>();
  for (const sub of submissions) {
    const key = sub.monthKey || deriveMonthKey(sub.deliveredDate) || 'Unknown';
    let entry = map.get(key);
    if (!entry) {
      entry = {
        monthKey: key,
        submittedCount: 0,
        pendingCount: 0,
        changesCount: 0,
        approvedCount: 0,
        paidCount: 0,
        totalDurationSec: 0,
      };
      map.set(key, entry);
    }
    entry.submittedCount += 1;
    entry.totalDurationSec += sub.durationSec || 0;
    if (sub.status === 'Pending') entry.pendingCount += 1;
    else if (sub.status === 'Changes Requested') entry.changesCount += 1;
    else if (sub.status === 'Approved') {
      entry.approvedCount += 1;
      if (sub.payrollStatus === 'Paid') entry.paidCount += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

// RFC 4180 CSV escaping with spreadsheet formula-injection protection
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function buildPayrollSummaryCsv(rows: EditorPayrollRow[], monthKey: string): string {
  const headers = [
    'Period',
    'Editor Name',
    'Editor Email',
    'Submitted Videos',
    'Pending',
    'Changes Requested',
    'Approved Videos',
    'Unpaid Approved',
    'Paid Approved',
    'Rate Per Video',
    'Currency',
    'Unpaid Payout Due',
    'Already Paid',
    'Total Approved Value',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        monthKey === 'ALL' ? 'All Months' : monthKey,
        row.editorName,
        row.email,
        row.submittedCount,
        row.pendingCount,
        row.changesCount,
        row.approvedCount,
        row.unpaidApprovedCount,
        row.paidApprovedCount,
        row.payRatePerVideo.toFixed(2),
        row.currency,
        row.payoutDue.toFixed(2),
        row.paidAmount.toFixed(2),
        row.totalApprovedValue.toFixed(2),
      ].map(escapeCsvCell).join(',')
    );
  }
  return lines.join('\r\n');
}

export function buildLineItemsCsv(
  submissions: VideoSubmission[],
  users: UserProfile[],
  monthKey: string
): string {
  const userMap = new Map<string, UserProfile>();
  for (const user of users) {
    userMap.set(user.uid, user);
  }

  const headers = [
    'Period',
    'Delivered Date',
    'Editor Name',
    'Editor Email',
    'Brand',
    'Video Title',
    'Duration (sec)',
    'Approval Status',
    'Payroll Status',
    'Paid Date',
    'Rate Per Video',
    'Currency',
    'Video URL',
    'Editor Note',
    'Admin Note',
  ];

  const sorted = sortSubmissions(submissions, 'deliveredDate', 'asc');
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const sub of sorted) {
    const profile = userMap.get(sub.editorUid);
    lines.push(
      [
        monthKey === 'ALL' ? sub.monthKey : monthKey,
        sub.deliveredDate,
        sub.editorName,
        profile?.email ?? '',
        sub.clientOrBrand,
        sub.title,
        sub.durationSec,
        sub.status,
        sub.payrollStatus,
        sub.paidDate,
        (profile?.payRatePerVideo ?? 0).toFixed(2),
        profile?.currency ?? 'USD',
        sub.videoUrl,
        sub.editorNote,
        sub.adminNote,
      ].map(escapeCsvCell).join(',')
    );
  }
  return lines.join('\r\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
