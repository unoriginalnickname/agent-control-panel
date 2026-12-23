import type { TodoItem, TodoPart } from '../../api/types'

/** The lists of TODO.md, in order. */
export const PARTS = ['Now', 'Soon', 'Someday', 'Done'] as const

/** The count beside a list's name: every item in Done, the ones still open elsewhere. */
export const partCount = (p: TodoPart): number =>
  p.name === 'Done' ? p.items.length : p.items.filter((i) => !i.done).length

/** The lists an item can move to (all but its own). */
export const moveTargets = (from: string): string[] => PARTS.filter((n) => n !== from)

/** Whether a list takes new items. */
export const canAdd = (name: string): boolean => (PARTS as readonly string[]).includes(name)

/**
 * What a row is known by: its text, so it stays the same row when others come and go. Equal texts are told apart by a
 * number, counted from the bottom, since new items come on top.
 */
export function rowKeys(items: TodoItem[]): string[] {
  const seen = new Map<string, number>()
  return items
    .map(({ text }) => text)
    .reverse()
    .map((text) => {
      const n = (seen.get(text) ?? 0) + 1
      seen.set(text, n)
      return `${n}:${text}`
    })
    .reverse()
}

/** A text as one line, as TODO.md keeps it: every line break, with the spaces around it, becomes one space. */
export const oneLine = (text: string): string => text.trim().replace(/\s*[\r\n\v\f\u0085\u2028\u2029]\s*/g, ' ')
