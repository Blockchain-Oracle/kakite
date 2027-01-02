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
  /** What else there is to know about them, once it's known where they are. */
  more?: () => Partial<Leaving> & { numbers?: number[]; strong?: Box[] }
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
  const lines = await follow()
  if (its()) void hearScrolls(true)
  return lines
}
const isSeen = async (next: Marks | undefined) => Boolean((await begin(next)).length)
export const mark = (how: HeldHow | null, part?: string) =>
  isSeen(
    how
      ? { how, where: () => linesOf(how === 'new' || how === 'asks' ? 'ours' : 'held', part ? { part } : {}) }
      : undefined,
  )
/** Says whether they can be seen there. Some apps don't know where their own lines are. */
export const leaves = (id: string, going: Leaving | null) =>
  isSeen(going ? { how: 'leaves', where: () => linesOf('goes', { id }), more: () => going } : undefined)
/** The last long letter Kakite asked about. They may have said yes to having it signed. */
let letter: { spots: readonly Spot[]; list: number } | undefined
/** The line under "Saturday at 7", for as long as Kakite asks about it. `list`: which look found it. */
export function under(spots: readonly Spot[] | undefined, list = 0, reads?: readonly Spot[]) {
  if (spots) letter = reads && { spots: reads, list }
  // What's theirs in a form stays until it's filled in.
  if (asked ? asked.how === 'yours' : !spots) return
  asked = spots && {
    how: 'asks',
    where: () => linesOfSpots(spots.map((spot) => ({ ...spot, list }))),
  }
  void again()
}

const linesIn = ({ spots, list }: NonNullable<typeof letter>) => linesOfSpots(spots.map((spot) => ({ ...spot, list })))
/** Round all of them. */
function around(lines: Box[]): Box | null {
  if (!lines.length) return null
  const left = Math.min(...lines.map(([x]) => x)),
    top = Math.min(...lines.map(([, y]) => y))
  return [
    left,
    top,
    Math.max(...lines.map(([x, , w]) => x + w)) - left,
    Math.max(...lines.map(([, y, , h]) => y + h)) - top,
  ]
}
/** Somebody signs words of another app to them. `part`: the sentence they're at. Gives back where all of it stands, and if that sentence could be found there. */
export async function signs(what: 'selected' | 'letter' | null, part?: string) {
  if (!what) {
    if (marks?.how === 'signs') await begin(undefined)
    return null
  }
  const read = letter,
    all = () => (what === 'selected' ? linesOf('held') : read ? linesIn(read) : Promise.resolve(null)),
    linesOfPart = (words: string) => {
      if (what === 'selected') return linesOf('held', { part: words })
      const one = read?.spots.find((spot) => spot.words?.includes(words))
      return read && one ? linesIn({ ...read, spots: [{ piece: one.piece, words }] }) : Promise.resolve(null)
    }
  let strong: Box[] = []
  const box = around(
    await begin({
      how: 'signs',
      more: () => ({ strong }),
      async where() {
        const lines = await all()
        strong = (lines?.length && part && (await linesOfPart(part))) || []
        return lines
      },
    }),
  )
  return box && { box, isMarked: !part || strong.length > 0 }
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
      more: () => ({ numbers }),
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

async function follow(): Promise<Box[]> {
  clearTimeout(soon)
  const mine = its()
  if (!mine) {
    void glass.holds(undefined)
    return []
  }
  const { how, where, more } = mine,
    lines = (await where().catch(() => null)) ?? []
  if (mine !== its()) return []
  const now = JSON.stringify([lines, more?.()])
  if (now !== last) void glass.holds(lines.length ? { how, lines, ...more?.() } : undefined)
  last = now
  soon = setTimeout(() => void follow(), FOLLOWS_EVERY_MS)
  return lines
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
