'use client'

import { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  error: Error | null
}

/** Catches render errors in a view and shows an Arkham-style system-failure panel instead of a blank page. */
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
      <section className="nes-container is-dark with-title mx-auto flex w-full max-w-xl flex-col gap-5">
        <h2 className="title">Kapow!</h2>
        <p className="hud-label text-blood">Well, this view fell apart</p>
        <pre className="font-mono overflow-x-auto whitespace-pre-wrap break-words text-sm text-nes-muted">
          {this.state.error.message || 'Unknown error'}
        </pre>
        {process.env.NODE_ENV === 'development' && this.state.error.stack && (
          <details>
            <summary className="cursor-pointer">Stack trace</summary>
            <pre className="mt-2 overflow-x-auto text-xs">{this.state.error.stack}</pre>
          </details>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="nes-btn is-primary" onClick={this.handleReset}>
            Try Again
          </button>
          <button type="button" className="nes-btn" onClick={() => window.location.assign('/')}>
            Reload
          </button>
        </div>
      </section>
    )
  }
}

export default ErrorBoundary
