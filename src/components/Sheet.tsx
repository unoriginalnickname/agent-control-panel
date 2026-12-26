import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

export interface SheetProps {
  /** The id of the heading that names it. */
  labelledBy: string
  onClose: () => void
  /** The id of what takes the focus on closing when the thing that opened the sheet is gone. Fixed while it is open. */
  focusNear?: string
  /** A look of its own: the class of the dimmed window and of the panel in it. */
  look?: { back: string; panel: string; style?: CSSProperties }
  children: ReactNode
}

/**
 * A sheet over the page. It is the browser's own modal dialog: nothing behind it can be reached, not even a
 * plug-in's frame, Escape closes an open menu in it first, and the focus goes back to what had it. A press beside it closes it.
 */
export function Sheet({ labelledBy, onClose, focusNear, look, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const pressedBeside = useRef(false)
  // a layout effect: its cleanup runs while the dialog is still in the page, so close() can give the focus back
  useLayoutEffect(() => {
    const el = dialog.current
    if (!el) return
    const opener = document.activeElement
    el.showModal()
    box.current?.focus() // the sheet itself, not its first button: a screen reader starts at its name, and the keys scroll it
    return () => {
      el.close()
      // close() gives the focus back to a button, not to a plug-in's frame. Never scrolls: the page stays where it was
      if (document.activeElement !== opener && opener instanceof HTMLElement) opener.focus({ preventScroll: true })
      if (focusNear && document.activeElement !== opener) {
        document.getElementById(focusNear)?.focus({ preventScroll: true })
      }
    }
  }, [focusNear])
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- the keyboard's way is Escape (onCancel)
    <dialog
      className={look ? `sheet-back ${look.back}` : 'sheet-back'}
      aria-labelledby={labelledBy}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault() // the owner of the sheet takes it away
        onClose()
      }}
      onClose={(e) => {
        // the browser may close it without asking (a second Escape in a row)
        if (!e.currentTarget.open) onClose()
      }}
      // on the click, not on the press: the rest of the press would take the focus that closing gave back
      onMouseDown={(e) => {
        pressedBeside.current = e.target === e.currentTarget
      }}
      onClick={(e) => {
        if (pressedBeside.current && e.target === e.currentTarget) onClose()
      }}
    >
      <div className={look ? `sheet ${look.panel}` : 'sheet'} tabIndex={-1} ref={box} style={look?.style}>
        {children}
      </div>
    </dialog>
  )
}
