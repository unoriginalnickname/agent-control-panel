import { afterEach, beforeEach, expect, it, vi } from 'vitest'

type Body = Record<string, unknown>

const posted = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
const bodies = () => posted.mock.calls.map(([, init]) => JSON.parse(init.body as string) as Body)

/** Told of long tasks by hand: jsdom has none of its own. */
let longTasks: (durations: number[]) => void = () => undefined

class FakeLongTasks {
  constructor(callback: PerformanceObserverCallback) {
    longTasks = (durations) => {
      const entries = durations.map((duration) => ({ duration }) as PerformanceEntry)
      callback({ getEntries: () => entries } as PerformanceObserverEntryList, this as unknown as PerformanceObserver)
    }
  }
  observe() {
    // the test calls longTasks itself
  }
}

/**
 * A trace of its own, started. Modules and listeners of earlier tests stay on the window, so `beats` picks this one's
 * lines by the page id on its load line.
 */
async function started() {
  vi.resetModules()
  const trace = await import('./trace')
  trace.startTrace()
  const id = bodies()[0]?.p
  return { ...trace, beats: () => bodies().filter((b) => b.k === 'beat' && b.p === id) }
}

const hide = (hidden: boolean) => vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)

beforeEach(() => {
  vi.useFakeTimers()
  posted.mockReset().mockResolvedValue(new Response('{}'))
  vi.stubGlobal('fetch', posted)
  vi.stubGlobal('PerformanceObserver', FakeLongTasks)
  document.body.innerHTML = '<div id="root"><main class="shell wide"></main></div>'
  // jsdom lays nothing out, so it cannot say what is at a point
  document.elementFromPoint = () => document.querySelector('main')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(document, 'elementFromPoint')
  document.body.innerHTML = ''
  location.hash = ''
})

it('beats 3 s after the start and then every 15 s', async () => {
  const { beats } = await started()
  await vi.advanceTimersByTimeAsync(2999)
  expect(beats()).toHaveLength(0)
  await vi.advanceTimersByTimeAsync(1000) // 3 s, then half a second of counting frames
  expect(beats()).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(30000)
  expect(beats()).toHaveLength(3)
})

it('says what the page shows: frames drawn, the element in the middle, the tab and the open overlays', async () => {
  const { beats } = await started()
  location.hash = 'backlog'
  document.body.insertAdjacentHTML('beforeend', '<div class="sheet-back"></div><div class="sky"></div>')
  await vi.advanceTimersByTimeAsync(4000)
  const [beat] = beats()
  expect(beat).toMatchObject({ mid: 'main.shell', top: 'main.shell', root: 1, tab: 'backlog', over: 'sheet+sky' })
  expect(beat?.raf).toBeGreaterThan(20)
})

it('counts no frames on a hidden page and says -1', async () => {
  hide(true)
  const frames = vi.spyOn(window, 'requestAnimationFrame')
  const { beats } = await started()
  await vi.advanceTimersByTimeAsync(3000)
  expect(beats()[0]).toMatchObject({ raf: -1, over: '-', tab: 'agents' })
  expect(frames).not.toHaveBeenCalled()
})

it('adds what other modules probe, and says err for a probe that throws', async () => {
  const { beats, traceProbe } = await started()
  traceProbe('gl', () => 'ok')
  traceProbe('broken', () => {
    throw new Error('no context')
  })
  await vi.advanceTimersByTimeAsync(4000)
  expect(beats()[0]).toMatchObject({ gl: 'ok', broken: 'err' })
})

it('reports the long tasks since the last beat, then starts over', async () => {
  const { beats } = await started()
  longTasks([60, 220.4, 80])
  await vi.advanceTimersByTimeAsync(4000)
  await vi.advanceTimersByTimeAsync(15000)
  expect(beats().map((b) => [b.lt, b.ltmax])).toEqual([
    [3, 220],
    [0, 0],
  ])
})

it('beats again 1.5 s after the page is shown again, not when it is hidden', async () => {
  const hidden = hide(true)
  const { beats } = await started()
  await vi.advanceTimersByTimeAsync(5000)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(2500)
  expect(beats()).toHaveLength(1)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(2500)
  expect(beats()).toHaveLength(2)
})
