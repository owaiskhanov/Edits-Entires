import type { PayrollBatch } from '../types/ledger';
import { formatCurrency, formatMonthLabel } from '../utils/ledger';

interface ExportHistorySheetProps {
  batches: PayrollBatch[];
}

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ExportHistorySheet({ batches }: ExportHistorySheetProps) {
  return (
    <div className="bg-white border border-[#E4E8EE] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[720px]">
          <thead>
            <tr className="bg-[#F3F5F8] border-b border-[#CFD6E0] text-xs font-medium text-[#4B586A]">
              <th className="w-11 px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                #
              </th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE]">Timestamp</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE]">Period</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE]">Action</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Approved Videos</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Editors</th>
              <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">Total Value</th>
              <th className="px-3 py-2.5">Note</th>
            </tr>
          </thead>
          <tbody>
            {batches.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-sm text-[#66758A]">
                  No payroll exports logged yet. Export a CSV report or mark a period paid from Editor Counts &amp; Payroll.
                </td>
              </tr>
            ) : (
              batches.map((b, idx) => (
                <tr key={b.batchId} className="border-b border-[#E4E8EE] text-[13px] hover:bg-[#F8F9FB]">
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] tabular-nums text-[#8A96A8] bg-[#FAFBFC]">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] font-mono text-xs tabular-nums text-[#4B586A] whitespace-nowrap">
                    {formatDateTime(b.createdAtMs)}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] font-medium text-[#141B24] whitespace-nowrap">
                    {formatMonthLabel(b.monthKey)}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-[#1D5E4A] font-medium whitespace-nowrap">
                    {b.exportType}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#141B24]">
                    {b.totalApprovedCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#4B586A]">
                    {b.totalEditors}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#141B24]">
                    {formatCurrency(b.totalAmount, b.currency)}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[#66758A]">
                    {b.note || `Exported by ${b.exportedByEmail}`}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
