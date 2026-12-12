import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { look, tab } from '../../../../test/fixtures'
import { everydayLook } from '../../accounts/accountView'
import type { TermTree } from '../../plugins/messages'
import { AgentTree, type AgentTreeProps } from './AgentTree'

const tree: TermTree = {
  active: '1',
  tabs: [
    tab('1', { name: 'lead' }),
    tab('2', { name: 'helper', parent: '1' }),
    tab('3', { name: 'old', alive: false, exit: 1, account: '' }),
  ],
  subs: [{ id: 's1', parent: '1', type: 'Explore', description: 'Find the bug', state: 'running' }],
  view: [],
  min: [],
}

function setup(over: Partial<AgentTreeProps> = {}) {
  const props = {
    tree,
    looks: [look()],
    everyday: everydayLook(null, []),
    onPick: vi.fn(),
    onClose: vi.fn(),
    onView: vi.fn(),
    onAdd: vi.fn(),
    onRename: vi.fn(),
    onNew: vi.fn(),
    ...over,
  }
  const view = render(<AgentTree {...props} />)
  return { ...props, view, user: userEvent.setup() }
}

const rowOf = (name: string) => {
  const el = screen.getByText(name, { selector: '.at-name' }).closest('.at-row')
  if (!(el instanceof HTMLElement)) throw new Error(`no row ${name}`)
  return el
}

describe('AgentTree', () => {
  it('lists each tab, its sub-agents, then the tabs it started', () => {
    const { view } = setup()
    const rows = [...view.container.querySelectorAll('.at-row')].map((r) => r.getAttribute('data-id'))
    expect(rows).toEqual(['1', 's1', '2', '3'])
    expect(screen.getByText('2/3')).toHaveAttribute('title', '2 running, 1 ended')
    expect(within(rowOf('lead')).getByText('1 sub-agent')).toBeInTheDocument()
    expect(within(rowOf('old')).getByText('ended, exit 1')).toBeInTheDocument()
  })

  it('picks a row by click or Enter, but a click on the open row sends nothing', async () => {
    const { user, onPick } = setup()
    await user.click(screen.getByText('helper'))
    expect(onPick).toHaveBeenLastCalledWith('2')
    await user.click(screen.getByText('lead'))
    expect(onPick).toHaveBeenCalledTimes(1)
    within(rowOf('lead')).getByTitle('lead: Aurora, running').focus()
    await user.keyboard('{Enter}')
    expect(onPick).toHaveBeenLastCalledWith('1')
  })

  it('asks before stopping a running agent; closes an ended tab at once', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Close lead' }))
    expect(confirm).toHaveBeenCalledWith('Stop lead? (the agent is killed)')
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Close old' }))
    expect(onClose).toHaveBeenCalledWith('3')
  })

  it('renames on a double click: Enter keeps, Escape cancels', async () => {
    const { user, onRename } = setup()
    await user.dblClick(screen.getByText('helper'))
    const box = screen.getByRole('textbox', { name: 'Name for helper' })
    expect(box).toHaveFocus()
    await user.clear(box)
    await user.type(box, 'reviewer{Enter}')
    expect(onRename).toHaveBeenCalledWith('2', 'reviewer')
    await user.dblClick(screen.getByText('lead'))
    await user.type(screen.getByRole('textbox', { name: 'Name for lead' }), 'x{Escape}')
    expect(onRename).toHaveBeenCalledTimes(1)
  })

  it('adds a tab beside the others and switches the view', async () => {
    const { user, onAdd, onView } = setup()
    await user.click(screen.getByRole('button', { name: 'Show helper beside the others' }))
    expect(onAdd).toHaveBeenCalledWith('2')
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(onView).toHaveBeenCalledWith('all')
    expect(screen.getByRole('button', { name: 'Single' })).toBeDisabled()
  })

  it('folds to the planets and remembers it', async () => {
    const { user, onNew, view } = setup()
    await user.click(screen.getByRole('button', { name: 'Fold the agent list to its planets' }))
    expect(view.container.querySelector('.atree')).toHaveClass('folded')
    expect(screen.queryByText('New agent')).not.toBeInTheDocument()
    expect(localStorage.getItem('hub-agent-tree-folded')).toBe('1')
    await user.click(screen.getByRole('button', { name: /Start a new agent|^\+$/ }))
    expect(onNew).toHaveBeenCalled()
  })

  it('says when there are no tabs', () => {
    setup({ tree: { active: null, tabs: [], subs: [], view: [], min: [] } })
    expect(screen.getByText('No agent tabs yet.')).toBeInTheDocument()
  })
})
