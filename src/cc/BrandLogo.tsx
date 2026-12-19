import { useEffect, useState } from 'react';
import { getCadenceTheme, isValidLogoUrl } from './cadenceUtils';
import type { CadenceThemeId } from './types';

interface BrandLogoProps {
  name: string;
  logoUrl: string;
  theme: CadenceThemeId;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7 w-7 rounded-md',
  md: 'h-9 w-9 rounded-lg',
  lg: 'h-11 w-11 rounded-lg',
};

const SWATCH_INSET: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-4 w-4 rounded-[5px]',
  md: 'h-5 w-5 rounded-[6px]',
  lg: 'h-6 w-6 rounded-[7px]',
};

export function BrandLogo({ name, logoUrl, theme, size = 'md' }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const trimmed = logoUrl.trim();
  const canTryImage = Boolean(trimmed && isValidLogoUrl(trimmed) && !imgFailed);
  const palette = getCadenceTheme(theme);

  useEffect(() => {
    setImgFailed(false);
  }, [trimmed]);

  if (canTryImage) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden border border-[#E2E6E2] bg-white p-0.5 flex items-center justify-center`}
      >
        <img
          src={trimmed}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 border flex items-center justify-center bg-white/80`}
      style={{ borderColor: palette.border }}
      aria-hidden="true"
    >
      <span
        className={SWATCH_INSET[size]}
        style={{ backgroundColor: palette.accent }}
      />
    </div>
  );
}
