import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { traceEvent } from './trace'

const posted = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0))
  posted.mockReset().mockResolvedValue(new Response('{}'))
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
