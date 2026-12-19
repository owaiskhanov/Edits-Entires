import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  AdminGroupMode,
  GroupedSubmissionSection,
  SortDirection,
  SortKey,
  VideoSubmission,
} from '../types/ledger';
import {
  canEditorDeleteSubmission,
  canEditorEditSubmission,
  computeSheetTotals,
  extractDomainLabel,
  formatDuration,
  formatShortDate,
  formatTotalDuration,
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
  selectedIds: Set<string>;
  onToggleSort: (key: SortKey) => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onQuickApprove?: (row: VideoSubmission) => void;
  onQuickTogglePaid?: (row: VideoSubmission) => void;
  onOpenReview?: (row: VideoSubmission) => void;
  onEditSubmission?: (row: VideoSubmission) => void;
  onDeleteSubmission?: (row: VideoSubmission) => void;
  onLogFirst?: () => void;
}

function StatusCellText({ status }: { status: VideoSubmission['status'] }) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium whitespace-nowrap">
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Approved
      </span>
    );
  }
  if (status === 'Changes Requested') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#B91C1C] font-medium whitespace-nowrap">
        <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
        Changes Req.
      </span>
    );
  }
  return <span className="text-[#A16207] font-medium whitespace-nowrap">Pending</span>;
}

function SortHeaderButton({
  label,
  field,
  activeKey,
  direction,
  align = 'left',
  onToggle,
}: {
  label: string;
  field: SortKey;
  activeKey: SortKey;
  direction: SortDirection;
  align?: 'left' | 'right';
  onToggle: (key: SortKey) => void;
}) {
  const isActive = activeKey === field;
  return (
    <button
      type="button"
      onClick={() => onToggle(field)}
      className={`inline-flex items-center gap-1 w-full text-xs font-medium text-[#3E536E] hover:text-[#0F1E33] transition-colors cursor-pointer whitespace-nowrap ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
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
  currentUid,
  groupMode = 'flat',
  sortKey,
  sortDirection,
  selectedIds,
  onToggleSort,
  onToggleSelect,
  onToggleSelectAll,
  onQuickApprove,
  onQuickTogglePaid,
  onOpenReview,
  onEditSubmission,
  onDeleteSubmission,
  onLogFirst,
}: SubmissionsSheetProps) {
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set());
  const totals = computeSheetTotals(rows);
  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.submissionId));
  const showCheckbox = isAdmin;

  const toggleGroupCollapse = (key: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const effectiveGroupMode: AdminGroupMode = isAdmin ? groupMode : 'flat';

  const renderTableRows = (
    list: VideoSubmission[],
    hideColumn: 'none' | 'editor' | 'brand'
  ) =>
    list.map((row, index) => {
      const isSelected = selectedIds.has(row.submissionId);
      const canEdit = !isAdmin && canEditorEditSubmission(row, currentUid);
      const canDelete = !isAdmin && canEditorDeleteSubmission(row, currentUid);
      const brandStyle = getBrandStyle(row.clientOrBrand);
      return (
        <tr
          key={row.submissionId}
          className={`border-b border-[#DCE6F4] text-[13px] transition-colors ${
            isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F2F7FE]'
          }`}
        >
          {showCheckbox && (
            <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center">
              <input
                type="checkbox"
                aria-label={`Select ${row.title}`}
                checked={isSelected}
                onChange={() => onToggleSelect(row.submissionId)}
                className="w-3.5 h-3.5 accent-[#2563EB] cursor-pointer"
              />
            </td>
          )}
          <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] tabular-nums text-[#5C728F] bg-[#F4F8FD]/70">
            {index + 1}
          </td>
          <td className="px-3 py-2.5 border-r border-[#DCE6F4] font-mono text-xs tabular-nums text-[#3E536E] whitespace-nowrap">
            {formatShortDate(row.deliveredDate)}
          </td>
          {isAdmin && hideColumn !== 'editor' && (
            <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-[#0F1E33] font-medium whitespace-nowrap truncate max-w-[160px]">
              {row.editorName}
            </td>
          )}
          {hideColumn !== 'brand' && (
            <td
              className="px-3 py-2.5 border-r border-[#DCE6F4] text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: brandStyle.bg,
                color: brandStyle.text,
              }}
            >
              {row.clientOrBrand || 'Unassigned'}
            </td>
          )}
          <td className="px-3 py-2.5 border-r border-[#DCE6F4]">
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
          <td className="px-3 py-2.5 border-r border-[#DCE6F4] whitespace-nowrap">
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
              <span className="text-xs text-[#8BA0BC]">—</span>
            )}
          </td>
          <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono text-xs tabular-nums text-[#3E536E] whitespace-nowrap">
            {formatDuration(row.durationSec)}
          </td>
          <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-xs">
            <StatusCellText status={row.status} />
          </td>
          <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-xs whitespace-nowrap">
            {row.status !== 'Approved' ? (
              <span className="text-[#8BA0BC]">—</span>
            ) : row.payrollStatus === 'Paid' ? (
              <span className="text-[#1D4ED8] font-medium">Paid</span>
            ) : (
              <span className="text-[#3E536E]">Unpaid</span>
            )}
          </td>
          <td className="px-3 py-2.5 text-right whitespace-nowrap">
            {isAdmin ? (
              <div className="inline-flex items-center gap-2.5 justify-end">
                {row.status !== 'Approved' && onQuickApprove && (
                  <button
                    type="button"
                    onClick={() => onQuickApprove(row)}
                    className="text-xs font-medium text-[#15803D] hover:underline cursor-pointer"
                  >
                    Approve
                  </button>
                )}
                {row.status === 'Approved' && onQuickTogglePaid && (
                  <button
                    type="button"
                    onClick={() => onQuickTogglePaid(row)}
                    className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    {row.payrollStatus === 'Paid' ? 'Mark unpaid' : 'Mark paid'}
                  </button>
                )}
                {onOpenReview && (
                  <button
                    type="button"
                    onClick={() => onOpenReview(row)}
                    className="text-xs text-[#3E536E] hover:text-[#0F1E33] hover:underline cursor-pointer"
                  >
                    Review
                  </button>
                )}
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 justify-end">
                {canEdit && onEditSubmission && (
                  <button
                    type="button"
                    onClick={() => onEditSubmission(row)}
                    aria-label={`Edit ${row.title}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    {row.status === 'Changes Requested' ? 'Resubmit' : 'Edit'}
                  </button>
                )}
                {canDelete && onDeleteSubmission && (
                  <button
                    type="button"
                    onClick={() => onDeleteSubmission(row)}
                    aria-label={`Withdraw ${row.title}`}
                    className="p-1 text-[#5C728F] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                {!canEdit && !canDelete && (
                  <span className="text-xs text-[#8BA0BC]">Locked</span>
                )}
              </div>
            )}
          </td>
        </tr>
      );
    });

  const renderTableHeader = (hideColumn: 'none' | 'editor' | 'brand', groupRows?: VideoSubmission[]) => {
    const isGroupAllSelected =
      groupRows && groupRows.length > 0 && groupRows.every((r) => selectedIds.has(r.submissionId));
    return (
      <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC]">
        {showCheckbox && (
          <th className="w-10 px-3 py-2.5 border-r border-[#DCE6F4] text-center">
            {!groupRows ? (
              <input
                type="checkbox"
                aria-label="Select all visible videos"
                checked={allSelected}
                onChange={onToggleSelectAll}
                className="w-3.5 h-3.5 accent-[#2563EB] cursor-pointer"
              />
            ) : (
              <input
                type="checkbox"
                aria-label="Select group videos"
                checked={Boolean(isGroupAllSelected)}
                onChange={() => {
                  const shouldSelect = !isGroupAllSelected;
                  for (const r of groupRows) {
                    const has = selectedIds.has(r.submissionId);
                    if (shouldSelect && !has) onToggleSelect(r.submissionId);
                    if (!shouldSelect && has) onToggleSelect(r.submissionId);
                  }
                }}
                className="w-3.5 h-3.5 accent-[#2563EB] cursor-pointer"
              />
            )}
          </th>
        )}
        <th className="w-11 px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] font-medium text-[#5C728F]">
          #
        </th>
        <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[112px]">
          <SortHeaderButton
            label="Date"
            field="deliveredDate"
            activeKey={sortKey}
            direction={sortDirection}
            onToggle={onToggleSort}
          />
        </th>
        {isAdmin && hideColumn !== 'editor' && (
          <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[140px]">
            <SortHeaderButton
              label="Editor"
              field="editorName"
              activeKey={sortKey}
              direction={sortDirection}
              onToggle={onToggleSort}
            />
          </th>
        )}
        {hideColumn !== 'brand' && (
          <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[170px]">
            <SortHeaderButton
              label="Brand"
              field="clientOrBrand"
              activeKey={sortKey}
              direction={sortDirection}
              onToggle={onToggleSort}
            />
          </th>
        )}
        <th className="px-3 py-2.5 border-r border-[#DCE6F4] min-w-[210px]">
          <SortHeaderButton
            label="Video Title"
            field="title"
            activeKey={sortKey}
            direction={sortDirection}
            onToggle={onToggleSort}
          />
        </th>
        <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[112px] text-xs font-medium text-[#3E536E] whitespace-nowrap">
          Link
        </th>
        <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[82px]">
          <SortHeaderButton
            label="Length"
            field="durationSec"
            activeKey={sortKey}
            direction={sortDirection}
            align="right"
            onToggle={onToggleSort}
          />
        </th>
        <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[132px]">
          <SortHeaderButton
            label="Approval"
            field="status"
            activeKey={sortKey}
            direction={sortDirection}
            onToggle={onToggleSort}
          />
        </th>
        <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[90px]">
          <SortHeaderButton
            label="Payroll"
            field="payrollStatus"
            activeKey={sortKey}
            direction={sortDirection}
            onToggle={onToggleSort}
          />
        </th>
        <th className="px-3 py-2.5 text-xs font-medium text-[#3E536E] text-right whitespace-nowrap w-[150px]">
          Actions
        </th>
      </tr>
    );
  };

  // Empty State
  if (rows.length === 0) {
    return (
      <div className="bg-white border border-[#DCE6F4] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[860px]">
            <thead>{renderTableHeader('none')}</thead>
          </table>
        </div>
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#0F1E33]">No videos in this view</p>
          <p className="mt-1 text-xs text-[#5C728F]">
            {isAdmin
              ? 'Adjust your filters or wait for editors to log new entries.'
              : 'Add your first video entry to start counting edits.'}
          </p>
          {!isAdmin && onLogFirst && (
            <button
              type="button"
              onClick={onLogFirst}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              Log First Video
            </button>
          )}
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

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                  <span>{group.totals.rowCount} total</span>
                  <span aria-hidden="true">·</span>
                  <span>{group.totals.approvedCount} approved</span>
                  <span aria-hidden="true">·</span>
                  <span>{group.totals.pendingCount} pending</span>
                  <span aria-hidden="true">·</span>
                  <span>{group.totals.changesCount} changes</span>
                  <span aria-hidden="true">·</span>
                  <span>{group.totals.paidApprovedCount} paid</span>
                </div>
              </button>

              {!isCollapsed && (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left min-w-[820px]">
                    <thead>{renderTableHeader(effectiveGroupMode, group.rows)}</thead>
                    <tbody>{renderTableRows(group.rows, effectiveGroupMode)}</tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}

        {/* Overall Grand Totals Strip */}
        <div className="bg-[#EAF2FC] border border-[#C3D4EC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-[#0F1E33]">
          <div>
            Σ Grand Total ({groups.length}{' '}
            {effectiveGroupMode === 'editor'
              ? groups.length === 1 ? 'editor' : 'editors'
              : groups.length === 1 ? 'brand' : 'brands'}
            )
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
            <span>{totals.rowCount} videos</span>
            <span aria-hidden="true" className="text-[#94B0D8]">·</span>
            <span className="text-[#15803D]">{totals.approvedCount} approved</span>
            <span aria-hidden="true" className="text-[#94B0D8]">·</span>
            <span className="text-[#A16207]">{totals.pendingCount} pending</span>
            <span aria-hidden="true" className="text-[#94B0D8]">·</span>
            <span className="text-[#B91C1C]">{totals.changesCount} changes</span>
            <span aria-hidden="true" className="text-[#94B0D8]">·</span>
            <span className="text-[#1D4ED8]">{totals.paidApprovedCount}/{totals.approvedCount} paid</span>
            <span aria-hidden="true" className="text-[#94B0D8]">·</span>
            <span>{formatTotalDuration(totals.totalDurationSec)}</span>
          </div>
        </div>
      </div>
    );
  }

  // Standard Flat Excel Sheet View
  return (
    <div className="bg-white border border-[#DCE6F4] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[920px]">
          <thead>{renderTableHeader('none')}</thead>
          <tbody>{renderTableRows(rows, 'none')}</tbody>
          <tfoot>
            <tr className="bg-[#EAF2FC] border-t border-[#C3D4EC] text-xs font-medium text-[#0F1E33]">
              {showCheckbox && <td className="border-r border-[#DCE6F4]" />}
              <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                Σ
              </td>
              <td
                colSpan={isAdmin ? 5 : 4}
                className="px-3 py-2.5 border-r border-[#DCE6F4] text-[#3E536E]"
              >
                Total: <span className="font-mono tabular-nums text-[#0F1E33]">{totals.rowCount}</span> videos
                <span aria-hidden="true" className="mx-2 text-[#94B0D8]">·</span>
                <span className="font-mono tabular-nums text-[#15803D]">{totals.approvedCount}</span> approved
                <span aria-hidden="true" className="mx-2 text-[#94B0D8]">·</span>
                <span className="font-mono tabular-nums text-[#A16207]">{totals.pendingCount}</span> pending
                <span aria-hidden="true" className="mx-2 text-[#94B0D8]">·</span>
                <span className="font-mono tabular-nums text-[#B91C1C]">{totals.changesCount}</span> changes req.
              </td>
              <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#0F1E33] whitespace-nowrap">
                {formatTotalDuration(totals.totalDurationSec)}
              </td>
              <td className="px-3 py-2.5 border-r border-[#DCE6F4] font-mono tabular-nums text-[#15803D] whitespace-nowrap">
                {totals.approvedCount} counted
              </td>
              <td className="px-3 py-2.5 border-r border-[#DCE6F4] font-mono tabular-nums text-[#3E536E] whitespace-nowrap">
                {totals.paidApprovedCount}/{totals.approvedCount} paid
              </td>
              <td className="px-3 py-2.5 text-right text-[#5C728F] font-mono tabular-nums whitespace-nowrap">
                {totals.unpaidApprovedCount} unpaid
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
