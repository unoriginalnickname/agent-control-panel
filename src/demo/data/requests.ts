import type { AgentRequest, RequestAsk, SkippedLine } from '../../api/types'
import { MINUTE } from '../clock'

/** What the demo's agents asked for: invented, the same shape the server reads from card notes and reports. */
export function demoRequests(now: number): AgentRequest[] {
  const ask = (id: string, text: string, card: string, agent: string | null, ago: number): RequestAsk => ({
    id,
    text,
    card,
    agent,
    at: new Date(now - ago * MINUTE).toISOString(),
    source: agent ? 'report' : 'note',
  })
  const request = (id: string, text: string, asks: RequestAsk[], more: Partial<AgentRequest> = {}): AgentRequest => ({
    id,
    text,
    state: 'new',
    card: null,
    why: '',
    count: asks.length,
    asks,
    last: asks.at(-1)?.at ?? null,
    joined: [],
    ...more,
  })
  const tests = 'one command that runs the tests of the files I changed'
  const data = 'sample data with more than one shopping list'
  return [
    request('a1', tests, [
      ask('a1', tests, 'TASK-9', 'TASK-9 SYNC REWRITE', 2900),
      ask('a1', 'which tests go with the import code', 'TASK-14', null, 1500),
      ask('a1', tests, 'TASK-12', 'TASK-12 PANTRY SEARCH', 40),
    ]),
    request('a2', data, [ask('a2', data, 'TASK-7', 'TASK-7 LABELS', 700)]),
    request(
      'a3',
      'a note that says how the sync settles two edits at once',
      [ask('a3', 'a note that says how the sync settles two edits at once', 'TASK-9', 'TASK-9 REVIEW', 260)],
      { state: 'card', card: 'TASK-12' },
    ),
    request('a4', 'a second test phone', [ask('a4', 'a second test phone', 'TASK-14', 'TASK-14 IMPORT', 4000)], {
      state: 'declined',
      why: 'the emulator covers it',
    }),
  ]
}

/** Lines in the form of a request that are none. */
export function demoSkipped(now: number): SkippedLine[] {
  return [
    {
      text: 'none, the card said it all',
      why: 'says none',
      card: 'TASK-14',
      agent: 'TASK-14 IMPORT',
      at: new Date(now - 1400 * MINUTE).toISOString(),
    },
    {
      text: 'a second test phone',
      why: 'a quote',
      card: 'TASK-9',
      agent: null,
      at: new Date(now - 3900 * MINUTE).toISOString(),
    },
  ]
}
