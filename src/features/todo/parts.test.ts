import { expect, it } from 'vitest'
import { canAdd, moveTargets, oneLine, partCount, rowKeys } from './parts'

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

it('joins the lines of a text, and leaves the spaces inside a line alone', () => {
  expect(oneLine('  one\r\n   two\n\n\nthree\u2028four ')).toBe('one two three four')
  expect(oneLine('a  b')).toBe('a  b')
})

it('knows a row by its text, also when one is added on top, and tells equal texts apart', () => {
  const item = (text: string) => ({ text, done: false, topic: null })
  const before = rowKeys([item('a'), item('b'), item('a')])
  expect(new Set(before).size).toBe(3)
  expect(rowKeys([item('a'), item('new'), item('a'), item('b'), item('a')]).slice(2)).toEqual(before)
})
