import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('A page failed to display:', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div role="alert" className="card p-6">
        <h2 className="section-title">Something went wrong</h2>
        <p className="mt-2 text-sm text-muted">
          This page could not be displayed. Try again, and if it keeps happening, reload the
          page or go to another page from the menu.
        </p>
        <button
          type="button"
          onClick={() => this.setState({ hasError: false })}
          className="btn btn-primary mt-4"
        >
          Try again
        </button>
      </div>
    )
  }
}