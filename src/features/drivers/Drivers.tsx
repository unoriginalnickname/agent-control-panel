import { useState } from 'react'
import { post } from '../../api/client'
import { errorText } from '../../lib/errors'
import type { DriverRequest, DriverResult, DriversAnswer } from '../../api/types'
import { Status } from '../../components/Status'
import { useApi } from '../../hooks/useApi'
import { useAccounts } from '../accounts/AccountsContext'
import { DriverRow } from './DriverRow'
import { isShown, lastLine, sortDrivers } from './driverOrder'

/** The Drivers panel: every driver, the busiest first; finished ones fold away unless they still ask something. */
export function Drivers({ shown }: { shown: boolean }) {
  const { looks } = useAccounts()
  const { data, error, reload } = useApi<DriversAnswer>('/api/drivers', 15000, shown)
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
  const listed = list.filter((d) => isShown(d, showDone))
  return (
    <section className="panel pad" aria-labelledby="drv-h">
      <h2 id="drv-h">Drivers</h2>
      {error && <Status tone="alarm">{error}</Status>}
      {msg && <Status tone={msg.error ? 'alarm' : 'ok'}>{msg.text}</Status>}
      {listed.map((d) => (
        <DriverRow
          key={d.card}
          driver={d}
          onAct={(req) => void act(req)}
          busy={busy}
          account={looks.find((look) => look.id === d.account?.slot)}
        />
      ))}
      {list.length > listed.length && (
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            setShowDone(true)
          }}
        >
          Show {list.length - listed.length} finished drivers
        </button>
      )}
      {data && !listed.length && list.length === listed.length && (
        <div className="sub">No driver is running. Start one from a card&apos;s Start sheet.</div>
      )}
    </section>
  )
}
