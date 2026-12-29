import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithAccounts } from '../../../../test/accounts'
import { tab } from '../../../../test/fixtures'
import type { TermTree } from '../../plugins/messages'
import { agentName } from '../agentName'
import { AgentTree, type AgentTreeProps } from './AgentTree'
import treeCss from './tree.css?raw'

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
    onPick: vi.fn(),
    onClose: vi.fn(),
    onView: vi.fn(),
    onAdd: vi.fn(),
    onRename: vi.fn(),
    onNew: vi.fn(),
    ...over,
  }
  const view = renderWithAccounts(<AgentTree {...props} />)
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

  it('shows the context of both programs as tokens, the share in the hover text where the window is known', () => {
    setup({
      tree: {
        ...tree,
        tabs: [
          tab('1', { name: 'codex', context: { used: 61505, window: 258400 } }),
          tab('2', { name: 'claude', context: { used: 32000, window: null } }),
        ],
        subs: [],
      },
    })
    expect(within(rowOf('codex')).getByText('62k context')).toHaveAttribute(
      'title',
      'Context 61,505 / 258,400 tokens (24%)',
    )
    expect(within(rowOf('claude')).getByText('32k context')).toHaveAttribute('title', 'Context 32,000 tokens')
  })

  it('says when an agent waits, and running for any other tab that runs', () => {
    setup({
      tree: {
        ...tree,
        tabs: [
          tab('1', { name: 'lead', state: 'waiting' }),
          tab('2', { name: 'helper', state: 'running' }),
          tab('3', { name: 'old server' }),
          tab('4', { name: 'gone', alive: false, exit: 0, state: 'waiting' }),
        ],
      },
    })
    expect(within(rowOf('lead')).getByText('waiting')).toHaveClass('wait')
    expect(within(rowOf('helper')).getByText('running')).toHaveClass('ok')
    expect(within(rowOf('old server')).getByText('running')).toBeInTheDocument()
    expect(within(rowOf('gone')).getByText('ended, exit 0')).toBeInTheDocument()
  })

  it('picks a row by click or Enter, but a click on the open row sends nothing', async () => {
    const { user, onPick } = setup()
    await user.click(screen.getByText('helper'))
    expect(onPick).toHaveBeenLastCalledWith('2')
    await user.click(screen.getByText('lead'))
    expect(onPick).toHaveBeenCalledTimes(1)
    within(rowOf('lead')).getByRole('button', { current: true }).focus()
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

  it('folds to the icons and remembers it', async () => {
    const { user, onNew, view } = setup()
    await user.click(screen.getByRole('button', { name: 'Fold the agent list to its icons' }))
    expect(view.container.querySelector('.atree')).toHaveClass('folded')
    expect(screen.queryByText('New session')).not.toBeInTheDocument()
    expect(localStorage.getItem('hub-agent-tree-folded')).toBe('1')
    expect(screen.getByRole('button', { name: /^lead, running/, current: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^old, ended, exit 1/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find the bug, running' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Start a new session|^\+$/ }))
    expect(onNew).toHaveBeenCalled()
  })

  // only a tab row's name line makes room for a × that lies over it: a sub-agent's × keeps a place of its own
  it('does not lay the × of a sub-agent row over its state (DEV-171)', () => {
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent = treeCss
    setup()
    const x = (name: string) => getComputedStyle(screen.getByRole('button', { name })).position
    expect(x('Close lead')).toBe('absolute')
    expect(x('Close the row of Find the bug')).toBe('relative')
    style.remove()
  })

  it('says when there are no tabs', () => {
    setup({ tree: { active: null, tabs: [], subs: [], view: [], min: [] } })
    expect(screen.getByText('No agent tabs yet.')).toBeInTheDocument()
  })

  const card = {
    card: 'DEV-7',
    kind: 'review',
    title: 'SOUP-POT - one look at the pot says whether there is soup',
    at: '2026-12-26 20:08:15',
  }
  const onCard = () => new Map(tree.tabs.map((t) => [t.id, agentName(t, t.id === '1' ? card : undefined)]))

  it('writes out the whole name of the picked row only (DEV-180)', () => {
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent = treeCss
    const { view } = setup({ names: onCard() })
    const [picked, other] = ['1', '2'].map((id) => view.container.querySelector<HTMLElement>(`[data-id="${id}"]`))
    if (!picked || !other) throw new Error('no rows')
    expect(picked).toHaveTextContent('Soup pot: review')
    expect(picked).toHaveTextContent('one look at the pot says whether there is soup')
    expect(picked).toHaveTextContent('DEV-7 · SOUP-POT · started 20:08')
    expect(getComputedStyle(picked.querySelector('.at-words') ?? picked).whiteSpace).toBe('normal')
    expect(getComputedStyle(other.querySelector('.at-name') ?? picked).whiteSpace).toBe('nowrap')
    // as tall as its text, never lower than before; the others keep their height
    expect(picked.style.height).toBe('')
    expect(picked.style.minHeight).toBe('56px')
    expect(other.style.height).toBe('46px')
    expect(view.container.querySelectorAll('.at-more')).toHaveLength(1)
    style.remove()
  })

  it('gives the whole name on hover wherever the pointer is on a row or a sub-agent row (DEV-180)', () => {
    const { view } = setup({ names: onCard() })
    const titles = (id: string) => {
      const row = view.container.querySelector(`[data-id="${id}"]`)
      if (!row) throw new Error(`no row ${id}`)
      return [row, ...row.querySelectorAll('[title]')].map((el) => el.getAttribute('title') ?? '')
    }
    const whole = 'Soup pot: review\none look at the pot says whether there is soup\nDEV-7 · SOUP-POT · started 20:08'
    for (const title of titles('1')) expect(title.startsWith(whole)).toBe(true)
    for (const title of titles('s1')) {
      expect(title.startsWith('Find the bug')).toBe(true)
      expect(title).toContain('In Soup pot: review · DEV-7 · SOUP-POT · started 20:08')
    }
    expect(titles('1')[0]).toContain('Double click the name to rename')
  })

  it('renames a card agent on a double click; a box left as it was renames nothing (DEV-180)', async () => {
    const { user, onRename } = setup({ names: onCard() })
    await user.dblClick(screen.getByText('Soup pot'))
    await user.keyboard('{Enter}')
    expect(onRename).not.toHaveBeenCalled()
    await user.dblClick(screen.getByText('Soup pot'))
    const box = screen.getByRole('textbox', { name: 'Name for lead' })
    await user.clear(box)
    await user.type(box, 'mine{Enter}')
    expect(onRename).toHaveBeenCalledWith('1', 'mine')
  })
})
