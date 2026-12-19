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
    <div className="bg-white border border-[#E4E8EE] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[680px]">
          <thead>
            <tr className="bg-[#F3F5F8] border-b border-[#CFD6E0] text-xs font-medium text-[#4B586A]">
              <th className="w-11 px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                #
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE]">Month</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Submitted</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Pending</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Changes Req.</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right text-[#146C43]">Approved</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Marked Paid</th>
              <th className="px-3 py-2.5 text-right">Total Runtime</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-sm text-[#66758A]">
                  Your monthly video edit counts will appear here once you log a video.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={row.monthKey} className="border-b border-[#E4E8EE] text-[13px] hover:bg-[#F8F9FB]">
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] tabular-nums text-[#8A96A8] bg-[#FAFBFC]">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] font-medium text-[#141B24]">
                    {formatMonthLabel(row.monthKey)}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#4B586A]">
                    {row.submittedCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#9A6700]">
                    {row.pendingCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#B42318]">
                    {row.changesCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums font-semibold text-[#146C43] bg-[#F0F8F4]/50">
                    {row.approvedCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#1D5E4A]">
                    {row.paidCount}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#66758A]">
                    {formatTotalDuration(row.totalDurationSec)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-[#F3F5F8] border-t border-[#CFD6E0] text-xs font-semibold text-[#141B24]">
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                  Σ
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE]">All Months</td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums">
                  {totalSubmitted}
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#9A6700]">
                  {totalPending}
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#B42318]">
                  {totalChanges}
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#146C43]">
                  {totalApproved}
                </td>
                <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#1D5E4A]">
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
