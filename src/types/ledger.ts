export type UserRole = 'editor' | 'admin';

export type VideoFormat = 'Reel' | 'Short' | 'TikTok' | 'Ad Cut' | 'Other';

export type SubmissionStatus = 'Pending' | 'Approved' | 'Changes Requested';

export type PayrollStatus = 'Unpaid' | 'Paid';

export type ExportType = 'Summary CSV' | 'Line Items CSV' | 'Marked Paid';

export const VIDEO_FORMATS: VideoFormat[] = ['Reel', 'Short', 'TikTok', 'Ad Cut', 'Other'];
export const SUBMISSION_STATUSES: SubmissionStatus[] = ['Pending', 'Approved', 'Changes Requested'];
export const PAYROLL_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'AED'] as const;

export const ADMIN_EMAILS = ['stalitemedia@gmail.com', 'owaiskhan722@gmail.com'] as const;
export const PRIMARY_ADMIN_EMAIL = 'Stalitemedia@gmail.com';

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
  format: VideoFormat;
  videoUrl: string;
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
  format: VideoFormat;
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

export interface SubmissionFilters {
  search: string;
  monthKey: string; // 'ALL' or 'YYYY-MM'
  status: 'ALL' | SubmissionStatus;
  format: 'ALL' | VideoFormat;
  editorUid: string; // 'ALL' or uid
}

export type SortKey = 'deliveredDate' | 'editorName' | 'title' | 'format' | 'durationSec' | 'status' | 'payrollStatus';
export type SortDirection = 'asc' | 'desc';
