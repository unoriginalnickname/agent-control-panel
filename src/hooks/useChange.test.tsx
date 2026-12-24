import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { fakeServer } from '../../test/api'
import { useChange } from './useChange'

/** A server that answers `POST /api/x` when it is told to. */
function slow() {
  let answer: (a: unknown) => void = () => undefined
  const server = fakeServer({
    'POST /api/x': () =>
      new Promise((done) => {
        answer = done
      }),
  })
  return {
    server,
    answer: (a: unknown) =>
      act(async () => {
        answer(a)
        await Promise.resolve()
      }),
  }
}

it('sends one at a time, also when its sheet was closed and opened again', async () => {
  const { server, answer } = slow()
  const first = renderHook(() => useChange('a'))
  let sent: Promise<unknown> = Promise.resolve()
  act(() => {
    sent = first.result.current.run('/api/x', {})
  })
  expect(first.result.current.busy).toBe(true)
  first.unmount()
  const onDone = vi.fn()
  const again = renderHook(() => useChange('a', onDone))
  expect(again.result.current.busy).toBe(true)
  await expect(again.result.current.run('/api/x', {})).resolves.toBeNull()
  expect(server.posts).toHaveLength(1)
  await answer({ tab: 't1' })
  await expect(sent).resolves.toEqual({ ok: true, answer: { tab: 't1' } })
  expect(onDone).toHaveBeenCalledOnce()
  expect(again.result.current).toMatchObject({ busy: false, waiting: false, problem: null })
})

it('leaves a change under another name alone', async () => {
  const { answer } = slow()
  const onDone = vi.fn()
  const a = renderHook(() => useChange('a'))
  const b = renderHook(() => useChange('b', onDone))
  act(() => void a.result.current.run('/api/x', {}))
  expect(b.result.current.busy).toBe(false)
  await answer({})
  expect(onDone).not.toHaveBeenCalled()
})

it('says that it waits while the server does not say what became of it', async () => {
  let known = false
  fakeServer({
    'POST /api/x': () => Promise.reject(new TypeError('Failed to fetch')),
    'GET /api/answer': () => (known ? { state: 'answered', status: 200, answer: 1 } : { state: 'working' }),
  })
  const { result } = renderHook(() => useChange('a'))
  act(() => void result.current.run('/api/x', {}))
  await waitFor(() => {
    expect(result.current).toMatchObject({ busy: true, waiting: true, problem: null })
  })
  known = true
  await waitFor(
    () => {
      expect(result.current).toMatchObject({ busy: false, waiting: false, problem: null })
    },
    { timeout: 5000 },
  )
})

it('keeps the reason of a no while somebody shows it, and tells the sender when nobody does', async () => {
  const no = { status: 400, body: { error: 'no such folder' } }
  const { answer } = slow()
  const { result, unmount } = renderHook(() => useChange('a'))
  let sent: Promise<unknown> = Promise.resolve()
  const send = () => {
    act(() => {
      sent = result.current.run('/api/x', {})
    })
  }
  send()
  await answer(no)
  await expect(sent).resolves.toEqual({ ok: false, problem: 'no such folder', seen: true })
  expect(result.current.problem).toBe('no such folder')
  send()
  unmount()
  await answer(no)
  await expect(sent).resolves.toEqual({ ok: false, problem: 'no such folder', seen: false })
  expect(renderHook(() => useChange('a')).result.current.problem).toBeNull()
})

it('is the only way the page changes something on the server', () => {
  const files = Object.entries(
    import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../demo/**'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  )
  const having = (text: RegExp) => files.filter(([, code]) => text.test(code)).map(([file]) => file)
  expect(files.length).toBeGreaterThan(80)
  expect(having(/\bpost\b[^\n]*from '.*api\/client'/)).toEqual(['./useChange.ts'])
  // the trace changes nothing: it writes down that the page lives, and nobody waits for its answer
  expect(having(/\bfetch\(|XMLHttpRequest|sendBeacon/).sort()).toEqual([
    '../api/client.ts',
    '../features/trace/trace.ts',
  ])
})
