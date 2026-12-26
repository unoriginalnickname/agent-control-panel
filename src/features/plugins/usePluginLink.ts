import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import type { Plugin } from '../../api/types'
import { traceEvent, traceProbe } from '../trace/trace'
import { isEnvelope, pageOrigin } from './messages'

/** Values the hub keeps a page up to date with (each one sent at `ready` and again when it changes). */
export type LinkValues = Record<string, unknown>
/** What to do with each message type a page may send (the manifest's "gives"). */
export type LinkHandlers = Partial<Record<string, (data: unknown) => void>>
/** Sends a one-off message to the page (e.g. `select`), with the same checks as the values. */
export type LinkSend = (type: string, data?: unknown) => void

/** How often the hub asks a ready page whether it still lives (`ping`; connector.js answers `pong` by itself). */
export const LINK_PING_MS = 5000
/** A page that answered before and is silent this long (while the hub is on screen) is dead: its frame is reloaded. */
export const LINK_DEAD_MS = 30000
/** A page that answered before and is silent this long is written in the trace, on screen or not. */
export const LINK_SILENT_MS = 12000
/** A page the hub sends something to that is not ready this long after it loaded (on screen) is loaded again. */
export const LINK_UNREADY_MS = 30000
/** Each such reload doubles the wait for the next one, up to this. */
export const LINK_UNREADY_MAX_MS = 300000
/** A one-off message (a click) for a page that is not ready yet waits this long for it, then is dropped. */
export const LINK_HOLD_MS = 10000
const LINK_HELD_MAX = 20

interface Held {
  type: string
  data: unknown
  at: number
}

/**
 * The hub's half of the plug-in contract (the page's half is public/connector.js). A frame is linked only to the
 * plug-in whose page it shows: a message counts only when it comes from that frame's window AND that page's origin;
 * the hub sends only what the manifest "uses" and accepts only what it "gives". The page says ready once, so what is
 * known of the link belongs to the page and its origin alone; the two lists are read at each use and may change under
 * it (DEV-184). A one-off message for a page that is not ready is held for LINK_HOLD_MS, and the trace says so.
 *   const frameRef = useRef<HTMLIFrameElement>(null)
 *   const send = usePluginLink(frameRef, plugin, { accounts, theme, shown }, { open: fn, sheet: fn })
 *   <iframe ref={frameRef} ... />
 * Watchdog (TASK-718): a plug-in page runs on another site than the hub, so Chrome gives it a renderer process of its
 * own; when that process dies the hub page lives on with a dead frame. The hub pings a ready page every LINK_PING_MS
 * and reloads the frame after LINK_DEAD_MS of silence while the hub is on screen. Only a page that has answered a ping
 * is reloaded for silence, so a page with an older connector is left alone, and a reloaded page is not pinged until
 * ready. A page with something in "uses" that does not get ready (an error page in the frame) is reloaded too, with
 * longer waits; one the hub sends nothing to (a board) need never say ready and is never reloaded for that.
 */
export function usePluginLink(
  frameRef: RefObject<HTMLIFrameElement | null>,
  plugin: Pick<Plugin, 'page' | 'uses' | 'gives'> | null | undefined,
  values: LinkValues,
  handlers: LinkHandlers,
): LinkSend {
  // the page in the frame said ready; a click that came before that waits in `held`
  const ready = useRef(false)
  const held = useRef<Held[]>([])
  const page = plugin?.page
  const origin = useMemo(() => pageOrigin(page), [page])
  const uses = plugin?.uses ?? []
  const gives = plugin?.gives ?? []
  const latest = useRef({ values, handlers, uses, gives })
  useLayoutEffect(() => {
    latest.current = { values, handlers, uses, gives }
  })

  /** To a ready page, and only what it uses. */
  const post = useCallback<LinkSend>(
    (type, data) => {
      const w = frameRef.current?.contentWindow
      if (w && origin && ready.current && latest.current.uses.includes(type)) {
        w.postMessage({ hub: 1, type, data }, origin)
      }
    },
    [frameRef, origin],
  )

  const send = useCallback<LinkSend>(
    (type, data) => {
      if (ready.current) post(type, data)
      else if (origin && latest.current.uses.includes(type)) {
        held.current = [...held.current, { type, data, at: Date.now() }].slice(-LINK_HELD_MAX)
        traceEvent('frame-held', { frame: origin, type })
      }
    },
    [origin, post],
  )

  const sendAll = useCallback(() => {
    for (const [k, v] of Object.entries(latest.current.values)) if (v !== undefined) post(k, v)
  }, [post])

  // one link per page in the frame: a new page (or origin) has to say it is ready before it is sent anything
  useEffect(() => {
    ready.current = false
    if (!origin || !page) return
    // the page answered a ping since it was (re)loaded, and when it was last heard
    let answers = false
    let heard = Date.now()
    // not ready: counted from when the frame last (re)loaded, and how long it gets this time
    let since = Date.now()
    let wait = LINK_UNREADY_MS
    // for the trace only: the last pong (never reset by a hidden hub), what it said, and whether silence was written
    let pong: { at: number; data: unknown; silent: boolean } = { at: 0, data: null, silent: false }

    const release = () => {
      const waiting = held.current
      held.current = []
      for (const { type, data, at } of waiting) {
        if (Date.now() - at > LINK_HOLD_MS) traceEvent('frame-dropped', { frame: origin, type })
        else post(type, data)
      }
    }
    const onMessage = (e: MessageEvent) => {
      const w = frameRef.current?.contentWindow
      if (!w || e.source !== w || e.origin !== origin) return
      const m: unknown = e.data
      if (!isEnvelope(m)) return
      heard = Date.now()
      if (m.type === 'pong') {
        answers = true
        if (pong.silent) traceEvent('frame-back', { frame: origin, silent: Math.round((Date.now() - pong.at) / 1000) })
        pong = { at: Date.now(), data: m.data, silent: false }
        return
      }
      if (m.type === 'trace') {
        const d = m.data as { ev?: unknown; msg?: unknown } | null | undefined
        traceEvent(`frame-${String(d?.ev).slice(0, 20)}`, {
          frame: origin,
          msg: typeof d?.msg === 'string' ? d.msg.slice(0, 140) : '',
        })
        return
      }
      if (m.type === 'ready') {
        // said again every 300 ms until the hub answers: one line for each new page in the frame
        if (!ready.current) traceEvent('frame-ready', { frame: origin })
        ready.current = true
        wait = LINK_UNREADY_MS
        sendAll()
        release()
        return
      }
      if (latest.current.gives.includes(m.type)) latest.current.handlers[m.type]?.(m.data)
    }
    window.addEventListener('message', onMessage)
    // a frame that loads and never says ready shows an error page (the gray one with the dead-page icon)
    const f = frameRef.current
    const onLoad = () => {
      since = Date.now()
      traceEvent('frame-load', { frame: origin })
    }
    f?.addEventListener('load', onLoad)

    // the watchdog: ping a ready page; reload the frame of one that has gone silent or does not get ready
    let last = Date.now()
    // on every beat: how old the frame's last answer is and what it said (its heap, DOM size, window size)
    const probe = `f${new URL(origin).port}`
    traceProbe(probe, () => {
      const { at, data } = pong
      if (!at) return 'no-pong'
      const said = Object.entries((data ?? {}) as Record<string, unknown>).map(([k, v]) => `,${k}=${String(v)}`)
      return `pong=${String(Math.round((Date.now() - at) / 1000))}s${said.join('')}`
    })
    const reload = (frame: HTMLIFrameElement, why: 'silent' | 'unready', ms: number) => {
      ready.current = false
      answers = false
      since = Date.now()
      traceEvent('frame-reload', { frame: origin, why, [why]: Math.round(ms / 1000) })
      const src = frame.src
      frame.src = src
    }
    const tick = setInterval(() => {
      const now = Date.now()
      // timers that stalled (PC sleep, a throttled background tab, a debugger) say nothing about the frame:
      // start the counts again and ping, instead of reloading a frame that may be fine
      const stalled = now - last > 3 * LINK_PING_MS
      last = now
      const frame = frameRef.current
      const w = frame?.contentWindow
      if (stalled) heard = since = now
      if (!frame || !w) {
        heard = since = now
        return
      }
      if (!ready.current) {
        heard = now
        if (document.hidden || latest.current.uses.length === 0) since = now
        else if (now - since >= wait) {
          wait = Math.min(2 * wait, LINK_UNREADY_MAX_MS)
          reload(frame, 'unready', now - since)
        }
        return
      }
      since = now
      if (!stalled && answers && !pong.silent && now - pong.at > LINK_SILENT_MS) {
        pong.silent = true
        traceEvent('frame-silent', {
          frame: origin,
          silent: Math.round((now - pong.at) / 1000),
          shown: !document.hidden,
        })
      }
      if (document.hidden) {
        heard = now
      } else if (answers && now - heard > LINK_DEAD_MS) {
        reload(frame, 'silent', now - heard)
        return
      }
      w.postMessage({ hub: 1, type: 'ping' }, origin)
    }, LINK_PING_MS)

    return () => {
      window.removeEventListener('message', onMessage)
      f?.removeEventListener('load', onLoad)
      clearInterval(tick)
      traceProbe(probe, () => '-')
      for (const { type } of held.current) traceEvent('frame-dropped', { frame: origin, type })
      held.current = []
    }
  }, [frameRef, origin, page, post, sendAll])

  // a changed value goes to the page at once; so does everything after a changed list, which the page is not asked about
  const sig = JSON.stringify([uses, gives, values])
  useEffect(() => {
    sendAll()
  }, [sig, sendAll])

  return send
}
