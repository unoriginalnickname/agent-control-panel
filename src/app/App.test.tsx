import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeServer, type FakeServer } from '../../test/api'
import { check, slot, state, testRun } from '../../test/fixtures'
import type { Backlog, Plugin } from '../api/types'
import { App } from './App'

const backlog: Backlog = {
  tiles: { cards: 40, open: 12, your_look: 0, agent_review: 0, parked: 1, in_progress: 2, checks_ticked_pct: 50 },
  open_by_day: [
    { day: '2026-03-13', open: 11 },
    { day: '2026-03-14', open: 12 },
  ],
  trend: [{ day: '2026-03-14', created: 2, closed: 1 }],
  by_status: [{ status: 'Planned', n: 9 }],
  by_label: [{ label: 'ui', n: 3 }],
  untouched: [],
  cards: [{ n: 1, id: 'TASK-1', status: 'Planned', open: true, waiting: false, title: 'one', closed: null }],
}

let server: FakeServer

function serve(plugins: Plugin[] = [], over: Record<string, unknown> = {}) {
  server = fakeServer({
    'GET /api/state': state({ todo_now: [{ text: 'x', done: false, topic: null }], backlog: { tiles: { open: 12 } } }),
    'GET /api/plugins': { plugins },
    'GET /api/launch': { profiles: [], account: null, accounts: [] },
    'GET /api/costs': { accounts: {} },
    'GET /api/check': check(),
    'GET /api/tests': { runs: [] },
    'GET /api/backlog': backlog,
    'GET /api/board': { url: 'https://board.example/', running: true, error: null },
    'GET /api/todo': { parts: [{ name: 'Now', items: [{ text: 'Water the plants', done: false, topic: null }] }] },
    ...over,
  })
}

beforeEach(() => {
  history.replaceState(null, '', '/')
})
afterEach(() => {
  history.replaceState(null, '', '/')
})

describe('App', () => {
  it('opens on Agents, with a dot and a count on each tab', async () => {
    serve()
    render(<App />)
    const tabs = screen.getByRole('navigation', { name: 'Sections' })
    await waitFor(() => {
      expect(within(tabs).getByRole('button', { name: /Backlog/ })).toHaveTextContent('Backlog12')
    })
    expect(within(tabs).getByRole('button', { name: /Agents/ })).toHaveAttribute('aria-pressed', 'true')
    expect(within(tabs).getByRole('button', { name: /To-do/ })).toHaveTextContent('To-do1')
    expect(await screen.findByText('Aurora')).toBeInTheDocument()
    expect(screen.getByText(/No plug-in with "place": "agents"/)).toBeInTheDocument()
  })

  it('switches tabs and keeps the tab in the address', async () => {
    serve()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /To-do/ }))
    expect(await screen.findByText('Water the plants')).toBeInTheDocument()
    expect(location.hash).toBe('#todo')
    await user.click(screen.getByRole('button', { name: /Backlog/ }))
    expect(await screen.findByText('12 open')).toBeInTheDocument()
    expect(screen.getByTitle('Backlog.md')).toHaveAttribute('src', 'https://board.example/')
    await user.click(screen.getByRole('button', { name: /Agents/ }))
    expect(location.hash).toBe('')
  })

  it('switches between the boards, keeps both loaded and remembers the choice', async () => {
    const other = { name: 'Everything else', url: 'https://other.example/', running: true, error: null }
    serve([], {
      'GET /api/board': { name: 'Main', url: 'https://board.example/', running: true, error: null, more: [other] },
    })
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Backlog/ }))
    expect(await screen.findByTitle('Backlog.md')).toHaveAttribute('src', 'https://board.example/')
    expect(screen.queryByTitle('Backlog.md: Everything else')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Everything else' }))
    expect(screen.getByTitle('Backlog.md: Everything else')).toHaveAttribute('src', 'https://other.example/')
    expect(screen.getByTitle('Backlog.md')).not.toBeVisible()
    expect(screen.queryByText('12 open')).not.toBeInTheDocument()
    expect(localStorage.getItem('hubBoard')).toBe('Everything else')
    await user.click(screen.getByRole('button', { name: 'Main' }))
    expect(screen.getByTitle('Backlog.md')).toBeVisible()
    expect(screen.getByTitle('Backlog.md: Everything else')).not.toBeVisible()
  })

  it('opens the Start sheet for the card a board asks for, and takes nothing else from it', async () => {
    serve([], {
      'GET /api/launch': {
        profiles: [],
        account: null,
        accounts: [],
        card: 'ABC-7',
        card_id: 'ABC-7',
        title: 'SOUP: a soup',
      },
    })
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Backlog/ }))
    const frame = await screen.findByTitle<HTMLIFrameElement>('Backlog.md')
    const says = (type: string, data: unknown, origin = 'https://board.example') => {
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', { source: frame.contentWindow, origin, data: { hub: 1, type, data } }),
        )
      })
    }
    says('tab', 'todo')
    says('sheet', { card: 'ABC-7' }, 'https://elsewhere.example')
    expect(location.hash).toBe('#backlog')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    says('sheet', { card: 'ABC-7' })
    expect(await screen.findByRole('dialog', { name: /ABC-7 SOUP/ })).toBeInTheDocument()
    expect(server.fetch.mock.calls.map(([url]) => String(url))).toContain('/api/launch?card=ABC-7')
    expect(server.posts.filter(([url]) => url === '/api/launch')).toEqual([])
  })

  it('says once that tests run, never moves the page or the focus, and opens the newest page on Show', async () => {
    const old = testRun({ id: 'old', page: 'https://tests.example/old/review.html' })
    let runs = [old]
    serve([], { 'GET /api/tests': () => ({ runs }) })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      render(<App />)
      await screen.findByText('Aurora')
      const field = screen.getByRole('button', { name: /To-do/ })
      field.focus()
      expect(screen.queryByText(/Tests are running/)).not.toBeInTheDocument()
      runs = [
        testRun({ id: 'new', result: 'running', seconds: null, page: 'https://tests.example/new/review.html' }),
        old,
      ]
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000)
      })
      expect(await screen.findByText(/Tests are running/)).toBeInTheDocument()
      expect(field).toHaveFocus()
      expect(location.hash).toBe('')
      await user.click(screen.getByRole('button', { name: 'Show' }))
      expect(location.hash).toBe('#tests')
      expect(await screen.findByTitle(/^Result page/)).toHaveAttribute('src', 'https://tests.example/new/review.html')
      expect(screen.queryByText(/Tests are running/)).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: /Agents/ }))
      expect(screen.queryByText(/Tests are running/)).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it("an answer for one card leaves another card's sheet open", async () => {
    let answer: (a: unknown) => void = () => undefined
    const draft = (_body: unknown, url: string) => {
      const card = new URL(url, 'http://x.invalid').searchParams.get('card')
      const accounts = [{ id: 'a1', label: 'Aurora', startable: true }]
      return {
        profiles: [],
        account: 'a1',
        accounts,
        card,
        card_id: card,
        kind: 'work',
        title: 'SOUP: a',
        message: 'Go.',
      }
    }
    serve([], {
      'GET /api/launch': draft,
      'POST /api/launch': () =>
        new Promise((done) => {
          answer = done
        }),
    })
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Backlog/ }))
    const frame = await screen.findByTitle<HTMLIFrameElement>('Backlog.md')
    const open = async (card: string) => {
      const data = { hub: 1, type: 'sheet', data: { card, kind: 'work' } }
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', { source: frame.contentWindow, origin: 'https://board.example', data }),
        )
      })
      await screen.findByRole('dialog', { name: new RegExp(`${card} SOUP`) })
    }
    await open('ABC-7')
    await user.click(screen.getByRole('button', { name: 'Start agent' }))
    await user.keyboard('{Escape}')
    await open('ABC-8')
    await act(async () => {
      answer({ ok: true, tab: 't1', name: 'soup-7', account: 'a1' })
      await Promise.resolve()
    })
    expect(await screen.findByText(/Started "soup-7"/)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: /ABC-8 SOUP/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start agent' })).toBeEnabled()
  })

  it('follows the address hash, and sends an unknown tab back to Agents', async () => {
    serve()
    history.replaceState(null, '', '/#nowhere')
    render(<App />)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Agents/ })).toHaveAttribute('aria-pressed', 'true')
    })
    act(() => {
      location.hash = '#todo'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByRole('button', { name: /To-do/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('gives every other plug-in a tab, framed or with how to start it', async () => {
    serve([
      { id: 'notes', name: 'Notes', running: false, start: 'notes serve', why: 'nothing on port 9' },
      { id: 'web', name: 'Web', running: true, page: 'https://web.example/x' },
    ])
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Notes' }))
    expect(screen.getByText('Not running: nothing on port 9')).toBeInTheDocument()
    expect(screen.getByText('notes serve')).toHaveClass('code')
    await user.click(screen.getByRole('button', { name: 'Web' }))
    expect(screen.getByTitle('Web')).toHaveAttribute('src', 'https://web.example/x')
  })

  it('keeps Warn under and the theme in the Settings panel right after Stats, not in the header', async () => {
    serve()
    const user = userEvent.setup()
    render(<App />)
    const bar = screen.getByRole('banner')
    expect(within(bar).queryByRole('spinbutton')).not.toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: /theme|Light|Dark/ })).not.toBeInTheDocument()
    const open = within(bar).getByRole('button', { name: 'Settings' })
    expect(open.previousElementSibling).toHaveTextContent('Stats')
    await user.click(open)
    const panel = screen.getByRole('dialog', { name: 'Settings' })
    expect(screen.getByRole('navigation', { name: 'Sections' })).not.toContainElement(panel)
    expect(within(panel).getByRole('spinbutton', { name: /Warn when usage left is under/ })).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Light' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(within(panel).getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('hub-theme')).toBe('light')
  })

  it('closes the Settings panel with Escape or a click beside it', async () => {
    serve()
    const user = userEvent.setup()
    render(<App />)
    const open = screen.getByRole('button', { name: 'Settings' })
    await user.click(open)
    fireEvent(screen.getByRole('dialog', { name: 'Settings' }), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(open).toHaveFocus()
    await user.click(open)
    await user.click(screen.getByRole('dialog', { name: 'Settings' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('starts in the saved theme', () => {
    localStorage.setItem('hub-theme', 'light')
    serve()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('says when the server does not answer', async () => {
    serve([], { 'GET /api/state': { status: 503, body: { error: 'down' } } })
    render(<App />)
    expect(await screen.findByText('server not answering')).toBeInTheDocument()
  })

  it('leaves the window title alone and offers no alerts', async () => {
    vi.stubGlobal('Notification', { permission: 'granted' })
    document.title = 'the page'
    serve()
    render(<App />)
    await screen.findByText('Aurora')
    expect(document.title).toBe('the page')
    expect(screen.queryByRole('button', { name: /alerts/i })).not.toBeInTheDocument()
  })

  it('opens the sky from the clock and closes it with Escape', async () => {
    serve()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Open your sky' }))
    expect(screen.getByRole('dialog', { name: /Your sky/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: /Your sky/ })).not.toBeInTheDocument()
  })

  it('opens New session from the terminal area', async () => {
    serve()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '+ New session' }))
    expect(screen.getByRole('dialog', { name: 'New session' })).toBeInTheDocument()
    expect(server.posts).toEqual([])
  })

  it('keeps showing the accounts it has when a later poll fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      let calls = 0
      serve([], {
        'GET /api/state': () =>
          ++calls === 1 ? state({ accounts: { slots: [slot()] } }) : { status: 500, body: { error: 'oops' } },
      })
      render(<App />)
      expect(await screen.findByText('Aurora')).toBeInTheDocument()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(15000)
      })
      expect(await screen.findByText('server not answering')).toBeInTheDocument()
      expect(screen.getByText('Aurora')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('App header', () => {
  it('is named by the build title', () => {
    serve()
    render(<App />)
    expect(screen.getByRole('banner')).toHaveTextContent(import.meta.env.VITE_TITLE)
  })

  it('keeps the warning setting across a reload, and the accounts follow it', async () => {
    serve()
    const user = userEvent.setup()
    const first = render(<App />)
    const box = () => screen.getByRole('spinbutton', { name: /Warn when usage left is under/ })
    const settings = () => user.click(screen.getByRole('button', { name: 'Settings' }))
    await settings()
    expect(box()).toHaveValue(20)
    const bars = () => [...document.querySelectorAll<HTMLElement>('.track i')].map((i) => i.style.background)
    await screen.findByText('Aurora')
    expect(bars()).not.toContain('var(--warn)')
    await user.clear(box())
    await user.type(box(), '100')
    expect(bars()).toContain('var(--warn)')
    first.unmount()
    render(<App />)
    await settings()
    expect(box()).toHaveValue(100)
  })
})
