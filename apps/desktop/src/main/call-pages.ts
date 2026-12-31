// The pages open in a browser that hears and plays. They've just pressed Join then, so the call is in front, and it's looked at right away.
// If it isn't one, it looks again: ten times soon, and then now and then. Once a call is found nobody looks any more.
import type { OpenPage } from '@kakite/core/talk/which-call'
import { openPages } from './mac.ts'

const SOON_MS = 3_000,
  SOON_TIMES = 10,
  LATER_MS = 30_000

type Looks = { pages: OpenPage[]; times: number; next?: ReturnType<typeof setTimeout> }
const looks = new Map<string, Looks>()

export const pagesIn = (id: string) => looks.get(id)?.pages ?? []
/** `isFound`: what was seen is a call already. */
export function lookAtPages(ids: string[], isFound: (id: string) => boolean, changed: () => void) {
  for (const [id, { next }] of looks)
    if (!ids.includes(id)) {
      clearTimeout(next)
      looks.delete(id)
    }
  const look = async (id: string) => {
    const its = looks.get(id)
    if (!its) return
    // A look that fails says nothing, so it doesn't take away what was seen.
    const pages = await openPages(id).catch(() => its.pages)
    // It isn't a browser, so there's nothing to look at, ever.
    if (!pages || looks.get(id) !== its) return
    // Only the first look is at the moment they pressed something. Whatever they turn to later didn't start the sound.
    its.pages = its.times ? pages.map((page) => ({ ...page, isInFront: false })) : pages
    its.times += 1
    if (isFound(id)) return changed()
    its.next = setTimeout(() => void look(id), its.times < SOON_TIMES ? SOON_MS : LATER_MS)
  }
  for (const id of ids)
    if (!looks.has(id)) {
      looks.set(id, { pages: [], times: 0 })
      void look(id)
    }
}
