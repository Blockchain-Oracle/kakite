// The words they selected, marked where they stand, in whatever app that is. They're followed: a page that scrolls or a window that moves takes its marks along.
import type { HeldHow } from '@kakite/core/asking/held'
import * as glass from './glass.ts'
import { hearScrolls, linesOf } from './mac.ts'

/** So often somebody looks where they are by now. */
const FOLLOWS_EVERY_MS = 400,
  /** While it scrolls they're gone, and so long after it they're there again. */ RESTS_MS = 220

let marks: { how: HeldHow; part: string | undefined } | undefined,
  soon: ReturnType<typeof setTimeout> | undefined,
  last = ''
export const isMarked = () => marks !== undefined

export async function mark(how: HeldHow | null, part?: string) {
  marks = how ? { how, part } : undefined
  last = ''
  await follow()
  if (marks) void hearScrolls(true)
}

async function follow() {
  clearTimeout(soon)
  const mine = marks
  if (!mine) return glass.holds(undefined)
  const { how, part } = mine,
    lines = await linesOf(how === 'new' || how === 'asks' ? 'ours' : 'held', part).catch(() => null)
  if (mine !== marks) return
  const now = JSON.stringify(lines)
  if (now !== last) void glass.holds(lines?.length ? { how, lines } : undefined)
  last = now
  soon = setTimeout(() => void follow(), FOLLOWS_EVERY_MS)
}

/** A mark that stays where the words were a moment ago would be on others. */
export function scrolled() {
  if (!marks) return
  last = ''
  void glass.holds(undefined)
  clearTimeout(soon)
  soon = setTimeout(() => {
    void hearScrolls(true)
    void follow()
  }, RESTS_MS)
}
