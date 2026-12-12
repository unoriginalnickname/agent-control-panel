/**
 * `?watch=1` (tests, screenshots): every framed plug-in page gets `watch=1` too, so the terminal never sizes a console
 * or types; a headless copy must never resize the real agents.
 */
export const isWatchPage = (search: string = location.search): boolean =>
  new URLSearchParams(search).get('watch') === '1'

/** The address to frame a plug-in page at (with `watch=1` added on a watch page). */
export function framedPage(page: string, watch: boolean = isWatchPage()): string {
  return watch ? `${page}${page.includes('?') ? '&' : '?'}watch=1` : page
}
