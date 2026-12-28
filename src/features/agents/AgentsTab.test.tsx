import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { accounts, renderWithAccounts } from '../../../test/accounts'
import { fakeServer } from '../../../test/api'
import { tab } from '../../../test/fixtures'
import type { Plugin } from '../../api/types'
import { AgentsTab, type AgentsTabProps } from './AgentsTab'
import { droppedTab } from './tree/drag'

const ORIGIN = 'https://terminal.example'
const terminal: Plugin = {
  id: 'term',
  name: 'Agent terminals',
  running: true,
  page: `${ORIGIN}/term`,
  place: 'agents',
  uses: ['accounts', 'shown', 'tablist', 'select', 'close', 'add'],
  gives: ['tabs', 'open'],
}

function setup(over: Partial<AgentsTabProps> = {}, voice: Record<string, string> = {}) {
  const server = fakeServer({ 'GET /api/tab-cards': { tabs: {}, agents: ['1', '2', '3'], voice } })
  const props: AgentsTabProps = {
    shown: true,
    launchOptions: null,
    plugin: terminal,
    linkValues: { theme: 'dark' },
    linkHandlers: {},
    notice: null,
    onNotice: vi.fn(),
    ...over,
  }
  const view = renderWithAccounts(<AgentsTab {...props} />)
  const frame = screen.getByTitle('Agent terminals')
  if (!(frame instanceof HTMLIFrameElement) || !frame.contentWindow) throw new Error('no terminal frame')
  const win = frame.contentWindow
  const posted = vi.spyOn(win, 'postMessage').mockImplementation(() => undefined)
  const say = (type: string, data?: unknown) => {
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { hub: 1, type, data }, origin: ORIGIN, source: win }))
    })
  }
  return { props, view, posted, say, server, user: userEvent.setup() }
}

describe('AgentsTab with the terminal plug-in', () => {
  it('frames the terminal and tells it the hub draws the list', () => {
    const { posted, say } = setup()
    say('ready')
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'tablist', data: 'hub' }, ORIGIN)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'shown', data: true }, ORIGIN)
    expect(posted).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'theme' }), ORIGIN)
  })

  it("draws the terminal's tabs and sends a click on a row back to it", async () => {
    const { posted, say, user, view } = setup()
    say('ready')
    say('tabs', { active: '1', tabs: [tab('1', { name: 'lead' }), tab('2', { name: 'helper' })], subs: [] })
    say('open', { id: '1', name: 'lead', account: 'a1', alive: true })
    expect(view.container.querySelector('.term')).toHaveClass('has-tree', 'lit')
    await user.click(screen.getByText('helper'))
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'select', data: { id: '2' } }, ORIGIN)
  })

  it('moves only the role badge on transfer, leaving the selected tab and talk draft alone', async () => {
    const { say, user, posted } = setup({}, { '1': 'original', '2': 'next' })
    say('ready')
    const first = tab('1', { name: 'development' })
    const next = tab('2', { label: 'My session' })
    const other = tab('3', { name: 'Orchestrator notes', title: 'orchestrator' })
    const ended = tab('4', { role: 'orchestrator', alive: false })
    say('tabs', { active: '1', tabs: [{ ...first, role: 'orchestrator' }, next, other, ended] })
    const talk = await screen.findByLabelText('Talk to development')
    await user.type(talk, 'draft')
    const holder = screen.getByRole('button', { name: /Orchestrator.*development/ })
    expect(holder).toHaveAttribute('aria-current')
    const job = screen.getByText(/Assigns work, handles blockers and checks results/, { selector: '.at-more span' })
    expect(job).toBeVisible()
    expect(job).toHaveTextContent('Workers investigate and implement changes. Fresh reviewers judge the result.')
    expect(holder).toHaveAccessibleDescription(job.textContent)
    say('tabs', { active: '1', tabs: [first, { ...next, role: 'orchestrator' }, other, ended] })
    expect(screen.getByText('Orchestrator')).toBeVisible()
    expect(screen.getByText('Orchestrator notes')).toBeVisible()
    expect(screen.getByRole('button', { name: /development.*running/ })).toHaveAttribute('aria-current')
    expect(screen.getByLabelText('Talk to development')).toHaveValue('draft')
    const successor = screen.getByRole('button', { name: /Orchestrator.*My session/ })
    expect(successor).toHaveAccessibleDescription(/Assigns work/)
    expect(holder).not.toHaveAccessibleDescription(/Assigns work/)
    await user.click(successor)
    expect(posted).toHaveBeenCalledWith({ hub: 1, type: 'select', data: { id: '2' } }, ORIGIN)
  })

  it('says how to start the terminal when it does not run', () => {
    renderWithAccounts(
      <AgentsTab
        shown
        launchOptions={null}
        plugin={{ ...terminal, running: false, start: 'terminal serve', why: 'nothing on its port' }}
        linkValues={{}}
        linkHandlers={{}}
        notice={null}
        onNotice={vi.fn()}
      />,
      accounts({ looks: [] }),
    )
    expect(screen.getByText('Agent terminals is not running')).toBeInTheDocument()
    expect(screen.getByText('terminal serve')).toBeInTheDocument()
  })

  it('shows a message after a start; it goes by itself or on ×', () => {
    vi.useFakeTimers()
    try {
      const onNotice = vi.fn()
      setup({ notice: { text: 'Started site-agent on Aurora.' }, onNotice })
      expect(screen.getByRole('status')).toHaveTextContent('Started site-agent on Aurora.')
      fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
      expect(onNotice).toHaveBeenCalledWith(null)
      onNotice.mockClear()
      act(() => {
        vi.advanceTimersByTime(12000)
      })
      expect(onNotice).toHaveBeenCalledWith(null)
    } finally {
      vi.useRealTimers()
    }
  })
})

it('dismisses Accounts on a press on a non-focusable header outside the veil', async () => {
  const { user } = setup()
  const button = screen.getByRole('button', { name: 'Accounts' })
  await user.click(button)
  const header = document.body.appendChild(document.createElement('header'))
  fireEvent.pointerDown(header)
  header.remove()
  expect(button).toHaveAttribute('aria-expanded', 'false')
})

it('toggles Accounts at the list foot, also folded, and restores focus on Escape', async () => {
  const { say, user, server } = setup()
  say('ready')
  say('tabs', {
    active: '1',
    tabs: [
      tab('1', { account: 'a1' }),
      tab('2', { account: 'a1', alive: false }),
      tab('3', { state: 'finished' }),
      tab('4', { name: 'shell', state: 'running' }),
    ],
    subs: [],
  })
  server.fetch.mockClear()
  const button = screen.getByRole('button', { name: 'Accounts' })
  expect(screen.queryByRole('region', { name: 'Accounts' })).toBeNull()
  await user.click(button)
  expect(await screen.findByText('1 running')).toBeVisible()
  await user.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'false')
  await user.click(screen.getByRole('button', { name: /Fold the agent/ }))
  button.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('region', { name: 'Accounts' })).toBeVisible()
  await user.keyboard('{Escape}')
  expect(button).toHaveFocus()
  await user.keyboard(' ')
  await user.click(screen.getByLabelText('Dismiss accounts'))
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(server.fetch).not.toHaveBeenCalled()
})

it('a drop carries the tab id, else the row being dragged counts', () => {
  expect(droppedTab('agent-tab:7', '3')).toBe('7')
  expect(droppedTab('agent-tab:', '3')).toBe('3')
  expect(droppedTab('some text', '3')).toBe('3')
})
