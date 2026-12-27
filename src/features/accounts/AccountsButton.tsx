import { useEffect, useRef, useState } from 'react'
import { useKey } from '../../hooks/useKey'
import { useAccounts } from './AccountsContext'
import { AccountRows, type AccountRowsProps } from './AccountRows'

/** A veil also catches clicks over the cross-origin terminal frame. */
export function AccountsButton(props: AccountRowsProps) {
  const { looks } = useAccounts()
  const empty = looks.filter((a) => a.hold?.kind === 'wait').length
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const control = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !control.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
    }
  }, [open])
  function close() {
    setOpen(false)
    button.current?.focus()
  }
  useKey('Escape', () => {
    if (open) close()
  })
  const label = empty ? `Accounts, ${empty} empty` : 'Accounts'
  return (
    <div
      ref={control}
      role="group"
      className="accounts-control"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      {open && (
        <button type="button" className="accounts-veil" aria-label="Dismiss accounts" tabIndex={-1} onClick={close} />
      )}
      <button
        className="accounts-button"
        type="button"
        aria-expanded={open}
        aria-controls="accounts-popup"
        aria-label={label}
        title={label}
        ref={button}
        onClick={() => {
          setOpen(!open)
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2 20v-1a7 6 0 0 1 14 0v1M15 5a3.5 3.5 0 0 1 0 7m2 2q5 1 5 6" />
        </svg>
        <span>Accounts</span>
        {empty > 0 && <b>{empty} empty</b>}
      </button>
      <div id="accounts-popup" hidden={!open}>
        <AccountRows {...props} />
      </div>
    </div>
  )
}
