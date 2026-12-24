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

/**
 * The hub's half of the plug-in contract (the page's half is public/connector.js). A frame is linked only to the
 * plug-in whose page it shows: a message counts only when it comes from that frame's window AND that page's origin;
 * the hub sends only what the manifest "uses" and accepts only what it "gives".
 *   const frameRef = useRef<HTMLIFrameElement>(null)
 *   const send = usePluginLink(frameRef, plugin, { accounts, theme, shown }, { open: fn, sheet: fn })
 *   <iframe ref={frameRef} ... />
 * Watchdog (TASK-718): a plug-in page runs on another site than the hub, so Chrome gives it a renderer process of its
 * own; when that process dies the hub page lives on with a dead frame. The hub pings a ready page every LINK_PING_MS
 * and reloads the frame after LINK_DEAD_MS of silence while the hub is on screen. Only a page that has answered a ping
 * is ever reloaded, so a page with an older connector is left alone, and a reloaded page is not pinged until ready.
 */
export function usePluginLink(
  frameRef: RefObject<HTMLIFrameElement | null>,
  plugin: Pick<Plugin, 'page' | 'uses' | 'gives'> | null | undefined,
  values: LinkValues,
  handlers: LinkHandlers,
): LinkSend {
  const ready = useRef(false)
  // the page answered a ping since it was (re)loaded, and when it was last heard
  const answers = useRef(false)
  const heard = useRef(0)
  // for the trace only: the last pong (never reset by a hidden hub), what it said, and whether silence was written
  const pong = useRef<{ at: number; data: unknown; silent: boolean }>({ at: 0, data: null, silent: false })
  const page = plugin?.page
  const origin = useMemo(() => pageOrigin(page), [page])
  const usesKey = (plugin?.uses ?? []).join('\n')
  const givesKey = (plugin?.gives ?? []).join('\n')
  const latest = useRef({ values, handlers })
  useLayoutEffect(() => {
    latest.current = { values, handlers }
  })

  const send = useCallback<LinkSend>(
    (type, data) => {
      const w = frameRef.current?.contentWindow
      if (w && origin && ready.current && usesKey.split('\n').includes(type)) {
        w.postMessage({ hub: 1, type, data }, origin)
      }
    },
    [frameRef, origin, usesKey],
  )

  const sendAll = useCallback(() => {
    for (const [k, v] of Object.entries(latest.current.values)) if (v !== undefined) send(k, v)
  }, [send])

  // a new page (or origin) has to say it is ready again before it is sent anything
  useEffect(() => {
    ready.current = false
    answers.current = false
    if (!origin || !page) return
    const gives = givesKey.split('\n')
    const onMessage = (e: MessageEvent) => {
      const w = frameRef.current?.contentWindow
      if (!w || e.source !== w || e.origin !== origin) return
      const m: unknown = e.data
      if (!isEnvelope(m)) return
      heard.current = Date.now()
      if (m.type === 'pong') {
        answers.current = true
        const p = pong.current
        if (p.silent) traceEvent('frame-back', { frame: origin, silent: Math.round((Date.now() - p.at) / 1000) })
        pong.current = { at: Date.now(), data: m.data, silent: false }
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
        sendAll()
        return
      }
      if (gives.includes(m.type)) latest.current.handlers[m.type]?.(m.data)
    }
    window.addEventListener('message', onMessage)
    // a frame that loads and never says ready shows an error page (the gray one with the dead-page icon)
    const f = frameRef.current
    const onLoad = () => {
      traceEvent('frame-load', { frame: origin })
    }
    f?.addEventListener('load', onLoad)
    return () => {
      window.removeEventListener('message', onMessage)
      f?.removeEventListener('load', onLoad)
    }
  }, [frameRef, origin, page, givesKey, sendAll])

  // the watchdog: ping a ready page; reload the frame of one that answered before and has gone silent
  useEffect(() => {
    if (!origin || !page) return
    let last = Date.now()
    pong.current = { at: 0, data: null, silent: false }
    // on every beat: how old the frame's last answer is and what it said (its heap, DOM size, window size)
    const probe = `f${new URL(origin).port}`
    traceProbe(probe, () => {
      const { at, data } = pong.current
      if (!at) return 'no-pong'
      const said = Object.entries((data ?? {}) as Record<string, unknown>).map(([k, v]) => `,${k}=${String(v)}`)
      return `pong=${String(Math.round((Date.now() - at) / 1000))}s${said.join('')}`
    })
    const tick = setInterval(() => {
      const now = Date.now()
      // timers that stalled (PC sleep, a throttled background tab, a debugger) say nothing about the frame:
      // start the silence count again and ping, instead of reloading a frame that may be fine
      const stalled = now - last > 3 * LINK_PING_MS
      last = now
      const f = frameRef.current
      const w = f?.contentWindow
      if (stalled) heard.current = now
      if (!f || !w || !ready.current) {
        heard.current = now
        return
      }
      const p = pong.current
      if (!stalled && answers.current && !p.silent && now - p.at > LINK_SILENT_MS) {
        p.silent = true
        traceEvent('frame-silent', { frame: origin, silent: Math.round((now - p.at) / 1000), shown: !document.hidden })
      }
      if (document.hidden) {
        heard.current = now
        w.postMessage({ hub: 1, type: 'ping' }, origin)
        return
      }
      if (answers.current && now - heard.current > LINK_DEAD_MS) {
        ready.current = false
        answers.current = false
        traceEvent('frame-reload', { frame: origin, silent: Math.round((now - heard.current) / 1000) })
        const src = f.src
        f.src = src
        return
      }
      w.postMessage({ hub: 1, type: 'ping' }, origin)
    }, LINK_PING_MS)
    return () => {
      clearInterval(tick)
      traceProbe(probe, () => '-')
    }
  }, [frameRef, origin, page])

  // a changed value goes to the page at once
  const sig = JSON.stringify(values)
  useEffect(() => {
    sendAll()
  }, [sig, sendAll])

  return send
}
