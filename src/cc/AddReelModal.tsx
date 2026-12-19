import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { CADENCE_LIMITS, formatReadableDate, validateReelTitle } from './cadenceUtils';

interface AddReelModalProps {
  dateStr: string | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (title: string, dateStr: string) => Promise<void> | void;
}

export function AddReelModal({
  dateStr,
  saving = false,
  onClose,
  onSubmit,
}: AddReelModalProps) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dateStr) return;
    setTitle('');
    setError(null);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [dateStr]);

  useEffect(() => {
    if (!dateStr) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dateStr, saving, onClose]);

  if (!dateStr) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const check = validateReelTitle(title);
    if (!check.valid || !check.title) {
      setError(check.error ?? 'Enter a name for this Reel.');
      inputRef.current?.focus();
      return;
    }
    setError(null);
    try {
      await onSubmit(check.title, dateStr!);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save Reel.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/30 px-4 py-6 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cadence-add-reel-title"
    >
      <div className="w-full max-w-[420px] rounded-xl border border-[#E2E6E2] bg-white p-6">
        <div className="flex items-start justify-between gap-4 pb-4">
          <div>
            <p className="text-[12px] font-medium text-[#646E67] tabular-nums">
              {formatReadableDate(dateStr)}
            </p>
            <h2
              id="cadence-add-reel-title"
              className="mt-0.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-[#1F2421]"
            >
              Add Reel
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-[#5D6660] transition-colors duration-150 hover:bg-[#F3F5F3] hover:text-[#1F2421] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <label
            htmlFor="cadence-reel-name"
            className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
          >
            Name of Reel
          </label>
          <input
            ref={inputRef}
            id="cadence-reel-name"
            type="text"
            value={title}
            maxLength={CADENCE_LIMITS.reelTitleMax}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Morning skincare routine hook"
            className="w-full rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2.5 text-[14px] text-[#1F2421] placeholder:text-[#8E9690] focus:border-[#4A7859] focus:outline-none"
          />
          {error && (
            <p className="mt-1.5 text-[12px] text-[#A35864]" role="alert">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#4A534D] transition-colors duration-150 hover:bg-[#F4F6F4] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1F2421] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#313834] disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Reel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
