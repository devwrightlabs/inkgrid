import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  failed: boolean;
}

/** Catches render errors so a broken screen shows a recovery card instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('InkGrid screen error', error.message, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-[430px] p-4">
        <section className="rounded-3xl border border-[#F0C9BA] bg-[#FFF6F2] p-5" role="alert">
          <h1 className="text-lg font-bold text-[#9A3412]">This screen could not load</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6B3A2A]">
            Your saved puzzles and streaks are still on this device. Reload to try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2B2A6B] px-4 text-sm font-extrabold text-white"
          >
            Back to InkGrid home
          </button>
        </section>
      </main>
    );
  }
}
