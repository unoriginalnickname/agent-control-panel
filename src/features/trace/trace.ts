/**
 * The page's health trace, for finding out why a page left open for days stops drawing. The page reports how it is
 * to the hub server (POST /api/trace -> graytrace.py, one rolling log beside the Windows display/power events and the
 * browser's processes):
 *   load   once: how the page was opened (navigate / reload), its size, screen and pixel ratio
 *   beat   every BEAT_MS: visibility, focus, frames drawn in half a second (-1 = hidden), size and window place, heap MB,
 *          long tasks since the last beat, which overlay is open, what is at the middle and the top of the window,
 *          every probe (the plug-in frames' state) and what the beat itself cost (ms)
 *   ev     at once: visibility, pagehide/pageshow, freeze/resume, a pixel-ratio change (another monitor), a resize, a lost
 *          or restored WebGL context, a page error (at most MAX_EV a minute, the terminal's tab switches counted apart;
 *          a line over the cap is counted in lost; the goodbye and the return always go);
 *          lb = seconds since the last beat's timer fired (since load before the first), so an event shows whether the
 *          page's timers still run
 * A watch page (?watch=1, or driven by a test: headless / webdriver) says so on every line and is never judged broken:
 * a test closes it without a goodbye.
 * Cost: nothing per frame; a beat is a few DOM reads plus 500 ms of counting animation frames the page draws anyway.
 */
import { isWatchPage } from '../../lib/watch'
import { errorText } from '../../lib/errors'

const BEAT_MS = 15000
const MAX_EV = 20
/** Never capped: the server reads a missing goodbye as a page that stopped. */
const LIFE = new Set(['pagehide', 'pageshow', 'freeze', 'resume'])
/**
 * The last words of a page, sent with keepalive so they outlive it. Nothing else is: the browser lets 64 KB of
 * keepalive requests be in flight, then refuses the next.
 */
const GOODBYE = new Set<unknown>(['pagehide', 'freeze'])
/** As frequent as the owner's clicks: a MAX_EV of their own, so they never push out an error or a frame reload. */
const CHATTY = new Set(['frame-term-select'])
const OVERLAYS: Record<string, string> = {
  '.sheet-back': 'sheet',
  '.sky': 'sky',
  '.crash': 'crash',
  '.na[role="dialog"]': 'newagent',
}

type Fields = Record<string, unknown>

const WATCH = isWatchPage() || navigator.webdriver || navigator.userAgent.includes('HeadlessChrome')
const pageId = Math.random().toString(36).slice(2, 8)
const t0 = performance.now()
const probes = new Map<string, () => unknown>()
let longN = 0
let longMax = 0
let errs = 0
/** Trace lines that never reached the log (over the cap, or the server never took them), so a hole is seen as one. */
let lost = 0
let evMinute = 0
let evCount = 0
let chattyCount = 0
let started = false
/** When the last beat's timer fired; an event says how long ago that was (lb). */
let lastBeat = t0

/** Another module adds a value to every beat: `traceProbe('gl', () => 'ok')`. */
export function traceProbe(name: string, fn: () => unknown): void {
  probes.set(name, fn)
}

function send(o: Fields): void {
  try {
    fetch('/api/trace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p: pageId, ...(WATCH && { watch: true }), ...(lost && { lost }), ...o }),
      keepalive: GOODBYE.has(o.ev),
    })
      .then((r) => {
        if (!r.ok) lost++
        // read the answer: a request stays in flight (and keeps its bytes of the 64 KB) until its body is taken
        return r.arrayBuffer()
      })
      .catch(() => {
        lost++
      })
  } catch {
    // the trace never breaks the page
  }
}

const base = (): Fields => ({
  vis: document.visibilityState,
  focus: document.hasFocus(),
  up: Math.round((performance.now() - t0) / 1000),
})

/** One event line at once (`ev` = name, plus its own fields), at most MAX_EV a minute. */
export function traceEvent(name: string, data: Fields = {}): void {
  const m = Math.floor(Date.now() / 60000)
  if (m !== evMinute) {
    evMinute = m
    evCount = 0
    chattyCount = 0
  }
  if (!LIFE.has(name) && (CHATTY.has(name) ? ++chattyCount : ++evCount) > MAX_EV) {
    lost++
    return
  }
  send({ k: 'ev', ev: name, ...base(), lb: Math.max(0, Math.round((performance.now() - lastBeat) / 1000)), ...data })
}

const short = (el: Element | null | EventTarget): string => {
  if (!(el instanceof Element)) return 'none'
  const cls = typeof el.className === 'string' ? el.className.trim() : ''
  return el.tagName.toLowerCase() + (cls ? `.${cls.split(/\s+/)[0] ?? ''}` : '')
}

/** Frames drawn in `ms` (requestAnimationFrame callbacks); a page that is shown but draws none says 0. */
function frames(ms: number): Promise<number> {
  return new Promise((done) => {
    let n = 0
    let over = false
    const end = performance.now() + ms
    const tick = (t: number) => {
      if (over) return
      n++
      if (t < end) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    setTimeout(() => {
      over = true
      done(n)
    }, ms + 50)
  })
}

interface MemoryInfo {
  usedJSHeapSize: number
}

async function beat(): Promise<void> {
  lastBeat = performance.now()
  const raf = document.hidden ? -1 : await frames(500)
  const c0 = performance.now()
  const memory = (performance as Performance & { memory?: MemoryInfo }).memory
  const o: Fields = {
    k: 'beat',
    ...base(),
    raf,
    w: innerWidth,
    h: innerHeight,
    dpr: devicePixelRatio,
    x: screenX,
    y: screenY,
    scr: `${screen.width}x${screen.height}`,
    heap: memory ? Math.round(memory.usedJSHeapSize / 1048576) : -1,
    lt: longN,
    ltmax: Math.round(longMax),
    err: errs,
    over:
      Object.entries(OVERLAYS)
        .filter(([sel]) => document.querySelector(sel))
        .map(([, n]) => n)
        .join('+') || '-',
    mid: short(document.elementFromPoint(innerWidth / 2, innerHeight / 2)),
    top: short(document.elementFromPoint(innerWidth / 2, 20)),
    root: document.getElementById('root')?.childElementCount ?? -1,
    tab: decodeURIComponent(location.hash.slice(1)) || 'agents',
  }
  for (const [k, fn] of probes) {
    try {
      o[k] = fn()
    } catch {
      o[k] = 'err'
    }
  }
  longN = 0
  longMax = 0
  o.cost = Math.round((performance.now() - c0) * 100) / 100
  send(o)
}

/** Starts the trace (once): the load line, the beats and the event listeners. */
export function startTrace(): void {
  if (started) return
  started = true
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  send({
    k: 'load',
    ...base(),
    nav: nav?.type ?? '?',
    // the browser's memory saver had thrown the page away while hidden (a reload by the browser, not a dead page)
    disc: Boolean((document as Document & { wasDiscarded?: boolean }).wasDiscarded),
    w: innerWidth,
    h: innerHeight,
    dpr: devicePixelRatio,
    x: screenX,
    y: screenY,
    scr: `${screen.width}x${screen.height}`,
    ua: (navigator.userAgent.match(/(Chrome|Edg)\/[\d.]+/g) ?? []).join('_'),
  })
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        longN++
        longMax = Math.max(longMax, e.duration)
      }
    }).observe({ type: 'longtask', buffered: false })
  } catch {
    // no long-task timing in this browser
  }
  document.addEventListener('visibilitychange', () => {
    traceEvent('visibility')
    if (!document.hidden) setTimeout(() => void beat(), 1500) // shown again: does it draw?
  })
  for (const n of ['pagehide', 'pageshow'] as const) {
    window.addEventListener(n, (e) => {
      traceEvent(n, { persisted: e.persisted })
    })
  }
  for (const n of ['freeze', 'resume']) {
    document.addEventListener(n, () => {
      traceEvent(n)
    })
  }
  // a lost / restored WebGL context on any canvas in the page (capture: these events do not bubble)
  for (const n of ['webglcontextlost', 'webglcontextrestored'] as const) {
    window.addEventListener(
      n,
      (e) => {
        traceEvent(n === 'webglcontextlost' ? 'webgl-lost' : 'webgl-back', {
          what: short(e.target),
          msg: e instanceof WebGLContextEvent ? e.statusMessage : '',
        })
      },
      true,
    )
  }
  window.addEventListener('error', (e) => {
    errs++
    traceEvent('error', { msg: (e.message || errorText(e.error)).slice(0, 140) })
  })
  window.addEventListener('unhandledrejection', (e) => {
    errs++
    traceEvent('rejection', { msg: errorText(e.reason).slice(0, 140) })
  })
  let resizeTimer: ReturnType<typeof setTimeout> | undefined
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      traceEvent('resize', { w: innerWidth, h: innerHeight })
    }, 2000)
  })
  const watchDpr = () => {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        traceEvent('dpr', { dpr: devicePixelRatio, x: screenX, y: screenY, scr: `${screen.width}x${screen.height}` })
        watchDpr()
      },
      { once: true },
    )
  }
  watchDpr()
  setInterval(() => void beat(), BEAT_MS)
  setTimeout(() => void beat(), 3000)
}
