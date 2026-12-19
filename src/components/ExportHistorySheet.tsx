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
    <div className="bg-white border border-[#DCE6F4] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[720px]">
          <thead>
            <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC] text-xs font-medium text-[#3E536E]">
              <th className="w-11 px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                #
              </th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4]">Timestamp</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4]">Period</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4]">Action</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Approved Videos</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Editors</th>
              <th className="px-3 py-2.5 border-r border-[#DCE6F4] text-right">Total Value</th>
              <th className="px-3 py-2.5">Note</th>
            </tr>
          </thead>
          <tbody>
            {batches.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-sm text-[#5C728F]">
                  No payroll exports logged yet. Export a CSV report or mark a period paid from Payroll.
                </td>
              </tr>
            ) : (
              batches.map((b, idx) => (
                <tr key={b.batchId} className="border-b border-[#DCE6F4] text-[13px] hover:bg-[#F2F7FE]">
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] tabular-nums text-[#5C728F] bg-[#F4F8FD]/70">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] font-mono text-xs tabular-nums text-[#3E536E] whitespace-nowrap">
                    {formatDateTime(b.createdAtMs)}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] font-medium text-[#0F1E33] whitespace-nowrap">
                    {formatMonthLabel(b.monthKey)}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-[#2563EB] font-medium whitespace-nowrap">
                    {b.exportType}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#0F1E33]">
                    {b.totalApprovedCount}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#3E536E]">
                    {b.totalEditors}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums text-[#0F1E33]">
                    {formatCurrency(b.totalAmount, b.currency)}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[#5C728F]">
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
