import type { TabInfo } from './tabs'

/** The header's tabs: a dot for each tab's state, and a count where one helps. */
export function TabBar({ tabs, tab, onPick }: { tabs: readonly TabInfo[]; tab: string; onPick: (id: string) => void }) {
  return (
    <nav aria-label="Sections" className="tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={tab === t.id}
          className={tab === t.id ? 'on' : ''}
          onClick={() => {
            onPick(t.id)
          }}
        >
          <span className={'dot ' + t.dot} />
          {t.label}
          {t.count != null && <span className="mono sub">{t.count}</span>}
        </button>
      ))}
    </nav>
  )
}
