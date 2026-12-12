/** How long a request may take before it is given up (a hung server must never pile up requests). */
export const TIMEOUT_MS = 20000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** The server's own reason from an error body (`{ error }`), if it gave one. */
function reason(body: unknown): string | null {
  return isRecord(body) && typeof body.error === 'string' && body.error ? body.error : null
}

/**
 * One GET: the answer as JSON, or an Error with the server's reason. An HTML error page says its HTTP status instead
 * of "Unexpected token <".
 */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { cache: 'no-store', ...(signal && { signal }) })
  const text = await r.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : {}
  } catch {
    // not JSON: reported below
  }
  if (!r.ok || body === null) throw new Error(reason(body) ?? `HTTP ${r.status}${body === null ? ' (not JSON)' : ''}`)
  return body as T
}

/** POST JSON to a hub route; resolves with the answer, rejects with the server's error text. */
export async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const answer: unknown = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(reason(answer) ?? `HTTP ${r.status}`)
  return answer as T
}

/** An error's message for the page. */
export const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))
