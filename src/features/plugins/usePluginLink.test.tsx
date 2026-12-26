import { act, render } from '@testing-library/react'
import { useEffect, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Plugin } from '../../api/types'
import {
  LINK_DEAD_MS,
  LINK_HOLD_MS,
  LINK_PING_MS,
  LINK_SILENT_MS,
  LINK_UNREADY_MAX_MS,
  LINK_UNREADY_MS,
  usePluginLink,
  type LinkHandlers,
  type LinkSend,
} from './usePluginLink'

const PAGE = 'https://terminal.example/page'
const ORIGIN = 'https://terminal.example'
const plugin: Plugin = { id: 't', name: 'T', running: true, page: PAGE, uses: ['accounts', 'select'], gives: ['open'] }

let send: LinkSend = () => undefined
const keepSend = (s: LinkSend) => {
  send = s
}

function Host({ values, handlers }: { values: Record<string, unknown>; handlers: LinkHandlers }) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const linkSend = usePluginLink(frameRef, plugin, values, handlers)
  useEffect(() => {
    keepSend(linkSend)
  }, [linkSend])
  return <iframe ref={frameRef} title="t" />
}

function setup(values: Record<string, unknown> = { accounts: [1], theme: 'dark' }) {
  const handlers = { open: vi.fn(), sheet: vi.fn() }
  const view = render(<Host values={values} handlers={handlers} />)
  const frame = view.container.querySelector('iframe')
  const win = frame?.contentWindow
  if (!win) throw new Error('no frame window')
  const posted = vi.spyOn(win, 'postMessage').mockImplementation(() => undefined)
  const from = (data: unknown, origin = ORIGIN, source: MessageEventSource | null = win) => {
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data, origin, source }))
    })
  }
  return { view, handlers, posted, from, win }
}

describe('usePluginLink', () => {
  it('sends nothing before the page says it is ready, then only what it uses', () => {
    const { posted, from } = setup()
    expect(posted).not.toHaveBeenCalled()
    from({ hub: 1, type: 'ready' })
    expect(posted).toHaveBeenCalledTimes(1)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'accounts', data: [1] }, ORIGIN)
  })

  it('takes only what the plug-in gives, from its own frame and origin', () => {
    const { handlers, from } = setup()
    from({ hub: 1, type: 'open', data: { id: 'x' } })
    expect(handlers.open).toHaveBeenCalledWith({ id: 'x' })
    from({ hub: 1, type: 'sheet', data: {} })
    expect(handlers.sheet).not.toHaveBeenCalled()
    from({ hub: 1, type: 'open', data: 'evil' }, 'http://evil.example')
    from({ hub: 1, type: 'open', data: 'evil' }, ORIGIN, window)
    from({ hub: 2, type: 'open', data: 'evil' })
    from('open')
    expect(handlers.open).toHaveBeenCalledTimes(1)
  })

  it('sends a changed value at once, and one-off messages it uses', () => {
    const { view, posted, from } = setup()
    from({ hub: 1, type: 'ready' })
    posted.mockClear()
    view.rerender(<Host values={{ accounts: [2], theme: 'light' }} handlers={{}} />)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'accounts', data: [2] }, ORIGIN)
    posted.mockClear()
    send('select', { id: 'a' })
    send('close', { id: 'a' })
    expect(posted).toHaveBeenCalledTimes(1)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'select', data: { id: 'a' } }, ORIGIN)
  })
})

describe('usePluginLink watchdog (TASK-718: a dead frame is reloaded, the hub page lives on)', () => {
  const pings = (posted: ReturnType<typeof setup>['posted']) =>
    posted.mock.calls.filter(([m]) => (m as { type?: string }).type === 'ping').length
  const watch = () => {
    vi.useFakeTimers()
    const s = setup()
    const frame = s.view.container.querySelector('iframe')
    if (!frame) throw new Error('no frame')
    const reloads = vi.fn()
    Object.defineProperty(frame, 'src', { get: () => PAGE, set: reloads, configurable: true })
    return { ...s, reloads }
  }
  const later = (ms: number) => {
    act(() => {
      vi.advanceTimersByTime(ms)
    })
  }

  it('pings a ready page (ping is not in "uses") and keeps a page that answers', () => {
    const { posted, from, reloads } = watch()
    from({ hub: 1, type: 'ready' })
    later(LINK_PING_MS)
    expect(pings(posted)).toBe(1)
    expect(posted).toHaveBeenLastCalledWith({ hub: 1, type: 'ping' }, ORIGIN)
    for (let i = 0; i < 20; i++) {
      from({ hub: 1, type: 'pong' })
      later(LINK_PING_MS)
    }
    expect(reloads).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('reloads the frame once a page that answered goes silent, then waits for it to be ready again', () => {
    const { posted, from, reloads } = watch()
    from({ hub: 1, type: 'ready' })
    from({ hub: 1, type: 'pong' })
    later(LINK_DEAD_MS - LINK_PING_MS)
    expect(reloads).not.toHaveBeenCalled()
    later(2 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(1)
    expect(reloads).toHaveBeenCalledWith(PAGE)
    posted.mockClear()
    // nothing is sent to it; if it does not get ready either (the server was down), it is loaded once more
    later(LINK_UNREADY_MS - 2 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(1)
    later(3 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(2)
    expect(posted).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('never reloads a page that never answered a ping (an older connector)', () => {
    const { from, reloads } = watch()
    from({ hub: 1, type: 'ready' })
    later(10 * LINK_DEAD_MS)
    expect(reloads).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('does not count time while the hub page is hidden', () => {
    const { from, reloads } = watch()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    from({ hub: 1, type: 'ready' })
    from({ hub: 1, type: 'pong' })
    later(10 * LINK_DEAD_MS)
    hidden.mockReturnValue(false)
    later(LINK_DEAD_MS - LINK_PING_MS)
    expect(reloads).not.toHaveBeenCalled()
    hidden.mockRestore()
    vi.useRealTimers()
  })

  it('does not reload a live frame after the timers stalled (sleep, throttled tab): it pings first', () => {
    const { posted, from, reloads } = watch()
    from({ hub: 1, type: 'ready' })
    from({ hub: 1, type: 'pong' })
    later(LINK_PING_MS)
    // the clock runs on 60 s while no tick fires, as after PC sleep or a throttled background tab
    vi.setSystemTime(Date.now() + 2 * LINK_DEAD_MS)
    posted.mockClear()
    later(LINK_PING_MS)
    expect(reloads).not.toHaveBeenCalled()
    expect(pings(posted)).toBe(1)
    // a frame that then stays silent is still reloaded, LINK_DEAD_MS after the stall
    later(LINK_DEAD_MS + LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})

describe('usePluginLink trace (14 Dec: the terminal frame went gray and nothing had logged it)', () => {
  const lines = (fetched: { mock: { calls: unknown[][] } }) =>
    fetched.mock.calls.map((c: unknown[]) => (c[1] as { body: string }).body)

  it('writes ready, silence (also while the hub is hidden), the return and an error from the frame', () => {
    vi.useFakeTimers()
    const fetched = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const { from } = setup()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    from({ hub: 1, type: 'ready' })
    from({ hub: 1, type: 'pong' })
    act(() => {
      vi.advanceTimersByTime(LINK_SILENT_MS + 2 * LINK_PING_MS)
    })
    from({ hub: 1, type: 'pong' })
    from({ hub: 1, type: 'trace', data: { ev: 'error', msg: 'boom' } })
    const sent = lines(fetched).join('\n')
    for (const ev of ['frame-ready', 'frame-silent', 'frame-back', 'frame-error']) expect(sent).toContain(ev)
    expect(sent).toContain('boom')
    vi.useRealTimers()
  })
})

/** A link whose manifest the test can change while the page stays in its frame. */
function live(first: Plugin = plugin) {
  const handlers = { open: vi.fn(), sheet: vi.fn() }
  let manifest = first
  function Frame({ of }: { of: Plugin }) {
    const frameRef = useRef<HTMLIFrameElement>(null)
    const linkSend = usePluginLink(frameRef, of, { theme: 'dark', names: { a: 'A' } }, handlers)
    useEffect(() => {
      keepSend(linkSend)
    }, [linkSend])
    return <iframe ref={frameRef} title="t" />
  }
  const view = render(<Frame of={manifest} />)
  const frame = view.container.querySelector('iframe')
  const win = frame?.contentWindow
  if (!frame || !win) throw new Error('no frame window')
  const posted = vi.spyOn(win, 'postMessage').mockImplementation(() => undefined)
  const reloads = vi.fn()
  Object.defineProperty(frame, 'src', { get: () => manifest.page, set: reloads, configurable: true })
  const from = (data: unknown, origin = ORIGIN) => {
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data, origin, source: win }))
    })
  }
  const change = (next: Partial<Plugin>) => {
    manifest = { ...manifest, ...next }
    view.rerender(<Frame of={manifest} />)
  }
  const sent = (type: string) =>
    posted.mock.calls
      .filter(([m]) => (m as { type?: string }).type === type)
      .map(([m]) => (m as { data?: unknown }).data)
  return { handlers, posted, reloads, from, change, sent, frame }
}

const later = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

/** The lines the page has written in the trace. */
const traced = (fetched: { mock: { calls: unknown[][] } }) =>
  fetched.mock.calls.map((c: unknown[]) => JSON.parse((c[1] as { body: string }).body) as Record<string, unknown>)

describe('usePluginLink: a manifest that changes under a live page (DEV-184)', () => {
  const terminal: Plugin = { ...plugin, uses: ['theme', 'select'] }

  it('still delivers select after "uses" and then "gives" changed, without a new ready', () => {
    const { from, change, sent, handlers } = live(terminal)
    from({ hub: 1, type: 'ready' })
    change({ uses: ['theme', 'select', 'names'] })
    send('select', { id: 'a' })
    expect(sent('select')).toEqual([{ id: 'a' }])
    // what the hub did not send before goes at once: the page will not ask again
    expect(sent('names')).toEqual([{ a: 'A' }])
    change({ gives: ['open', 'sheet'] })
    send('select', { id: 'b' })
    expect(sent('select')).toEqual([{ id: 'a' }, { id: 'b' }])
    from({ hub: 1, type: 'sheet', data: 1 })
    expect(handlers.sheet).toHaveBeenCalledWith(1)
  })

  it('asks a new page to be ready again, and holds a click for it until it is', () => {
    const fetched = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const { from, change, sent } = live(terminal)
    from({ hub: 1, type: 'ready' })
    change({ page: PAGE + '?t=2' })
    send('select', { id: 'a' })
    expect(sent('select')).toEqual([])
    expect(traced(fetched)).toContainEqual(expect.objectContaining({ ev: 'frame-held', type: 'select' }))
    from({ hub: 1, type: 'ready' })
    expect(sent('select')).toEqual([{ id: 'a' }])
    from({ hub: 1, type: 'ready' })
    expect(sent('select')).toEqual([{ id: 'a' }])
    fetched.mockRestore()
  })

  it('drops a held click that is too old, and says so in the trace', () => {
    vi.useFakeTimers()
    const fetched = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const { from, sent } = live(terminal)
    send('select', { id: 'a' })
    later(LINK_HOLD_MS + 1000)
    from({ hub: 1, type: 'ready' })
    expect(sent('select')).toEqual([])
    expect(traced(fetched)).toContainEqual(expect.objectContaining({ ev: 'frame-dropped', type: 'select' }))
    fetched.mockRestore()
    vi.useRealTimers()
  })
})

describe('usePluginLink: a page that does not get ready (DEV-184)', () => {
  it('loads the frame again, says so in the trace, and waits longer each time', () => {
    vi.useFakeTimers()
    const fetched = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const { reloads, from } = live()
    later(LINK_UNREADY_MS - LINK_PING_MS)
    expect(reloads).not.toHaveBeenCalled()
    later(2 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(1)
    expect(traced(fetched)).toContainEqual(expect.objectContaining({ ev: 'frame-reload', why: 'unready' }))
    later(2 * LINK_UNREADY_MS - 2 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(1)
    later(3 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(2)
    // never rarer than the longest wait, so a server that comes back late still gets its page
    later(10 * LINK_UNREADY_MAX_MS)
    const before = reloads.mock.calls.length
    later(LINK_UNREADY_MAX_MS + 2 * LINK_PING_MS)
    expect(reloads.mock.calls.length).toBeGreaterThan(before)
    // ready ends it
    from({ hub: 1, type: 'ready' })
    reloads.mockClear()
    later(3 * LINK_UNREADY_MAX_MS)
    expect(reloads).not.toHaveBeenCalled()
    fetched.mockRestore()
    vi.useRealTimers()
  })

  it('counts from when the frame had loaded, and not while the hub page is hidden', () => {
    vi.useFakeTimers()
    const { reloads, frame } = live()
    later(LINK_UNREADY_MS - LINK_PING_MS)
    act(() => {
      frame.dispatchEvent(new Event('load'))
    })
    later(LINK_UNREADY_MS - LINK_PING_MS)
    expect(reloads).not.toHaveBeenCalled()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    later(10 * LINK_UNREADY_MS)
    hidden.mockReturnValue(false)
    later(LINK_UNREADY_MS - LINK_PING_MS)
    expect(reloads).not.toHaveBeenCalled()
    later(2 * LINK_PING_MS)
    expect(reloads).toHaveBeenCalledTimes(1)
    hidden.mockRestore()
    vi.useRealTimers()
  })

  it('leaves a page alone that the hub sends nothing: a board never says ready', () => {
    vi.useFakeTimers()
    const { reloads } = live({ ...plugin, uses: [], gives: ['sheet'] })
    later(10 * LINK_UNREADY_MS)
    expect(reloads).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})
