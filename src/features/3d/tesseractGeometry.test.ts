import { expect, it } from 'vitest'
import { CORNERS, EDGES, nearness, project } from './tesseractGeometry'

it('a tesseract has 16 corners and 32 edges, each joining corners one step apart', () => {
  expect(CORNERS).toHaveLength(16)
  expect(EDGES).toHaveLength(32)
  for (const [a, b] of EDGES) {
    const p = CORNERS[a]
    const q = CORNERS[b]
    if (!p || !q) throw new Error('edge out of range')
    expect(p.filter((v, i) => v !== q[i])).toHaveLength(1)
  }
})

it('projects every corner inside the canvas', () => {
  for (const t of [0, 1.3, 7.9]) {
    for (const p of project(t, 88)) {
      expect(p.x).toBeGreaterThan(0)
      expect(p.x).toBeLessThan(88)
      expect(p.y).toBeGreaterThan(0)
      expect(p.y).toBeLessThan(88)
    }
  }
})

it('nearness maps w to 0..1', () => {
  expect(nearness(-1.5)).toBe(0)
  expect(nearness(1.5)).toBe(1)
})
