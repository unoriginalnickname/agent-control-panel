import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import type { Plugin } from '../../api/types'
import { isEnvelope, pageOrigin } from './messages'

/** Values the hub keeps a page up to date with (each one sent at `ready` and again when it changes). */
export type LinkValues = Record<string, unknown>
/** What to do with each message type a page may send (the manifest's "gives"). */
export type LinkHandlers = Partial<Record<string, (data: unknown) => void>>
/** Sends a one-off message to the page (e.g. `select`), with the same checks as the values. */
export type LinkSend = (type: string, data?: unknown) => void

/**
 * The hub's half of the plug-in contract (the page's half is public/connector.js). A frame is linked only to the
 * plug-in whose page it shows: a message counts only when it comes from that frame's window AND that page's origin;
 * the hub sends only what the manifest "uses" and accepts only what it "gives".
 *   const frameRef = useRef<HTMLIFrameElement>(null)
 *   const send = usePluginLink(frameRef, plugin, { accounts, theme, shown }, { open: fn, sheet: fn })
 *   <iframe ref={frameRef} ... />
 */
export function usePluginLink(
  frameRef: RefObject<HTMLIFrameElement | null>,
  plugin: Plugin | null | undefined,
  values: LinkValues,
  handlers: LinkHandlers,
): LinkSend {
  const ready = useRef(false)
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
    if (!origin || !page) return
    const gives = givesKey.split('\n')
    const onMessage = (e: MessageEvent) => {
      const w = frameRef.current?.contentWindow
      if (!w || e.source !== w || e.origin !== origin) return
      const m: unknown = e.data
      if (!isEnvelope(m)) return
      if (m.type === 'ready') {
        ready.current = true
        sendAll()
        return
      }
      if (gives.includes(m.type)) latest.current.handlers[m.type]?.(m.data)
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
    }
  }, [frameRef, origin, page, givesKey, sendAll])

  // a changed value goes to the page at once
  const sig = JSON.stringify(values)
  useEffect(() => {
    sendAll()
  }, [sig, sendAll])

  return send
}
