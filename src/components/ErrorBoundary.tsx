import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = 'Something went wrong while loading the ledger.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `Access error during ${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'data'}: ${parsed.error}`;
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Ledger ErrorBoundary caught:', error, info);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFBFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E8EE] p-8">
            <h1 className="font-display text-xl font-semibold text-[#141B24]">
              Unable to load sheet
            </h1>
            <p className="mt-2 text-sm text-[#4B586A] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#1D5E4A] hover:bg-[#174C3C] transition-colors cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
