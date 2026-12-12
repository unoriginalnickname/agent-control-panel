import { useCallback, useEffect, useRef, useState } from 'react'
import { getJson } from '../api/client'
import { errorText } from '../lib/errors'

export interface ApiResource<T> {
  data: T | null
  error: string | null
  /** Fetch now (resolves when the answer is in). */
  reload: () => Promise<void>
  /** Put a local answer in place (a POST that answered with the new data); it wins over any poll on its way. */
  set: (data: T) => void
}

/**
 * GET a hub route, again every `ms` (0 or null = once) while `on`. Errors keep the last good data (a hung server
 * gives up after the client's TIMEOUT_MS).
 * Only the newest request may set the data (an old poll answering late never overwrites a newer answer); the poll
 * pauses while the browser tab is hidden and reloads at once when it is shown again.
 */
export function useApi<T>(url: string | null, ms: number | null = 20000, on = true): ApiResource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const alive = useRef(true)
  const seq = useRef(0)

  const reload = useCallback((): Promise<void> => {
    if (!url) return Promise.resolve()
    const mine = ++seq.current
    const current = () => alive.current && mine === seq.current
    return getJson<T>(url)
      .then((d) => {
        if (!current()) return
        setData(d)
        setError(null)
      })
      .catch((e: unknown) => {
        if (!current()) return
        setError(errorText(e))
      })
  }, [url])

  const set = useCallback((d: T) => {
    seq.current++
    setData(d)
  }, [])

  useEffect(() => {
    alive.current = true
    if (!on) {
      return () => {
        alive.current = false
      }
    }
    void reload()
    let timer: ReturnType<typeof setInterval> | null = null
    const start = () => {
      if (ms && !timer) timer = setInterval(() => void reload(), ms)
    }
    const stop = () => {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    }
    const onVisibility = () => {
      if (document.hidden) stop()
      else {
        void reload()
        start()
      }
    }
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      alive.current = false
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [reload, ms, on])

  return { data, error, reload, set }
}
