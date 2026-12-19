import { Calendar, Download, FileSpreadsheet, History, Receipt } from 'lucide-react';

interface MobileBottomDockProps {
  isAdminView: boolean;
  adminTab: 'videos' | 'payroll' | 'exports';
  editorTab: 'videos' | 'monthly';
  onSelectAdminTab: (tab: 'videos' | 'payroll' | 'exports') => void;
  onSelectEditorTab: (tab: 'videos' | 'monthly') => void;
  onExportCsv: () => void;
  onNewEntry: () => void;
}

export function MobileBottomDock({
  isAdminView,
  adminTab,
  editorTab,
  onSelectAdminTab,
  onSelectEditorTab,
  onExportCsv,
}: MobileBottomDockProps) {
  return (
    <>
      {/* Bottom Navigation Dock (Mobile Only, 56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DCE6F4] pb-[env(safe-area-inset-bottom)] md:hidden no-print"
      >
        <div className="h-14 flex items-stretch">
          {isAdminView ? (
            <>
              <button
                type="button"
                onClick={() => onSelectAdminTab('videos')}
                aria-current={adminTab === 'videos' ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 transition-colors cursor-pointer min-h-[44px] ${
                  adminTab === 'videos'
                    ? 'border-[#2563EB] text-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                }`}
              >
                <FileSpreadsheet className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">Videos</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectAdminTab('payroll')}
                aria-current={adminTab === 'payroll' ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 transition-colors cursor-pointer min-h-[44px] ${
                  adminTab === 'payroll'
                    ? 'border-[#2563EB] text-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                }`}
              >
                <Receipt className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">Payroll</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectAdminTab('exports')}
                aria-current={adminTab === 'exports' ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 transition-colors cursor-pointer min-h-[44px] ${
                  adminTab === 'exports'
                    ? 'border-[#2563EB] text-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                }`}
              >
                <History className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">Exports</span>
              </button>

              <button
                type="button"
                onClick={onExportCsv}
                className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 border-transparent text-[#3E536E] hover:text-[#2563EB] transition-colors cursor-pointer min-h-[44px]"
              >
                <Download className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">CSV</span>
              </button>

              <a
                href="/cc"
                className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 border-transparent text-[#3E536E] hover:text-[#2563EB] transition-colors min-h-[44px]"
              >
                <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">Calendar</span>
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onSelectEditorTab('videos')}
                aria-current={editorTab === 'videos' ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 transition-colors cursor-pointer min-h-[44px] ${
                  editorTab === 'videos'
                    ? 'border-[#2563EB] text-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                }`}
              >
                <FileSpreadsheet className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">My Videos</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectEditorTab('monthly')}
                aria-current={editorTab === 'monthly' ? 'page' : undefined}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium border-t-2 transition-colors cursor-pointer min-h-[44px] ${
                  editorTab === 'monthly'
                    ? 'border-[#2563EB] text-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-transparent text-[#5C728F] hover:text-[#0F1E33]'
                }`}
              >
                <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="whitespace-nowrap">Monthly Count</span>
              </button>
            </>
          )}
        </div>
      </nav>
    </>
  );
}
