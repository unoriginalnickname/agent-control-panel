import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { traceEvent } from './trace'

const posted = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0))
  posted.mockReset().mockImplementation(() => Promise.resolve(new Response('{}'))) // a body is read once
  vi.stubGlobal('fetch', posted)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const bodies = () => posted.mock.calls.map(([, init]) => JSON.parse(init.body as string) as Record<string, unknown>)

it('posts an event line with its own fields to the trace', () => {
  traceEvent('resize', { w: 800 })
  expect(posted).toHaveBeenCalledTimes(1)
  expect(posted.mock.calls[0]?.[0]).toBe('/api/trace')
  expect(bodies()[0]).toMatchObject({ k: 'ev', ev: 'resize', w: 800 })
})

it('sends at most 20 events a minute, but always the goodbye and the return', () => {
  vi.setSystemTime(new Date(2026, 0, 1, 12, 5, 0))
  for (let i = 0; i < 25; i++) traceEvent('error', { i })
  traceEvent('pagehide')
  traceEvent('pageshow')
  const evs = bodies().map((b) => b.ev)
  expect(evs.filter((e) => e === 'error')).toHaveLength(20)
  expect(evs.slice(-2)).toEqual(['pagehide', 'pageshow'])
  vi.setSystemTime(new Date(2026, 0, 1, 12, 6, 0))
  traceEvent('error')
  expect(posted).toHaveBeenCalledTimes(23)
})

it('never breaks the page when the post fails', () => {
  posted.mockImplementation(() => {
    throw new Error('offline')
  })
  expect(() => {
    traceEvent('resize')
  }).not.toThrow()
})

it('says in every event how many seconds ago the last beat went (lb: are the timers alive?)', () => {
  traceEvent('resize')
  const lb = bodies()[0]?.lb
  expect(typeof lb).toBe('number')
  expect(lb).toBeGreaterThanOrEqual(0)
})

it('gives terminal tab switches their own allowance, so they cannot push out an error or a reload', () => {
  vi.setSystemTime(new Date(2026, 0, 1, 12, 10, 0))
  for (let i = 0; i < 25; i++) traceEvent('frame-term-select')
  traceEvent('frame-error')
  traceEvent('frame-reload')
  const evs = bodies().map((b) => b.ev)
  expect(evs.filter((e) => e === 'frame-term-select')).toHaveLength(20)
  expect(evs.slice(-2)).toEqual(['frame-error', 'frame-reload'])
})

it('counts the events it drops over the cap, so the next line shows the hole', () => {
  vi.setSystemTime(new Date(2026, 0, 1, 12, 15, 0))
  traceEvent('resize')
  const before = (bodies()[0]?.lost ?? 0) as number
  for (let i = 0; i < 25; i++) traceEvent('frame-term-select') // 5 over their cap
  for (let i = 0; i < 22; i++) traceEvent('error') // with the resize, 3 over the cap of the rest
  traceEvent('pagehide')
  expect(bodies().at(-1)?.lost).toBe(before + 8)
})

it('reads every answer, so a finished request gives its bytes back to the browser', async () => {
  const answer = new Response('{}')
  posted.mockResolvedValue(answer)
  traceEvent('resize')
  await vi.advanceTimersByTimeAsync(0)
  expect(answer.bodyUsed).toBe(true)
})

it('asks for keepalive (64 KB in flight at most) only for the goodbyes', () => {
  vi.setSystemTime(new Date(2026, 0, 1, 12, 20, 0))
  for (const n of ['resize', 'resume', 'pageshow', 'pagehide', 'freeze']) traceEvent(n)
  expect(posted.mock.calls.map(([, init]) => init.keepalive)).toEqual([false, false, false, true, true])
})
