import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface RouteErrorBoundaryProps {
  children: ReactNode
}

interface RouteErrorBoundaryState {
  hasError: boolean
  message: string
}

export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unable to load this page.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RouteErrorBoundary caught error:', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '50vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
        >
          <div
            style={{
              maxWidth: '440px',
              width: '100%',
              background: '#1e1f24',
              border: '1px solid #353740',
              borderRadius: '14px',
              padding: '1.75rem',
              color: '#f5f6fa',
              textAlign: 'center',
            }}
          >
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem' }}>
              Page Failed to Load
            </h2>
            <p style={{ margin: '0 0 1.25rem', color: '#b4b8c5', fontSize: '0.92rem' }}>
              A required application module could not be loaded. Please reload the page to try again.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                background: '#d62472',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.65rem 1.25rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
