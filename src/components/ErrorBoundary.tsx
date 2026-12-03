import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';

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
    let cleanMessage = 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        cleanMessage = `Database permission or sync error during ${parsed.operationType ?? 'operation'} (${parsed.path ?? 'unknown path'}): ${parsed.error}`;
      }
    } catch {
      if (error.message && !error.message.startsWith('{')) {
        cleanMessage = error.message;
      }
    }
    return { hasError: true, message: cleanMessage };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07111F] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#13243A] border border-[#FF3B4A]/45 rounded-xl p-6 text-[#F5F8FF]">
            <div className="flex items-start gap-3">
              <AlertOctagon className="w-5 h-5 text-[#FF3B4A] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#F5F8FF]">
                  Something Went Wrong
                </h1>
                <p className="mt-1.5 text-sm text-[#A8B5C7] leading-relaxed">{this.state.message}</p>
                <button
                  type="button"
                  onClick={() => this.setState({ hasError: false, message: '' })}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#07111F] bg-[#00D4FF] hover:bg-[#38DFFF] rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Return to App</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
