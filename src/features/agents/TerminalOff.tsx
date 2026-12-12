import type { Plugin } from '../../api/types'

/** In place of the terminal when it is not plugged in or not running: how to start it, and New agent. */
export function TerminalOff({ plugin, onNew }: { plugin: Plugin | undefined; onNew: () => void }) {
  return (
    <div className="plugin-off">
      {plugin && (
        <>
          <div className="strong">Agent terminals is not running</div>
          {plugin.why && <div className="sub">{plugin.why}</div>}
          {plugin.start && (
            <>
              <div className="sub">Start it with</div>
              <code className="code">{plugin.start}</code>
              <div className="sub">Starting an agent from the hub starts it too.</div>
            </>
          )}
        </>
      )}
      {!plugin && (
        <div className="sub">
          No plug-in with &quot;place&quot;: &quot;agents&quot; in hub/plugins: the terminal is not plugged in.
        </div>
      )}
      <div>
        <button type="button" className="btn primary" onClick={onNew}>
          + New agent
        </button>
      </div>
    </div>
  )
}
