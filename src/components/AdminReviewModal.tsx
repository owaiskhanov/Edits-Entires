import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, X } from 'lucide-react';
import {
  SUBMISSION_STATUSES,
  type PayrollStatus,
  type SubmissionStatus,
  type VideoSubmission,
} from '../types/ledger';
import { extractDomainLabel, formatDuration, formatShortDate } from '../utils/ledger';

interface AdminReviewModalProps {
  submission: VideoSubmission | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (update: {
    status: SubmissionStatus;
    adminNote: string;
    payrollStatus: PayrollStatus;
  }) => Promise<void>;
  onDelete: (submissionId: string) => Promise<void>;
}

export function AdminReviewModal({
  submission,
  isSaving,
  onClose,
  onSave,
  onDelete,
}: AdminReviewModalProps) {
  const [status, setStatus] = useState<SubmissionStatus>('Pending');
  const [payrollStatus, setPayrollStatus] = useState<PayrollStatus>('Unpaid');
  const [adminNote, setAdminNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!submission) return;
    setStatus(submission.status);
    setPayrollStatus(submission.payrollStatus);
    setAdminNote(submission.adminNote);
    setConfirmDelete(false);
  }, [submission]);

  useEffect(() => {
    if (!submission) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submission, onClose]);

  if (!submission) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave({
      status,
      adminNote,
      payrollStatus: status === 'Approved' ? payrollStatus : 'Unpaid',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141B24]/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#CFD6E0] shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E8EE] bg-[#F8F9FB]">
          <div>
            <h2 id="review-modal-title" className="font-display text-base font-semibold text-[#141B24]">
              Review Video Submission
            </h2>
            <p className="mt-0.5 text-xs text-[#66758A]">
              {submission.editorName} · {formatShortDate(submission.deliveredDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review modal"
            className="p-1.5 text-[#66758A] hover:text-[#141B24] hover:bg-[#E4E8EE]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="border border-[#E4E8EE] bg-[#FAFBFC] p-4 space-y-2 text-sm">
            <div className="font-medium text-[#141B24]">{submission.title}</div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66758A]">
              <span>{submission.clientOrBrand || 'General'}</span>
              <span aria-hidden="true">·</span>
              <span>{submission.format}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatDuration(submission.durationSec)}</span>
              <span aria-hidden="true">·</span>
              <a
                href={submission.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1D5E4A] hover:underline font-medium"
              >
                Open {extractDomainLabel(submission.videoUrl)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            {submission.editorNote && (
              <p className="pt-2 border-t border-[#E4E8EE] text-xs text-[#4B586A]">
                <span className="font-medium text-[#141B24]">Editor note:</span> {submission.editorNote}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="review-status" className="block text-xs font-medium text-[#4B586A] mb-1.5">
                Approval Status
              </label>
              <select
                id="review-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SubmissionStatus)}
                className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
              >
                {SUBMISSION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="review-payroll" className="block text-xs font-medium text-[#4B586A] mb-1.5">
                Payroll Status
              </label>
              <select
                id="review-payroll"
                disabled={status !== 'Approved'}
                value={status === 'Approved' ? payrollStatus : 'Unpaid'}
                onChange={(e) => setPayrollStatus(e.target.value as PayrollStatus)}
                className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] disabled:bg-[#F3F5F8] disabled:text-[#66758A] focus:outline-none focus:border-[#1D5E4A]"
              >
                <option value="Unpaid">Unpaid</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="review-note" className="block text-xs font-medium text-[#4B586A] mb-1.5">
              Admin Note (visible to editor)
            </label>
            <textarea
              id="review-note"
              rows={3}
              maxLength={500}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Revision instructions or approval note"
              className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A] resize-y"
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[#E4E8EE] gap-3">
            <div>
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={async () => {
                      await onDelete(submission.submissionId);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#B42318] hover:bg-[#912018] transition-colors cursor-pointer"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-[#66758A] hover:text-[#141B24] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs text-[#B42318] hover:underline cursor-pointer"
                >
                  Delete row
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#4B586A] border border-[#CFD6E0] bg-white hover:bg-[#F3F5F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSaving ? 'Saving...' : 'Save Review'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
