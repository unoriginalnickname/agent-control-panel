import type { LaunchAccount } from '../../api/types'
import { Planet } from '../3d/Planet'
import { accountChoice } from './accountChoice'
import type { AccountLook } from './accountView'

/** The chosen account under a dropdown: its planet, its name in its colour, and its state in one coloured line. */
export function AccountPick({ v, a }: { v: AccountLook | undefined; a: LaunchAccount | undefined }) {
  if (!v) return null
  const c = accountChoice(v, a?.startable ?? true, a?.reason)
  return (
    <div className={`pick ${c.tone}`} aria-live="polite">
      <Planet id={v.id} hex={v.hex} size={22} label={v.name} />
      <span style={{ color: v.hex }}>{v.tag || v.name}</span>
      <span className="dot" />
      <span>{c.text}</span>
    </div>
  )
}
