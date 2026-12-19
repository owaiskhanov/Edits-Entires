import { useMemo, useState } from 'react';
import { PREVIEW_SUBMISSIONS, PREVIEW_USERS } from '../data/previewData';
import {
  PRIMARY_ADMIN_EMAIL,
  SUBMISSION_STATUSES,
  type SortDirection,
  type SortKey,
  type SubmissionStatus,
} from '../types/ledger';
import {
  buildLineItemsCsv,
  buildPayrollSummaryCsv,
  collectAvailableMonths,
  computeEditorPayrollRows,
  computeMonthlyEditorBreakdown,
  filterSubmissions,
  formatMonthLabel,
  sortSubmissions,
  triggerCsvDownload,
} from '../utils/ledger';
import { MonthlyCountSheet } from './MonthlyCountSheet';
import { PayrollSheet } from './PayrollSheet';
import { SubmissionsSheet } from './SubmissionsSheet';

interface LandingPreviewProps {
  authError: string;
  isSigningIn: boolean;
  onSignIn: () => void;
}

type PreviewTab = 'all' | 'payroll' | 'editor';

export function LandingPreview({ authError, isSigningIn, onSignIn }: LandingPreviewProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('all');
  const [monthKey, setMonthKey] = useState<string>('2026-12');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubmissionStatus>('ALL');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('deliveredDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [notice, setNotice] = useState('');

  const months = useMemo(() => collectAvailableMonths(PREVIEW_SUBMISSIONS), []);

  const filteredAll = useMemo(() => {
    const base = filterSubmissions(PREVIEW_SUBMISSIONS, {
      search,
      monthKey,
      status: statusFilter,
      format: 'ALL',
      editorUid: 'ALL',
    });
    return sortSubmissions(base, sortKey, sortDirection);
  }, [monthKey, search, sortDirection, sortKey, statusFilter]);

  const payrollRows = useMemo(
    () => computeEditorPayrollRows(PREVIEW_SUBMISSIONS, PREVIEW_USERS, monthKey),
    [monthKey]
  );

  const mayaSubmissions = useMemo(
    () => PREVIEW_SUBMISSIONS.filter((s) => s.editorUid === 'prev_maya'),
    []
  );

  const mayaMonthly = useMemo(
    () => computeMonthlyEditorBreakdown(mayaSubmissions),
    [mayaSubmissions]
  );

  const handleToggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection(key === 'deliveredDate' ? 'desc' : 'asc');
    }
  };

  const handleExportSummary = () => {
    const csv = buildPayrollSummaryCsv(payrollRows, monthKey);
    triggerCsvDownload(`stalite-sample-payroll-${monthKey.toLowerCase()}.csv`, csv);
    setNotice('Downloaded sample payroll summary CSV.');
    setTimeout(() => setNotice(''), 3500);
  };

  const handleExportLineItems = () => {
    const scoped = filterSubmissions(PREVIEW_SUBMISSIONS, {
      search: '',
      monthKey,
      status: 'ALL',
      format: 'ALL',
      editorUid: 'ALL',
    });
    const csv = buildLineItemsCsv(scoped, PREVIEW_USERS, monthKey);
    triggerCsvDownload(`stalite-sample-videos-${monthKey.toLowerCase()}.csv`, csv);
    setNotice('Downloaded sample video line items CSV.');
    setTimeout(() => setNotice(''), 3500);
  };

  return (
    <div className="min-h-screen bg-[#FAFBFC] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E4E8EE]">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="font-display text-lg font-semibold tracking-tight text-[#141B24] whitespace-nowrap shrink-0"
          >
            Stalite Ledger
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#4B586A]" aria-label="Primary">
            <a
              href="#overview"
              className="hover:text-[#141B24] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#sheet-preview"
              className="hover:text-[#141B24] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Live Sheet
            </a>
            <a
              href="#workflow"
              className="hover:text-[#141B24] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Airy Editorial Hero */}
        <section id="overview" className="max-w-[1360px] mx-auto px-6 pt-9 pb-7">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl sm:text-[42px] font-semibold tracking-[-0.025em] leading-[1.12] text-[#141B24] [text-wrap:balance]">
              Calm, spreadsheet-clear tracking for short-form video edits.
            </h1>
            <p className="mt-3 text-[15px] sm:text-base text-[#4B586A] leading-relaxed max-w-2xl">
              Editors submit reels and shorts in a quiet sheet, approvals lock each video count, and{' '}
              <span className="font-mono text-[13px] sm:text-[14px] text-[#141B24]">{PRIMARY_ADMIN_EMAIL}</span>{' '}
              exports monthly payroll reports in one click.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSigningIn ? 'Connecting Google...' : 'Continue with Google'}
              </button>
              <a
                href="#sheet-preview"
                className="text-sm font-medium text-[#4B586A] hover:text-[#141B24] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Explore sample sheet
              </a>
            </div>

            {authError && (
              <p className="mt-4 text-xs text-[#B42318]" role="alert">
                {authError}
              </p>
            )}
          </div>
        </section>

        {/* Full-Width Interactive Spreadsheet Preview */}
        <section id="sheet-preview" className="max-w-[1360px] mx-auto px-6 pb-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-[#CFD6E0] mb-4">
            <div className="flex items-center gap-5 sm:gap-6 overflow-x-auto" role="tablist" aria-label="Sample worksheets">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'all'}
                onClick={() => setActiveTab('all')}
                className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'all'
                    ? 'border-[#1D5E4A] text-[#141B24]'
                    : 'border-transparent text-[#66758A] hover:text-[#141B24]'
                }`}
              >
                All Videos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'payroll'}
                onClick={() => setActiveTab('payroll')}
                className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'payroll'
                    ? 'border-[#1D5E4A] text-[#141B24]'
                    : 'border-transparent text-[#66758A] hover:text-[#141B24]'
                }`}
              >
                Payroll Counts
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'editor'}
                onClick={() => setActiveTab('editor')}
                className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'editor'
                    ? 'border-[#1D5E4A] text-[#141B24]'
                    : 'border-transparent text-[#66758A] hover:text-[#141B24]'
                }`}
              >
                Monthly Count
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pb-2.5">
              <span className="col-span-2 sm:col-span-1 text-[11px] text-[#66758A] sm:mr-1 whitespace-nowrap">
                Sample preview
              </span>

              <label htmlFor="preview-month" className="sr-only">
                Filter month
              </label>
              <select
                id="preview-month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full sm:w-auto px-2.5 py-1.5 text-xs font-mono text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
              >
                <option value="ALL">All Months</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>

              {activeTab === 'all' && (
                <>
                  <label htmlFor="preview-status" className="sr-only">
                    Filter approval status
                  </label>
                  <select
                    id="preview-status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'ALL' | SubmissionStatus)}
                    className="w-full sm:w-auto px-2.5 py-1.5 text-xs text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
                  >
                    <option value="ALL">All Statuses</option>
                    {SUBMISSION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="preview-search" className="sr-only">
                    Search sample videos
                  </label>
                  <input
                    id="preview-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter title or editor..."
                    className="col-span-2 sm:col-span-1 w-full sm:w-52 px-2.5 py-1.5 text-xs text-[#141B24] bg-white border border-[#CFD6E0] focus:outline-none focus:border-[#1D5E4A]"
                  />
                </>
              )}
            </div>
          </div>

          {notice && (
            <div className="mb-3 px-3 py-2 text-xs text-[#146C43] bg-[#F0F8F4] border border-[#C6E5D5]">
              {notice}
            </div>
          )}

          {activeTab === 'all' && (
            <SubmissionsSheet
              rows={filteredAll}
              isAdmin
              currentUid="prev_admin"
              readOnlyPreview
              sortKey={sortKey}
              sortDirection={sortDirection}
              selectedIds={new Set()}
              onToggleSort={handleToggleSort}
              onToggleSelect={() => {}}
              onToggleSelectAll={() => {}}
            />
          )}

          {activeTab === 'payroll' && (
            <PayrollSheet
              rows={payrollRows}
              monthKey={monthKey}
              readOnlyPreview
              onExportSummaryCsv={handleExportSummary}
              onExportLineItemsCsv={handleExportLineItems}
            />
          )}

          {activeTab === 'editor' && <MonthlyCountSheet rows={mayaMonthly} />}
        </section>

        {/* Quiet 3-Step Workflow Strip */}
        <section id="workflow" className="border-t border-[#E4E8EE] bg-white">
          <div className="max-w-[1360px] mx-auto px-6 py-14">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              <div>
                <div className="font-mono text-xs text-[#66758A]">01</div>
                <h2 className="mt-2 font-display text-base font-semibold text-[#141B24]">
                  Standard editor sign-in
                </h2>
                <p className="mt-2 text-sm text-[#4B586A] leading-relaxed">
                  Any editor can sign in with Google to receive their own private sheet for posting reel and short-form video links.
                </p>
              </div>
              <div>
                <div className="font-mono text-xs text-[#66758A]">02</div>
                <h2 className="mt-2 font-display text-base font-semibold text-[#141B24]">
                  Clear approval workflow
                </h2>
                <p className="mt-2 text-sm text-[#4B586A] leading-relaxed">
                  Review each link, approve finished edits, or request changes with inline notes. Approved entries lock automatically so counts stay reliable.
                </p>
              </div>
              <div>
                <div className="font-mono text-xs text-[#66758A]">03</div>
                <h2 className="mt-2 font-display text-base font-semibold text-[#141B24]">
                  Background payroll exports
                </h2>
                <p className="mt-2 text-sm text-[#4B586A] leading-relaxed">
                  Set per-video rates per editor, track paid and unpaid approved counts each month, and download clean CSV summaries for payroll.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E4E8EE] bg-[#FAFBFC]">
        <div className="max-w-[1360px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#66758A]">
          <span>Stalite Ledger</span>
          <span>Admin account: {PRIMARY_ADMIN_EMAIL}</span>
        </div>
      </footer>
    </div>
  );
}
