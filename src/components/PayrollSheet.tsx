import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { PAYROLL_CURRENCIES, type EditorPayrollRow } from '../types/ledger';
import { formatCurrency, formatMonthLabel, sanitizeRate } from '../utils/ledger';

interface PayrollSheetProps {
  rows: EditorPayrollRow[];
  monthKey: string;
  onUpdateRate?: (editorUid: string, rate: number, currency: string) => Promise<void>;
  onExportSummaryCsv: () => void;
  onExportLineItemsCsv: () => void;
  onMarkMonthPaid?: () => void;
}

export function PayrollSheet({
  rows,
  monthKey,
  onUpdateRate,
  onExportLineItemsCsv,
}: PayrollSheetProps) {
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [draftRate, setDraftRate] = useState('');
  const [draftCurrency, setDraftCurrency] = useState('USD');
  const [rateError, setRateError] = useState('');
  const [savingUid, setSavingUid] = useState<string | null>(null);

  const totalVideos = rows.reduce((acc, r) => acc + r.submittedCount, 0);
  const uniqueCurrencies = Array.from(new Set(rows.map((r) => r.currency || 'USD')));
  const primaryCurrency = uniqueCurrencies.length === 1 ? uniqueCurrencies[0] : 'USD';
  const hasMixedCurrencies = uniqueCurrencies.length > 1;
  const totalEstimated = rows.reduce(
    (acc, r) => acc + Math.round(r.submittedCount * (Number.isFinite(r.payRatePerVideo) ? r.payRatePerVideo : 0) * 100) / 100,
    0
  );

  const startEditRate = (row: EditorPayrollRow) => {
    setEditingUid(row.editorUid);
    setDraftRate(String(row.payRatePerVideo));
    setDraftCurrency(row.currency || 'USD');
    setRateError('');
  };

  const commitRate = async (editorUid: string) => {
    const valid = sanitizeRate(draftRate);
    if (valid === null) {
      setRateError('Enter 0-100000');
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
        <div className="text-xs text-[#5C728F]">
          Showing total video counts for{' '}
          <span className="font-medium text-[#0F1E33]">{formatMonthLabel(monthKey)}</span>.
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportLineItemsCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Videos CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E536E] bg-white border border-[#C3D4EC] hover:bg-[#EAF2FC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#DCE6F4] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[640px]">
            <thead>
              <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC] text-xs font-medium text-[#3E536E]">
                <th className="w-11 px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                  #
                </th>
                <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] min-w-[220px]">Editor</th>
                <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-right whitespace-nowrap w-[120px]">
                  Videos
                </th>
                <th className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-right whitespace-nowrap min-w-[160px]">
                  Rate / Video
                </th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap w-[160px]">
                  Estimated Total
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-[#5C728F]">
                    No editor records found for {formatMonthLabel(monthKey)}.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const isEditing = editingUid === row.editorUid;
                  const estimated =
                    Math.round(
                      row.submittedCount *
                        (Number.isFinite(row.payRatePerVideo) ? row.payRatePerVideo : 0) *
                        100
                    ) / 100;
                  return (
                    <tr
                      key={row.editorUid}
                      className="border-b border-[#DCE6F4] text-[13px] hover:bg-[#F2F7FE] transition-colors"
                    >
                      <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] tabular-nums text-[#5C728F] bg-[#F4F8FD]/70">
                        {idx + 1}
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#DCE6F4]">
                        <div className="font-medium text-[#0F1E33]">{row.editorName}</div>
                        <div className="text-[11px] text-[#5C728F] font-mono truncate max-w-[260px]">
                          {row.email || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums font-semibold text-[#0F1E33]">
                        {row.submittedCount}
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-right">
                        {isEditing ? (
                          <div className="flex flex-col items-end gap-1">
                            <div className="inline-flex items-center gap-1">
                              <select
                                aria-label="Currency"
                                value={draftCurrency}
                                onChange={(e) => setDraftCurrency(e.target.value)}
                                className="px-1.5 py-1 text-xs font-mono border border-[#C3D4EC] bg-white focus:outline-none focus:border-[#2563EB]"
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
                                className="w-20 px-2 py-1 text-xs font-mono tabular-nums text-right border border-[#2563EB] bg-white focus:outline-none"
                                autoFocus
                              />
                            </div>
                            <div className="inline-flex items-center gap-2 text-[11px]">
                              {rateError && <span className="text-[#B91C1C]">{rateError}</span>}
                              <button
                                type="button"
                                disabled={savingUid === row.editorUid}
                                onClick={() => void commitRate(row.editorUid)}
                                className="font-medium text-[#2563EB] hover:underline cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUid(null)}
                                className="text-[#5C728F] hover:text-[#0F1E33] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : !onUpdateRate ? (
                          <span className="font-mono text-xs tabular-nums text-[#3E536E]">
                            {formatCurrency(row.payRatePerVideo, row.currency)}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditRate(row)}
                            title="Click to edit per-video rate"
                            className="font-mono text-xs tabular-nums text-[#0F1E33] hover:text-[#2563EB] hover:underline cursor-pointer"
                          >
                            {formatCurrency(row.payRatePerVideo, row.currency)}
                          </button>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-medium text-[#2563EB]">
                        {formatCurrency(estimated, row.currency)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {rows.length > 0 && (
              <tfoot>
                <tr className="bg-[#EAF2FC] border-t border-[#C3D4EC] text-xs font-semibold text-[#0F1E33]">
                  <td className="px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                    Σ
                  </td>
                  <td className="px-3.5 py-2.5 border-r border-[#DCE6F4]">
                    Total ({rows.length} {rows.length === 1 ? 'editor' : 'editors'})
                  </td>
                  <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-right font-mono tabular-nums">
                    {totalVideos}
                  </td>
                  <td className="px-3.5 py-2.5 border-r border-[#DCE6F4] text-right text-[#5C728F] font-normal">
                    {hasMixedCurrencies ? 'Mixed' : primaryCurrency}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#2563EB]">
                    {hasMixedCurrencies ? 'See rows' : formatCurrency(totalEstimated, primaryCurrency)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      <p className="text-xs text-[#5C728F] no-print">
        Tip: Click any editor&apos;s Rate / Video cell to adjust their per-video rate and currency.
      </p>
    </div>
  );
}
