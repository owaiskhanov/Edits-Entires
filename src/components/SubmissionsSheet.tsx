import { ArrowDown, ArrowUp, Check, ExternalLink, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type {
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
} from '../utils/ledger';

interface SubmissionsSheetProps {
  rows: VideoSubmission[];
  isAdmin: boolean;
  currentUid: string;
  readOnlyPreview?: boolean;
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
      <span className="inline-flex items-center gap-1.5 text-[#146C43] font-medium whitespace-nowrap">
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Approved
      </span>
    );
  }
  if (status === 'Changes Requested') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#B42318] font-medium whitespace-nowrap">
        <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
        Changes Req.
      </span>
    );
  }
  return <span className="text-[#9A6700] font-medium whitespace-nowrap">Pending</span>;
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
      className={`inline-flex items-center gap-1 w-full text-xs font-medium text-[#4B586A] hover:text-[#141B24] transition-colors cursor-pointer whitespace-nowrap ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
    >
      <span>{label}</span>
      {isActive &&
        (direction === 'asc' ? (
          <ArrowUp className="w-3 h-3 text-[#1D5E4A]" aria-hidden="true" />
        ) : (
          <ArrowDown className="w-3 h-3 text-[#1D5E4A]" aria-hidden="true" />
        ))}
    </button>
  );
}

export function SubmissionsSheet({
  rows,
  isAdmin,
  currentUid,
  readOnlyPreview = false,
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
  const totals = computeSheetTotals(rows);
  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.submissionId));
  const showCheckbox = isAdmin && !readOnlyPreview;
  const colCount = (showCheckbox ? 1 : 0) + (isAdmin ? 10 : 9);

  return (
    <div className="bg-white border border-[#E4E8EE] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[920px]">
          <thead>
            <tr className="bg-[#F3F5F8] border-b border-[#CFD6E0]">
              {showCheckbox && (
                <th className="w-10 px-3 py-2.5 border-r border-[#E4E8EE] text-center">
                  <input
                    type="checkbox"
                    aria-label="Select all visible videos"
                    checked={allSelected}
                    onChange={onToggleSelectAll}
                    className="w-3.5 h-3.5 accent-[#1D5E4A] cursor-pointer"
                  />
                </th>
              )}
              <th className="w-11 px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] font-medium text-[#66758A]">
                #
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[112px]">
                <SortHeaderButton
                  label="Date"
                  field="deliveredDate"
                  activeKey={sortKey}
                  direction={sortDirection}
                  onToggle={onToggleSort}
                />
              </th>
              {isAdmin && (
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[140px]">
                  <SortHeaderButton
                    label="Editor"
                    field="editorName"
                    activeKey={sortKey}
                    direction={sortDirection}
                    onToggle={onToggleSort}
                  />
                </th>
              )}
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] min-w-[230px]">
                <SortHeaderButton
                  label="Video Title"
                  field="title"
                  activeKey={sortKey}
                  direction={sortDirection}
                  onToggle={onToggleSort}
                />
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[100px]">
                <SortHeaderButton
                  label="Format"
                  field="format"
                  activeKey={sortKey}
                  direction={sortDirection}
                  onToggle={onToggleSort}
                />
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[120px] text-xs font-medium text-[#4B586A] whitespace-nowrap">
                Link
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[82px]">
                <SortHeaderButton
                  label="Length"
                  field="durationSec"
                  activeKey={sortKey}
                  direction={sortDirection}
                  align="right"
                  onToggle={onToggleSort}
                />
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[132px]">
                <SortHeaderButton
                  label="Approval"
                  field="status"
                  activeKey={sortKey}
                  direction={sortDirection}
                  onToggle={onToggleSort}
                />
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[96px]">
                <SortHeaderButton
                  label="Payroll"
                  field="payrollStatus"
                  activeKey={sortKey}
                  direction={sortDirection}
                  onToggle={onToggleSort}
                />
              </th>
              <th className="px-3 py-2.5 text-xs font-medium text-[#4B586A] text-right whitespace-nowrap w-[150px]">
                {readOnlyPreview ? 'Notes' : 'Actions'}
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="px-6 py-14 text-center">
                  <p className="text-sm font-medium text-[#141B24]">No videos in this view</p>
                  <p className="mt-1 text-xs text-[#66758A]">
                    {isAdmin
                      ? 'Adjust your filters or wait for editors to log new edits.'
                      : 'Post your first reel or short-form video link to start counting edits.'}
                  </p>
                  {!isAdmin && onLogFirst && !readOnlyPreview && (
                    <button
                      type="button"
                      onClick={onLogFirst}
                      className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] transition-colors cursor-pointer"
                    >
                      Log First Video
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              rows.map((row, index) => {
                const isSelected = selectedIds.has(row.submissionId);
                const canEdit = !isAdmin && !readOnlyPreview && canEditorEditSubmission(row, currentUid);
                const canDelete = !isAdmin && !readOnlyPreview && canEditorDeleteSubmission(row, currentUid);
                return (
                  <tr
                    key={row.submissionId}
                    className={`border-b border-[#E4E8EE] text-[13px] transition-colors ${
                      isSelected ? 'bg-[#1D5E4A]/[0.04]' : 'hover:bg-[#F8F9FB]'
                    }`}
                  >
                    {showCheckbox && (
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center">
                        <input
                          type="checkbox"
                          aria-label={`Select ${row.title}`}
                          checked={isSelected}
                          onChange={() => onToggleSelect(row.submissionId)}
                          className="w-3.5 h-3.5 accent-[#1D5E4A] cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] tabular-nums text-[#8A96A8] bg-[#FAFBFC]">
                      {index + 1}
                    </td>
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] font-mono text-xs tabular-nums text-[#4B586A] whitespace-nowrap">
                      {formatShortDate(row.deliveredDate)}
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-[#141B24] font-medium whitespace-nowrap truncate max-w-[160px]">
                        {row.editorName}
                      </td>
                    )}
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE]">
                      <div className="text-[#141B24] font-medium leading-snug">
                        {row.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#66758A] flex flex-wrap items-center gap-x-1.5">
                        {row.clientOrBrand && <span>{row.clientOrBrand}</span>}
                        {row.clientOrBrand && (row.adminNote || row.editorNote) && (
                          <span aria-hidden="true">·</span>
                        )}
                        {row.adminNote ? (
                          <span
                            className={
                              row.status === 'Changes Requested' ? 'text-[#B42318]' : 'text-[#4B586A]'
                            }
                          >
                            {row.adminNote}
                          </span>
                        ) : row.editorNote ? (
                          <span>{row.editorNote}</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-[#4B586A] whitespace-nowrap">
                      {row.format}
                    </td>
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] whitespace-nowrap">
                      <a
                        href={row.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#1D5E4A] hover:underline font-medium"
                      >
                        <span>{extractDomainLabel(row.videoUrl)}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    </td>
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono text-xs tabular-nums text-[#4B586A] whitespace-nowrap">
                      {formatDuration(row.durationSec)}
                    </td>
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-xs">
                      <StatusCellText status={row.status} />
                    </td>
                    <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-xs whitespace-nowrap">
                      {row.status !== 'Approved' ? (
                        <span className="text-[#8A96A8]">—</span>
                      ) : row.payrollStatus === 'Paid' ? (
                        <span className="text-[#1D5E4A] font-medium">Paid</span>
                      ) : (
                        <span className="text-[#4B586A]">Unpaid</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {readOnlyPreview ? (
                        <span className="text-xs text-[#66758A]">
                          {row.paidDate ? `Paid ${row.paidDate}` : row.status === 'Pending' ? 'Awaiting review' : '—'}
                        </span>
                      ) : isAdmin ? (
                        <div className="inline-flex items-center gap-2.5 justify-end">
                          {row.status !== 'Approved' && onQuickApprove && (
                            <button
                              type="button"
                              onClick={() => onQuickApprove(row)}
                              className="text-xs font-medium text-[#146C43] hover:underline cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {row.status === 'Approved' && onQuickTogglePaid && (
                            <button
                              type="button"
                              onClick={() => onQuickTogglePaid(row)}
                              className="text-xs font-medium text-[#1D5E4A] hover:underline cursor-pointer"
                            >
                              {row.payrollStatus === 'Paid' ? 'Mark unpaid' : 'Mark paid'}
                            </button>
                          )}
                          {onOpenReview && (
                            <button
                              type="button"
                              onClick={() => onOpenReview(row)}
                              className="text-xs text-[#4B586A] hover:text-[#141B24] hover:underline cursor-pointer"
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
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D5E4A] hover:underline cursor-pointer"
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
                              className="p-1 text-[#66758A] hover:text-[#B42318] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {!canEdit && !canDelete && (
                            <span className="text-xs text-[#8A96A8]">Locked</span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Excel-style Summary Totals Row */}
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-[#F3F5F8] border-t border-[#CFD6E0] text-xs font-medium text-[#141B24]">
                {showCheckbox && <td className="border-r border-[#E4E8EE]" />}
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                  Σ
                </td>
                <td
                  colSpan={isAdmin ? 5 : 4}
                  className="px-3 py-2.5 border-r border-[#E4E8EE] text-[#4B586A]"
                >
                  Total: <span className="font-mono tabular-nums text-[#141B24]">{totals.rowCount}</span> videos
                  <span aria-hidden="true" className="mx-2 text-[#B8C2D0]">·</span>
                  <span className="font-mono tabular-nums text-[#146C43]">{totals.approvedCount}</span> approved
                  <span aria-hidden="true" className="mx-2 text-[#B8C2D0]">·</span>
                  <span className="font-mono tabular-nums text-[#9A6700]">{totals.pendingCount}</span> pending
                  <span aria-hidden="true" className="mx-2 text-[#B8C2D0]">·</span>
                  <span className="font-mono tabular-nums text-[#B42318]">{totals.changesCount}</span> changes req.
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#141B24] whitespace-nowrap">
                  {formatTotalDuration(totals.totalDurationSec)}
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] font-mono tabular-nums text-[#146C43] whitespace-nowrap">
                  {totals.approvedCount} counted
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] font-mono tabular-nums text-[#4B586A] whitespace-nowrap">
                  {totals.paidApprovedCount}/{totals.approvedCount} paid
                </td>
                <td className="px-3 py-2.5 text-right text-[#66758A] font-mono tabular-nums whitespace-nowrap">
                  {totals.unpaidApprovedCount} unpaid
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
