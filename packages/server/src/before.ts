// What somebody wrote before, so that an answer sounds like them. Only the words that went out or into a box, as they were in the end, and never to anybody but the one who's asked to write.
import { withoutCard } from '@kakite/core/asking/seeing'
import { bareName, type Body } from '@kakite/core/kept/thing'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from './db/index.ts'
import { cards, things } from './db/schema.ts'

/** So many it sees at once, so many of them to one person, and so much of each. */
const MOST_BEFORE = 6,
  MOST_TO_ONE = 3,
  MOST_OF_EACH = 600
/** Looked through, the newest first. */
const LOOKED_THROUGH = 200

export type Sent = { to: string; words: string }
/** In a box it may never have been sent. So it only counts where there's too little that surely was. What was copied may have gone nowhere at all. */
type Went = Sent & { isSure: boolean }

/** `one`: that person, by all of their name. `perhaps`: only a part of it stands there, and nothing says that it's somebody else. */
type Named = 'one' | 'perhaps' | undefined
const ALIKE = /^\p{Lu}\p{L}+/u,
  NO_NAME = /^(?:your|my|the|our|his|her|their|an?|mr|mrs|ms|dr)\.?$/i
/** "Maya Cole" is Maya, and isn't Maya Bello. "Your landlord" is nobody by name, unless all of it stands there. */
function namedAs(name: string, around: string): Named {
  const names = name
      .trim()
      .split(/\s+/)
      .filter((part) => ALIKE.test(part) && !NO_NAME.test(part))
      .map(bareName),
    whole = names.join(' ') || bareName(name)
  if (whole && ` ${bareName(around)} `.includes(` ${whole} `)) return 'one'
  // Two words with only a space between them are one name. "Maya! You" aren't, and neither are two lines.
  const all = [...around.matchAll(/([\p{L}\p{M}’'-]+)([^\p{L}\p{M}’'-]*)/gu)].map(([, word = '', then = '']) => ({
    word,
    goesOn: then === ' ',
  }))
  const isOther = (word: string | undefined) =>
    word !== undefined && ALIKE.test(word) && !names.includes(bareName(word))
  // After a first name comes the surname, and in front of a surname stands the first name. "From Maya" says nothing.
  const isSomebodyElse = (at: number, which: number) =>
    names.length > 1 &&
    ((which < names.length - 1 && all[at]!.goesOn && isOther(all[at + 1]?.word)) ||
      (which > 0 && all[at - 1]?.goesOn === true && isOther(all[at - 1]!.word)))
  return all.some(({ word }, at) => {
    const which = names.indexOf(bareName(word))
    return which >= 0 && !isSomebodyElse(at, which)
  })
    ? 'perhaps'
    : undefined
}
/** It can be to several of them. */
const eachOf = (to: string) => to.split(', ').filter(Boolean)
export const isNamed = (to: string, around: string) => eachOf(to).some((name) => namedAs(name, around))

async function allSent(person: string): Promise<Went[]> {
  const [notes, sent] = await Promise.all([
    db()
      .select({ words: things.words, body: things.body, at: things.changedAt })
      .from(things)
      .where(
        and(
          eq(things.owner, person),
          eq(things.kind, 'note'),
          eq(things.gone, false),
          sql`${things.body} #>> '{went,how}' in ('given', 'typed')`,
        ),
      )
      .orderBy(desc(things.changedAt))
      .limit(LOOKED_THROUGH),
    db()
      .select({ words: cards.words, to: cards.to, place: cards.place, at: cards.stoodAt })
      .from(cards)
      .where(and(eq(cards.owner, person), eq(cards.stands, 'sent')))
      .orderBy(desc(cards.stoodAt))
      .limit(LOOKED_THROUGH),
  ])
  return [
    ...notes.map(({ words, body, at }) => {
      const { to = '', went } = body as Body<'note'>
      return { to, words, at, isSure: went?.how === 'given' }
    }),
    // Its words were made from the rest, so they're no words of theirs.
    ...sent
      .filter(({ to, place }) => to.length > 0 && place.fixed !== true)
      .map(({ words, to, at }) => ({ to: to.map(({ name }) => name).join(', '), words, at, isSure: true })),
  ]
    .filter(({ words }) => words.trim())
    .toSorted((a, b) => Number(b.isSure) - Number(a.isSure) || b.at.getTime() - a.at.getTime())
    .map(({ to, words, isSure }) => ({ to, words, isSure }))
}

/** With two of them called Maya, and only "Maya" there, nobody knows which one it is. Then neither of the two counts, and what went to one of them never shows in an answer to the other. */
function toThem(all: Went[], around: string): Went[] {
  const how = all.map((one) => ({ one, as: eachOf(one.to).map((name) => ({ name, is: namedAs(name, around) })) })),
    sure = how.filter(({ as }) => as.some(({ is }) => is === 'one'))
  if (sure.length) return sure.map(({ one }) => one)
  const maybe = how.filter(({ as }) => as.some(({ is }) => is)),
    called = [...new Set(maybe.flatMap(({ as }) => as.filter(({ is }) => is).map(({ name }) => bareName(name))))]
  return called.length === 1 ? maybe.map(({ one }) => one) : all.filter((one) => !maybe.some((its) => its.one === one))
}
/** The ones to somebody who's named in `around`. Only when there are none, the newest to others: what was meant for one person isn't shown for an answer to another without a reason. */
export async function sentBefore(person: string, around: string): Promise<Sent[]> {
  const some: Sent[] = []
  for (const one of toThem(await allSent(person), around)) {
    if (some.length === MOST_BEFORE) break
    if (!some.some(({ words }) => words === one.words) && some.filter(({ to }) => to === one.to).length < MOST_TO_ONE)
      some.push(one)
  }
  return some.map(({ to, words }) => ({ to, words: withoutCard(words).slice(0, MOST_OF_EACH) }))
}
