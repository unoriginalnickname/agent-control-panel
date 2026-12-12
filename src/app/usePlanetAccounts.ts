import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useStableJson } from '../hooks/useStableJson'
import { planetPicture, planetsVersion, setPlanets, subscribePlanets } from '../features/3d/planetsLoader'
import { EVERYDAY, type AccountLook } from '../features/accounts/accountView'

/** An account as a plug-in page gets it (the `accounts` message; see public/connector.js). */
export interface LinkAccount {
  id: string
  tag: string
  label: string
  colour: string
  status: string
  /** A still PNG data: URL of the account's planet (null without WebGL). */
  icon: string | null
}

interface Look {
  id: string
  planet: string
  hex: string
  five: number | null
  week: number | null
  rec: boolean
  tag: string
  name: string
  status: string
}

const lookOf = (v: AccountLook, id: string, planet: string): Look => ({
  id,
  planet,
  hex: v.hex,
  five: v.five,
  week: v.week,
  rec: v.rec,
  tag: v.tag,
  name: v.name,
  status: v.status,
})

/**
 * Draws the account planets (the shared renderer) for the slots and the everyday login, and gives the accounts as
 * plug-in pages get them, each with a still picture of its planet. Nothing is redrawn while the accounts look the same.
 */
export function usePlanetAccounts(looks: readonly AccountLook[], everyday: AccountLook): LinkAccount[] | undefined {
  // the account slots, then the everyday login (id '' on a terminal tab)
  const [all] = useStableJson(
    looks.length ? [...looks.map((v) => lookOf(v, v.id, v.id)), lookOf(everyday, '', EVERYDAY)] : [],
  )
  useEffect(() => {
    if (all.length) setPlanets(all.map((v) => ({ id: v.planet, hex: v.hex, five: v.five, week: v.week, next: v.rec })))
  }, [all])
  // the pictures can be taken once the planets are built (and again after the renderer was rebuilt)
  const built = useSyncExternalStore(subscribePlanets, planetsVersion)
  return useMemo(
    () =>
      built && all.length
        ? all.map((v) => ({
            id: v.id,
            tag: v.tag,
            label: v.name,
            colour: v.hex,
            status: v.status,
            icon: planetPicture(v.planet),
          }))
        : undefined,
    [all, built],
  )
}
