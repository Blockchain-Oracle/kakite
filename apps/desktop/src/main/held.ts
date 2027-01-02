// Words in whatever app that is, marked where they stand: what somebody selected, what's about to go, or what Kakite asks about. They're followed: a page that scrolls or a window that moves takes its marks along.
import type { HeldHow, Leaving } from '@kakite/core/asking/held'
import type { Box } from '@kakite/core/asking/seeing'
import type { LeftToThem } from '@kakite/core/deeds/pressing'
import type { Spot } from '@kakite/core/now/opened/index'
import * as glass from './glass.ts'
import { hearScrolls, keepYours, linesOf, linesOfSpots, yoursNow } from './mac.ts'

/** So often somebody looks where they are by now. */
const FOLLOWS_EVERY_MS = 400,
  /** While it scrolls they're gone, and so long after it they're there again. */ RESTS_MS = 220

type Marks = {
  how: HeldHow
  where: () => Promise<Box[] | null>
  going?: Leaving
  /** Which number each of them has. */ numbers?: () => number[]
}
let marks: Marks | undefined,
  /** What Kakite asks about by itself. Something of their own goes before it, and it's there again afterwards. */
  asked: Marks | undefined,
  soon: ReturnType<typeof setTimeout> | undefined,
  last = ''
const its = () => marks ?? asked
export const isMarked = () => its() !== undefined

async function begin(next: Marks | undefined) {
  marks = next
  return again()
}
async function again() {
  last = ''
  const isSeen = await follow()
  if (its()) void hearScrolls(true)
  return isSeen
}
export const mark = (how: HeldHow | null, part?: string) =>
  begin(
    how
      ? { how, where: () => linesOf(how === 'new' || how === 'asks' ? 'ours' : 'held', part ? { part } : {}) }
      : undefined,
  )
/** Says whether they can be seen there. Some apps don't know where their own lines are. */
export const leaves = (id: string, going: Leaving | null) =>
  begin(going ? { how: 'leaves', where: () => linesOf('goes', { id }), going } : undefined)
/** The line under "Saturday at 7", for as long as Kakite asks about it. `list`: which look found it. */
export function under(spots: readonly Spot[] | undefined, list = 0) {
  // What's theirs in a form stays until it's filled in.
  if (asked ? asked.how === 'yours' : !spots) return
  asked = spots && {
    how: 'asks',
    where: () => linesOfSpots(spots.map((spot) => ({ ...spot, list }))),
  }
  void again()
}

let isLeft: LeftToThem = { is: 'gone' }
/** What's left to them in a form. They fill it in themselves, and each ring goes with its first letter. */
export async function leftToThem() {
  // Something of their own is marked meanwhile, so nobody follows the boxes.
  if (marks && asked?.how === 'yours') await asked.where().catch(() => null)
  return isLeft
}
export async function yours(groups: number[][], list: number) {
  await keepYours(groups.length ? { list, groups } : null)
  isLeft = groups.length ? { is: 'here', left: groups.length } : { is: 'gone' }
  let numbers: number[] = []
  if (!groups.length) {
    if (asked?.how === 'yours') asked = undefined
  } else
    asked = {
      how: 'yours',
      numbers: () => numbers,
      async where() {
        const now = await yoursNow(),
          empty = now?.boxes.flatMap(({ isEmpty, at }, i) => (isEmpty ? [{ at, number: i + 1 }] : [])) ?? [],
          seen = empty.flatMap(({ at, number }) => (at ? [{ at, number }] : []))
        isLeft = !now || now.isGone ? { is: 'gone' } : now.isHere ? { is: 'here', left: empty.length } : { is: 'away' }
        numbers = seen.map(({ number }) => number)
        return seen.map(({ at }) => at)
      },
    }
  void again()
}

async function follow(): Promise<boolean> {
  clearTimeout(soon)
  const mine = its()
  if (!mine) {
    void glass.holds(undefined)
    return false
  }
  const { how, where, going, numbers } = mine,
    lines = await where().catch(() => null)
  if (mine !== its()) return false
  const now = JSON.stringify([lines, numbers?.()]),
    isSeen = Boolean(lines?.length)
  if (now !== last)
    void glass.holds(lines?.length ? { how, lines, ...going, ...(numbers && { numbers: numbers() }) } : undefined)
  last = now
  soon = setTimeout(() => void follow(), FOLLOWS_EVERY_MS)
  return isSeen
}

/** A mark that stays where the words were a moment ago would be on others. */
export function scrolled() {
  if (!its()) return
  last = ''
  void glass.holds(undefined)
  clearTimeout(soon)
  soon = setTimeout(() => {
    void hearScrolls(true)
    void follow()
  }, RESTS_MS)
}
