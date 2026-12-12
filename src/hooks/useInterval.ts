import { useEffect } from 'react'

/** Calls `fn` every `ms` while `on`. */
export function useInterval(fn: () => unknown, ms: number, on = true): void {
  useEffect(() => {
    if (!on) return
    const t = setInterval(fn, ms)
    return () => {
      clearInterval(t)
    }
  }, [fn, ms, on])
}
