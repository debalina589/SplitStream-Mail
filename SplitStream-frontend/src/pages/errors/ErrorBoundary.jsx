import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, refId: null };
  }

  static getDerivedStateFromError() {
    return { hasError: true, refId: `ERR-${Date.now().toString(36).toUpperCase()}` };
  }

  componentDidCatch(error) {
    // Log only error name and a reference ID — never email content or stack traces to external services
    console.error(`[ErrorBoundary] ${error.name} — ref: ${this.state.refId}`);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[50vh] p-6 text-center">
          <div className="text-5xl mb-4" aria-hidden="true">⚠️</div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Please refresh the page. If the problem continues, contact support.
          </p>
          {this.state.refId && (
            <p className="mt-1 text-xs text-gray-400 font-mono">Ref: {this.state.refId}</p>
          )}
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary hover:bg-blue-700 cursor-pointer"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={() => { window.location.href = '/'; }}
              className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-700 text-sm font-medium rounded-md text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
