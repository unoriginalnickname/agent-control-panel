import { act, render } from '@testing-library/react'
import { useEffect, useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Plugin } from '../../api/types'
import {
  LINK_DEAD_MS,
  LINK_PING_MS,
  LINK_SILENT_MS,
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
    later(5 * LINK_DEAD_MS)
    expect(posted).not.toHaveBeenCalled()
    expect(reloads).toHaveBeenCalledTimes(1)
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
