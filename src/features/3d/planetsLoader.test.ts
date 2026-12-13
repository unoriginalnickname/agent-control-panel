import { beforeEach, describe, expect, it, vi } from 'vitest'

const detach = vi.fn()
const scene = {
  setPlanets: vi.fn(),
  attachPlanet: vi.fn(() => detach),
  subscribePlanets: vi.fn(),
  planetsVersion: vi.fn(() => 3),
  planetPicture: vi.fn(() => 'data:x'),
}
const items = [{ id: 'a', hex: '#fff', five: 50, week: 50, warnUnder: 20, next: false }]
const cv = document.createElement('canvas')

/** A fresh loader, as on a new page, with planets.ts replaced. */
async function fresh(planets: () => object = () => scene) {
  vi.resetModules()
  vi.doMock('./planets', planets)
  return import('./planetsLoader')
}

beforeEach(() => vi.clearAllMocks())

describe('planetsLoader', () => {
  it('hands the latest accounts and the canvases over once planets.ts is there', async () => {
    const loader = await fresh()
    expect(loader.planetsVersion()).toBe(0)
    expect(loader.planetPicture('a')).toBeNull()
    loader.setPlanets([])
    loader.setPlanets(items)
    const stop = loader.attachPlanet(cv, 'a', 'icon')
    await vi.waitFor(() => {
      expect(scene.attachPlanet).toHaveBeenCalledWith(cv, 'a', 'icon')
    })
    expect(scene.setPlanets.mock.calls).toEqual([[items]])
    expect(loader.planetsVersion()).toBe(3)
    expect(loader.planetPicture('a')).toBe('data:x')
    stop()
    expect(detach).toHaveBeenCalledOnce()
  })

  it('does not attach a canvas that was dropped while planets.ts was on its way', async () => {
    const loader = await fresh()
    loader.attachPlanet(cv, 'a', 'icon')()
    loader.attachPlanet(cv, 'b', 'icon')
    await vi.waitFor(() => {
      expect(scene.attachPlanet).toHaveBeenCalled()
    })
    expect(scene.attachPlanet.mock.calls).toEqual([[cv, 'b', 'icon']])
  })

  it('counts as built without pictures when planets.ts cannot be fetched', async () => {
    const loader = await fresh(() => {
      throw new Error('offline')
    })
    const heard = vi.fn()
    loader.subscribePlanets(heard)
    loader.setPlanets(items)
    await vi.waitFor(() => {
      expect(heard).toHaveBeenCalled()
    })
    expect(loader.planetsVersion()).toBe(1)
    expect(loader.planetPicture('a')).toBeNull()
  })
})
