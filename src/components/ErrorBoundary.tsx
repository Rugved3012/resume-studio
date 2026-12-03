import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  label?: string;
  /** Full-screen variant for the app root. */
  fullScreen?: boolean;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary${this.props.label ? `:${this.props.label}` : ''}]`, error, info.componentStack);
  }

  private reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    const body = (
      <div className="flex max-w-md flex-col items-center gap-3 rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm dark:border-red-500/30 dark:bg-zinc-900">
        <AlertTriangle className="h-6 w-6 text-red-500" />
        <div>
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Something went wrong{this.props.label ? ` in the ${this.props.label}` : ''}.</div>
          <div className="mt-1 break-words font-mono text-[11px] text-zinc-500">{this.state.error.message}</div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={this.reset} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
            <RotateCcw className="h-3.5 w-3.5" /> Try again
          </button>
          {this.props.fullScreen && (
            <button type="button" onClick={() => window.location.reload()} className="h-8 rounded-md border border-zinc-200 px-3 text-xs font-medium dark:border-zinc-700">
              Reload app
            </button>
          )}
        </div>
        <p className="text-[11px] text-zinc-400">Your data is saved locally. Undo (Ctrl+Z) may revert the change that caused this.</p>
      </div>
    );
    return this.props.fullScreen ? <div className="flex h-full items-center justify-center p-6">{body}</div> : <div className="flex justify-center p-6">{body}</div>;
  }
}
