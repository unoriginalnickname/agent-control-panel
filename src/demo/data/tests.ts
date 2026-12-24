import type { TestRun } from '../../api/types'
import { MINUTE, isoAt } from '../clock'

/** The first run is on its way when the page loads and ends this long after it. */
export const RUN_ENDS = 3 * MINUTE

/** Invented test runs, newest first. `now` is when the page loaded, `at` the moment of the question. */
export function demoTests(now: number, at: number, base: string): TestRun[] {
  const page = (id: string): string => new URL(`demo/tests.html?run=${id}`, base).href
  const goes = at < now + RUN_ENDS
  const run = (id: string, minutes: number, over: Partial<TestRun>): TestRun => ({
    id,
    name: '',
    card: null,
    title: '',
    result: 'pass',
    at: isoAt(now, -minutes),
    seconds: 200,
    fail: '',
    pictures: true,
    page: page(id),
    ...over,
  })
  return [
    run('t4', 1, {
      name: 'Test group shopping list',
      card: 'TASK-12',
      title: 'PANTRY SEARCH - find what is in the pantry',
      result: goes ? 'running' : 'pass',
      seconds: goes ? null : 240,
    }),
    run('t3', 38, { name: 'All offline tests', card: 'TASK-9', pictures: false, page: null, seconds: 71 }),
    run('t2', 95, {
      name: 'Screen check',
      card: 'TASK-7',
      title: 'LABELS - labels on every jar',
      result: 'fail',
      fail: 'the label of the second jar is cut off',
    }),
    run('t1', 1500, { name: 'All live tests', seconds: 1520 }),
  ]
}
