import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useStableJson } from '../hooks/useStableJson'
import { planetPicture, planetsVersion, setPlanets, subscribePlanets } from '../features/3d/planetsLoader'
import { EVERYDAY, type AccountLook } from '../features/accounts/accountView'
import type { LinkAccount } from '../features/plugins/messages'

/**
 * Only the fields the planets and the plug-in pages use: the planets are redrawn when these change, not when, for
 * example, a reset time ticks.
 */
type Look = Pick<AccountLook, 'hex' | 'five' | 'week' | 'rec' | 'tag' | 'name' | 'status'> & {
  /** The account id as plug-ins see it ('' = the everyday login). */
  id: string
  /** The planet's id in the shared renderer. */
  planet: string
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
export function usePlanetAccounts(
  looks: readonly AccountLook[],
  everyday: AccountLook,
  warnUnder: number,
): LinkAccount[] | undefined {
  // the account slots, then the everyday login (id '' on a terminal tab)
  const [all] = useStableJson(
    looks.length ? [...looks.map((look) => lookOf(look, look.id, look.id)), lookOf(everyday, '', EVERYDAY)] : [],
  )
  useEffect(() => {
    if (all.length)
      setPlanets(
        all.map((look) => ({
          id: look.planet,
          hex: look.hex,
          five: look.five,
          week: look.week,
          warnUnder,
          next: look.rec,
        })),
      )
  }, [all, warnUnder])
  // the pictures can be taken once the planets are built (and again after the renderer was rebuilt)
  const built = useSyncExternalStore(subscribePlanets, planetsVersion)
  // `built` changes with every redraw, so the pictures follow the setting
  return useMemo(
    () =>
      built && all.length
        ? all.map((look) => ({
            id: look.id,
            tag: look.tag,
            label: look.name,
            colour: look.hex,
            status: look.status,
            icon: planetPicture(look.planet),
          }))
        : undefined,
    [all, built],
  )
}
