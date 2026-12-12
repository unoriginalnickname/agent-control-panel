import type { Backlog, Costs, HubState } from '../../api/types'
import { Galaxy } from '../3d/Galaxy'
import { groupCounts } from '../3d/galaxyLayout'
import { liveWork } from './backlogStats'
import { Counts, FlowChart, OpenChart } from './charts'
import { Spend } from './Spend'
import { Summary } from './Summary'
import { Untouched } from './Untouched'

export interface StatsProps {
  data: Backlog | null
  state: HubState | null
  /** The galaxy is drawn behind the stats in the dark theme only. */
  dark: boolean
  costs: Costs | null
  folded: boolean
  onFold: () => void
}

/** The hub's own numbers beside the board, with the galaxy of every card behind them; folds to a thin strip. */
export function Stats({ data, state, dark, costs, folded, onFold }: StatsProps) {
  const head = (
    <div className="bl-head">
      <button
        type="button"
        className="at-fold"
        onClick={onFold}
        aria-expanded={!folded}
        aria-label={folded ? 'Show the stats' : 'Fold the stats away'}
        title={folded ? 'Show the stats' : 'Fold the stats away'}
      >
        {folded ? '›' : '‹'}
      </button>
    </div>
  )
  if (!data) {
    return (
      <aside className="bl-side">
        {!folded && <section className="panel glass stat sub">Reading the backlog…</section>}
        {head}
      </aside>
    )
  }
  const { agents, drivers } = liveWork(state)
  const galaxy = dark && <Galaxy cards={data.cards} agents={agents} drivers={drivers} />
  if (folded) {
    return (
      <aside className="bl-side" aria-label="Backlog stats">
        {galaxy}
        {head}
      </aside>
    )
  }
  return (
    <aside className="bl-side" aria-label="Backlog stats">
      {galaxy}
      <Summary t={data.tiles} counts={groupCounts(data.cards)} trend={data.trend} />
      {head}
      <Spend costs={costs} slots={state?.accounts?.slots ?? []} />
      <OpenChart days={data.open_by_day} />
      <FlowChart trend={data.trend} />
      <Counts title="Open by status" rows={data.by_status.map((r) => ({ label: r.status, n: r.n }))} />
      <Counts title="Open by label" rows={data.by_label.filter((r) => !r.label.includes(':')).slice(0, 6)} />
      <Untouched cards={data.untouched} />
    </aside>
  )
}
