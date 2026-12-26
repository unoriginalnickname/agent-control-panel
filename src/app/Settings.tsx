import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from '../components/Sheet'
import { ICON_THEMES, type IconTheme } from '../features/accounts/iconThemes'
import { WarnUnderField } from '../features/accounts/WarnUnderField'
import { THEMES, type ThemeName } from '../features/theme/themes'

export interface SettingsProps {
  theme: ThemeName
  onTheme: (t: ThemeName) => void
  warnUnder: number
  onWarnUnder: (percent: number) => void
  iconTheme: IconTheme
  onIconTheme: (t: IconTheme) => void
}

/** The page's settings, behind a button among the tabs. Their panel opens under the button; a change applies at once. */
export function Settings({ theme, onTheme, warnUnder, onWarnUnder, iconTheme, onIconTheme }: SettingsProps) {
  // where the panel opens (the button's left edge); null = closed
  const [left, setLeft] = useState<number | null>(null)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(e) => {
          setLeft(e.currentTarget.getBoundingClientRect().left)
        }}
      >
        Settings
      </button>
      {/* outside the row of tabs, whose look would otherwise be put on the panel's buttons */}
      {left !== null &&
        createPortal(
          <Sheet
            labelledBy="settings-h"
            onClose={() => {
              setLeft(null)
            }}
            // never past the right edge of a narrow window
            look={{
              back: 'settings-back',
              panel: 'settings',
              style: { marginLeft: `max(8px, min(${left}px, 100vw - 268px))` },
            }}
          >
            <h2 id="settings-h">Settings</h2>
            <div className="settings-row">
              <WarnUnderField value={warnUnder} onChange={onWarnUnder} />
            </div>
            <div className="settings-row">
              Theme
              <span className="theme-choice" role="group" aria-label="Theme">
                {(Object.keys(THEMES) as ThemeName[]).map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="btn small"
                    aria-pressed={name === theme}
                    onClick={() => {
                      onTheme(name)
                    }}
                  >
                    {THEMES[name].label}
                  </button>
                ))}
              </span>
            </div>
            <div className="settings-row">
              Account icons
              <span className="theme-choice" role="group" aria-label="Account icons">
                {(Object.keys(ICON_THEMES) as IconTheme[]).map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="btn small"
                    aria-pressed={name === iconTheme}
                    onClick={() => {
                      onIconTheme(name)
                    }}
                  >
                    {ICON_THEMES[name]}
                  </button>
                ))}
              </span>
            </div>
          </Sheet>,
          document.body,
        )}
    </>
  )
}
