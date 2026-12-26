import { Fragment, type ReactNode } from 'react'
import { useTabs } from './TabsContext'

/** The header's tabs: a dot for each tab's state, and a count where one helps. `afterStats` sits right after Stats. */
export function TabBar({ afterStats }: { afterStats: ReactNode }) {
  const { tabs, tab, pick } = useTabs()
  return (
    <nav aria-label="Sections" className="tabs">
      {tabs.map((t) => (
        <Fragment key={t.id}>
          <button
            type="button"
            aria-pressed={tab === t.id}
            className={tab === t.id ? 'on' : ''}
            onClick={() => {
              pick(t.id)
            }}
          >
            <span className={'dot ' + t.dot} />
            {t.label}
            {t.count != null && <span className="mono sub">{t.count}</span>}
          </button>
          {t.id === 'stats' && afterStats}
        </Fragment>
      ))}
    </nav>
  )
}
