'use client';

import React from 'react';
import { logger } from '@/lib/logger';

type Props = {
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

type State = {
  hasError: boolean;
};

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.warn('UI error boundary caught an error', {
      error: error.message,
      stack: error.stack || null,
      componentStack: errorInfo.componentStack || null,
    });
  }

  private resetBoundary = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="m-4 rounded-lg border border-blue-300 bg-blue-50 p-4 text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/20 dark:text-blue-300">
          <p className="text-sm font-semibold">Something went wrong in this section.</p>
          <p className="mt-1 text-xs">The page recovered with a safe fallback.</p>
          <button
            type="button"
            className="mt-3 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 transition-colors"
            onClick={this.resetBoundary}
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
