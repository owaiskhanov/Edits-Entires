import type { MonthlyBreakdownRow } from '../types/ledger';
import { formatMonthLabel, formatTotalDuration } from '../utils/ledger';

interface MonthlyCountSheetProps {
  rows: MonthlyBreakdownRow[];
}

export function MonthlyCountSheet({ rows }: MonthlyCountSheetProps) {
  const totalSubmitted = rows.reduce((a, r) => a + r.submittedCount, 0);
  const totalPending = rows.reduce((a, r) => a + r.pendingCount, 0);
  const totalChanges = rows.reduce((a, r) => a + r.changesCount, 0);
  const totalApproved = rows.reduce((a, r) => a + r.approvedCount, 0);
  const totalPaid = rows.reduce((a, r) => a + r.paidCount, 0);
  const totalDuration = rows.reduce((a, r) => a + r.totalDurationSec, 0);

  return (
    <div className="bg-white border border-[#DCE6F4] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[680px]">
          <thead>
            <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC] text-xs font-medium text-[#3E536E]">
              <th className="w-11 px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                #
              </th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4]">Month</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Submitted</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Pending</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Changes Req.</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right text-[#15803D]">Approved</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Marked Paid</th>
              <th className="px-3 py-2.5 text-right">Total Runtime</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-sm text-[#5C728F]">
                  Your monthly video edit counts will appear here once you log a video.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={row.monthKey} className="border-b border-[#DCE6F4] text-[13px] hover:bg-[#F2F7FE]">
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] tabular-nums text-[#5C728F] bg-[#F4F8FD]/70">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] font-medium text-[#0F1E33]">
                    {formatMonthLabel(row.monthKey)}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#3E536E]">
                    {row.submittedCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#A16207]">
                    {row.pendingCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#B91C1C]">
                    {row.changesCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums font-semibold text-[#15803D] bg-[#F0FDF4]">
                    {row.approvedCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#1D4ED8]">
                    {row.paidCount}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#5C728F]">
                    {formatTotalDuration(row.totalDurationSec)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-[#EAF2FC] border-t border-[#C3D4EC] text-xs font-semibold text-[#0F1E33]">
                <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                  Σ
                </td>
                <td className="px-3 py-2.5 border-r border-[#DCE6F4]">All Months</td>
                <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums">
                  {totalSubmitted}
                </td>
                <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#A16207]">
                  {totalPending}
                </td>
                <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#B91C1C]">
                  {totalChanges}
                </td>
                <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#15803D]">
                  {totalApproved}
                </td>
                <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#1D4ED8]">
                  {totalPaid}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatTotalDuration(totalDuration)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
