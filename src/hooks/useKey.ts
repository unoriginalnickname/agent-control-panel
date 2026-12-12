import { useEffect, useRef } from 'react'

/**
 * Calls `fn` on a key press anywhere in the window (Escape closes a dialog). `fn` may change on every render: the
 * listener is added once and always calls the newest one.
 */
export function useKey(key: string, fn: (e: KeyboardEvent) => void): void {
  const latest = useRef(fn)
  useEffect(() => {
    latest.current = fn
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === key) latest.current(e)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [key])
}
