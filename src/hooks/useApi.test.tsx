import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useApi } from './useApi'

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('useApi', () => {
  it('reads the route, and again on reload', async () => {
    let n = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(reply({ n: ++n }))),
    )
    const { result } = renderHook(() => useApi<{ n: number }>('/api/x', 0))
    await waitFor(() => {
      expect(result.current.data).toEqual({ n: 1 })
    })
    await act(() => result.current.reload())
    expect(result.current.data).toEqual({ n: 2 })
  })

  it('keeps the last good answer and says what went wrong', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(reply({ ok: 1 }))
      .mockResolvedValueOnce(reply({ error: 'down' }, 500))
    vi.stubGlobal('fetch', f)
    const { result } = renderHook(() => useApi('/api/x', 0))
    await waitFor(() => {
      expect(result.current.data).toEqual({ ok: 1 })
    })
    await act(() => result.current.reload())
    expect(result.current).toMatchObject({ data: { ok: 1 }, error: 'down' })
  })

  it('lets only the newest request set the data', async () => {
    const answers: ((r: Response) => void)[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((res) => {
            answers.push(res)
          }),
      ),
    )
    const { result } = renderHook(() => useApi('/api/x', 0))
    let newest: Promise<void> = Promise.resolve()
    act(() => {
      newest = result.current.reload()
    })
    expect(answers).toHaveLength(2)
    await act(async () => {
      answers[1]?.(reply({ v: 'new' }))
      await newest
      answers[0]?.(reply({ v: 'old' }))
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(result.current.data).toEqual({ v: 'new' })
  })

  it('lets a local answer win over a poll on its way', async () => {
    let answer: (r: Response) => void = () => undefined
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((res) => (answer = res))),
    )
    const { result } = renderHook(() => useApi<{ v: string }>('/api/x', 0))
    act(() => {
      result.current.set({ v: 'local' })
    })
    await act(async () => {
      answer(reply({ v: 'poll' }))
      await Promise.resolve()
    })
    expect(result.current.data).toEqual({ v: 'local' })
  })

  it('polls while on, and not while off', async () => {
    vi.useFakeTimers()
    try {
      const f = vi.fn(() => Promise.resolve(reply({})))
      vi.stubGlobal('fetch', f)
      const { rerender } = renderHook(({ on }) => useApi('/api/x', 1000, on), { initialProps: { on: true } })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000)
      })
      expect(f).toHaveBeenCalledTimes(4)
      rerender({ on: false })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000)
      })
      expect(f).toHaveBeenCalledTimes(4)
    } finally {
      vi.useRealTimers()
    }
  })

  it('asks nothing without a url', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    const { result } = renderHook(() => useApi(null, 0))
    await act(() => result.current.reload())
    expect(f).not.toHaveBeenCalled()
  })
})
