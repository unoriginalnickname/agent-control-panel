import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { DriverRequest, DriverResult, DriversAnswer } from '../../api/types'
import { Status } from '../../components/Status'
import { useApi } from '../../hooks/useApi'
import type { AccountLook } from '../accounts/accountView'
import { DriverRow } from './DriverRow'
import { isShown, lastLine, sortDrivers } from './driverOrder'

/** The Drivers panel: every driver, the busiest first; finished ones fold away unless they still ask something. */
export function Drivers({ on, looks }: { on: boolean; looks: readonly AccountLook[] }) {
  const { data, error, reload } = useApi<DriversAnswer>('/api/drivers', 15000, on)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null)
  const [showDone, setShowDone] = useState(false)

  const act = async (req: DriverRequest) => {
    setBusy(true)
    try {
      const r = await post<DriverResult>('/api/driver', req)
      setMsg({ text: `TASK-${r.card} ${r.op}: ${lastLine(r.output)}` })
    } catch (e) {
      setMsg({ error: true, text: errorText(e) })
    } finally {
      setBusy(false)
      void reload()
    }
  }

  const list = sortDrivers(data?.drivers ?? [])
  const shown = list.filter((d) => isShown(d, showDone))
  return (
    <section className="panel pad" aria-labelledby="drv-h">
      <h2 id="drv-h">Drivers</h2>
      {error && <Status tone="alarm">{error}</Status>}
      {msg && <Status tone={msg.error ? 'alarm' : 'ok'}>{msg.text}</Status>}
      {shown.map((d) => (
        <DriverRow
          key={d.card}
          d={d}
          act={(req) => void act(req)}
          busy={busy}
          acc={looks.find((a) => a.id === d.account?.slot)}
        />
      ))}
      {list.length > shown.length && (
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            setShowDone(true)
          }}
        >
          Show {list.length - shown.length} finished drivers
        </button>
      )}
      {data && !shown.length && list.length === shown.length && (
        <div className="sub">No driver is running. Start one from a card&apos;s Start sheet.</div>
      )}
    </section>
  )
}
