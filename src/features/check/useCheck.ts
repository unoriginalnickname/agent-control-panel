import { useEffect, useState } from 'react'
import { getJson, TIMEOUT_TEXT } from '../../api/client'
import type { CheckAnswer } from '../../api/types'
import { useNow } from '../../hooks/useNow'
import { errorText } from '../../lib/errors'

/** How often the page asks; the server looks as often. */
export const CHECK_POLL_MS = 5000
/** No answer for this long (while shown) = the server does not answer. */
export const CHECK_LATE_MS = 20000

export interface CheckView {
  /** The last answer, also when a later poll failed; null before the first. */
  answer: CheckAnswer | null
  /** The server answered, but not with the check (an older server, an error in it). */
  refused: string | null
  /** The server gave no answer at all. */
  silent: boolean
}

interface Seen {
  answer: CheckAnswer | null
  error: { text: string; silent: boolean } | null
  /** When an answer last came, or since when one is waited for. */
  at: number
}

/**
 * The server's always-on check (GET /api/check), asked again every CHECK_POLL_MS while the page is shown. One request at
 * a time: a hung server gets no pile of them, and its silence shows by the time since the last answer.
 */
export function useCheck(): CheckView {
  const [seen, setSeen] = useState<Seen>(() => ({ answer: null, error: null, at: Date.now() }))
  const now = useNow(1000)
  useEffect(() => {
    let alive = true
    let asking = false
    const ask = () => {
      if (asking) return
      asking = true
      getJson<CheckAnswer>('/api/check')
        .then(
          (answer) => {
            if (alive) setSeen({ answer, error: null, at: Date.now() })
          },
          (e: unknown) => {
            // fetch itself rejects with a TypeError when no answer came; any other error is one the server gave
            const silent = e instanceof TypeError || errorText(e) === TIMEOUT_TEXT
            if (alive) setSeen((s) => ({ ...s, error: { text: errorText(e), silent } }))
          },
        )
        .finally(() => {
          asking = false
        })
    }
    ask()
    const timer = setInterval(() => {
      if (!document.hidden) ask()
    }, CHECK_POLL_MS)
    const onVisibility = () => {
      if (document.hidden) return
      setSeen((s) => ({ ...s, at: Date.now() })) // nothing was asked while hidden: that is no silence
      ask()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
  return {
    answer: seen.answer,
    refused: seen.error && !seen.error.silent ? seen.error.text : null,
    silent: Boolean(seen.error?.silent) || now - seen.at > CHECK_LATE_MS,
  }
}
