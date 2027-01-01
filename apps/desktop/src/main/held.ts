// Words in whatever app that is, marked where they stand: what somebody selected, or what's about to go. They're followed: a page that scrolls or a window that moves takes its marks along.
import type { HeldHow, Leaving } from '@kakite/core/asking/held'
import * as glass from './glass.ts'
import { hearScrolls, linesOf } from './mac.ts'

/** So often somebody looks where they are by now. */
const FOLLOWS_EVERY_MS = 400,
  /** While it scrolls they're gone, and so long after it they're there again. */ RESTS_MS = 220

type Marks = { how: HeldHow; of: Parameters<typeof linesOf>; going?: Leaving }
let marks: Marks | undefined,
  soon: ReturnType<typeof setTimeout> | undefined,
  last = ''
export const isMarked = () => marks !== undefined

async function begin(next: Marks | undefined) {
  marks = next
  last = ''
  const isSeen = await follow()
  if (marks) void hearScrolls(true)
  return isSeen
}
export const mark = (how: HeldHow | null, part?: string) =>
  begin(how ? { how, of: [how === 'new' || how === 'asks' ? 'ours' : 'held', part ? { part } : {}] } : undefined)
/** Says whether they can be seen there. Some apps don't know where their own lines are. */
export const leaves = (id: string, going: Leaving | null) =>
  begin(going ? { how: 'leaves', of: ['goes', { id }], going } : undefined)

async function follow(): Promise<boolean> {
  clearTimeout(soon)
  const mine = marks
  if (!mine) {
    void glass.holds(undefined)
    return false
  }
  const { how, of, going } = mine,
    lines = await linesOf(...of).catch(() => null)
  if (mine !== marks) return false
  const now = JSON.stringify(lines),
    isSeen = Boolean(lines?.length)
  if (now !== last) void glass.holds(lines?.length ? { how, lines, ...going } : undefined)
  last = now
  soon = setTimeout(() => void follow(), FOLLOWS_EVERY_MS)
  return isSeen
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
