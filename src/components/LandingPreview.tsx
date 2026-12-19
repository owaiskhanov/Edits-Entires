import { PRIMARY_ADMIN_EMAIL } from '../types/ledger';

interface LandingPreviewProps {
  authError: string;
  isSigningIn: boolean;
  onSignIn: () => void;
}

export function LandingPreview({ authError, isSigningIn, onSignIn }: LandingPreviewProps) {
  return (
    <div className="min-h-screen bg-[#F4F8FD] flex flex-col">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DCE6F4]">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#ledger"
            className="font-display text-lg font-semibold tracking-tight text-[#0F1E33] whitespace-nowrap shrink-0"
          >
            Stalite Ledger
          </a>

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        <section id="ledger" className="max-w-[1360px] mx-auto px-6 py-12">
          {authError && (
            <div
              className="mb-5 px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA]"
              role="alert"
            >
              {authError}
            </div>
          )}

          <div className="bg-white border border-[#DCE6F4] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left min-w-[780px]">
                <thead>
                  <tr className="bg-[#EAF2FC] border-b border-[#C3D4EC] text-xs font-medium text-[#3E536E]">
                    <th className="w-11 px-3 py-2.5 border-r border-[#DCE6F4] text-center font-mono text-[11px] text-[#5C728F]">
                      #
                    </th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[120px]">Date</th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[140px]">Editor</th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[170px]">Brand</th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4]">Video Title</th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[110px]">Link</th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[86px] text-right">Length</th>
                    <th className="px-3 py-2.5 border-r border-[#DCE6F4] w-[120px]">Approval</th>
                    <th className="px-3 py-2.5 w-[96px]">Payroll</th>
                  </tr>
                </thead>
              </table>
            </div>
            <div className="px-6 py-24 text-center">
              <p className="font-display text-base font-semibold text-[#0F1E33]">
                Stalite Ledger
              </p>
              <p className="mt-1.5 text-xs text-[#5C728F]">
                Sign in with Google to open your sheet.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="mt-5 px-5 py-2.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DCE6F4] bg-white">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#5C728F]">
          <span>Stalite Ledger</span>
          <span>Admin: {PRIMARY_ADMIN_EMAIL}</span>
        </div>
      </footer>
    </div>
  );
}
