// What someone taught it: their words, short cuts and ways to write. Kept on their own device, as one piece of text.
import * as z from 'zod/mini'

export const MOST = { words: 300, shortcuts: 100, ways: 8, misread: 8, word: 80, sign: 60, writes: 4_000, wayName: 40, how: 600, fixed: 200 } as const

const line = (most: number) => z.string().check(z.trim(), z.minLength(1), z.maxLength(most))
const id = z.string().check(z.minLength(1), z.maxLength(60))

export const word = z.object({
  id,
  text: line(MOST.word),
  /** What it was read as before they put it right. */
  misread: z.array(line(MOST.word)).check(z.maxLength(MOST.misread)),
})
export type Word = z.infer<typeof word>

export const shortcut = z.object({ id, /** What they sign. */ sign: line(MOST.sign), writes: line(MOST.writes) })
export type Shortcut = z.infer<typeof shortcut>

export const way = z.object({
  id,
  name: line(MOST.wayName),
  /** What it should do, in their own words. */
  how: line(MOST.how),
  /** The sentence they tried it on, and what came out. It shows the way better than its instruction does. */
  tried: z.optional(z.object({ was: z.string(), now: z.string() })),
})
export type Way = z.infer<typeof way>

const fix = line(MOST.word * 2 + 1)

export const mine = z.object({
  words: z.array(word).check(z.maxLength(MOST.words)),
  shortcuts: z.array(shortcut).check(z.maxLength(MOST.shortcuts)),
  ways: z.array(way).check(z.maxLength(MOST.ways)),
  /** What they put right once, as `was→now`. The second time, it asks. */
  fixed: z.array(fix).check(z.maxLength(MOST.fixed)),
})
export type Mine = z.infer<typeof mine>
export const NOTHING_YET: Mine = { words: [], shortcuts: [], ways: [], fixed: [] }

const good = <Item>(items: unknown, shape: z.ZodMiniType<Item>, most: number) =>
  (Array.isArray(items) ? items : [])
    .flatMap((item) => {
      const checked = shape.safeParse(item)
      return checked.success ? [checked.data] : []
    })
    .slice(0, most)

/** From what the device kept. Anything that doesn't fit is left out on its own, so one bad line never loses the rest. */
export function mineFrom(kept: string): Mine {
  if (!kept) return NOTHING_YET
  try {
    const all = JSON.parse(kept) as Partial<Record<keyof Mine, unknown>>
    return { words: good(all.words, word, MOST.words), shortcuts: good(all.shortcuts, shortcut, MOST.shortcuts), ways: good(all.ways, way, MOST.ways), fixed: good(all.fixed, fix, MOST.fixed) }
  } catch {
    return NOTHING_YET
  }
}

/** What goes to our server with one sentence, so it can spell them right. */
export const nameHint = z.object({ name: line(MOST.word), misread: z.array(line(MOST.word)).check(z.maxLength(MOST.misread)) })
export type NameHint = z.infer<typeof nameHint>
export const MOST_NAMES_SENT = 60
