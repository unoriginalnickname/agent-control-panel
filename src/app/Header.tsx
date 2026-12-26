import { Tesseract } from '../features/3d/Tesseract'
import type { IconTheme } from '../features/accounts/iconThemes'
import { CheckStatus } from '../features/check/CheckStatus'
import type { ThemeName } from '../features/theme/themes'
import { Clock } from './Clock'
import { Settings } from './Settings'
import { TabBar } from './TabBar'

export interface HeaderProps {
  /** The server did not answer the last state poll. */
  offline: boolean
  theme: ThemeName
  onTheme: (t: ThemeName) => void
  warnUnder: number
  onWarnUnder: (percent: number) => void
  iconTheme: IconTheme
  onIconTheme: (t: IconTheme) => void
  onSky: () => void
}

export function Header(props: HeaderProps) {
  const { offline, onSky, ...settings } = props
  return (
    <header className="top">
      <div className="brand">
        <Tesseract size={28} />
        <span>{import.meta.env.VITE_TITLE}</span>
      </div>
      <TabBar afterStats={<Settings {...settings} />} />
      <div className="top-right">
        <CheckStatus offline={offline} />
        <Clock onClick={onSky} />
      </div>
    </header>
  )
}
