import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson, post, TIMEOUT_MS, TIMEOUT_TEXT } from './client'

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
  it.each([
    ['getJson', () => getJson('/api/x')],
    ['post', () => post('/api/x', {})],
  ])('%s gives up after TIMEOUT_MS', async (_name, call) => {
    vi.useFakeTimers()
    hang()
    const p = call()
    const done = expect(p).rejects.toThrow(TIMEOUT_TEXT)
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
    await expect(post('/api/x', {}, ctl.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
})
