import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  BRANDS,
  type SubmissionFormInput,
  type VideoSubmission,
} from '../types/ledger';
import { getBrandStyle, getTodayDateString, validateSubmissionInput } from '../utils/ledger';

interface SubmissionModalProps {
  open: boolean;
  editingSubmission: VideoSubmission | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (sanitized: {
    title: string;
    clientOrBrand: string;
    format: string;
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
  const selectedBrandStyle = form.clientOrBrand ? getBrandStyle(form.clientOrBrand) : null;
  const legacyBrandMissing =
    form.clientOrBrand &&
    !BRANDS.some((b) => b.name.toLowerCase() === form.clientOrBrand.toLowerCase());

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E33]/30 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submission-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#C3D4EC] shadow-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE6F4] bg-[#EAF2FC]">
          <div>
            <h2 id="submission-modal-title" className="font-display text-base font-semibold text-[#0F1E33]">
              {editingSubmission
                ? isResubmit
                  ? 'Resubmit Video for Approval'
                  : 'Edit Video Entry'
                : 'Log Video'}
            </h2>
            <p className="mt-0.5 text-xs text-[#3E536E]">
              {editingSubmission
                ? 'Saving resets status to Pending for admin review.'
                : 'Select a brand and add your video details. Link is optional.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#3E536E] hover:text-[#0F1E33] hover:bg-white/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {editingSubmission?.adminNote && (
            <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
              <span className="font-semibold">Admin feedback: </span>
              <span>{editingSubmission.adminNote}</span>
            </div>
          )}

          {submitError && (
            <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
              {submitError}
            </div>
          )}

          <div>
            <label htmlFor="vid-title" className="block text-xs font-medium text-[#3E536E] mb-1.5">
              Video Title <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="vid-title"
              type="text"
              maxLength={140}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Clinic Intro Hook Cut"
              className="w-full px-3 py-2 text-sm text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
            />
            {errors.title && <p className="mt-1 text-xs text-[#B91C1C]">{errors.title}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="vid-brand" className="block text-xs font-medium text-[#3E536E]">
                Brand <span className="text-[#B91C1C]">*</span>
              </label>
              {selectedBrandStyle && (
                <span
                  className="px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: selectedBrandStyle.bg,
                    color: selectedBrandStyle.text,
                  }}
                >
                  {selectedBrandStyle.name}
                </span>
              )}
            </div>
            <select
              id="vid-brand"
              value={form.clientOrBrand}
              onChange={(e) => setForm((f) => ({ ...f, clientOrBrand: e.target.value }))}
              className="w-full px-3 py-2 text-sm text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">Select brand...</option>
              {legacyBrandMissing && (
                <option value={form.clientOrBrand}>{form.clientOrBrand}</option>
              )}
              {BRANDS.map((brand) => (
                <option key={brand.name} value={brand.name}>
                  {brand.name}
                </option>
              ))}
            </select>
            {errors.clientOrBrand && (
              <p className="mt-1 text-xs text-[#B91C1C]">{errors.clientOrBrand}</p>
            )}
          </div>

          <div>
            <label htmlFor="vid-url" className="block text-xs font-medium text-[#3E536E] mb-1.5">
              Video Link (optional)
            </label>
            <input
              id="vid-url"
              type="url"
              maxLength={500}
              value={form.videoUrl}
              onChange={(e) => setForm((f) => ({ ...f, videoUrl: e.target.value }))}
              placeholder="https://drive.google.com/file/d/... (optional)"
              className="w-full px-3 py-2 text-sm font-mono text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
            />
            {errors.videoUrl && <p className="mt-1 text-xs text-[#B91C1C]">{errors.videoUrl}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vid-date" className="block text-xs font-medium text-[#3E536E] mb-1.5">
                Delivered Date <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="vid-date"
                type="date"
                value={form.deliveredDate}
                onChange={(e) => setForm((f) => ({ ...f, deliveredDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
              />
              {errors.deliveredDate && (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.deliveredDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="vid-duration" className="block text-xs font-medium text-[#3E536E] mb-1.5">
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
                className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB]"
              />
              {errors.durationSec && (
                <p className="mt-1 text-xs text-[#B91C1C]">{errors.durationSec}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vid-note" className="block text-xs font-medium text-[#3E536E] mb-1.5">
              Editor Note (optional)
            </label>
            <textarea
              id="vid-note"
              rows={2}
              maxLength={500}
              value={form.editorNote}
              onChange={(e) => setForm((f) => ({ ...f, editorNote: e.target.value }))}
              placeholder="Revision details, caption version, or note"
              className="w-full px-3 py-2 text-sm text-[#0F1E33] bg-white border border-[#C3D4EC] focus:outline-none focus:border-[#2563EB] resize-y"
            />
            {errors.editorNote && <p className="mt-1 text-xs text-[#B91C1C]">{errors.editorNote}</p>}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DCE6F4]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#3E536E] border border-[#C3D4EC] bg-white hover:bg-[#EAF2FC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
