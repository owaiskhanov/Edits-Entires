import { useMemo } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  buildCalendarMonthGrid,
  computeStageCounts,
  filterReelsByStage,
  formatMonthHeading,
  formatReadableDate,
  formatReelCountLabel,
  getCadenceTheme,
  getMonthKey,
  getTodayStr,
  groupReelsByDate,
} from './cadenceUtils';
import {
  REEL_STAGE_STYLES,
  type CadenceBrand,
  type CadenceReel,
  type ReelStage,
  type ReelStageFilter,
} from './types';

const WEEKDAYS_FULL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const FILTER_OPTIONS: ReelStageFilter[] = ['All', 'Planned', 'Filmed', 'Posted'];

interface BrandCalendarViewProps {
  brand: CadenceBrand;
  reels: CadenceReel[];
  loadingReels?: boolean;
  viewYear: number;
  viewMonth: number;
  selectedDate: string;
  stageFilter: ReelStageFilter;
  onChangeStageFilter: (filter: ReelStageFilter) => void;
  onSelectDate: (dateStr: string) => void;
  onShiftMonth: (delta: number) => void;
  onJumpToday: () => void;
  onEditBrand: () => void;
  onAddReelForDate: (dateStr: string) => void;
  onEditReel: (reel: CadenceReel) => void;
  unsyncedCount?: number;
  syncingToLedger?: boolean;
  onSyncUnsynced?: () => void;
}

function StageMarker({ stage, compact = false }: { stage: ReelStage; compact?: boolean }) {
  const style = REEL_STAGE_STYLES[stage];
  if (stage === 'Posted') {
    return (
      <Check
        className={compact ? 'h-3 w-3 shrink-0' : 'mt-[2px] h-3 w-3 shrink-0'}
        style={{ color: style.indicator }}
        strokeWidth={2.5}
      />
    );
  }
  return (
    <span
      className={compact ? 'h-1.5 w-1.5 shrink-0 rounded-full' : 'mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full'}
      style={{ backgroundColor: style.indicator }}
      aria-hidden="true"
    />
  );
}

export function BrandCalendarView({
  brand,
  reels,
  loadingReels = false,
  viewYear,
  viewMonth,
  selectedDate,
  stageFilter,
  onChangeStageFilter,
  onSelectDate,
  onShiftMonth,
  onJumpToday,
  onEditBrand,
  onAddReelForDate,
  onEditReel,
  unsyncedCount = 0,
  syncingToLedger = false,
  onSyncUnsynced,
}: BrandCalendarViewProps) {
  const palette = getCadenceTheme(brand.theme);
  const todayStr = getTodayStr();
  const monthKey = getMonthKey(viewYear, viewMonth);

  const monthReels = useMemo(
    () => reels.filter((r) => r.monthKey === monthKey),
    [reels, monthKey]
  );

  const stageCounts = useMemo(() => computeStageCounts(monthReels), [monthReels]);

  const filteredReels = useMemo(
    () => filterReelsByStage(reels, stageFilter),
    [reels, stageFilter]
  );

  const reelsByDate = useMemo(
    () => groupReelsByDate(filteredReels),
    [filteredReels]
  );

  const gridCells = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth, todayStr),
    [viewYear, viewMonth, todayStr]
  );

  const selectedDayReels = reelsByDate.get(selectedDate) ?? [];

  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 pb-12 pt-6 sm:px-6 lg:px-8">
      {/* Brand calendar header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <BrandLogo
            name={brand.name}
            logoUrl={brand.logoUrl}
            theme={brand.theme}
            size="lg"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[22px] font-semibold tracking-[-0.02em] text-[#1F2421] sm:text-[26px]">
                {brand.name}
              </h1>
              <button
                type="button"
                onClick={onEditBrand}
                aria-label={`Edit ${brand.name}`}
                className="shrink-0 rounded-md p-1.5 text-[#68716B] transition-colors duration-150 hover:bg-[#ECEFED] hover:text-[#1F2421]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-[13px] text-[#5F6862] tabular-nums">
              {loadingReels ? 'Loading…' : formatReelCountLabel(monthReels.length)}
            </p>
          </div>
        </div>

        {/* Today + Month Switcher */}
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <button
            type="button"
            onClick={onJumpToday}
            className="rounded-lg border border-[#E2E6E2] bg-white px-3.5 py-2 text-[13px] font-medium text-[#37403A] transition-colors duration-150 hover:bg-[#F3F5F3]"
          >
            Today
          </button>
          <div className="flex items-center rounded-lg border border-[#E2E6E2] bg-white">
            <button
              type="button"
              onClick={() => onShiftMonth(-1)}
              aria-label="Previous month"
              className="rounded-l-lg p-2 text-[#4E5751] transition-colors duration-150 hover:bg-[#F3F5F3] hover:text-[#1F2421]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[144px] px-2 text-center font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[14px] font-semibold text-[#1F2421] tabular-nums sm:min-w-[160px]">
              {formatMonthHeading(viewYear, viewMonth)}
            </span>
            <button
              type="button"
              onClick={() => onShiftMonth(1)}
              aria-label="Next month"
              className="rounded-r-lg p-2 text-[#4E5751] transition-colors duration-150 hover:bg-[#F3F5F3] hover:text-[#1F2421]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Unboxed interactive stage filter legend */}
      <div
        className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#E2E6E2] sm:gap-x-6"
        role="tablist"
        aria-label="Filter Reels by stage"
      >
        {FILTER_OPTIONS.map((filter) => {
          const active = stageFilter === filter;
          const swatchColor =
            filter === 'All'
              ? palette.accent
              : REEL_STAGE_STYLES[filter].indicator;

          return (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeStageFilter(filter)}
              className={`-mb-px flex items-center gap-2 border-b-2 pb-2.5 text-[13px] transition-colors duration-150 ${
                active
                  ? 'border-[#1F2421] font-semibold text-[#1F2421]'
                  : 'border-transparent font-medium text-[#646E67] hover:text-[#1F2421]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: swatchColor }}
                aria-hidden="true"
              />
              <span>{filter}</span>
              <span className="text-[12px] text-[#7A847D] tabular-nums">
                {stageCounts[filter]}
              </span>
            </button>
          );
        })}

        {unsyncedCount > 0 && onSyncUnsynced && (
          <button
            type="button"
            onClick={onSyncUnsynced}
            disabled={syncingToLedger}
            className="mb-1.5 ml-auto rounded-md border border-[#C1DEC9] bg-[#E7F4EC] px-2.5 py-1 text-[12px] font-medium text-[#1C4D32] transition-colors duration-150 hover:bg-[#DCEFE3] disabled:opacity-60"
          >
            {syncingToLedger ? 'Syncing…' : `Sync ${unsyncedCount} to Ledger`}
          </button>
        )}
      </div>

      {/* Desktop Calendar Grid (md+) */}
      <div className="mt-5 hidden overflow-hidden rounded-xl border border-[#E2E6E2] bg-white md:block">
        <div
          className="grid grid-cols-7 border-b border-[#E2E6E2]"
          style={{ backgroundColor: palette.weekdayBg }}
        >
          {WEEKDAYS_FULL.map((day) => (
            <div
              key={day}
              className="px-3 py-2.5 text-[12px] font-medium tracking-[0.02em] text-[#4E5751]"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {gridCells.map((cell, idx) => {
            const cellReels = reelsByDate.get(cell.dateStr) ?? [];
            const isLastRow = idx >= gridCells.length - 7;
            const isRightEdge = (idx + 1) % 7 === 0;

            return (
              <div
                key={cell.dateStr}
                role="button"
                tabIndex={0}
                onClick={() => onAddReelForDate(cell.dateStr)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onAddReelForDate(cell.dateStr);
                  }
                }}
                aria-label={`Add Reel on ${formatReadableDate(cell.dateStr)}`}
                className={`group flex min-h-[122px] cursor-pointer flex-col p-2.5 text-left transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F2421]/30 ${
                  !isRightEdge ? 'border-r border-[#E2E6E2]' : ''
                } ${!isLastRow ? 'border-b border-[#E2E6E2]' : ''} ${
                  cell.inCurrentMonth
                    ? 'bg-white hover:bg-[#FAFBF9]'
                    : 'bg-[#F8F9F8]/70 text-[#8F9891] hover:bg-[#F3F5F3]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] font-medium tabular-nums ${
                      cell.isToday
                        ? 'text-white'
                        : cell.inCurrentMonth
                          ? 'text-[#313834]'
                          : 'text-[#969F98]'
                    }`}
                    style={cell.isToday ? { backgroundColor: palette.accent } : undefined}
                  >
                    {cell.dayNumber}
                  </span>
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded text-[#8E9690] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                    aria-hidden="true"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="mt-2 flex flex-col gap-1.5">
                  {cellReels.map((reel) => {
                    const style = REEL_STAGE_STYLES[reel.stage];
                    const metaParts: string[] = [];
                    if (reel.contentType) metaParts.push(reel.contentType);
                    if (reel.editorName) metaParts.push(reel.editorName);
                    if (reel.linkedSubmissionId) metaParts.push('Ledger');
                    return (
                      <button
                        key={reel.reelId}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditReel(reel);
                        }}
                        className="flex w-full items-start gap-1.5 rounded-md border px-2 py-1.5 text-left text-[12px] leading-[1.35] transition-opacity duration-150 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2421]/30"
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                        title={`${reel.title} · ${metaParts.join(' · ')} (${reel.stage})`}
                      >
                        <StageMarker stage={reel.stage} />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 break-words font-medium">
                            {reel.title}
                          </span>
                          {metaParts.length > 0 && (
                            <span className="mt-0.5 block truncate text-[10px] opacity-75">
                              {metaParts.join(' · ')}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Compact Calendar + Selected Day Card (< md) */}
      <div className="mt-4 space-y-4 md:hidden">
        <div className="overflow-hidden rounded-xl border border-[#E2E6E2] bg-white">
          <div
            className="grid grid-cols-7 border-b border-[#E2E6E2]"
            style={{ backgroundColor: palette.weekdayBg }}
          >
            {WEEKDAYS_SHORT.map((day, idx) => (
              <div
                key={`${day}-${idx}`}
                className="py-2 text-center text-[11px] font-medium text-[#525B55]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {gridCells.map((cell, idx) => {
              const cellReels = reelsByDate.get(cell.dateStr) ?? [];
              const isSelected = cell.dateStr === selectedDate;
              const isLastRow = idx >= gridCells.length - 7;
              const isRightEdge = (idx + 1) % 7 === 0;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => onSelectDate(cell.dateStr)}
                  aria-label={`${formatReadableDate(cell.dateStr)}, ${cellReels.length} reels`}
                  aria-pressed={isSelected}
                  className={`flex h-12 flex-col items-center justify-center gap-1 transition-colors duration-150 ${
                    !isRightEdge ? 'border-r border-[#ECEFEC]' : ''
                  } ${!isLastRow ? 'border-b border-[#ECEFEC]' : ''} ${
                    isSelected
                      ? 'bg-[#F3F6F3]'
                      : cell.inCurrentMonth
                        ? 'bg-white'
                        : 'bg-[#F8F9F8]/70'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] tabular-nums ${
                      cell.isToday
                        ? 'font-semibold text-white'
                        : isSelected
                          ? 'font-semibold text-[#1F2421] ring-1 ring-[#1F2421]/30'
                          : cell.inCurrentMonth
                            ? 'font-medium text-[#313834]'
                            : 'text-[#9AA39C]'
                    }`}
                    style={cell.isToday ? { backgroundColor: palette.accent } : undefined}
                  >
                    {cell.dayNumber}
                  </span>
                  <span className="flex h-1.5 items-center justify-center gap-0.5">
                    {cellReels.slice(0, 3).map((reel) => (
                      <span
                        key={reel.reelId}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: REEL_STAGE_STYLES[reel.stage].indicator }}
                      />
                    ))}
                    {cellReels.length > 3 && (
                      <span className="h-1 w-1 rounded-full bg-[#8E9690]" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected-day card */}
        <div className="rounded-xl border border-[#E2E6E2] bg-white p-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div>
              <h2 className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[15px] font-semibold text-[#1F2421]">
                {formatReadableDate(selectedDate)}
              </h2>
              <p className="text-[12px] text-[#6B746E] tabular-nums">
                {selectedDayReels.length === 1
                  ? '1 reel scheduled'
                  : `${selectedDayReels.length} reels scheduled`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddReelForDate(selectedDate)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1F2421] px-3 py-2 text-[12px] font-medium text-white transition-colors duration-150 hover:bg-[#313834]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Entry</span>
            </button>
          </div>

          {selectedDayReels.length === 0 ? (
            <p className="border-t border-[#ECEFEC] pt-3 text-[13px] text-[#7A847D]">
              {stageFilter === 'All'
                ? 'No Reels planned for this day yet.'
                : `No ${stageFilter.toLowerCase()} Reels on this day.`}
            </p>
          ) : (
            <div className="flex flex-col gap-2 border-t border-[#ECEFEC] pt-3">
              {selectedDayReels.map((reel) => {
                const style = REEL_STAGE_STYLES[reel.stage];
                const metaParts: string[] = [];
                if (reel.contentType) metaParts.push(reel.contentType);
                if (reel.editorName) metaParts.push(reel.editorName);
                if (reel.linkedSubmissionId) metaParts.push('Ledger');
                return (
                  <button
                    key={reel.reelId}
                    type="button"
                    onClick={() => onEditReel(reel)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left"
                    style={{
                      backgroundColor: style.bg,
                      borderColor: style.border,
                      color: style.text,
                    }}
                  >
                    <span className="flex min-w-0 items-start gap-2">
                      <StageMarker stage={reel.stage} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">
                          {reel.title}
                        </span>
                        {metaParts.length > 0 && (
                          <span className="block truncate text-[11px] opacity-75">
                            {metaParts.join(' · ')}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] font-medium opacity-80">
                      {reel.stage}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
