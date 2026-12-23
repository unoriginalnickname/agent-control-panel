import { expect, it } from 'vitest'
import type { Driver, DriverState } from '../../api/types'
import { isShown, lastLine, sortDrivers } from './driverOrder'

const driver = (card: string, state: DriverState, asks = 0): Driver => ({
  card,
  id: `TASK-${card}`,
  state,
  pause: null,
  jobs: { done: 0, total: 0 },
  account: null,
  decisions: Array.from({ length: asks }, (_, i) => ({ card, kind: 'parked', text: `q${i}` })),
})

it('sorts running first, then by how much each asks', () => {
  const list = [driver('1', 'done'), driver('2', 'paused'), driver('3', 'running'), driver('4', 'paused', 2)]
  expect(sortDrivers(list).map((d) => d.card)).toEqual(['3', '4', '2', '1'])
})

it('hides a finished driver unless it still asks or all are wanted', () => {
  expect(isShown(driver('1', 'done'), false)).toBe(false)
  expect(isShown(driver('1', 'done', 1), false)).toBe(true)
  expect(isShown(driver('1', 'done'), true)).toBe(true)
  expect(isShown(driver('1', 'idle'), false)).toBe(true)
})

it('takes the last line of a command output', () => {
  expect(lastLine('a\nb\nOK')).toBe('OK')
  expect(lastLine(undefined)).toBe('done')
})
