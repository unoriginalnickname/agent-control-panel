import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import manifest from '../../public/demo/example-plugin/plugin.json'
import indexHtml from '../../index.html?raw'
import type { Backlog, TodoList } from '../api/types'
import { App } from '../app/App'
import { DemoServer } from './server'

/** With drivers off (the default) nothing the demo shows may name them: not a part, not a line of made-up data. */
const WORD = /.{0,60}driver.{0,60}/gi
const named = (text: string): string[] => text.match(WORD) ?? []

/** What a visitor reads, hovers or hears: the text and the attributes that carry text. Names in the code may stay. */
const visible = (): string =>
  [...document.body.querySelectorAll('*')]
    .flatMap((el) => [
      ...[...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent),
      ...['title', 'aria-label', 'placeholder', 'alt', 'value'].map((name) => el.getAttribute(name)),
    ])
    .filter(Boolean)
    .join('\n')

const NOW = new Date('2026-03-14T12:00:00').getTime()
const BASE = 'http://localhost/'

function demo(): DemoServer {
  const s = new DemoServer(NOW, BASE)
  s.addPlugin('demo/example-plugin/', manifest)
  return s
}

it('names no driver in any answer, on any card, nor in what a started agent prints', () => {
  const s = demo()
  const said: string[] = []
  const ask = (method: string, path: string, body?: unknown): unknown => {
    const r = s.handle(method, path, body)
    expect(r.status, `${method} ${path}`).toBe(200)
    said.push(...named(JSON.stringify(r.body)).map((line) => `${method} ${path}: ${line}`))
    return r.body
  }
  for (const route of [
    'state',
    'plugins',
    'launch',
    'board',
    'todo',
    'costs',
    'check',
    'agent-stats?days=30',
    'tests',
  ]) {
    ask('GET', `/api/${route}`)
  }
  const { cards } = ask('GET', '/api/backlog') as Backlog
  expect(cards.length).toBeGreaterThan(100)
  for (const { n } of cards) {
    for (const kind of ['work', 'review', 'continue']) ask('GET', `/api/launch?card=${String(n)}&kind=${kind}`)
    for (const kind of ['work', 'review']) ask('POST', '/api/launch', { card: n, kind })
  }
  ask('POST', '/api/launch', {})
  ask('POST', '/api/login', { account: 'nova' })
  ask('POST', '/api/pick-folder')
  ask('POST', '/api/refresh-usage')

  // what the stand-in terminal and board pages read
  const { terminal, board } = s.bridge()
  expect(terminal().tabs.length).toBeGreaterThan(2 * cards.length)
  said.push(...named(JSON.stringify([terminal(), board()])).map((line) => `bridge: ${line}`))
  expect([...new Set(said)]).toEqual([])
})

it('names no driver in the stand-in pages', () => {
  const files = import.meta.glob<string>('../../public/demo/**/*.{html,js,json}', {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  expect(Object.keys(files).length).toBeGreaterThan(4)
  expect(
    Object.entries({ ...files, 'index.html': indexHtml }).flatMap(([f, t]) => named(t).map((l) => `${f}: ${l}`)),
  ).toEqual([])
})

it('names no driver on any tab of the page', async () => {
  const s = demo()
  const fetch = vi.fn((input: string, init?: RequestInit) => {
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    const r = s.handle(init?.method ?? 'GET', input, body)
    return Promise.resolve(new Response(JSON.stringify(r.body), { status: r.status }))
  })
  vi.stubGlobal('fetch', fetch)
  const user = userEvent.setup()
  render(<App />)
  const shown: string[] = []
  const look = (tab: string) => {
    shown.push(...named(visible()).map((line) => `${tab}: ${line}`))
  }

  await screen.findAllByText('Nova')
  look('Agents')
  await user.click(screen.getByRole('button', { name: /Backlog/ }))
  await screen.findByText(/^\d+ open$/)
  look('Backlog')
  await user.click(screen.getByRole('button', { name: /To-do/ }))
  const first = (s.handle('GET', '/api/todo', undefined).body as TodoList).parts[0]?.items[0]?.text ?? ''
  await screen.findByText(first)
  look('To-do')
  await user.click(screen.getByRole('button', { name: /^Tests/ }))
  await screen.findByTitle(/^Result page/)
  look('Tests')
  await user.click(screen.getByRole('button', { name: 'Stats' }))
  await screen.findByRole('table')
  look('Stats')
  await user.click(screen.getByRole('button', { name: 'Example plug-in' }))
  await screen.findByTitle('Example plug-in')
  look('Example plug-in')

  expect(shown).toEqual([])
  expect(fetch.mock.calls.filter(([url]) => url.startsWith('/api/driver'))).toEqual([])
})
