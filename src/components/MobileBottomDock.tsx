import { Calendar, Download, FileSpreadsheet, History, Plus, Receipt } from 'lucide-react';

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
  onNewEntry,
}: MobileBottomDockProps) {
  return (
    <>
      {/* Floating New Entry Icon Button (Mobile Admin Only) */}
      {isAdminView && (
        <button
          type="button"
          onClick={onNewEntry}
          aria-label="Add new video entry"
          className="fixed right-4 bottom-[4.75rem] z-40 w-13 h-13 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-95 text-white shadow-lg flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] md:hidden no-print"
        >
          <Plus className="w-6 h-6" strokeWidth={2.25} aria-hidden="true" />
        </button>
      )}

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
