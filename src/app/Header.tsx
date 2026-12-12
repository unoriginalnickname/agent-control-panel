import type { RefObject } from 'react'
import { Tesseract } from '../features/3d/Tesseract'
import type { Alerts } from '../features/alerts/useAlerts'
import { otherTheme, THEMES, type ThemeName } from '../features/theme/themes'
import { Clock } from './Clock'
import { TabBar } from './TabBar'
import type { TabInfo } from './tabs'

export interface HeaderProps {
  headRef: RefObject<HTMLElement | null>
  tabs: readonly TabInfo[]
  tab: string
  onPick: (id: string) => void
  /** The server did not answer the last state poll. */
  offline: boolean
  alerts: Alerts
  theme: ThemeName
  onTheme: (t: ThemeName) => void
  onSky: () => void
}

export function Header({ headRef, tabs, tab, onPick, offline, alerts, theme, onTheme, onSky }: HeaderProps) {
  const next = otherTheme(theme)
  return (
    <header className="top" ref={headRef}>
      <div className="brand">
        <Tesseract />
        <span>Hub</span>
      </div>
      <TabBar tabs={tabs} tab={tab} onPick={onPick} />
      <div className="top-right">
        {offline && <span className="tag alarm">server not answering</span>}
        {alerts.supported && (
          <button
            type="button"
            className={'btn ghost small' + (alerts.on ? ' lit' : '')}
            aria-pressed={alerts.on}
            onClick={alerts.toggle}
            title={
              alerts.denied
                ? 'The browser blocks notifications for this page: allow them in its site settings'
                : 'A desktop notification when something new needs you'
            }
          >
            {alerts.on ? 'Alerts on' : 'Alerts off'}
          </button>
        )}
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            onTheme(next)
          }}
        >
          {THEMES[next].label} theme
        </button>
        <Clock onClick={onSky} />
      </div>
    </header>
  )
}
