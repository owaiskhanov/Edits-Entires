import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { CadenceBrand } from './types';

interface DeleteBrandModalProps {
  brand: CadenceBrand | null;
  deleting?: boolean;
  onClose: () => void;
  onConfirm: (brand: CadenceBrand) => Promise<void> | void;
}

export function DeleteBrandModal({
  brand,
  deleting = false,
  onClose,
  onConfirm,
}: DeleteBrandModalProps) {
  useEffect(() => {
    if (!brand) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [brand, deleting, onClose]);

  if (!brand) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/30 px-4 py-6 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cadence-delete-brand-title"
    >
      <div className="w-full max-w-[400px] rounded-xl border border-[#E2E6E2] bg-white p-6">
        <div className="flex items-start justify-between gap-4 pb-3">
          <h2
            id="cadence-delete-brand-title"
            className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[17px] font-semibold tracking-[-0.015em] text-[#1F2421]"
          >
            Delete brand?
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Close modal"
            className="rounded-md p-1 text-[#5D6660] transition-colors duration-150 hover:bg-[#F3F5F3] hover:text-[#1F2421] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[14px] leading-relaxed text-[#525B55]">
          <span className="font-medium text-[#1F2421]">{brand.name}</span>, all of its scheduled entries, and any linked entries in Stalite Ledger will be removed. This cannot be undone.
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg border border-[#E2E6E2] bg-white px-4 py-2 text-[13px] font-medium text-[#4A534D] transition-colors duration-150 hover:bg-[#F4F6F4] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(brand)}
            disabled={deleting}
            className="rounded-lg bg-[#A35864] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#8E4A55] disabled:opacity-60"
          >
            {deleting ? 'Deleting…' : 'Delete brand'}
          </button>
        </div>
      </div>
    </div>
  );
}
