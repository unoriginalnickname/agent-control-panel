import type { TodoPart } from '../../api/types'

/** The lists of TODO.md, in order. */
export const PARTS = ['Now', 'Soon', 'Someday', 'Done'] as const

/** The count beside a list's name: every item in Done, the ones still open elsewhere. */
export const partCount = (p: TodoPart): number =>
  p.name === 'Done' ? p.items.length : p.items.filter((i) => !i.done).length

/** The lists an item can move to (all but its own). */
export const moveTargets = (from: string): string[] => PARTS.filter((n) => n !== from)

/** Whether a list takes new items. */
export const canAdd = (name: string): boolean => (PARTS as readonly string[]).includes(name)
