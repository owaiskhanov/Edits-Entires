import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { PAYROLL_CURRENCIES, type EditorPayrollRow } from '../types/ledger';
import { formatCurrency, formatMonthLabel, sanitizeRate } from '../utils/ledger';

interface PayrollSheetProps {
  rows: EditorPayrollRow[];
  monthKey: string;
  readOnlyPreview?: boolean;
  onUpdateRate?: (editorUid: string, rate: number, currency: string) => Promise<void>;
  onExportSummaryCsv: () => void;
  onExportLineItemsCsv: () => void;
  onMarkMonthPaid?: () => void;
}

export function PayrollSheet({
  rows,
  monthKey,
  readOnlyPreview = false,
  onUpdateRate,
  onExportSummaryCsv,
  onExportLineItemsCsv,
  onMarkMonthPaid,
}: PayrollSheetProps) {
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [draftRate, setDraftRate] = useState('');
  const [draftCurrency, setDraftCurrency] = useState('USD');
  const [rateError, setRateError] = useState('');
  const [savingUid, setSavingUid] = useState<string | null>(null);

  const totalSubmitted = rows.reduce((acc, r) => acc + r.submittedCount, 0);
  const totalPending = rows.reduce((acc, r) => acc + r.pendingCount, 0);
  const totalChanges = rows.reduce((acc, r) => acc + r.changesCount, 0);
  const totalApproved = rows.reduce((acc, r) => acc + r.approvedCount, 0);
  const totalUnpaidApproved = rows.reduce((acc, r) => acc + r.unpaidApprovedCount, 0);
  const totalPaidApproved = rows.reduce((acc, r) => acc + r.paidApprovedCount, 0);

  // Sum payouts by currency so mixed currencies never produce misleading sums
  const uniqueCurrencies = Array.from(new Set(rows.map((r) => r.currency || 'USD')));
  const primaryCurrency = uniqueCurrencies.length === 1 ? uniqueCurrencies[0] : 'USD';
  const totalPayoutDue = rows.reduce((acc, r) => acc + r.payoutDue, 0);
  const totalPaidAmount = rows.reduce((acc, r) => acc + r.paidAmount, 0);
  const hasMixedCurrencies = uniqueCurrencies.length > 1;

  const startEditRate = (row: EditorPayrollRow) => {
    setEditingUid(row.editorUid);
    setDraftRate(String(row.payRatePerVideo));
    setDraftCurrency(row.currency || 'USD');
    setRateError('');
  };

  const commitRate = async (editorUid: string) => {
    const valid = sanitizeRate(draftRate);
    if (valid === null) {
      setRateError('Enter 0–100000');
      return;
    }
    if (!onUpdateRate) return;
    setSavingUid(editorUid);
    setRateError('');
    try {
      await onUpdateRate(editorUid, valid, draftCurrency);
      setEditingUid(null);
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="text-xs text-[#66758A]">
          Showing approved edit counts for{' '}
          <span className="font-medium text-[#141B24]">{formatMonthLabel(monthKey)}</span>. Only{' '}
          <span className="font-medium text-[#141B24]">Approved</span> videos count toward payouts.
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportSummaryCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Summary CSV
          </button>
          <button
            type="button"
            onClick={onExportLineItemsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141B24] bg-white border border-[#CFD6E0] hover:bg-[#F3F5F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Line Items CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4B586A] bg-white border border-[#CFD6E0] hover:bg-[#F3F5F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print
          </button>
          {!readOnlyPreview && onMarkMonthPaid && totalUnpaidApproved > 0 && (
            <button
              type="button"
              onClick={onMarkMonthPaid}
              className="px-3 py-1.5 text-xs font-medium text-[#1D5E4A] bg-white border border-[#1D5E4A]/40 hover:bg-[#1D5E4A]/[0.05] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Mark {totalUnpaidApproved} Unpaid as Paid
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#E4E8EE] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[900px]">
            <thead>
              <tr className="bg-[#F3F5F8] border-b border-[#CFD6E0] text-xs font-medium text-[#4B586A]">
                <th className="w-11 px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                  #
                </th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] min-w-[200px]">Editor</th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap">Submitted</th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap">Pending</th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap">Changes Req.</th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap text-[#146C43]">
                  Approved
                </th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap">Unpaid</th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap">Paid</th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap min-w-[155px]">
                  Rate / Video
                </th>
                <th className="px-3 py-2.5 border-r border-[#E4E8EE] text-right whitespace-nowrap">
                  Payout Due
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Already Paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-6 py-12 text-center text-sm text-[#66758A]">
                    No editor records found for {formatMonthLabel(monthKey)}.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const isEditing = editingUid === row.editorUid;
                  return (
                    <tr
                      key={row.editorUid}
                      className="border-b border-[#E4E8EE] text-[13px] hover:bg-[#F8F9FB] transition-colors"
                    >
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] tabular-nums text-[#8A96A8] bg-[#FAFBFC]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE]">
                        <div className="font-medium text-[#141B24]">{row.editorName}</div>
                        <div className="text-[11px] text-[#66758A] font-mono truncate max-w-[240px]">
                          {row.email || '—'}
                        </div>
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
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#141B24]">
                        {row.unpaidApprovedCount}
                      </td>
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#66758A]">
                        {row.paidApprovedCount}
                      </td>
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right">
                        {isEditing ? (
                          <div className="flex flex-col items-end gap-1">
                            <div className="inline-flex items-center gap-1">
                              <select
                                aria-label="Currency"
                                value={draftCurrency}
                                onChange={(e) => setDraftCurrency(e.target.value)}
                                className="px-1.5 py-1 text-xs font-mono border border-[#CFD6E0] bg-white focus:outline-none focus:border-[#1D5E4A]"
                              >
                                {PAYROLL_CURRENCIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100000"
                                aria-label={`Pay rate for ${row.editorName}`}
                                value={draftRate}
                                onChange={(e) => setDraftRate(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void commitRate(row.editorUid);
                                  if (e.key === 'Escape') setEditingUid(null);
                                }}
                                className="w-20 px-2 py-1 text-xs font-mono tabular-nums text-right border border-[#1D5E4A] bg-white focus:outline-none"
                                autoFocus
                              />
                            </div>
                            <div className="inline-flex items-center gap-2 text-[11px]">
                              {rateError && <span className="text-[#B42318]">{rateError}</span>}
                              <button
                                type="button"
                                disabled={savingUid === row.editorUid}
                                onClick={() => void commitRate(row.editorUid)}
                                className="font-medium text-[#1D5E4A] hover:underline cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUid(null)}
                                className="text-[#66758A] hover:text-[#141B24] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : readOnlyPreview || !onUpdateRate ? (
                          <span className="font-mono text-xs tabular-nums text-[#4B586A]">
                            {formatCurrency(row.payRatePerVideo, row.currency)}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditRate(row)}
                            title="Click to edit per-video rate"
                            className="font-mono text-xs tabular-nums text-[#141B24] hover:text-[#1D5E4A] hover:underline cursor-pointer"
                          >
                            {formatCurrency(row.payRatePerVideo, row.currency)}
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums font-medium text-[#141B24]">
                        {formatCurrency(row.payoutDue, row.currency)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#66758A]">
                        {formatCurrency(row.paidAmount, row.currency)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {rows.length > 0 && (
              <tfoot>
                <tr className="bg-[#F3F5F8] border-t border-[#CFD6E0] text-xs font-semibold text-[#141B24]">
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                    Σ
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE]">
                    Total ({rows.length} {rows.length === 1 ? 'editor' : 'editors'})
                  </td>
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
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums">
                    {totalUnpaidApproved}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#66758A]">
                    {totalPaidApproved}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right text-[#66758A] font-normal">
                    {hasMixedCurrencies ? 'Mixed' : primaryCurrency}
                  </td>
                  <td className="px-3 py-2.5 border-r border-[#E4E8EE] text-right font-mono tabular-nums text-[#1D5E4A]">
                    {hasMixedCurrencies ? 'See rows' : formatCurrency(totalPayoutDue, primaryCurrency)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#66758A]">
                    {hasMixedCurrencies ? 'See rows' : formatCurrency(totalPaidAmount, primaryCurrency)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {!readOnlyPreview && (
        <p className="text-xs text-[#66758A] no-print">
          Tip: Click any editor&apos;s Rate / Video cell to adjust their payout rate and currency. Changes are saved immediately and kept private between you and that editor.
        </p>
      )}
    </div>
  );
}
