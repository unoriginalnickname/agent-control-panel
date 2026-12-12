import { useEffect } from 'react'
import type { Notice } from '../../api/notice'

/** How long a message stays before it fades by itself (ms). */
export const TOAST_MS = 12000

/** The message after a start or a log-in, over the terminal; it goes by itself after TOAST_MS. */
export function Toast({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, TOAST_MS)
    return () => {
      clearTimeout(t)
    }
  }, [notice, onDismiss])
  return (
    <div role="status" className={'toast status ' + (notice.error ? 'alarm' : 'ok')}>
      <span className="dot" />
      <span>{notice.text}</span>
      <button type="button" className="at-x" aria-label="Dismiss" onClick={onDismiss}>
        ×
      </button>
    </div>
  )
}
