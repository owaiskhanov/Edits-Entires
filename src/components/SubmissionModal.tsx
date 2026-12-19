import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  VIDEO_FORMATS,
  type SubmissionFormInput,
  type VideoFormat,
  type VideoSubmission,
} from '../types/ledger';
import { getTodayDateString, validateSubmissionInput } from '../utils/ledger';

interface SubmissionModalProps {
  open: boolean;
  editingSubmission: VideoSubmission | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (sanitized: {
    title: string;
    clientOrBrand: string;
    format: VideoFormat;
    videoUrl: string;
    durationSec: number;
    deliveredDate: string;
    monthKey: string;
    editorNote: string;
  }) => Promise<void>;
}

const EMPTY_FORM = (): SubmissionFormInput => ({
  title: '',
  clientOrBrand: '',
  format: 'Reel',
  videoUrl: '',
  durationSec: '',
  deliveredDate: getTodayDateString(),
  editorNote: '',
});

export function SubmissionModal({
  open,
  editingSubmission,
  isSubmitting,
  onClose,
  onSubmit,
}: SubmissionModalProps) {
  const [form, setForm] = useState<SubmissionFormInput>(EMPTY_FORM());
  const [errors, setErrors] = useState<Partial<Record<keyof SubmissionFormInput, string>>>({});
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSubmission) {
      setForm({
        title: editingSubmission.title,
        clientOrBrand: editingSubmission.clientOrBrand,
        format: editingSubmission.format,
        videoUrl: editingSubmission.videoUrl,
        durationSec: editingSubmission.durationSec > 0 ? String(editingSubmission.durationSec) : '',
        deliveredDate: editingSubmission.deliveredDate,
        editorNote: editingSubmission.editorNote,
      });
    } else {
      setForm(EMPTY_FORM());
    }
    setErrors({});
    setSubmitError('');
  }, [open, editingSubmission]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isResubmit = editingSubmission?.status === 'Changes Requested';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const result = validateSubmissionInput(form);
    if (!result.valid || !result.sanitized) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    try {
      await onSubmit(result.sanitized);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save video entry.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141B24]/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submission-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#CFD6E0] shadow-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E8EE] bg-[#F8F9FB]">
          <div>
            <h2 id="submission-modal-title" className="font-display text-base font-semibold text-[#141B24]">
              {editingSubmission
                ? isResubmit
                  ? 'Resubmit Video for Approval'
                  : 'Edit Video Entry'
                : 'Log Short-Form Video'}
            </h2>
            <p className="mt-0.5 text-xs text-[#66758A]">
              {editingSubmission
                ? 'Saving resets status to Pending for admin review.'
                : 'Add your completed reel or short link to queue it for counting.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#66758A] hover:text-[#141B24] hover:bg-[#E4E8EE]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {editingSubmission?.adminNote && (
            <div className="px-4 py-3 bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
              <span className="font-semibold">Admin feedback: </span>
              <span>{editingSubmission.adminNote}</span>
            </div>
          )}

          {submitError && (
            <div className="px-4 py-3 bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="vid-title" className="block text-xs font-medium text-[#4B586A] mb-1.5">
              Video Title <span className="text-[#B42318]">*</span>
            </label>
            <input
              id="vid-title"
              type="text"
              maxLength={140}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Winter Launch Hook Variation A"
              className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
            />
            {errors.title && <p className="mt-1 text-xs text-[#B42318]">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vid-client" className="block text-xs font-medium text-[#4B586A] mb-1.5">
                Client / Channel
              </label>
              <input
                id="vid-client"
                type="text"
                maxLength={80}
                value={form.clientOrBrand}
                onChange={(e) => setForm((f) => ({ ...f, clientOrBrand: e.target.value }))}
                placeholder="e.g. Nora Skincare"
                className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
              />
              {errors.clientOrBrand && <p className="mt-1 text-xs text-[#B42318]">{errors.clientOrBrand}</p>}
            </div>

            <div>
              <label htmlFor="vid-format" className="block text-xs font-medium text-[#4B586A] mb-1.5">
                Format <span className="text-[#B42318]">*</span>
              </label>
              <select
                id="vid-format"
                value={form.format}
                onChange={(e) => setForm((f) => ({ ...f, format: e.target.value as VideoFormat }))}
                className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
              >
                {VIDEO_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
              {errors.format && <p className="mt-1 text-xs text-[#B42318]">{errors.format}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="vid-url" className="block text-xs font-medium text-[#4B586A] mb-1.5">
              Video Link (Drive, Frame.io, Dropbox, IG, etc.) <span className="text-[#B42318]">*</span>
            </label>
            <input
              id="vid-url"
              type="url"
              maxLength={500}
              value={form.videoUrl}
              onChange={(e) => setForm((f) => ({ ...f, videoUrl: e.target.value }))}
              placeholder="https://drive.google.com/file/d/..."
              className="w-full px-3 py-2 text-sm font-mono text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
            />
            {errors.videoUrl && <p className="mt-1 text-xs text-[#B42318]">{errors.videoUrl}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vid-date" className="block text-xs font-medium text-[#4B586A] mb-1.5">
                Delivered Date <span className="text-[#B42318]">*</span>
              </label>
              <input
                id="vid-date"
                type="date"
                value={form.deliveredDate}
                onChange={(e) => setForm((f) => ({ ...f, deliveredDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
              />
              {errors.deliveredDate && <p className="mt-1 text-xs text-[#B42318]">{errors.deliveredDate}</p>}
            </div>

            <div>
              <label htmlFor="vid-duration" className="block text-xs font-medium text-[#4B586A] mb-1.5">
                Duration (seconds)
              </label>
              <input
                id="vid-duration"
                type="number"
                min={0}
                max={3600}
                value={form.durationSec}
                onChange={(e) => setForm((f) => ({ ...f, durationSec: e.target.value }))}
                placeholder="e.g. 42"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
              />
              {errors.durationSec && <p className="mt-1 text-xs text-[#B42318]">{errors.durationSec}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="vid-note" className="block text-xs font-medium text-[#4B586A] mb-1.5">
              Editor Note (optional)
            </label>
            <textarea
              id="vid-note"
              rows={2}
              maxLength={500}
              value={form.editorNote}
              onChange={(e) => setForm((f) => ({ ...f, editorNote: e.target.value }))}
              placeholder="Revision details, caption version, or audio note"
              className="w-full px-3 py-2 text-sm text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A] resize-y"
            />
            {errors.editorNote && <p className="mt-1 text-xs text-[#B42318]">{errors.editorNote}</p>}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4E8EE]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#4B586A] border border-[#CFD6E0] bg-white hover:bg-[#F3F5F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isSubmitting
                ? 'Saving...'
                : editingSubmission
                ? isResubmit
                  ? 'Resubmit Video'
                  : 'Save Changes'
                : 'Submit Video'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
