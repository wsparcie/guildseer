'use client'

import { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  error: Error | null
}

/** Catches render errors in a view and shows the error with a retry instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo)
  }

  handleReset = () => {
    this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.fallback) return this.props.fallback

    return (
      <section className="panel mx-auto flex w-full max-w-xl flex-col gap-4">
        <header className="panel-head">
          <h2 className="panel-title">This view failed to load</h2>
        </header>
        <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm text-crimson">
          {this.state.error.message || 'Unknown error'}
        </pre>
        {process.env.NODE_ENV === 'development' && this.state.error.stack && (
          <details className="text-fg-muted">
            <summary className="cursor-pointer text-sm">Stack trace</summary>
            <pre className="mt-2 overflow-x-auto text-xs">{this.state.error.stack}</pre>
          </details>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={this.handleReset}>
            Try again
          </button>
          <button type="button" className="btn" onClick={() => window.location.assign('/')}>
            Reload
          </button>
        </div>
      </section>
    )
  }
}

export default ErrorBoundary
