import { useMemo } from 'react'
import { useStableJson } from '../hooks/useStableJson'
import { signalOf } from '../features/accounts/accountSignal'
import type { AccountLook } from '../features/accounts/accountView'
import { iconSvg, type IconTheme } from '../features/accounts/iconThemes'
import type { LinkAccount } from '../features/plugins/messages'

/** The width plug-in pages show the picture at. */
const PICTURE = 20

/**
 * Only the fields a plug-in page's picture and words use: they are sent again when these change, not when, for
 * example, a reset time ticks.
 */
const lookOf = (v: AccountLook, id: string) => ({
  id,
  hex: v.hex,
  five: v.five,
  week: v.week,
  hold: v.hold,
  program: v.program,
  tag: v.tag,
  name: v.name,
  status: v.status,
})

/**
 * The accounts as plug-in pages get them, for the slots and the everyday login, each with a still picture of its icon
 * (the same drawing as on the page, without the number badge: the tag stands beside it).
 */
export function useLinkAccounts(
  looks: readonly AccountLook[],
  everyday: AccountLook,
  warnUnder: number,
  theme: IconTheme,
): LinkAccount[] | undefined {
  // the account slots, then the everyday login (id '' on a terminal tab)
  const [all] = useStableJson(looks.length ? [...looks.map((look) => lookOf(look, look.id)), lookOf(everyday, '')] : [])
  return useMemo(
    () =>
      all.length
        ? all.map((look, i) => ({
            id: look.id,
            tag: look.tag,
            label: look.name,
            colour: look.hex,
            status: look.status,
            icon:
              'data:image/svg+xml;charset=utf-8,' +
              encodeURIComponent(
                iconSvg(theme, {
                  signal: signalOf(look, warnUnder),
                  hex: look.hex,
                  program: look.program,
                  number: null,
                  size: PICTURE,
                  uid: `p${i}`,
                }),
              ),
          }))
        : undefined,
    [all, warnUnder, theme],
  )
}
