import { vi } from 'vitest'

/** An answer, or a function of the request body and url that gives one. */
type Answer = unknown

export interface FakeServer {
  /** Every POST so far: [url, parsed body]. */
  posts: [string, unknown][]
  fetch: ReturnType<typeof vi.fn>
}

/**
 * A fake hub server for component tests: `routes` maps 'GET /api/state' (path without the query) or 'POST /api/todo'
 * to an answer, or to a function of the request body (which may give a promise: a slow server, or no answer when it
 * rejects). An answer `{ status, body }` with a status sets the status.
 */
export function fakeServer(routes: Record<string, Answer>): FakeServer {
  const posts: [string, unknown][] = []
  const fetch = vi.fn(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const path = input.split('?')[0] ?? input
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    if (method === 'POST') posts.push([path, body])
    const route = routes[`${method} ${path}`]
    if (route === undefined) return new Response('{"error":"no such route"}', { status: 404 })
    const answer: unknown = await (typeof route === 'function'
      ? (route as (b: unknown, u: string) => unknown)(body, input)
      : route)
    const status =
      typeof answer === 'object' && answer !== null && 'status' in answer && typeof answer.status === 'number'
        ? answer.status
        : 200
    const payload = status === 200 ? answer : (answer as { body: unknown }).body
    return new Response(JSON.stringify(payload), { status })
  })
  vi.stubGlobal('fetch', fetch)
  return { posts, fetch }
}
