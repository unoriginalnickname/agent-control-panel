/** How long a request may take before it is given up (a hung server must never pile up requests). */
export const TIMEOUT_MS = 20000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** The server's own reason from an error body (`{ error }`), if it gave one. */
function reason(body: unknown): string | null {
  return isRecord(body) && typeof body.error === 'string' && body.error ? body.error : null
}

/** What a request that timed out rejects with. */
export const TIMEOUT_TEXT = `no answer in ${TIMEOUT_MS / 1000} s`

/**
 * One request and its body text, given up after `TIMEOUT_MS` (rejects with `TIMEOUT_TEXT`) or when `signal` aborts.
 * The timeout covers the body too: a server that sends the headers and then hangs is given up as well.
 */
async function request(url: string, init: RequestInit, signal?: AbortSignal): Promise<{ r: Response; text: string }> {
  const ctl = new AbortController()
  const state = { timedOut: false } // set in the timer, so the checker cannot narrow it
  const timer = setTimeout(() => {
    state.timedOut = true
    ctl.abort()
  }, TIMEOUT_MS)
  const follow = () => {
    ctl.abort()
  }
  if (signal?.aborted) ctl.abort()
  signal?.addEventListener('abort', follow)
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal })
    return { r, text: await r.text() }
  } catch (e) {
    throw state.timedOut ? new Error(TIMEOUT_TEXT) : e
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', follow)
  }
}

/** The body as JSON: `{}` when empty, null when it is not JSON. */
function parse(text: string): unknown {
  try {
    return text ? (JSON.parse(text) as unknown) : {}
  } catch {
    return null
  }
}

/*
 * The trust boundary: the answers are cast to the caller's type, not checked. The API is the same-origin hub server
 * (or the demo's in-page mock), and src/api/types.ts mirrors what server.py sends; a field the page reads is typed
 * as optional or nullable where the server may leave it out.
 */

/**
 * One GET: the answer as JSON, or an Error with the server's reason. An HTML error page says its HTTP status instead
 * of "Unexpected token <".
 */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const { r, text } = await request(url, { cache: 'no-store' }, signal)
  const body = parse(text)
  if (!r.ok || body === null) throw new Error(reason(body) ?? `HTTP ${r.status}${body === null ? ' (not JSON)' : ''}`)
  return body as T
}

/** POST JSON to a hub route; resolves with the answer (`{}` when it is not JSON), rejects with the server's reason. */
export async function post<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const { r, text } = await request(
    url,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    signal,
  )
  const answer = parse(text) ?? {}
  if (!r.ok) throw new Error(reason(answer) ?? `HTTP ${r.status}`)
  return answer as T
}
