import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { CADENCE_LIMITS, formatReadableDate, validateReelTitle } from './cadenceUtils';
import { REEL_STAGE_STYLES, REEL_STAGES, type CadenceReel, type ReelStage } from './types';

interface EditReelModalProps {
  reel: CadenceReel | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (reel: CadenceReel, updates: { title: string; stage: ReelStage }) => Promise<void> | void;
  onDelete: (reel: CadenceReel) => Promise<void> | void;
}

export function EditReelModal({
  reel,
  saving = false,
  onClose,
  onSave,
  onDelete,
}: EditReelModalProps) {
  const [title, setTitle] = useState('');
  const [stage, setStage] = useState<ReelStage>('Planned');
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!reel) return;
    setTitle(reel.title);
    setStage(reel.stage);
    setError(null);
    setConfirmingDelete(false);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [reel]);

  useEffect(() => {
    if (!reel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reel, saving, onClose]);

  if (!reel) return null;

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
      await onSave(reel!, { title: check.title, stage });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update Reel.');
    }
  }

  async function handleDeleteClick() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    try {
      await onDelete(reel!);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete Reel.');
      setConfirmingDelete(false);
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
      aria-labelledby="cadence-edit-reel-title"
    >
      <div className="w-full max-w-[440px] rounded-xl border border-[#E2E6E2] bg-white p-6">
        <div className="flex items-start justify-between gap-4 pb-4">
          <div>
            <p className="text-[12px] font-medium text-[#646E67] tabular-nums">
              {formatReadableDate(reel.date)}
            </p>
            <h2
              id="cadence-edit-reel-title"
              className="mt-0.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-[#1F2421]"
            >
              Edit Reel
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

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label
              htmlFor="cadence-edit-reel-name"
              className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
            >
              Name of Reel
            </label>
            <input
              ref={inputRef}
              id="cadence-edit-reel-name"
              type="text"
              value={title}
              maxLength={CADENCE_LIMITS.reelTitleMax}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="w-full rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2.5 text-[14px] text-[#1F2421] focus:border-[#4A7859] focus:outline-none"
            />
            {error && (
              <p className="mt-1.5 text-[12px] text-[#A35864]" role="alert">
                {error}
              </p>
            )}
          </div>

          <div>
            <span className="mb-2 block text-[13px] font-medium text-[#1F2421]">
              Stage
            </span>
            <div className="grid grid-cols-3 gap-2">
              {REEL_STAGES.map((option) => {
                const style = REEL_STAGE_STYLES[option];
                const selected = stage === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setStage(option)}
                    aria-pressed={selected}
                    className="flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30"
                    style={{
                      backgroundColor: selected ? style.bg : '#FFFFFF',
                      borderColor: selected ? style.indicator : '#E2E6E2',
                      color: selected ? style.text : '#525B55',
                    }}
                  >
                    {option === 'Posted' ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: style.indicator }}
                        strokeWidth={2.4}
                      />
                    ) : (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: style.indicator }}
                      />
                    )}
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#ECEFEC] pt-4">
            <button
              type="button"
              onClick={handleDeleteClick}
              disabled={saving}
              className={`rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-150 disabled:opacity-50 ${
                confirmingDelete
                  ? 'bg-[#A35864] text-white hover:bg-[#8E4A55]'
                  : 'text-[#A35864] hover:bg-[#F9F1F2]'
              }`}
            >
              {confirmingDelete ? 'Confirm delete' : 'Delete'}
            </button>

            <div className="flex items-center gap-2">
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
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
