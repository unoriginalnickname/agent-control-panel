/**
 * An account's icon and the few facts beside it. What it says comes from accountSignal.ts, how it looks from the theme
 * chosen under Settings (iconThemes.ts). One component for every place that shows an account.
 */
import { useId } from 'react'
import { useAccounts } from './AccountsContext'
import { amounts, isLit, sentence, signalOf, type Left, type Signal } from './accountSignal'
import type { AccountLook } from './accountView'
import { DIM, iconSvg, logoInIcon, LOW, mark, type Program } from './iconThemes'

export interface AccountIconProps {
  /** None = an empty dashed circle. */
  account: AccountLook | undefined
  size: number
  /** Extra classes (the agent list's moons). */
  className?: string
  /** A tooltip of its own, where nothing around it has one. */
  titled?: boolean
}

export function AccountIcon({ account, size, className = '', titled = false }: AccountIconProps) {
  const { warnUnder, iconTheme } = useAccounts()
  const uid = useId()
  if (!account) return <span className="noacc" style={{ width: size, height: size }} aria-label="no account" />
  const signal = signalOf(account, warnUnder)
  const said = sentence(account.name, signal)
  const svg = iconSvg(iconTheme, {
    signal,
    hex: account.hex,
    program: account.program,
    number: account.number,
    size,
    uid: `i${uid}`,
  })
  return (
    <span
      className={`acc-icon ${className}`.trim()}
      data-state={signal.kind}
      data-icons={iconTheme}
      style={{ width: size, height: size, '--glow': account.hex }}
      role="img"
      aria-label={said}
      title={titled ? said : undefined}
      // only numbers, fixed words and a checked colour are in it (iconThemes.ts)
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

function Logo({ program }: { program: Program }) {
  return (
    <svg
      className="acc-logo"
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: mark(program, 0, 0, 24, 'currentColor') }}
    />
  )
}

/** Eclipse's two thin rails: the 5 hours above the week. */
function Rails({ signal, hex }: { signal: Signal; hex: string }) {
  const rail = (value: Left, low: boolean) =>
    value !== 'none' && (
      <span>
        <i style={{ width: `${Math.min(100, value ?? 0)}%`, background: !isLit(signal) ? DIM : low ? LOW : hex }} />
      </span>
    )
  return (
    <span className="acc-rails" aria-hidden="true">
      {rail(signal.five, signal.lowFive)}
      {rail(signal.week, signal.lowWeek)}
    </span>
  )
}

/** In the overview: the word (Ready, Low, Empty, ...), with the logo when the icon itself does not show it. */
export function AccountCaption({ account, size }: { account: AccountLook; size: number }) {
  const { warnUnder, iconTheme } = useAccounts()
  const signal = signalOf(account, warnUnder)
  const words: Partial<Record<Signal['kind'], string>> = { login: 'Signed out', wait: 'Empty', unknown: 'Not known' }
  return (
    <>
      {iconTheme === 'eclipse' && <Rails signal={signal} hex={account.hex} />}
      <span className={`acc-word ${signal.kind}`}>
        {!logoInIcon(iconTheme, signal, size) && <Logo program={account.program} />}
        {words[signal.kind] ?? signal.word}
      </span>
    </>
  )
}

/**
 * In the agent list beside an icon: logo (when the icon does not show it), the account's tag, "5 hours / week" left
 * and the word.
 */
export function AccountFacts({ account, size, tag }: { account: AccountLook; size: number; tag: string }) {
  const { warnUnder, iconTheme } = useAccounts()
  const signal = signalOf(account, warnUnder)
  return (
    <>
      <b className="acc-tag" style={{ color: account.hex }}>
        {!logoInIcon(iconTheme, signal, size) && <Logo program={account.program} />}
        {tag}
      </b>
      {iconTheme === 'eclipse' && <Rails signal={signal} hex={account.hex} />}
      <span>{amounts(signal)}</span>
      <span className={`acc-word ${signal.kind}`}>{signal.word}</span>
    </>
  )
}
