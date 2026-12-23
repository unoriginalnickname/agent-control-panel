import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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

function setup(answer: unknown = list, data: TodoList = list) {
  const server = fakeServer({ 'POST /api/todo': answer })
  const onChange = vi.fn()
  const reload = vi.fn()
  const view = render(<TodoTab data={data} onChange={onChange} reload={reload} />)
  return { server, onChange, reload, view, user: userEvent.setup() }
}

const longText = 'Plan the garden, bed by bed. '.repeat(120).trim()
const longList: TodoList = {
  parts: [
    {
      name: 'Now',
      items: [
        { text: longText, done: false, topic: 'garden' },
        { text: 'Buy seeds', done: false, topic: null },
      ],
    },
  ],
}

/** jsdom has no layout: a text over 100 characters counts as cut, as it would be in a narrow column. */
function fakeLayout() {
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(60)
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
    return this.textContent.length > 100 ? 1800 : 60
  })
}

describe('a long to-do', () => {
  it('has a button to read it in full; a short one has none', () => {
    fakeLayout()
    setup(list, longList)
    expect(screen.getAllByRole('button', { name: /^Read all/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: /^Read all/ }).parentElement).toHaveTextContent(/Read allgarden$/)
  })

  it('opens in full by click, with its topic, and closes with Close', async () => {
    fakeLayout()
    const { user } = setup(list, longList)
    await user.click(screen.getByRole('button', { name: /^Read all/ }))
    const dialog = screen.getByRole('dialog', { name: 'Now' })
    expect(dialog).toHaveTextContent(longText)
    expect(dialog).toHaveTextContent('garden')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens and closes by keyboard, and gives the focus back', async () => {
    fakeLayout()
    const { user } = setup(list, longList)
    const more = screen.getByRole('button', { name: /^Read all/ })
    more.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Now' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(more).toHaveFocus()
  })

  it('gives the focus back when another item was added on top meanwhile', async () => {
    fakeLayout()
    const { user, view, onChange, reload } = setup(list, longList)
    await user.click(screen.getByRole('button', { name: /^Read all/ }))
    const items = longList.parts[0]?.items ?? []
    const added: TodoList = { parts: [{ name: 'Now', items: [{ text: 'New', done: false, topic: null }, ...items] }] }
    view.rerender(<TodoTab data={added} onChange={onChange} reload={reload} />)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: /^Read all/ })).toHaveFocus()
  })

  it('puts the focus on its list when the item itself is gone', async () => {
    fakeLayout()
    const { user, view, onChange, reload } = setup(list, longList)
    await user.click(screen.getByRole('button', { name: /^Read all/ }))
    view.rerender(<TodoTab data={list} onChange={onChange} reload={reload} />)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('heading', { name: /Now/ })).toHaveFocus()
  })

  it('stays open when the list changes under the reader', async () => {
    fakeLayout()
    const { user, view, onChange, reload } = setup(list, longList)
    await user.click(screen.getByRole('button', { name: /^Read all/ }))
    view.rerender(<TodoTab data={list} onChange={onChange} reload={reload} />)
    expect(screen.getByRole('dialog', { name: 'Now' })).toHaveTextContent(longText)
  })
})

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

  it('adds a pasted text of several lines as one line', async () => {
    const { server, user } = setup()
    const box = screen.getByRole('textbox', { name: 'Add to Now' })
    await user.click(box)
    await user.paste('First line\r\n  second line\n\nthird')
    expect(server.posts).toEqual([])
    await user.keyboard('{Enter}')
    await waitFor(() => {
      expect(server.posts).toEqual([['/api/todo', { op: 'add', part: 'Now', text: 'First line second line third' }]])
    })
  })

  it('does not add while an input method is still composing', () => {
    const { server } = setup()
    const box = screen.getByRole('textbox', { name: 'Add to Now' })
    fireEvent.change(box, { target: { value: 'half a word' } })
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    expect(server.posts).toEqual([])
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
