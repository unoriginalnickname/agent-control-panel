import { useState } from 'react'
import type { AgentRun, AgentStats } from '../../api/types'
import { useApi } from '../../hooks/useApi'
import { useNow } from '../../hooks/useNow'
import { money } from '../../lib/fmt'
import { dayColumns, runColumns, runName, totalColumns } from './columns'
import { RequestsView } from '../requests/RequestsView'
import { DataTable } from './DataTable'
import { RunDetail } from './RunDetail'
import './stats.css'

const DAYS = [1, 7, 30] as const
const VIEWS = [
  ['runs', 'Runs'],
  ['card', 'Per card'],
  ['model', 'Per model'],
  ['day', 'Per day'],
  ['requests', 'Requests'],
] as const
type View = (typeof VIEWS)[number][0]

const sum = (runs: readonly AgentRun[], pick: (r: AgentRun) => number): number => runs.reduce((a, r) => a + pick(r), 0)

/**
 * The Stats tab: the raw numbers of every agent run (how often it compacted first), with totals per card, model and
 * day, and what the agents asked for. It asks the server only for what is shown.
 */
export function StatsTab({ shown }: { shown: boolean }) {
  const now = useNow(60000)
  const [days, setDays] = useState<number>(7)
  const [view, setView] = useState<View>('runs')
  const [markedOnly, setMarkedOnly] = useState(false)
  const { data, error } = useApi<AgentStats>(`/api/agent-stats?days=${days}`, 60000, shown && view !== 'requests')
  const problem = error ?? data?.error
  const runs = data?.runs ?? []
  // an answer for another number of days is still on its way: do not show it under this button
  const stale = data?.days !== undefined && data.days !== days

  return (
    <div className="stats" hidden={!shown}>
      <section className="panel glass pad">
        <div className="stats-bar">
          <div role="group" aria-label="What to list">
            {VIEWS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => {
                  setView(id)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {view !== 'requests' && (
            <div role="group" aria-label="How far back">
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={days === d}
                  onClick={() => {
                    setDays(d)
                  }}
                >
                  {d === 1 ? 'Today' : `${d} days`}
                </button>
              ))}
            </div>
          )}
          {view === 'runs' && (
            <label>
              <input
                type="checkbox"
                checked={markedOnly}
                onChange={(e) => {
                  setMarkedOnly(e.target.checked)
                }}
              />{' '}
              Marked only
            </label>
          )}
        </div>
        {view === 'requests' ? (
          <RequestsView shown={shown} now={now} />
        ) : (
          <>
            {problem && <div className="sub">Not read: {problem}</div>}
            {!data?.runs || stale ? (
              !problem && <div className="sub">Reading the transcripts…</div>
            ) : (
              <>
                <div className="stats-sum">
                  <b>{runs.length}</b> runs · <b>{runs.filter((r) => r.warn).length}</b> marked ⚠ ·{' '}
                  <b>{sum(runs, (r) => r.auto)}</b> automatic compactions
                  {runs.some((r) => r.usd != null) && (
                    <>
                      {' '}
                      · <b>{money(sum(runs, (r) => r.usd ?? 0))}</b> estimated for priced runs
                    </>
                  )}
                </div>
                <div className="sub">
                  {view === 'day'
                    ? 'Each day counts what happened on that day.'
                    : 'A run counts whole, also what it did before these days.'}{' '}
                  ⚠ = three or more automatic compactions or a thrashing stop: the task was too large or the limit too
                  small.
                </div>
                {view === 'runs' && (
                  <DataTable
                    key="runs"
                    label="Agent runs"
                    rows={markedOnly ? runs.filter((r) => r.warn) : runs}
                    columns={runColumns(now)}
                    rowKey={(r) => r.key}
                    initial={{ key: 'last', down: true }}
                    marked={(r) => r.warn}
                    detail={(r) => <RunDetail run={r} now={now} />}
                    detailName={runName}
                  />
                )}
                {(view === 'card' || view === 'model') && (
                  <DataTable
                    key={view}
                    label={`Totals per ${view}`}
                    rows={(view === 'card' ? data.by_card : data.by_model) ?? []}
                    columns={totalColumns(view === 'card' ? 'Card' : 'Model')}
                    rowKey={(r) => r.key}
                    initial={{ key: 'auto', down: true }}
                  />
                )}
                {view === 'day' && (
                  <DataTable
                    key="day"
                    label="Totals per day"
                    rows={data.by_day ?? []}
                    columns={dayColumns}
                    rowKey={(r) => r.key}
                    initial={{ key: 'key', down: true }}
                  />
                )}
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
