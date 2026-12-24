import { afterEach, describe, expect, it, vi } from 'vitest'
import { ASK_MS, getJson, LOST_TEXT, NEVER_TEXT, NoAnswer, post, TIMEOUT_MS, TIMEOUT_TEXT } from './client'

const answer = (body: string, status = 200) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(body, { status }))),
  )
}

describe('getJson', () => {
  it('gives the JSON answer', async () => {
    answer('{"a":1}')
    await expect(getJson('/api/x')).resolves.toEqual({ a: 1 })
  })
  it('takes an empty answer as {}', async () => {
    answer('')
    await expect(getJson('/api/x')).resolves.toEqual({})
  })
  it("rejects with the server's reason, or the status of a page that is not JSON", async () => {
    answer('{"error":"no such card"}', 404)
    await expect(getJson('/api/x')).rejects.toThrow('no such card')
    answer('<html>oops</html>', 502)
    await expect(getJson('/api/x')).rejects.toThrow('HTTP 502 (not JSON)')
  })
})

describe('post', () => {
  it('sends JSON and gives the answer', async () => {
    const f = vi.fn(() => Promise.resolve(new Response('{"ok":true}')))
    vi.stubGlobal('fetch', f)
    await expect(post('/api/todo', { op: 'add' })).resolves.toEqual({ ok: true })
    expect(f).toHaveBeenCalledWith('/api/todo', expect.objectContaining({ method: 'POST', body: '{"op":"add"}' }))
  })
  it("rejects with the server's reason or the status", async () => {
    answer('{"error":"busy"}', 409)
    await expect(post('/api/x', {})).rejects.toThrow('busy')
    answer('nope', 500)
    await expect(post('/api/x', {})).rejects.toThrow('HTTP 500')
  })
})

describe('a server that never answers', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  // A fetch that hangs until its signal aborts, then rejects the way the browser does.
  const hang = () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            const abort = () => {
              reject(new DOMException('aborted', 'AbortError'))
            }
            if (init?.signal?.aborted) abort()
            init?.signal?.addEventListener('abort', abort)
          }),
      ),
    )
  }
  it('getJson gives up after TIMEOUT_MS', async () => {
    vi.useFakeTimers()
    hang()
    const done = expect(getJson('/api/x')).rejects.toThrow(new NoAnswer(TIMEOUT_TEXT))
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS)
    await done
  })
  it("rejects with the caller's abort, not the timeout text", async () => {
    hang()
    const ctl = new AbortController()
    const p = getJson('/api/x', ctl.signal)
    ctl.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
  })
  it('rejects at once when the signal is already aborted', async () => {
    hang()
    const ctl = new AbortController()
    ctl.abort()
    await expect(getJson('/api/x', ctl.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('a change that gets no answer', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  /** The POST does what `sent` says; each question after it gets the next of `said` (the last one again and again). */
  const server = (sent: () => Promise<Response>, ...said: (() => Response)[]) => {
    const asked: URL[] = []
    let id: string | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          id = new Headers(init.headers).get('X-Request-Id')
          return sent()
        }
        asked.push(new URL(url, 'http://x.invalid'))
        const next = said[Math.min(asked.length, said.length) - 1]
        return next ? Promise.resolve(next()) : Promise.reject(new TypeError('Failed to fetch'))
      }),
    )
    return { asked, id: () => id }
  }
  const says = (body: unknown, status = 200) => {
    return () => new Response(JSON.stringify(body), { status })
  }
  const dropped = () => Promise.reject(new TypeError('Failed to fetch'))
  const working = says({ state: 'working' })

  it('is asked after by its id until the server says, and is not called failed', async () => {
    vi.useFakeTimers()
    const s = server(
      () =>
        new Promise((_done, fail) =>
          setTimeout(() => {
            fail(new TypeError('gone'))
          }, TIMEOUT_MS),
        ),
      working,
      working,
      says({ state: 'answered', status: 200, answer: { tab: 't1' } }),
    )
    const onWaiting = vi.fn()
    const p = post('/api/launch', {}, onWaiting)
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1)
    expect(onWaiting).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1 + 2 * ASK_MS)
    await expect(p).resolves.toEqual({ tab: 't1' })
    expect(onWaiting).toHaveBeenCalledOnce()
    expect(s.asked).toHaveLength(3)
    expect(s.id()).toMatch(/^[0-9a-f-]{36}$/)
    expect(Object.fromEntries(s.asked[0]?.searchParams ?? [])).toEqual({ id: s.id(), of: '/api/launch', age: '20' })
  })
  it("rejects with the server's own no when that is what became of it", async () => {
    server(dropped, says({ state: 'answered', status: 409, answer: { error: 'the file changed' } }))
    await expect(post('/api/x', {})).rejects.toThrow('the file changed')
  })
  it('asks too when the answer itself says that it is not known', async () => {
    server(
      () => Promise.resolve(says({ error: 'it may still come', known: false }, 502)()),
      says({ state: 'answered', status: 200, answer: { tab: 't2' } }),
    )
    await expect(post('/api/launch', {})).resolves.toEqual({ tab: 't2' })
  })
  it.each([
    ['the server never got it', says({ state: 'never' }), NEVER_TEXT],
    ['the server was restarted', says({ state: 'lost' }), LOST_TEXT],
    ['the server cannot be asked', says({ error: 'no such route' }, 404), LOST_TEXT],
  ])('says so when %s', async (_name, said, text) => {
    server(dropped, said)
    await expect(post('/api/x', {})).rejects.toThrow(text)
  })
  it('keeps asking while the server is away', async () => {
    vi.useFakeTimers()
    const s = server(dropped)
    const over = vi.fn()
    post('/api/x', {}).then(over, over)
    await vi.advanceTimersByTimeAsync(10 * ASK_MS)
    expect(s.asked.length).toBeGreaterThan(9)
    expect(over).not.toHaveBeenCalled()
  })
})
