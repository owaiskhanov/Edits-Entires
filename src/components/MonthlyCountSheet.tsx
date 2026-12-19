import type { MonthlyBreakdownRow } from '../types/ledger';
import { formatMonthLabel } from '../utils/ledger';

interface MonthlyCountSheetProps {
  rows: MonthlyBreakdownRow[];
}

export function MonthlyCountSheet({ rows }: MonthlyCountSheetProps) {
  const totalVideos = rows.reduce((a, r) => a + r.submittedCount, 0);

  return (
    <div className="bg-white border border-[#DCE6F4] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[420px]">
          <thead>
            <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC] text-xs font-medium text-[#3E536E]">
              <th className="w-11 px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                #
              </th>
              <th className="px-3.5 py-2.5 border-r border-[#DCE6F4]">Month</th>
              <th className="px-3.5 py-2.5 text-right w-[140px]">Videos</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-6 py-12 text-center text-sm text-[#5C728F]">
                  Your monthly video counts will appear here once entries are added for you from the Content Calendar.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr key={row.monthKey} className="border-b border-[#DCE6F4] text-[13px] hover:bg-[#F2F7FE]">
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] tabular-nums text-[#5C728F] bg-[#F4F8FD]/70">
                    {idx + 1}
                  </td>
                  <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] font-medium text-[#0F1E33]">
                    {formatMonthLabel(row.monthKey)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0F1E33]">
                    {row.submittedCount}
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
                <td className="px-3.5 py-2.5 border-r border-[#DCE6F4]">All Months</td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                  {totalVideos}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
