import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fakeServer } from '../../../test/api'
import type { TodoList } from '../../api/types'
import { TodoTab } from './TodoTab'

const list: TodoList = {
  parts: [
    { name: 'Now', items: [{ text: 'Write the README', done: false, topic: 'docs' }] },
    { name: 'Done', items: [{ text: 'Ship it', done: true, topic: null }] },
  ],
}

function setup(answer: unknown = list) {
  const server = fakeServer({ 'POST /api/todo': answer })
  const onChange = vi.fn()
  const reload = vi.fn()
  render(<TodoTab data={list} onChange={onChange} reload={reload} />)
  return { server, onChange, reload, user: userEvent.setup() }
}

describe('TodoTab', () => {
  it('shows each list with its count, items and topics', () => {
    setup()
    expect(screen.getByRole('heading', { name: /Now/ })).toHaveTextContent('Now1')
    expect(screen.getByText('docs')).toHaveClass('tag')
    expect(screen.getByRole('checkbox', { name: 'Untick Ship it' })).toBeChecked()
  })

  it('ticks an item by its place and its text', async () => {
    const { server, onChange, user } = setup()
    await user.click(screen.getByRole('checkbox', { name: 'Tick Write the README' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(list)
    })
    expect(server.posts).toEqual([['/api/todo', { op: 'tick', part: 'Now', index: 0, text: 'Write the README' }]])
  })

  it('moves an item to another list', async () => {
    const { server, user } = setup()
    const [move] = screen.getAllByRole('combobox', { name: 'Move to another list' })
    if (!move) throw new Error('no move menu')
    await user.selectOptions(move, 'Soon')
    await waitFor(() => {
      expect(server.posts).toEqual([
        ['/api/todo', { op: 'move', part: 'Now', index: 0, text: 'Write the README', to: 'Soon' }],
      ])
    })
  })

  it('adds an item on Enter and clears the box', async () => {
    const { server, user } = setup()
    const box = screen.getByRole('textbox', { name: 'Add to Now' })
    await user.type(box, '  Call the bank #home {Enter}')
    await waitFor(() => {
      expect(box).toHaveValue('')
    })
    expect(server.posts).toEqual([['/api/todo', { op: 'add', part: 'Now', text: 'Call the bank #home' }]])
  })

  it('keeps the text, says why and reads the file again when the change fails', async () => {
    const { reload, user } = setup({ status: 409, body: { error: 'the file changed' } })
    const box = screen.getByRole('textbox', { name: 'Add to Now' })
    await user.type(box, 'x{Enter}')
    expect(await screen.findByText('the file changed')).toBeInTheDocument()
    expect(box).toHaveValue('x')
    expect(reload).toHaveBeenCalled()
  })

  it('says it is reading before the list is in', () => {
    render(<TodoTab data={null} onChange={vi.fn()} reload={vi.fn()} />)
    expect(screen.getByText('Reading TODO.md…')).toBeInTheDocument()
  })
})
