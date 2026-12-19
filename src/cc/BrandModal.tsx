import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { CADENCE_LIMITS, validateBrandForm } from './cadenceUtils';
import { CADENCE_THEMES, type CadenceBrand, type CadenceThemeId } from './types';

interface BrandModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialBrand?: CadenceBrand | null;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; logoUrl: string; theme: CadenceThemeId }) => Promise<void> | void;
}

export function BrandModal({
  open,
  mode,
  initialBrand,
  saving = false,
  onClose,
  onSubmit,
}: BrandModalProps) {
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [theme, setTheme] = useState<CadenceThemeId>('sage');
  const [errors, setErrors] = useState<{ name?: string; logoUrl?: string; general?: string }>({});
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialBrand) {
      setName(initialBrand.name);
      setLogoUrl(initialBrand.logoUrl);
      setTheme(initialBrand.theme);
    } else {
      setName('');
      setLogoUrl('');
      setTheme('sage');
    }
    setErrors({});
    const timer = window.setTimeout(() => nameInputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open, mode, initialBrand]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const check = validateBrandForm({ name, logoUrl, theme });
    if (!check.valid || !check.sanitized) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    try {
      await onSubmit(check.sanitized);
    } catch (err) {
      setErrors({
        general: err instanceof Error ? err.message : 'Could not save brand. Please try again.',
      });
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
      aria-labelledby="cadence-brand-modal-title"
    >
      <div className="w-full max-w-[460px] rounded-xl border border-[#E2E6E2] bg-white p-6">
        <div className="flex items-start justify-between gap-4 pb-5">
          <h2
            id="cadence-brand-modal-title"
            className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[18px] font-semibold tracking-[-0.015em] text-[#1F2421]"
          >
            {mode === 'edit' ? 'Edit brand' : 'Add brand'}
          </h2>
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
              htmlFor="cadence-brand-name"
              className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
            >
              Brand name
            </label>
            <input
              ref={nameInputRef}
              id="cadence-brand-name"
              type="text"
              value={name}
              maxLength={CADENCE_LIMITS.brandNameMax}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="e.g. Skin Vibes"
              className="w-full rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2.5 text-[14px] text-[#1F2421] placeholder:text-[#8E9690] focus:border-[#4A7859] focus:outline-none"
            />
            {errors.name && (
              <p className="mt-1.5 text-[12px] text-[#A35864]" role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cadence-brand-logo"
              className="mb-1.5 block text-[13px] font-medium text-[#1F2421]"
            >
              Logo link URL <span className="font-normal text-[#737C76]">(optional)</span>
            </label>
            <div className="flex items-center gap-3">
              <BrandLogo
                name={name.trim() || 'Brand'}
                logoUrl={logoUrl}
                theme={theme}
                size="lg"
              />
              <input
                id="cadence-brand-logo"
                type="url"
                value={logoUrl}
                maxLength={CADENCE_LIMITS.logoUrlMax}
                onChange={(e) => {
                  setLogoUrl(e.target.value);
                  if (errors.logoUrl) setErrors((prev) => ({ ...prev, logoUrl: undefined }));
                }}
                placeholder="https://example.com/logo.png"
                className="min-w-0 flex-1 rounded-lg border border-[#D4DAD5] bg-white px-3.5 py-2.5 text-[14px] text-[#1F2421] placeholder:text-[#8E9690] focus:border-[#4A7859] focus:outline-none"
              />
            </div>
            {errors.logoUrl && (
              <p className="mt-1.5 text-[12px] text-[#A35864]" role="alert">
                {errors.logoUrl}
              </p>
            )}
          </div>

          <div>
            <span className="mb-2 block text-[13px] font-medium text-[#1F2421]">
              Card color
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CADENCE_THEMES.map((swatch) => {
                const selected = theme === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => setTheme(swatch.id)}
                    aria-pressed={selected}
                    className="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13px] font-medium text-[#1F2421] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30"
                    style={{
                      backgroundColor: swatch.bg,
                      borderColor: selected ? swatch.accent : swatch.border,
                    }}
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px]"
                      style={{ backgroundColor: swatch.accent }}
                    >
                      {selected && <Check className="h-3 w-3 text-white" strokeWidth={2.5} />}
                    </span>
                    <span className="whitespace-nowrap">{swatch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {errors.general && (
            <p className="rounded-lg border border-[#EBD3D7] bg-[#F9F1F2] px-3 py-2 text-[13px] text-[#7F3844]" role="alert">
              {errors.general}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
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
              {saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Add brand'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
