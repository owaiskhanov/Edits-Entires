import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import type {
  AdminGroupMode,
  GroupedSubmissionSection,
  SortDirection,
  SortKey,
  VideoSubmission,
} from '../types/ledger';
import {
  computeSheetTotals,
  extractDomainLabel,
  formatShortDate,
  getBrandStyle,
  groupSubmissionsByBrand,
  groupSubmissionsByEditor,
} from '../utils/ledger';

interface SubmissionsSheetProps {
  rows: VideoSubmission[];
  isAdmin: boolean;
  currentUid: string;
  groupMode?: AdminGroupMode;
  sortKey: SortKey;
  sortDirection: SortDirection;
  selectedIds?: Set<string>;
  onToggleSort: (key: SortKey) => void;
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
  onQuickApprove?: (row: VideoSubmission) => void;
  onQuickTogglePaid?: (row: VideoSubmission) => void;
  onOpenReview?: (row: VideoSubmission) => void;
  onEditSubmission?: (row: VideoSubmission) => void;
  onDeleteSubmission?: (row: VideoSubmission) => void;
  onLogFirst?: () => void;
}

function SortHeaderButton({
  label,
  field,
  activeKey,
  direction,
  onToggle,
}: {
  label: string;
  field: SortKey;
  activeKey: SortKey;
  direction: SortDirection;
  onToggle: (key: SortKey) => void;
}) {
  const isActive = activeKey === field;
  return (
    <button
      type="button"
      onClick={() => onToggle(field)}
      className="inline-flex items-center justify-start gap-1 w-full text-xs font-medium text-[#3E536E] hover:text-[#0F1E33] transition-colors cursor-pointer whitespace-nowrap"
    >
      <span>{label}</span>
      {isActive &&
        (direction === 'asc' ? (
          <ArrowUp className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
        ) : (
          <ArrowDown className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
        ))}
    </button>
  );
}

export function SubmissionsSheet({
  rows,
  isAdmin,
  groupMode = 'flat',
  sortKey,
  sortDirection,
  onToggleSort,
}: SubmissionsSheetProps) {
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set());
  const totals = computeSheetTotals(rows);

  const toggleGroupCollapse = (key: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const effectiveGroupMode: AdminGroupMode = isAdmin ? groupMode : 'flat';

  const renderTableHeader = () => (
    <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC]">
      <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] w-[190px]">
        <SortHeaderButton
          label="Brand Name"
          field="clientOrBrand"
          activeKey={sortKey}
          direction={sortDirection}
          onToggle={onToggleSort}
        />
      </th>
      <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] w-[130px]">
        <SortHeaderButton
          label="Date"
          field="deliveredDate"
          activeKey={sortKey}
          direction={sortDirection}
          onToggle={onToggleSort}
        />
      </th>
      <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] min-w-[240px]">
        <SortHeaderButton
          label="Video Title"
          field="title"
          activeKey={sortKey}
          direction={sortDirection}
          onToggle={onToggleSort}
        />
      </th>
      <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] w-[160px] text-xs font-medium text-[#3E536E] whitespace-nowrap">
        Link
      </th>
      <th className="px-3.5 py-2.5 w-[180px]">
        <SortHeaderButton
          label="Edited By"
          field="editorName"
          activeKey={sortKey}
          direction={sortDirection}
          onToggle={onToggleSort}
        />
      </th>
    </tr>
  );

  const renderTableRows = (list: VideoSubmission[]) =>
    list.map((row) => {
      const brandStyle = getBrandStyle(row.clientOrBrand);
      return (
        <tr
          key={row.submissionId}
          className="border-b border-[#DCE6F4] text-[13px] transition-colors hover:bg-[#F2F7FE]"
        >
          <td
            className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-xs font-medium whitespace-nowrap"
            style={{
              backgroundColor: brandStyle.bg,
              color: brandStyle.text,
            }}
          >
            {row.clientOrBrand || 'Unassigned'}
          </td>
          <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] font-mono text-xs tabular-nums text-[#3E536E] whitespace-nowrap">
            {formatShortDate(row.deliveredDate)}
          </td>
          <td className="px-3.5 py-2.5 border-r border-[#DCE6F4]">
            <div className="text-[#0F1E33] font-medium leading-snug">{row.title}</div>
            {(row.adminNote || row.editorNote) && (
              <div
                className={`mt-0.5 text-[11px] ${
                  row.adminNote && row.status === 'Changes Requested'
                    ? 'text-[#B91C1C]'
                    : 'text-[#5C728F]'
                }`}
              >
                {row.adminNote || row.editorNote}
              </div>
            )}
          </td>
          <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] whitespace-nowrap">
            {row.videoUrl ? (
              <a
                href={row.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#2563EB] hover:underline font-medium"
              >
                <span>{extractDomainLabel(row.videoUrl)}</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <span className="text-xs text-[#8BA0BC]">-</span>
            )}
          </td>
          <td className="px-3.5 py-2.5 text-[#0F1E33] font-medium whitespace-nowrap truncate max-w-[200px]">
            {row.editorName || '-'}
          </td>
        </tr>
      );
    });

  // Empty State
  if (rows.length === 0) {
    return (
      <div className="bg-white border border-[#DCE6F4] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead>{renderTableHeader()}</thead>
          </table>
        </div>
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#0F1E33]">No videos in this view</p>
          <p className="mt-1 text-xs text-[#5C728F]">
            {isAdmin
              ? 'Add entries with an editor in the Content Calendar, or adjust your filters.'
              : 'Entries logged for you from the Content Calendar will appear here automatically.'}
          </p>
        </div>
      </div>
    );
  }

  // Grouped View (Editor Wise or Brand Wise) for Admin Panel
  if (effectiveGroupMode !== 'flat') {
    const groups: GroupedSubmissionSection[] =
      effectiveGroupMode === 'editor'
        ? groupSubmissionsByEditor(rows)
        : groupSubmissionsByBrand(rows);

    return (
      <div className="space-y-4">
        {groups.map((group) => {
          const isCollapsed = collapsedKeys.has(group.key);
          const headerBg = group.brandStyle ? group.brandStyle.bg : '#EAF2FC';
          const headerText = group.brandStyle ? group.brandStyle.text : '#0F1E33';
          const headerBorder = group.brandStyle ? group.brandStyle.border : '#C3D4EC';
          return (
            <div key={group.key} className="bg-white border border-[#DCE6F4] overflow-hidden">
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroupCollapse(group.key)}
                className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left transition-opacity hover:opacity-95 cursor-pointer"
                style={{
                  backgroundColor: headerBg,
                  color: headerText,
                  borderBottom: isCollapsed ? 'none' : `1px solid ${headerBorder}`,
                }}
              >
                <div className="inline-flex items-center gap-2 font-display text-sm font-semibold">
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{group.label}</span>
                </div>

                <div className="text-xs font-mono tabular-nums">
                  {group.totals.rowCount} {group.totals.rowCount === 1 ? 'video' : 'videos'}
                </div>
              </button>

              {!isCollapsed && (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left min-w-[680px]">
                    <thead>{renderTableHeader()}</thead>
                    <tbody>{renderTableRows(group.rows)}</tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}

        <div className="bg-[#EAF2FC] border border-[#C3D4EC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#0F1E33]">
          <div>
            Total ({groups.length}{' '}
            {effectiveGroupMode === 'editor'
              ? groups.length === 1
                ? 'editor'
                : 'editors'
              : groups.length === 1
              ? 'brand'
              : 'brands'}
            )
          </div>
          <div className="font-mono tabular-nums">
            {totals.rowCount} {totals.rowCount === 1 ? 'video' : 'videos'}
          </div>
        </div>
      </div>
    );
  }

  // Standard Flat Sheet View
  return (
    <div className="bg-white border border-[#DCE6F4] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[680px]">
          <thead>{renderTableHeader()}</thead>
          <tbody>{renderTableRows(rows)}</tbody>
          <tfoot>
            <tr className="bg-[#EAF2FC] border-t border-[#C3D4EC] text-xs font-medium text-[#0F1E33]">
              <td colSpan={5} className="px-3.5 py-2.5 text-[#3E536E]">
                Total:{' '}
                <span className="font-mono tabular-nums text-[#0F1E33]">{totals.rowCount}</span>{' '}
                {totals.rowCount === 1 ? 'video' : 'videos'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
