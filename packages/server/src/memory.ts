// What Kakite remembers about somebody, on the server: what a letter that really went teaches it, what goes along with a request, and what they made it forget.
// It's kept like their notes, one row for each line, so every device has it and can take it back. Only two things ever put a line there: what they say themselves, and something that worked.
import { createHmac, hkdfSync, type BinaryLike } from 'node:crypto'
import type { Reader } from '@kakite/core/cards'
import { addressOf, alongWith, bareCalled, calledAs, isFact, isLasting, isNamed, isPerson, isSamePerson, isSecret, kinAsked, lineOf, newFact, SHORT_KEEPS, whereIn, type Along, type Person } from '@kakite/core/memory'
import { bareName, MOST_NAME, MOST_PLACES, type Body, type Change, type Kind, type Place } from '@kakite/core/things'
import { USUAL_WAYS } from '@kakite/core/ways'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db, type Tx } from './db/index.ts'
import { cards, jobs, people, things, unlearned } from './db/schema.ts'
import { env } from './env.ts'

type Card = typeof cards.$inferSelect
type Were = { kind: string; words: string; body: Record<string, unknown>; gone: boolean }

/** So many are looked at for one request. The newest, when there are more. */
const MOST_LINES = 2_000
const remembered = ['person', 'fact'] as const
export const isRemembered = (kind: string) => (remembered as readonly string[]).includes(kind)
/** Every line there is, the newest first, as the change it stands for. */
export async function linesOf(tx: Pick<Tx, 'select'>, owner: string): Promise<Change[]> {
  const all = await tx.select().from(things).where(and(eq(things.owner, owner), eq(things.gone, false), inArray(things.kind, [...remembered]))).orderBy(desc(things.changedAt)).limit(MOST_LINES)
  return all.map(({ id, kind, words, body, marks, madeAt }) => ({ id, kind: kind as Kind, words, body, mark: marks.at(-1) ?? id, saw: marks.slice(0, -1), madeAt: madeAt.toISOString(), gone: false }))
}

/* ---------- what they made it forget ---------- */

const secret = () => hkdfSync('sha256', env.keySecret, '', 'what was forgotten', 32) as unknown as BinaryLike
const markOf = (...parts: string[]) => createHmac('sha256', secret() as Buffer).update(parts.map(bareName).join('\n')).digest('base64url')
/** Where somebody is, wherever it was learned: the address, or what the chat is called in that app. */
const ofPlace = ({ app, address, called = '' }: Pick<Place, 'app' | 'address' | 'called'>) => (address ? markOf('at', address) : markOf('in', app, called))
const marksOf = ({ kind, words, body }: Pick<Were, 'kind' | 'words' | 'body'>) => (kind === 'person' ? [...((body as Body<'person'>).at ?? []), ...((body as Body<'person'>).was?.at ?? [])].map(ofPlace) : [markOf('line', words)])
async function areForgotten(tx: Tx, owner: string, marks: string[]) {
  return new Set(marks.length ? (await tx.select({ mark: unlearned.mark }).from(unlearned).where(and(eq(unlearned.owner, owner), inArray(unlearned.mark, marks)))).map(({ mark }) => mark) : [])
}

/** Asked before a line is saved, whichever door it comes in by. `was`: how it stood. Says if it may stay, and writes down what they took away. */
export async function mayStay(tx: Tx, owner: string, was: Were | undefined, now: Pick<Change, 'kind' | 'words' | 'body' | 'gone'>): Promise<boolean> {
  const had = was && !was.gone ? marksOf(was) : [], has = now.gone ? [] : marksOf(now)
  const { from, name = '' } = now.body as Partial<Body<'person'>>
  if (!now.gone && isSecret([now.words, name, from?.said ?? ''].join('\n'))) return false
  // They asked for the same thing three times, and took the line about it away before. Only they bring that back.
  if (!now.gone && from?.by === 'often' && !was && (await areForgotten(tx, owner, has)).size) return false
  const lost = had.filter((mark) => !has.includes(mark))
  if (lost.length) await tx.insert(unlearned).values([...new Set(lost)].map((mark) => ({ owner, mark }))).onConflictDoNothing()
  if (has.length) await tx.delete(unlearned).where(and(eq(unlearned.owner, owner), inArray(unlearned.mark, has)))
  return true
}

/** Two accounts become one: what was forgotten in either stays forgotten. */
export const bringForgotten = async (tx: Tx, from: string, to: string) => {
  await tx.execute(sql`insert into ${unlearned} (owner, mark, at) select ${to}::uuid, mark, at from ${unlearned} where owner = ${from}::uuid on conflict do nothing`)
}

/* ---------- learned when it went ---------- */

const sameAddress = (a: string | undefined, b: string | undefined) => a !== undefined && b !== undefined && a.trim().toLowerCase() === b.trim().toLowerCase()
const isAt = (one: Pick<Place, 'app' | 'address' | 'called'>, { app, address, called }: Pick<Place, 'app' | 'address' | 'called'>) => (address || one.address ? sameAddress(one.address, address) : one.app === app && bareName(one.called ?? '') === bareName(called ?? ''))
const nameOf = ({ name, address }: Reader) => (sameAddress(name, address) || name.includes('@') ? undefined : name.slice(0, MOST_NAME))
/** By their own name, as everybody calls them: "Kemi" for Kemi Bello. */
const isOwnName = (called: string, name: string | undefined) => name !== undefined && isNamed({ words: name, body: { from: { at: '', by: 'sent' } } }, called)

/** Which word of theirs this one was meant by. What the brain says it was only counts when they really used it. */
function wordFor({ way, place, to }: Card, i: number, said: string): string | undefined {
  const { called, asked } = place as { called?: { called: string; i: number }[]; asked?: unknown[] }, isUsed = (word: string) => ` ${bareName(said)} `.includes(` ${bareName(word)} `)
  const its = way === 'here' ? (asked?.length === 1 ? String(asked[0]) : undefined) : called?.find((one) => one.i === i)?.called
  if (its && isUsed(its)) return isLasting(its, said) ? its : undefined
  return to.length === 1 ? kinAsked(said) : undefined
}

const mayLearn = async (tx: Tx, owner: string, from: (typeof jobs.$inferSelect)['from'] | undefined) => {
  const [me] = await tx.select({ ways: people.ways }).from(people).where(eq(people.id, owner))
  return ({ ...USUAL_WAYS, ...me?.ways }).remembers && !from?.unkept
}
/** So much of what they asked says which kind of thing it was. */
const MOST_OF_ASKED = 80
/** There were two lists, they were asked which one, and it worked. The next time nobody asks. Their own list, so it only stands with what's remembered. */
export async function learnWhere(tx: Tx, owner: string, next: () => number, { job, place, app }: { job: Pick<typeof jobs.$inferSelect, 'id' | 'asked' | 'from'>; place: string; app: string }) {
  if (!(await mayLearn(tx, owner, job.from)) || isSecret(job.asked)) return
  const asked = job.asked.replaceAll(/\s+/g, ' ').trim(), short = asked.length > MOST_OF_ASKED ? `${asked.slice(0, MOST_OF_ASKED).trimEnd()}…` : asked.replace(/[.!]+$/, ''), words = `“${short}” goes to “${place}”, in ${app}.`
  if ((await areForgotten(tx, owner, [markOf('line', words)])).size || (await linesOf(tx, owner)).some((one) => bareName(one.words) === bareName(words))) return
  const { id, mark, body } = newFact(words, { from: { at: new Date().toISOString(), by: job.from.signed ? 'signed' : 'typed', job: job.id } })
  await tx.insert(things).values({ id, owner, kind: 'fact', words, body, n: next(), madeAt: new Date(), marks: [mark] })
}

/** How often something went to this one before. The one that's just gone is in it. */
async function timesTo(tx: Tx, owner: string, reader: Reader, app: string | null) {
  const { name } = reader, address = addressOf(reader), its = address ? sql`exists (select 1 from jsonb_array_elements(${cards.to}) one where lower(coalesce(one ->> 'address', one ->> 'name')) = ${address.toLowerCase()})` : and(sql`${cards.app} is not distinct from ${app}`, sql`exists (select 1 from jsonb_array_elements(${cards.to}) one where one ->> 'name' = ${name} and not one ? 'address')`)
  return tx.$count(cards, and(eq(cards.owner, owner), eq(cards.stands, 'sent'), its))
}
/** Once can be a chance: a shop, a stranger. Somebody they only ever call by name is learned the second time. */
const BY_NAME_AFTER = 2

/** Something really went to somebody. A word of their own for them is learned at once: "Dad". `next`: the next place in their count, in the same step. */
export async function learnFrom(tx: Tx, owner: string, card: Card, next: () => number): Promise<void> {
  if (!card.to.length || !card.app) return
  const [job] = card.group ? await tx.select({ id: jobs.id, asked: jobs.asked, talked: jobs.talked, from: jobs.from }).from(jobs).where(eq(jobs.id, card.group)) : []
  if (!(await mayLearn(tx, owner, job?.from))) return
  const said = job ? [...new Set([job.asked, ...job.talked.map(({ asked }) => asked)])].join('\n') : '', at = new Date().toISOString()
  const everybody = (await linesOf(tx, owner)).filter(isPerson)
  for (const [i, reader] of card.to.entries()) {
    const word = wordFor(card, i, said), name = nameOf(reader), isTheirWord = word !== undefined && !isOwnName(word, name)
    const place: Place = { app: card.app, ...(typeof card.place.logo === 'string' && { key: card.place.logo }), ...(card.account && { account: card.account.slice(0, MOST_NAME) }), ...(addressOf(reader) ? { address: addressOf(reader)! } : { called: reader.name.slice(0, MOST_NAME) }), times: 1, last: at }
    // Their own word first. Then whoever is at that very address, whatever they were called by now.
    const known = (isTheirWord ? everybody.find((one) => bareCalled(one.words) === bareCalled(word)) : undefined) ?? everybody.find(({ body }) => body.at?.some((one) => isAt(one, place)))
    const from: Body<'person'>['from'] = { at, by: 'sent', card: card.id, ...(job && { job: job.id }) }
    if (!known) {
      if (!name && !isTheirWord) continue
      if (!isTheirWord && (name!.startsWith('#') || (await timesTo(tx, owner, reader, card.app)) < BY_NAME_AFTER)) continue
      if ((await areForgotten(tx, owner, [ofPlace(place)])).size) continue
      const words = isTheirWord ? calledAs(word).slice(0, MOST_NAME) : name!, body: Body<'person'> = { ...(isTheirWord && name && bareName(name) !== bareCalled(words) && { name }), at: [place], from }, id = newId()
      await tx.insert(things).values({ id, owner, kind: 'person', words, body, n: next(), madeAt: new Date(at), marks: [newId()] })
      everybody.push({ id, kind: 'person', words, body, mark: id, saw: [], madeAt: at, gone: false })
      continue
    }
    const { was: _, ...body } = known.body, there = body.at ?? [], had = there.find((one) => isAt(one, place))
    /** Known by their name until now, and this time they said "my boss". */
    const isRenamed = isTheirWord && bareCalled(known.words) !== bareCalled(word) && !body.name && isOwnName(known.words, name ?? known.words) && !everybody.some((one) => bareCalled(one.words) === bareCalled(word))
    if (!had && (await areForgotten(tx, owner, [ofPlace(place)])).size) continue
    /** The one who has that place now: there's a new boss, and she has the old one's app. */
    const isAnother = !had && name !== undefined && body.name !== undefined && bareName(name) !== bareName(body.name) && there.some(({ app }) => app === place.app)
    const now: Body<'person'> = {
      ...body, ...(isAnother && { name }), ...(isRenamed && { name: known.words }), ...(!body.name && !isRenamed && name && isTheirWord && bareName(name) !== bareCalled(known.words) && { name }),
      at: [had ? { ...had, ...place, times: had.times + 1 } : place, ...(isAnother ? [] : there.filter((one) => one !== had))].slice(0, MOST_PLACES),
      // A line stands on the screen when this is new. Written to once more, there's nothing to say.
      ...((!had || isRenamed) && { from, was: { words: known.words, ...(body.name && { name: body.name }), ...(there.length && { at: there }) } }),
    }
    const words = isRenamed ? calledAs(word).slice(0, MOST_NAME) : known.words, isNews = !had || isRenamed
    // Only counted once more, it keeps its mark: what they change on a device at this moment is still about the same one.
    await tx.update(things).set({ words, body: now, n: next(), changedAt: new Date(), ...(isNews && { marks: sql`array_append(${things.marks}, ${newId()}::uuid)` }) }).where(and(eq(things.id, known.id), eq(things.owner, owner)))
    Object.assign(known, { words, body: now })
  }
}

/* ---------- what goes along with a request ---------- */

export type Remembers = Along & { /** Everybody they closed, and didn't name now. */ closed: Person[]; all: Change[] }
export async function rememberedFor(owner: string, said: string): Promise<Remembers> {
  const all = await linesOf(db(), owner)
  return { ...alongWith(all, said), closed: all.filter(isPerson).filter((one) => one.body.quiet && !isNamed(one, said)), all }
}
/** An address they gave by writing there before. It was never made up, and it's nobody else's word. */
export const addressesIn = ({ people: them }: Pick<Along, 'people'>) => them.filter(({ isNearly }) => !isNearly).flatMap(({ body }) => (body.at ?? []).flatMap(({ address }) => address ?? []))

const HOW_SOUND = { warm: 'warmly', plain: 'plainly', formal: 'formally' } as const
const told = ({ words, body: { name, at = [], how }, isNearly }: Along['people'][number]) => `- ${isNearly ? 'Perhaps misread, so ask before you take it: ' : ''}"${words}"${name ? ` is ${name}` : ''}${at.length ? `: ${at.map(whereIn).join('; ')}` : ''}${how ? `. They write ${HOW_SOUND[how]} to them` : ''}`
/** The same for whoever thinks. Never tried with the real one yet: OpenAI's balance is empty since 29 December. */
export function toldAlong({ people: them, how, facts }: Along): string {
  if (!them.length && !how.length && !facts.length) return ''
  return [
    'What you remember. They gave you each of these themselves. What they say now, and what is in front of them, goes before it. Use it without a word about it. Never put one of these into words that somebody else will read, unless they say it for this.',
    them.length ? `Their people. The first place is the one they use now:\n${them.map(told).join('\n')}` : '',
    how.length ? `How they like it. ${SHORT_KEEPS}\n${how.map(({ words }) => `- ${words}`).join('\n')}` : '',
    facts.length ? `About them:\n${facts.map(({ words }) => `- ${words}`).join('\n')}` : '',
  ].filter(Boolean).join('\n')
}

/** Who they meant the last time, for a window on their computer that knows other names: "Dad" is "Papa" there. */
export async function meantIn(owner: string, app: string, find: string[]) {
  if (!find.length) return []
  const everybody = (await linesOf(db(), owner)).filter(isPerson)
  return find.flatMap((name) => {
    const [one, other] = everybody.filter((person) => isSamePerson(name, person)), called = one?.body.at?.find((place) => place.app === app)?.called
    return !other && called && bareName(called) !== bareName(name) ? [{ name, was: called }] : []
  })
}

/** Lines to find again by some words: what they ask about when they ask what's known. */
export const linesWith = ({ all, closed }: Pick<Remembers, 'all' | 'closed'>, looking: string) => {
  const words = bareName(looking).split(' ').filter((one) => one.length > 2), open = all.filter((one) => !closed.some((they) => they.id === one.id || (isFact(one) && isNamed(they, `${one.words} ${one.body.about ?? ''}`))))
  return open.filter((one) => !words.length || words.some((word) => bareName(`${lineOf(one)} ${isPerson(one) ? (one.body.at ?? []).map(({ address = '', called = '' }) => `${address} ${called}`).join(' ') : ''}`).includes(word)))
}
