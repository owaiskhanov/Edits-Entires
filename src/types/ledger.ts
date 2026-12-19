export type UserRole = 'editor' | 'admin';

export type SubmissionStatus = 'Pending' | 'Approved' | 'Changes Requested';

export type PayrollStatus = 'Unpaid' | 'Paid';

export type ExportType = 'Summary CSV' | 'Line Items CSV' | 'Marked Paid';

export type AdminGroupMode = 'flat' | 'editor' | 'brand';

export const SUBMISSION_STATUSES: SubmissionStatus[] = ['Pending', 'Approved', 'Changes Requested'];
export const PAYROLL_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'AED'] as const;

export const ADMIN_EMAILS = ['stalitemedia@gmail.com', 'owaiskhan722@gmail.com'] as const;
export const PRIMARY_ADMIN_EMAIL = 'Stalitemedia@gmail.com';

export interface BrandStyle {
  name: string;
  bg: string;
  text: string;
  border: string;
}

// 15 studio brands sorted alphabetically with distinct accessible pastel colors
export const BRANDS: BrandStyle[] = [
  { name: 'CPLSS', bg: '#E8F0FE', text: '#1E3A8A', border: '#C7D9FC' },
  { name: 'Dr Anju', bg: '#FCE7F3', text: '#831843', border: '#FBCFE8' },
  { name: 'Dr Urusa', bg: '#EDE9FE', text: '#4C1D95', border: '#DDD6FE' },
  { name: 'DR Viral Desai Youtube', bg: '#E0F2FE', text: '#0C4A6E', border: '#BAE6FD' },
  { name: 'Ezzi Arts', bg: '#FEF3C7', text: '#78350F', border: '#FDE68A' },
  { name: 'Golden Leaf', bg: '#FEF9C3', text: '#713F12', border: '#FEF08A' },
  { name: 'Green Leaf banquet', bg: '#DCFCE7', text: '#14532D', border: '#BBF7D0' },
  { name: 'HtheCofounder(Aryan)', bg: '#FFE4E6', text: '#881337', border: '#FECDD3' },
  { name: 'KRC', bg: '#E0E7FF', text: '#312E81', border: '#C7D2FE' },
  { name: 'NHDT/LIFT', bg: '#F3E8FF', text: '#581C87', border: '#E9D5FF' },
  { name: 'Oreilly', bg: '#FFEDD5', text: '#7C2D12', border: '#FED7AA' },
  { name: 'PKS', bg: '#CCFBF1', text: '#134E4A', border: '#99F6E4' },
  { name: 'Poppy Blue Fragrances', bg: '#DBEAFE', text: '#1E40AF', border: '#BFDBFE' },
  { name: 'Skin Vibes', bg: '#F5E6E1', text: '#5C2D23', border: '#E8CFC7' },
  { name: 'Vishal Hall', bg: '#ECFCCB', text: '#365314', border: '#D9F99D' },
].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

export const DEFAULT_BRAND_STYLE: BrandStyle = {
  name: '',
  bg: '#F1F5F9',
  text: '#334155',
  border: '#E2E8F0',
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: UserRole;
  payRatePerVideo: number;
  currency: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface VideoSubmission {
  submissionId: string;
  editorUid: string;
  editorName: string;
  title: string;
  clientOrBrand: string;
  format: string; // Stored quietly for schema compatibility; hidden in UI
  videoUrl: string; // Optional ('' allowed)
  durationSec: number;
  deliveredDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  status: SubmissionStatus;
  payrollStatus: PayrollStatus;
  paidDate: string; // '' or YYYY-MM-DD
  editorNote: string;
  adminNote: string;
  approvedByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PayrollBatch {
  batchId: string;
  monthKey: string;
  exportedByUid: string;
  exportedByEmail: string;
  exportType: ExportType;
  totalApprovedCount: number;
  totalEditors: number;
  totalAmount: number;
  currency: string;
  note: string;
  createdAtMs: number;
}

export interface SubmissionFormInput {
  title: string;
  clientOrBrand: string;
  videoUrl: string;
  durationSec: string | number;
  deliveredDate: string;
  editorNote: string;
}

export interface EditorPayrollRow {
  editorUid: string;
  editorName: string;
  email: string;
  currency: string;
  payRatePerVideo: number;
  submittedCount: number;
  pendingCount: number;
  changesCount: number;
  approvedCount: number;
  unpaidApprovedCount: number;
  paidApprovedCount: number;
  payoutDue: number;
  paidAmount: number;
  totalApprovedValue: number;
}

export interface MonthlyBreakdownRow {
  monthKey: string;
  submittedCount: number;
  pendingCount: number;
  changesCount: number;
  approvedCount: number;
  paidCount: number;
  totalDurationSec: number;
}

export interface SheetTotals {
  rowCount: number;
  pendingCount: number;
  changesCount: number;
  approvedCount: number;
  unpaidApprovedCount: number;
  paidApprovedCount: number;
  totalDurationSec: number;
}

export interface GroupedSubmissionSection {
  key: string;
  label: string;
  rows: VideoSubmission[];
  totals: SheetTotals;
  brandStyle?: BrandStyle;
}

export interface SubmissionFilters {
  search: string;
  monthKey: string; // 'ALL' or 'YYYY-MM'
  status: 'ALL' | SubmissionStatus;
  brand: string; // 'ALL' or brand name
  editorUid: string; // 'ALL' or uid
}

export type SortKey = 'deliveredDate' | 'editorName' | 'clientOrBrand' | 'title' | 'durationSec' | 'status' | 'payrollStatus';
export type SortDirection = 'asc' | 'desc';
