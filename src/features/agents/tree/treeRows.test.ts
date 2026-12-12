import { describe, expect, it } from 'vitest'
import { tab } from '../../../../test/fixtures'
import type { TermSub } from '../../plugins/messages'
import { byOrder, dropTarget, isUnder, moved, placeRows, ROW_H, treeRows } from './treeRows'

const sub = (id: string, parent: string, state = 'running'): TermSub => ({ id, parent, state })
const ids = (rows: { id: string; depth: number }[]) => rows.map((r) => `${'-'.repeat(r.depth)}${r.id}`)

describe('treeRows', () => {
  it('puts each tab, then its sub-agents, then the tabs it started', () => {
    const tabs = [tab('1'), tab('2', { parent: '1' }), tab('3'), tab('4', { parent: '2' })]
    const rows = treeRows(tabs, [sub('s1', '1'), sub('s3', '3')])
    expect(ids(rows)).toEqual(['1', '-s1', '-2', '--4', '3', '-s3'])
    expect(rows[2]).toMatchObject({ kind: 'tab', parent: '1' })
  })

  it('shows a tab whose parent is gone at the top level', () => {
    expect(ids(treeRows([tab('2', { parent: 'gone' })], []))).toEqual(['2'])
  })

  it('still shows a loop of parents, and a tab that is its own parent', () => {
    const rows = treeRows([tab('a', { parent: 'b' }), tab('b', { parent: 'a' }), tab('c', { parent: 'c' })], [])
    expect(rows.map((r) => r.id).sort()).toEqual(['a', 'b', 'c'])
  })
})

describe('byOrder and moved', () => {
  const tabs = [tab('1'), tab('2'), tab('3')]

  it('puts ordered tabs first and keeps the rest in the server order', () => {
    expect(byOrder(tabs, ['3']).map((t) => t.id)).toEqual(['3', '1', '2'])
  })

  it('moves a tab before or after another, keeping the whole order', () => {
    expect(moved(tabs, [], [], '3', '1', false)).toEqual(['3', '1', '2'])
    expect(moved(tabs, [], [], '1', '3', true)).toEqual(['2', '3', '1'])
  })

  it('leaves the order alone when the target is gone', () => {
    expect(moved(tabs, [], ['2'], '1', 'nope', true)).toEqual(['2'])
  })
})

describe('placeRows', () => {
  it('gives each row its height, planet size, indent and centre', () => {
    const rows = treeRows([tab('1'), tab('2', { parent: '1' })], [sub('s', '1')])
    const { at, height } = placeRows(rows, 22)
    expect(height).toBe(ROW_H.root + ROW_H.sub + ROW_H.child)
    expect(at.get('1')).toMatchObject({ y: 0, size: 30, pad: 16, cx: 31, cy: 28 })
    expect(at.get('s')).toMatchObject({ size: 10, pad: 38, cx: 45 })
    expect(at.get('2')).toMatchObject({ y: ROW_H.root + ROW_H.sub, size: 24, pad: 38 })
  })

  it('knows what is under what', () => {
    const { at } = placeRows(treeRows([tab('1'), tab('2', { parent: '1' }), tab('3', { parent: '2' })], []), 22)
    expect(isUnder(at, '3', '1')).toBe(true)
    expect(isUnder(at, '1', '1')).toBe(true)
    expect(isUnder(at, '1', '3')).toBe(false)
  })
})

describe('dropTarget', () => {
  it('adopts in the middle half, reorders on the outer quarters of a sibling', () => {
    expect(dropTarget(0.5, true, true)).toBe('in')
    expect(dropTarget(0.1, true, true)).toBe('b')
    expect(dropTarget(0.9, true, true)).toBe('a')
    expect(dropTarget(0.6, false, true)).toBe('a')
    expect(dropTarget(0.4, false, true)).toBe('b')
    expect(dropTarget(0.1, true, false)).toBeNull()
  })
})
