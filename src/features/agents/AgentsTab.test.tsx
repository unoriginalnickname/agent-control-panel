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

function setup(over: Partial<AgentsTabProps> = {}) {
  const server = fakeServer({ 'GET /api/drivers': { drivers: [] } })
  const props: AgentsTabProps = {
    shown: true,
    drivers: false,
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

  it('says how to start the terminal when it does not run', () => {
    renderWithAccounts(
      <AgentsTab
        shown
        drivers={false}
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

describe('the row below the terminal', () => {
  const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

  it('has only the accounts when the server has no drivers, and does not ask for them', () => {
    const { server } = setup({ drivers: false })
    expect(headings()).toEqual(['Accounts'])
    expect(server.fetch).not.toHaveBeenCalled()
  })

  it('has the drivers beside the accounts when the server has them', async () => {
    const { server } = setup({ drivers: true })
    expect(await screen.findByText(/No driver is running/)).toBeInTheDocument()
    expect(headings()).toEqual(['Drivers', 'Accounts'])
    expect(server.fetch).toHaveBeenCalledWith('/api/drivers', expect.anything())
  })
})

it('a drop carries the tab id, else the row being dragged counts', () => {
  expect(droppedTab('agent-tab:7', '3')).toBe('7')
  expect(droppedTab('agent-tab:', '3')).toBe('3')
  expect(droppedTab('some text', '3')).toBe('3')
})
