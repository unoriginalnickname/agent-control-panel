import { errorText } from '../lib/errors'

/** How long a request may take before it is given up (a hung server must never pile up requests). */
export const TIMEOUT_MS = 20000
/** How long between two questions about a change that got no answer. */
export const ASK_MS = 2000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** The server's own reason from an error body (`{ error }`), if it gave one. */
function reason(body: unknown): string | null {
  return isRecord(body) && typeof body.error === 'string' && body.error ? body.error : null
}

/** What a request that timed out rejects with. */
export const TIMEOUT_TEXT = timeoutText(TIMEOUT_MS)

function timeoutText(ms: number) {
  return `no answer in ${ms / 1000} s`
}

/** No answer came: not in time, or no connection. It says nothing about what the server did with the request. */
export class NoAnswer extends Error {}

/**
 * One request and its body text, given up after the timeout (rejects with NoAnswer) or when `signal` aborts.
 * The timeout covers the body too: a server that sends the headers and then hangs is given up as well.
 */
async function request(
  url: string,
  init: RequestInit,
  signal?: AbortSignal,
  timeout = TIMEOUT_MS,
): Promise<{ r: Response; text: string }> {
  const ctl = new AbortController()
  const state = { timedOut: false } // set in the timer, so the checker cannot narrow it
  const timer = setTimeout(() => {
    state.timedOut = true
    ctl.abort()
  }, timeout)
  const follow = () => {
    ctl.abort()
  }
  if (signal?.aborted) ctl.abort()
  signal?.addEventListener('abort', follow)
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal })
    const text = await r.text()
    ctl.signal.throwIfAborted()
    return { r, text }
  } catch (e) {
    if (signal?.aborted) throw e
    throw new NoAnswer(state.timedOut ? timeoutText(timeout) : errorText(e))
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

/** The server never got a change, and will not carry it out any more. */
export const NEVER_TEXT = 'The server never got this, so nothing happened. Try again.'
/** The server that got a change is gone, and the one there now cannot say. */
export const LOST_TEXT =
  'The server was restarted in the meantime and cannot say whether this was done. Look before you do it again.'

interface Reply {
  ok: boolean
  status: number
  answer: unknown
}

/** Asks the server what became of a change that got no answer, until it can say. */
async function whatBecame(id: string, url: string, sent: number): Promise<Reply> {
  for (;;) {
    const age = Math.ceil((Date.now() - sent) / 1000)
    const q = new URLSearchParams({ id, of: url, age: String(age) })
    try {
      const { r, text } = await request(`/api/answer?${q.toString()}`, { cache: 'no-store' })
      const said = parse(text)
      if (r.status === 404) throw new Error(LOST_TEXT) // a server without this route
      if (r.ok && isRecord(said)) {
        if (said.state === 'never') throw new Error(NEVER_TEXT)
        if (said.state === 'lost') throw new Error(LOST_TEXT)
        if (said.state === 'answered' && typeof said.status === 'number') {
          return { ok: said.status < 400, status: said.status, answer: said.answer }
        }
      }
    } catch (e) {
      if (!(e instanceof NoAnswer)) throw e
    }
    await new Promise((done) => {
      setTimeout(done, ASK_MS)
    })
  }
}

/**
 * POST JSON to a hub route: resolves with the answer (`{}` when it is not JSON), rejects with the server's reason. The
 * one rule for everything that changes something: no answer, or one that says `known: false`, is "not known yet", never
 * "failed". Then `onWaiting` is called and the server is asked what became of it, by the id the request had, until it
 * says. Only useChange calls this.
 */
export async function post<T>(url: string, body: unknown, onWaiting?: () => void): Promise<T> {
  const id = crypto.randomUUID()
  const sent = Date.now()
  let reply: Reply | null = null
  try {
    const { r, text } = await request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Request-Id': id },
      body: JSON.stringify(body),
    })
    reply = { ok: r.ok, status: r.status, answer: parse(text) ?? {} }
  } catch (e) {
    if (!(e instanceof NoAnswer)) throw e
  }
  if (!reply || (isRecord(reply.answer) && reply.answer.known === false)) {
    onWaiting?.()
    reply = await whatBecame(id, url, sent)
  }
  if (!reply.ok) throw new Error(reason(reply.answer) ?? `HTTP ${reply.status}`)
  return reply.answer as T
}

/** Read-only local speech recognition. The separate delivery goes through useChange. */
export async function transcribe(audio: string, signal: AbortSignal): Promise<string> {
  const { r, text } = await request(
    '/api/transcribe',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audio }),
    },
    signal,
    300_000, // A full five minutes of speech may take minutes on the local CPU.
  )
  const answer = parse(text)
  if (!r.ok || !isRecord(answer) || typeof answer.text !== 'string' || !answer.text.trim())
    throw new Error(reason(answer) ?? 'No speech heard')
  return answer.text.trim()
}
