import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorName: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorName: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const name =
      error instanceof Error && error.name
        ? error.name
        : 'RenderError';
    return { hasError: true, errorName: name };
  }

  componentDidCatch(_error: unknown) {
    // Intentionally avoid logging sensitive payloads or stack dumps in production
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] flex items-center justify-center p-4 sm:p-6 font-body">
          <div className="w-full max-w-md rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-6 sm:p-8 text-center space-y-4 shadow-lg">
            <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-[var(--color-ink)]">
                Something went wrong
              </h1>
              <p className="text-xs sm:text-sm text-[var(--color-muted)]">
                We encountered an unexpected display issue while loading this page. Please reload to continue.
              </p>
              {this.state.errorName && (
                <p className="text-[11px] font-mono text-[var(--color-muted)] pt-1">
                  Code: {this.state.errorName}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0055D4] hover:bg-[#0044AA] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
