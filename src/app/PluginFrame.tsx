import { useRef } from 'react'
import type { Plugin } from '../api/types'
import { usePluginLink, type LinkHandlers, type LinkValues } from '../features/plugins/usePluginLink'
import { framedPage } from '../lib/watch'

/** A plug-in with a tab of its own: its page in a frame, or how to start it when it does not run. */
export function PluginFrame({
  p,
  show,
  values,
  handlers,
}: {
  p: Plugin
  show: boolean
  values: LinkValues
  handlers: LinkHandlers
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  usePluginLink(frame, p, { ...values, shown: show }, handlers)
  if (p.running && p.page) {
    return (
      <iframe
        ref={frame}
        key={p.id + p.page}
        title={p.name}
        src={framedPage(p.page)}
        className="plugin-frame"
        hidden={!show}
        allow="clipboard-read; clipboard-write"
      />
    )
  }
  if (!show) return null
  return (
    <div className="plugin-off">
      <div className="strong">{p.name}</div>
      {p.error ? (
        <div className="alarm">Plug-in file problem: {p.error}</div>
      ) : (
        <div className="sub">Not running{p.why ? `: ${p.why}` : ''}</div>
      )}
      {p.start && (
        <>
          <div className="sub">Start it with</div>
          <code className="code">{p.start}</code>
          <div className="sub">This tab shows it by itself once it runs.</div>
        </>
      )}
    </div>
  )
}
