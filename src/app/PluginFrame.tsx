import { useRef } from 'react'
import type { Plugin } from '../api/types'
import { usePluginLink, type LinkHandlers, type LinkValues } from '../features/plugins/usePluginLink'
import { framedPage } from '../lib/watch'

/** A plug-in with a tab of its own: its page in a frame, or how to start it when it does not run. */
export function PluginFrame({
  plugin,
  shown,
  values,
  handlers,
}: {
  plugin: Plugin
  shown: boolean
  values: LinkValues
  handlers: LinkHandlers
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  usePluginLink(frame, plugin, { ...values, shown }, handlers)
  if (plugin.running && plugin.page) {
    return (
      <iframe
        ref={frame}
        key={plugin.id + plugin.page}
        title={plugin.name}
        src={framedPage(plugin.page)}
        className="plugin-frame"
        hidden={!shown}
        allow="clipboard-read; clipboard-write"
      />
    )
  }
  if (!shown) return null
  return (
    <div className="plugin-off">
      <div className="strong">{plugin.name}</div>
      {plugin.error ? (
        <div className="alarm">Plug-in file problem: {plugin.error}</div>
      ) : (
        <div className="sub">Not running{plugin.why ? `: ${plugin.why}` : ''}</div>
      )}
      {plugin.start && (
        <>
          <div className="sub">Start it with</div>
          <code className="code">{plugin.start}</code>
          <div className="sub">This tab shows it by itself once it runs.</div>
        </>
      )}
    </div>
  )
}
