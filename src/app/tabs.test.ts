import { describe, expect, it } from 'vitest'
import { slot, state, testRun } from '../../test/fixtures'
import type { Plugin } from '../api/types'
import { hashFor, isWide, tabList, tabOf } from './tabs'

const plugin = (over: Partial<Plugin> = {}): Plugin => ({ id: 'p', name: 'P', running: true, ...over })

it('maps old bookmarks to the Agents tab', () => {
  expect(tabOf('')).toBe('agents')
  expect(tabOf('terminals')).toBe('agents')
  expect(tabOf('backlog')).toBe('backlog')
})

it('gives Agents, Backlog, Tests and Stats the full width, not To-do or a plug-in', () => {
  expect(['agents', 'backlog', 'todo', 'tests', 'stats', 'notes'].map(isWide)).toEqual([
    true,
    true,
    false,
    true,
    true,
    false,
  ])
})

it('keeps Agents at the plain address and the others in the hash', () => {
  expect(hashFor('agents')).toBe('/')
  expect(hashFor('my notes')).toBe('#my%20notes')
})

describe('tabList', () => {
  it('lists the core tabs, then every other plug-in', () => {
    const tabs = tabList(state(), plugin(), [plugin({ id: 'notes', name: 'Notes', running: false })])
    expect(tabs.map((t) => [t.id, t.dot])).toEqual([
      ['agents', 'ok'],
      ['backlog', 'ok'],
      ['todo', 'mut'],
      ['tests', 'mut'],
      ['stats', 'mut'],
      ['notes', 'mut'],
    ])
  })
  it('turns Agents red on a broken login and Backlog amber when a card waits for a look', () => {
    const st = state({
      accounts: { slots: [slot({ login_state: 'expired' })] },
      backlog: { tiles: { open: 12, your_look: 1 } },
      todo_now: [{ text: 'x', done: false, topic: null }],
    })
    const [agents, backlog, todo] = tabList(st, undefined, [])
    expect(agents?.dot).toBe('alarm')
    expect(backlog).toMatchObject({ dot: 'warn', count: 12 })
    expect(todo?.count).toBe(1)
  })
  it('keeps Backlog green with no cards waiting, also when agents review one or one is parked, amber for a look on another board', () => {
    expect(tabList(state({ backlog: { tiles: { open: 3 } } }), undefined, [])[1]).toMatchObject({ dot: 'ok', count: 3 })
    expect(tabList(state({ backlog: { tiles: { agent_review: 1, parked: 1 } } }), undefined, [])[1]?.dot).toBe('ok')
    const two = { tiles: { open: 3 }, other: { open: 2, your_look: 1 } }
    expect(tabList(state({ backlog: two }), undefined, [])[1]).toMatchObject({ dot: 'warn', count: 5 })
  })
  it('counts the test runs that go on, and marks how the last one with pictures ended', () => {
    const tests = (...runs: Parameters<typeof testRun>[0][]) => tabList(null, undefined, [], runs.map(testRun))[3]
    expect(tests({ result: 'running' }, { result: 'pass' })).toMatchObject({ id: 'tests', dot: 'ok', count: 1 })
    expect(tests({ result: 'pass', pictures: false }, { result: 'fail' })).toMatchObject({ dot: 'warn' })
    expect(tests({ result: 'fail' })?.count).toBeUndefined()
    expect(tests({ result: 'stopped' })?.dot).toBe('mut')
  })
  it('leaves a read-only account out of the Agents login badge', () => {
    const states = ['Checking Codex', 'Codex not found on PATH', 'Codex is logged out', 'Codex did not answer in 8 s']
    for (const login_state of states) {
      const st = state({ accounts: { slots: [slot(), slot({ read_only: true, login_state })] } })
      expect(tabList(st, plugin(), [])[0]?.dot, login_state).toBe('ok')
    }
  })
  it('greys Agents while the terminal is off', () => {
    expect(tabList(state(), plugin({ running: false }), [])[0]?.dot).toBe('mut')
  })
})
