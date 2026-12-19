import { PRIMARY_ADMIN_EMAIL } from '../types/ledger';

interface LandingPreviewProps {
  authError: string;
  isSigningIn: boolean;
  onSignIn: () => void;
}

export function LandingPreview({ authError, isSigningIn, onSignIn }: LandingPreviewProps) {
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
              href="#ledger"
              className="hover:text-[#141B24] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ledger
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
        <section id="overview" className="max-w-[1360px] mx-auto px-6 pt-16 pb-12">
          <div className="max-w-3xl">
            <h1 className="font-display text-4xl sm:text-[46px] font-semibold tracking-[-0.025em] leading-[1.12] text-[#141B24] [text-wrap:balance]">
              Calm, spreadsheet-clear tracking for short-form video edits.
            </h1>
            <p className="mt-4 text-base text-[#4B586A] leading-relaxed max-w-2xl">
              Editors submit reels and shorts in a quiet sheet, approvals lock each video count, and{' '}
              <span className="font-mono text-[14px] text-[#141B24]">{PRIMARY_ADMIN_EMAIL}</span>{' '}
              exports monthly payroll reports in one click.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSigningIn ? 'Connecting Google...' : 'Continue with Google'}
              </button>
              <a
                href="#workflow"
                className="text-sm font-medium text-[#4B586A] hover:text-[#141B24] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                How it works
              </a>
            </div>

            {authError && (
              <p className="mt-4 text-xs text-[#B42318]" role="alert">
                {authError}
              </p>
            )}
          </div>
        </section>

        {/* Empty Ledger Structure (no dummy entries) */}
        <section id="ledger" className="max-w-[1360px] mx-auto px-6 pb-16">
          <div className="bg-white border border-[#E4E8EE] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left min-w-[760px]">
                <thead>
                  <tr className="bg-[#F3F5F8] border-b border-[#CFD6E0] text-xs font-medium text-[#4B586A]">
                    <th className="w-11 px-3 py-2.5 border-r border-[#E4E8EE] text-center font-mono text-[11px] text-[#66758A]">
                      #
                    </th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[120px]">Date</th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[150px]">Editor</th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE]">Video Title</th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[100px]">Format</th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[120px]">Link</th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[90px] text-right">Length</th>
                    <th className="px-3 py-2.5 border-r border-[#E4E8EE] w-[120px]">Approval</th>
                    <th className="px-3 py-2.5 w-[100px]">Payroll</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={9} className="px-6 py-16 text-center">
                      <p className="text-sm font-medium text-[#141B24]">
                        Your live sheet is ready
                      </p>
                      <p className="mt-1.5 text-xs text-[#66758A] max-w-md mx-auto leading-relaxed">
                        Sign in with Google to log your short-form videos or open the admin payroll ledger.
                      </p>
                      <button
                        type="button"
                        onClick={onSignIn}
                        disabled={isSigningIn}
                        className="mt-5 px-4 py-2 text-xs font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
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
