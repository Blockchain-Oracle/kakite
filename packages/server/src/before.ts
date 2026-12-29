// What somebody really sent, so that an answer sounds like them. Only the words that went out, as they were in the end, and never to anybody but the one who's asked to write.
import { withoutCard } from '@kakite/core/seeing'
import { bareName, type Body } from '@kakite/core/things'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from './db/index.ts'
import { cards, things } from './db/schema.ts'

/** So many it sees at once, so many of them to one person, and so much of each. */
const MOST_BEFORE = 6, MOST_TO_ONE = 3, MOST_OF_EACH = 600
/** Looked through, the newest first. */
const LOOKED_THROUGH = 200

export type Sent = { to: string; words: string }

const wordsOf = (text: string) => new Set(bareName(text).split(' '))
/** "Maya Cole" is Maya. "Your landlord" is nobody by name, unless all of it stands there. */
export function isNamed(name: string, around: string) {
  const names = name.split(/\s+/).filter((part) => /^\p{Lu}\p{L}+/u.test(part)).map(bareName), there = wordsOf(around)
  return names.length ? names.some((one) => there.has(one)) : bareName(name) !== '' && ` ${bareName(around)} `.includes(` ${bareName(name)} `)
}

async function allSent(person: string): Promise<Sent[]> {
  const [notes, sent] = await Promise.all([
    db().select({ words: things.words, body: things.body, at: things.changedAt }).from(things).where(and(eq(things.owner, person), eq(things.kind, 'note'), eq(things.gone, false), sql`${things.body} ? 'went'`)).orderBy(desc(things.changedAt)).limit(LOOKED_THROUGH),
    db().select({ words: cards.words, to: cards.to, place: cards.place, at: cards.stoodAt }).from(cards).where(and(eq(cards.owner, person), eq(cards.stands, 'sent'))).orderBy(desc(cards.stoodAt)).limit(LOOKED_THROUGH),
  ])
  return [
    ...notes.map(({ words, body, at }) => ({ to: (body as Body<'note'>).to ?? '', words, at })),
    // Its words were made from the rest, so they're no words of theirs.
    ...sent.filter(({ to, place }) => to.length > 0 && place.fixed !== true).map(({ words, to, at }) => ({ to: to.map(({ name }) => name).join(', '), words, at })),
  ].filter(({ words }) => words.trim()).toSorted((a, b) => b.at.getTime() - a.at.getTime()).map(({ to, words }) => ({ to, words }))
}

/** The ones to somebody who's named in `around`. Only when there are none, the newest to others: what was meant for one person isn't shown for an answer to another without a reason. */
export async function sentBefore(person: string, around: string): Promise<Sent[]> {
  const all = await allSent(person), theirs = all.filter(({ to }) => isNamed(to, around)), some: Sent[] = []
  for (const one of theirs.length ? theirs : all) {
    if (some.length === MOST_BEFORE) break
    if (!some.some(({ words }) => words === one.words) && some.filter(({ to }) => to === one.to).length < MOST_TO_ONE) some.push(one)
  }
  return some.map(({ to, words }) => ({ to, words: withoutCard(words).slice(0, MOST_OF_EACH) }))
}
