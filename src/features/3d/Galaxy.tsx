import { useEffect, useRef } from 'react'
import { useStableJson } from '../../hooks/useStableJson'
import { galaxyInput, type GalaxyMark } from './galaxyLayout'

export interface GalaxyProps {
  cards: readonly { n: number; open: boolean; status: string; waiting: boolean }[]
  /** One per live agent session on a card. */
  agents: GalaxyMark[]
  /** One per running driver. */
  drivers: GalaxyMark[]
}

/**
 * Behind the Backlog tab, full window and dimmed: one fixed canvas under the glass panels, no mouse, no boxes over it.
 * The scene is built again only when what it shows changes.
 */
export function Galaxy({ cards, agents, drivers }: GalaxyProps) {
  const [input, sig] = useStableJson(galaxyInput(cards, agents, drivers))
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
    let gone = false
    let stop: (() => void) | null = null
    // the scene carries three.js, fetched only now; if it cannot be fetched the background stays empty
    void import('./galaxyScene').then(
      (scene) => {
        if (!gone) stop = scene.startGalaxy(cv, input)
      },
      () => undefined,
    )
    return () => {
      gone = true
      stop?.()
    }
  }, [input])
  // a new canvas per scene (key): the old one's context is given up at cleanup, and a lost context on a reused canvas
  // would leave the next scene black
  return (
    <canvas
      key={sig}
      ref={canvas}
      className="galaxy-bg"
      aria-hidden="true"
      data-agents={agents.length}
      data-drivers={drivers.length}
    />
  )
}
