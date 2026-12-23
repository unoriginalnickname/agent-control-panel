import { expect, it } from 'vitest'
import { fakeContext } from '../../../test/fakeCanvas'
import type { BacklogCard } from '../../api/types'
import { drawTesseract } from '../3d/tesseractGeometry'
import { drawSky } from './drawSky'
import { skyLayout } from './skyLayout'

const cards: BacklogCard[] = Array.from({ length: 80 }, (_, i) => ({
  n: i + 1,
  id: `TASK-${String(i + 1)}`,
  status: 'Done',
  open: i % 5 === 0,
  waiting: i % 10 === 0,
  title: `card ${i}`,
  closed: i % 5 === 0 ? null : `2026-03-${String(1 + (i % 3)).padStart(2, '0')}`,
  checks: i % 13,
}))

it('draws the whole sky once the history has lit, with labels for the big days', () => {
  const sky = skyLayout(cards)
  const { ctx, calls } = fakeContext()
  drawSky(sky, {
    ctx,
    W: 1000,
    H: 800,
    R: 400,
    t: 9,
    ms: 9000,
    replay: 6500,
    reduce: false,
    hover: sky.stars[0] ?? null,
  })
  const arcs = calls.filter((c) => c === 'arc').length
  expect(arcs).toBeGreaterThanOrEqual(sky.stars.length + sky.open.length)
  expect(calls).toContain('fillText')
  expect(calls.filter((c) => c === 'lineTo')).toHaveLength(sky.links.length)
})

it('draws nothing of the history before it starts lighting', () => {
  const sky = skyLayout(cards)
  const { ctx, calls } = fakeContext()
  drawSky(sky, { ctx, W: 1000, H: 800, R: 400, t: 0, ms: 0, replay: 6500, reduce: true, hover: null })
  expect(calls.filter((c) => c === 'arc')).toHaveLength(sky.open.length + 1)
  expect(calls).not.toContain('fillText')
})

it('draws the tesseract: 32 edges and 16 corners', () => {
  const { ctx, calls } = fakeContext()
  drawTesseract(ctx, 88, 1.2)
  expect(calls.filter((c) => c === 'stroke')).toHaveLength(32)
  expect(calls.filter((c) => c === 'fill')).toHaveLength(16)
})
