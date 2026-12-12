import { Component, type ErrorInfo, type ReactNode } from 'react'
import { traceEvent } from '../features/trace/trace'

const message = (e: unknown): string => (e instanceof Error ? e.message : String(e))
const details = (e: unknown): string => (e instanceof Error ? (e.stack ?? e.message) : String(e))

/**
 * One render error must not blank the whole hub: say what broke and offer a reload (the server keeps every state).
 */
export class ErrorGuard extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null }

  static getDerivedStateFromError(error: unknown) {
    return { error }
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('hub page error', error, info.componentStack)
    traceEvent('crash', { msg: message(error).slice(0, 140) })
  }

  override render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="crash" role="alert">
        <h1 className="big">The hub page hit an error</h1>
        <p className="sub">Nothing on the server changed. Reload to carry on; if it comes back, the error is below.</p>
        <pre className="code">{details(this.state.error).slice(0, 2000)}</pre>
        <button
          type="button"
          className="btn"
          onClick={() => {
            location.reload()
          }}
        >
          Reload
        </button>
      </div>
    )
  }
}
