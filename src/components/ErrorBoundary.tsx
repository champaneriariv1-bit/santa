import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#E9DDCB] text-[#33231F] flex items-center justify-center px-6 py-12">
          <div className="max-w-md w-full bg-[#F3ECE0] border border-[#33231F]/15 p-8 text-center">
            <p className="font-serif text-2xl font-semibold text-[#641F2B]">santa.</p>
            <h1 className="mt-4 font-serif text-3xl font-medium text-[#33231F]">
              Something went awry.
            </h1>
            <p className="mt-3 text-sm text-[#33231F]/75 leading-relaxed">
              Please refresh the page to continue. Your exchange data remains safely preserved on the server.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-7 min-h-[44px] px-6 py-2.5 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
