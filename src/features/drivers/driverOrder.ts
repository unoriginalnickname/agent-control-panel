import type { Driver, DriverState, Tone } from '../../api/types'

const ORDER: Record<DriverState, number> = { running: 0, paused: 1, finishing: 2, idle: 3, done: 4 }

/** Running first, then paused, finishing, idle, done; within a state the one with the most questions first. */
export function sortDrivers(list: readonly Driver[]): Driver[] {
  return [...list].sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.decisions.length - a.decisions.length)
}

/** A finished driver is listed only while it still asks something (or when the owner asks for all). */
export const isShown = (d: Driver, showDone: boolean): boolean =>
  showDone || d.state !== 'done' || d.decisions.length > 0

export const DRIVER_TONE: Record<DriverState, Tone> = {
  running: 'ok',
  paused: 'warn',
  finishing: 'accent',
  idle: 'mut',
  done: 'mut',
}

/** The last line of a driver command's output, for the message after it. */
export const lastLine = (output: string | undefined): string => (output || 'done').split('\n').slice(-1)[0] ?? ''
