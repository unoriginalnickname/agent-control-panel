import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { expect, it, vi } from 'vitest'
import { Sheet } from './Sheet'

function setup() {
  const onClose = vi.fn()
  render(
    <StrictMode>
      <Sheet labelledBy="name" onClose={onClose}>
        <h2 id="name">Garden</h2>
        <button type="button">Dig</button>
      </Sheet>
    </StrictMode>,
  )
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Garden' })
  return { onClose, dialog, inside: screen.getByRole('button', { name: 'Dig' }), user: userEvent.setup() }
}

it('opens as a modal with the focus in it, and Escape asks to close it', async () => {
  const { onClose, dialog, user } = setup()
  expect(dialog.open).toBe(true)
  expect(dialog).toContainElement(document.activeElement as HTMLElement)
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('closes on a press beside it, not on one that began in it (a text being selected)', async () => {
  const { onClose, dialog, inside, user } = setup()
  await user.click(inside)
  await user.pointer([
    { keys: '[MouseLeft>]', target: inside },
    { target: dialog },
    { keys: '[/MouseLeft]', target: dialog },
  ])
  expect(onClose).not.toHaveBeenCalled()
  await user.click(dialog)
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('closes when the browser closed the dialog itself', () => {
  const { onClose, dialog } = setup()
  dialog.open = false
  dialog.dispatchEvent(new Event('close'))
  expect(onClose).toHaveBeenCalledTimes(1)
})
