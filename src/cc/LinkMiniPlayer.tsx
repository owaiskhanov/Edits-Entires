import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Play } from 'lucide-react';
import { parseMediaEmbed } from './cadenceUtils';

interface LinkMiniPlayerProps {
  url: string;
}

export function LinkMiniPlayer({ url }: LinkMiniPlayerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const info = parseMediaEmbed(url);

  if (!info) return null;

  return (
    <div className="overflow-hidden rounded-lg border border-[#DCE2DC] bg-[#F8FAF8]">
      <div className="flex items-center justify-between gap-2 border-b border-[#E5EAE5] px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-[#37403A]">
          <Play className="h-3.5 w-3.5 shrink-0 text-[#4A7859]" />
          <span className="truncate">{info.label}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 text-[12px]">
          <a
            href={info.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#4A7859] hover:text-[#355A41]"
          >
            <span>Open</span>
            <ExternalLink className="h-3 w-3" />
          </a>

          {info.embedUrl && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-0.5 text-[#5D6660] hover:text-[#1F2421]"
              aria-expanded={!collapsed}
            >
              <span>{collapsed ? 'Show' : 'Hide'}</span>
              {collapsed ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {!collapsed && info.embedUrl && (
        <div className="bg-white p-2.5">
          {info.provider === 'video' ? (
            <video
              src={info.embedUrl}
              controls
              playsInline
              preload="metadata"
              className="max-h-[360px] w-full rounded-md bg-black object-contain"
            />
          ) : info.provider === 'instagram' ? (
            <div className="mx-auto w-full max-w-[328px] overflow-hidden rounded-md border border-[#E2E6E2] bg-white">
              <iframe
                key={info.embedUrl}
                src={info.embedUrl}
                title={info.label}
                loading="lazy"
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
                allow="autoplay; encrypted-media; picture-in-picture"
                className="h-[340px] w-full border-0 bg-white"
              />
            </div>
          ) : info.aspect === 'portrait' ? (
            <div className="mx-auto aspect-[9/16] max-h-[380px] overflow-hidden rounded-md bg-black">
              <iframe
                key={info.embedUrl}
                src={info.embedUrl}
                title={info.label}
                loading="lazy"
                referrerPolicy="no-referrer"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            <div className="aspect-video w-full overflow-hidden rounded-md bg-black">
              <iframe
                key={info.embedUrl}
                src={info.embedUrl}
                title={info.label}
                loading="lazy"
                referrerPolicy="no-referrer"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                className="h-full w-full border-0"
              />
            </div>
          )}

          {info.provider === 'instagram' && (
            <p className="mt-2 text-center text-[11px] text-[#6B746E]">
              If Instagram blocks playback inside the preview, tap Open to watch directly.
            </p>
          )}
        </div>
      )}

      {!info.embedUrl && (
        <div className="px-3 py-2.5 text-[12px] text-[#5D6660]">
          Preview unavailable for this link. Use Open above to view it.
        </div>
      )}
    </div>
  );
}
