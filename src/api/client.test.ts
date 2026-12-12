import { describe, expect, it, vi } from 'vitest'
import { errorText, getJson, post } from './client'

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

it('errorText', () => {
  expect(errorText(new Error('x'))).toBe('x')
  expect(errorText('y')).toBe('y')
})
