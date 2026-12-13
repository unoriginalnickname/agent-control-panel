import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import manifest from '../../public/demo/example-plugin/plugin.json'
import type { PluginsAnswer, TodoList } from '../api/types'
import { installDemo } from './install'

let network: ReturnType<typeof vi.fn>

beforeEach(() => {
  network = vi.fn(() => Promise.resolve(new Response('from the network')))
  vi.stubGlobal('fetch', network)
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete window.acpDemo
})

it('answers /api/* in the page, with the status the server gives', async () => {
  installDemo(window)
  const ok = await fetch('/api/todo')
  expect(ok.status).toBe(200)
  expect(((await ok.json()) as TodoList).parts.length).toBeGreaterThan(0)

  const missing = await fetch(new URL('/api/nope', window.location.href))
  expect(missing.status).toBe(404)
  expect(network).not.toHaveBeenCalled()
})

it('passes a POST body to the server', async () => {
  installDemo(window)
  const add = await fetch('/api/todo', {
    method: 'post',
    body: JSON.stringify({ op: 'add', part: 'Now', text: 'Water the plants' }),
  })
  expect(((await add.json()) as TodoList).parts[0]?.items[0]?.text).toBe('Water the plants')

  const broken = await fetch('/api/todo', { method: 'POST', body: '{not json' })
  expect(broken.status).toBe(400)
})

it('leaves other requests, and other origins, to the network', async () => {
  installDemo(window)
  await fetch('/fonts/inter.woff2')
  await fetch('https://elsewhere.example/api/state')
  expect(network).toHaveBeenCalledTimes(2)
})

it("reads the example plug-in's manifest from its folder, once", async () => {
  network.mockResolvedValue(new Response(JSON.stringify(manifest)))
  installDemo(window)
  const ids = async () => {
    const answer = (await (await fetch('/api/plugins')).json()) as PluginsAnswer
    return answer.plugins.map((p) => p.id)
  }
  expect(await ids()).toEqual(['agent-terminals', 'example'])
  expect(await ids()).toEqual(['agent-terminals', 'example'])
  expect(network).toHaveBeenCalledTimes(1)
})

it('hands the stand-in plug-in pages their bridge', () => {
  installDemo(window)
  expect(window.acpDemo?.terminal().tabs.length).toBeGreaterThan(0)
})
