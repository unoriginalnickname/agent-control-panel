import { expect, it } from 'vitest'
import { canAdd, moveTargets, partCount } from './parts'

it('counts open items, and every item in Done', () => {
  const items = [
    { text: 'a', done: true, topic: null },
    { text: 'b', done: false, topic: null },
  ]
  expect(partCount({ name: 'Now', items })).toBe(1)
  expect(partCount({ name: 'Done', items })).toBe(2)
})

it('moves to every other list, and adds only to the known ones', () => {
  expect(moveTargets('Now')).toEqual(['Soon', 'Someday', 'Done'])
  expect(canAdd('Soon')).toBe(true)
  expect(canAdd('Notes')).toBe(false)
})
