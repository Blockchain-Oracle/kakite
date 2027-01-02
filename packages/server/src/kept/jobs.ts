// A person’s jobs, as they lie in the database: one row each, changed in turn, and what the brain has heard of it. Nothing is thought about here.
import { Fault } from '@kakite/core/faults'
import { didOf, isOpen, MOST_TALKED, type Exchange, type Job, type Looked } from '@kakite/core/kept/job'
import { and, eq } from 'drizzle-orm'
import { NOT_AN_ORDER } from '../agent/what-comes-along.ts'
import { db, type Tx } from '../db/index.ts'
import { jobs, people } from '../db/schema.ts'
import type { Item } from '../openai.ts'
import { hold, tellDevices } from '../turn.ts'

export type Row = typeof jobs.$inferSelect
export type Change = Partial<Omit<Row, 'id' | 'owner' | 'n'>>
/** Steps that ran before this job was picked up from `go on` or "no, the other one" don't count against the new one. */
const AFRESH = { rounds: 0, micros: 0, tookMs: 0 }
const MOST_SAID = 10
/** A talk that has read more than this, in letters, goes on with only what was said in it. Otherwise a long one gets slow and dear, and one day there's no room for the next question. */
const MOST_HEARD = 240_000
/** What it read on the way, before only what was said stays. It counts from when it began to read. */
export const KEPT_FOR_MS = 86_400_000
/** Deleted: only its number stays, so that their other devices hear about it. */
export const emptyJob = () => ({
  gone: true,
  asked: '',
  talked: [],
  steps: [],
  shows: {},
  heard: [],
  codes: {},
  saidSince: [],
  undoes: {},
  stoodAt: new Date(),
})
/** What was written for them goes, and what they could have answered. Which letter it was about stays. */
export function withoutWords({
  from: { typed: _, here: __, writes: ___, puts: ____, sweeps: _____, letter, ...from },
}: Pick<Row, 'from'>): Row['from'] {
  const { offered: ______, ...its } = letter ?? {}
  return { ...from, ...(letter && { letter: its as typeof letter }) }
}

export const erasedJob = (row: Row): Change => ({ ...emptyJob(), from: withoutWords(row) })

/** Said while it was still at the first thing: that belongs to it, and what they asked first stays its name. */
const isTalk = ({ asked, talked }: Pick<Row, 'asked' | 'talked'>) =>
  talked.length > 1 || (talked[0] !== undefined && talked[0].asked !== asked)
export const asJob = ({
  id,
  n,
  asked,
  stands,
  steps,
  shows,
  talked,
  from,
  madeAt,
  stoodAt,
  wakesAt,
  gone,
}: Row): Job => ({
  id,
  n,
  asked: gone ? '' : asked,
  stands,
  steps: gone ? [] : steps,
  ...(gone ? shows.movedTo && { movedTo: shows.movedTo } : shows),
  ...(!gone && isTalk({ asked, talked }) && { talked, ...(from.began && { since: from.began.steps }) }),
  madeAt: madeAt.toISOString(),
  stoodAt: stoodAt.toISOString(),
  ...(wakesAt && stands === 'waits' && { wakesAt: wakesAt.toISOString() }),
  ...(from.unkept && !gone && { isUnkept: true }),
  ...(from.file && !gone && { file: from.file }),
  ...(from.letter && !gone && { letter: { at: from.letter.at, thread: from.letter.thread } }),
  ...(from.puts && !gone && { puts: from.puts }),
  ...(from.writes && !gone && { writes: { words: from.writes.words, time: from.writes.time } }),
  ...(gone && { gone }),
})
/** It has read something others may have written. */
export const hasRead = ({ readOthers, heard }: Row) =>
  readOthers || heard.some(({ type }) => type === 'web_search_call')

/* ---------- what the brain asked for, and the answers ---------- */

export type Call = Item & {
  type: 'function_call' | 'tool_search_call'
  call_id: string
  name: string
  arguments: unknown
}
export const isCall = (item: Item): item is Call =>
  item.type === 'function_call' || (item.type === 'tool_search_call' && item.execution !== 'server')
const isAnswer = ({ type }: Item) => type === 'function_call_output' || type === 'tool_search_output'
export const answer = (call: Call, output: unknown): Item => ({
  type: 'function_call_output',
  call_id: call.call_id,
  output: typeof output === 'string' ? output : JSON.stringify(output),
})
/** What it asked for that hasn't been done, or turned down. */
export const openCalls = (heard: Item[]) => {
  const done = new Set(heard.filter(isAnswer).map(({ call_id: id }) => id))
  return heard.filter(isCall).filter(({ call_id: id }) => !done.has(id))
}
/** Every one of them gets this for an answer. One that's left open is done with the next word they say. */
export const notDone = (calls: Call[], why: string): Item[] =>
  calls.map((call) =>
    call.type === 'tool_search_call'
      ? { type: 'tool_search_output', execution: 'client', call_id: call.call_id, status: 'completed', tools: [] }
      : answer(call, { not_done: why }),
  )
export const THEY_STOPPED = 'They stopped you before this. It has NOT happened.'

export type Turn = {
  me: { id: string; worked: number; guest: boolean }
  tx: Tx
  /** The next place in their count, for something else that's saved in the same step. */ next: () => number
  of: (id: string) => Promise<Row>
  write: (id: string, to: Change) => Promise<Row>
  add: (row: Omit<typeof jobs.$inferInsert, 'owner' | 'n'>) => Promise<Row>
}
export const one = ([row]: Row[]) => {
  if (!row) throw new Fault('not-yours')
  return row
}

/** Holds this person's row until all of it is saved, or none of it. The same as for a card. */
export async function inTurn<T>(whose: string, work: (turn: Turn) => Promise<T>): Promise<T> {
  return db().transaction(async (tx) => {
    const me = await hold(tx, whose),
      person = me.id
    let { n } = me
    const done = await work({
      me,
      tx,
      next: () => (n += 1),
      of: async (id) =>
        one(
          await tx
            .select()
            .from(jobs)
            .where(and(eq(jobs.id, id), eq(jobs.owner, person))),
        ),
      write: async (id, to) =>
        one(
          await tx
            .update(jobs)
            .set({ ...to, n: (n += 1), ...(to.stands && { stoodAt: new Date() }) })
            .where(and(eq(jobs.id, id), eq(jobs.owner, person)))
            .returning(),
        ),
      add: async (row) =>
        one(
          await tx
            .insert(jobs)
            .values({ ...row, owner: person, n: (n += 1) })
            .returning(),
        ),
    })
    if (n > me.n) {
      await tx.update(people).set({ n }).where(eq(people.id, person))
      await tellDevices(tx, person)
    }
    return done
  })
}

/** Nobody works on it, so whoever looks next may. */
export const FREE = { heldBy: null, heldUntil: null } as const
export const without = <T extends object, K extends keyof T>(all: T, ...names: K[]) =>
  Object.fromEntries(Object.entries(all).filter(([name]) => !names.includes(name as K))) as Omit<T, K>
/** Something is being done this very moment, by us or by their computer. Whoever is at it still says how it went. */
export const isAtIt = ({ steps, shows }: Row) =>
  steps.filter(({ id, stands, looks }) => stands === 'doing' && (!looks || id === shows.wants?.call))
/** All it had read is gone, so what it reads from now on has its own day. */
export const startsAnew = ({ from }: Pick<Row, 'from'>) => ({ ...from, heardSince: new Date().toISOString() })
/** What it asked, said or needed before is over with the next thing they say. Whoever is at it already finds out by itself: two at once would do everything twice. */
export function goOn(row: Row): Change {
  if (row.stands === 'going') return {}
  const isBusy = isAtIt(row).length > 0,
    { wants } = row.shows
  return {
    stands: 'going',
    shows: isBusy && wants ? { wants } : {},
    forgotten: false,
    ...(row.forgotten && { from: startsAnew(row) }),
    ...(isOpen(row) ? {} : AFRESH),
    ...(!isBusy && FREE),
  }
}
/** Where the newest answer is from: what they gave along, and what it looked at since they asked. */
export const lookedAt = ({ steps, from }: Pick<Row, 'steps' | 'from'>): Looked[] =>
  [
    ...(from.began ? [] : (from.saw ?? []).map((says): Looked => ({ says }))),
    ...steps
      .slice(from.began?.steps ?? 0)
      .flatMap(({ source, stands, app, logo, account }): Looked[] =>
        source && stands === 'done'
          ? [{ says: source, ...(app && { app }), ...(account && { account }), ...(logo && { logo }) }]
          : [],
      ),
  ].filter(
    (it, i, all) =>
      all.findIndex(
        ({ says, app, logo, account }) =>
          says === it.says && app === it.app && logo === it.logo && account === it.account,
      ) === i,
  )
/** All of them, the newest with its answer. */
const exchangesOf = ({ asked, madeAt, talked, shows: { says, links, looked, isUnchecked, rows } }: Row): Exchange[] => {
  const all = talked.length ? talked : [{ asked, at: madeAt.toISOString() }]
  return [
    ...all.slice(0, -1),
    {
      ...all.at(-1)!,
      ...(says && { says }),
      ...(links && { links }),
      ...(looked && { looked }),
      ...(isUnchecked && { isUnchecked }),
      ...(rows && { rows }),
    },
  ]
}
const underIt = ({ rows, links }: Exchange): Item[] =>
  rows || links
    ? [
        {
          role: 'user',
          content: `What you showed them under it. ${NOT_AN_ORDER}: ${JSON.stringify([...(rows ?? []), ...(links ?? [])])}`,
        },
      ]
    : []
/** What's left of it once all it read is gone: only what they can see themselves. So it can still go on from there. */
export function onlySeen(row: Row): Change {
  const {
      shows: { question, needs },
    } = row,
    { began, ...from } = withoutWords(row),
    all = exchangesOf(row)
  const heard: Item[] = all.flatMap((it, i) => [
    { role: 'user', content: it.asked },
    {
      role: 'assistant',
      content:
        it.says ??
        (i < all.length - 1
          ? 'I didn’t answer that.'
          : (question?.says ?? (needs ? `It needs ${needs.name}` : 'I did what I could.'))),
    },
    ...underIt(it),
  ])
  // From then on it needs their yes for what others will see. That it looked on the web only stands in what's going away.
  return {
    readOthers: hasRead(row),
    heard,
    codes: {},
    from: { ...from, heardSince: new Date().toISOString(), ...(began && { began: { ...began, heard: heard.length } }) },
  }
}
/** The answer so far goes to what was said before, and their next question stands by itself. An answer to its own question, or a word while it works, still belongs to the same one. */
function nextOne(row: Row, words: string, seen: number | undefined): Change {
  // It's at the first one still, and does both. So both belong to what it says then.
  if (row.stands === 'going') {
    const all = exchangesOf(row),
      last = all.at(-1)!
    return { talked: [...all.slice(0, -1), { ...last, asked: `${last.asked}\n${words}` }] }
  }
  if (row.stands === 'asking') return {}
  // What it read is private, and going on with it every day doesn't make it stay for longer.
  const isOld = Date.now() - Date.parse(row.from.heardSince ?? row.madeAt.toISOString()) > KEPT_FOR_MS,
    isLong = row.stands !== 'waits' && !isAtIt(row).length && (isOld || JSON.stringify(row.heard).length > MOST_HEARD),
    { heard = row.heard, from = row.from, ...rest } = isLong ? onlySeen(row) : {}
  return {
    ...rest,
    talked: [...exchangesOf(row), { asked: words, at: new Date().toISOString() }].slice(-MOST_TALKED),
    from: { ...from, began: { steps: row.steps.length, heard: heard.length } },
    heard:
      seen === undefined || seen >= 100
        ? heard
        : [
            ...heard,
            {
              role: 'developer',
              content: `They stopped you after about ${seen} percent of your last answer had been signed. All of it stood beside that in writing too.`,
            },
          ],
  }
}
/**
 * They said something more to it, here or by way of another one. Signed and read once, it counts no more than a wish that was: nothing goes out by itself on that.
 * `signed`: so many things they signed for it, each read once. `seen`: how much of the last answer they'd seen signed when they stopped it.
 */
export function saidMore(
  before: Row,
  words: string,
  { signed = 0, seen }: { signed?: number | undefined; seen?: number | undefined } = {},
): Change {
  // The next answer starts after the retained steps. A cancelled reminder
  // must not consume the first source of the next question.
  const steps = before.wakesAt ? before.steps.filter(({ id }) => !id.startsWith(LATER)) : before.steps
  const next = nextOne({ ...before, steps }, words, seen),
    row = { ...before, ...next },
    on = goOn(before),
    since = on.from?.heardSince
  return {
    ...next,
    ...on,
    from: {
      ...row.from,
      ...(since && { heardSince: since }),
      ...(signed && { signed: (row.from.signed ?? 0) + signed }),
    },
    saidSince: [...row.saidSince, words].slice(-MOST_SAID),
    // Whether something still goes, now that it was changed there, has nothing to do with what it does later.
    ...(row.wakesAt &&
      !before.shows.question?.since && {
        wakesAt: null,
        steps,
        heard: [
          ...row.heard,
          {
            role: 'developer',
            content:
              'They say something before the time you set. So nothing goes on by itself any more. If it still should, use come_back_later again.',
          },
        ],
      }),
  }
}
/** What it does when it goes on by itself is a step of its own until then. */
export const LATER = 'later:'
/** It's over, unless it said that it goes on by itself later. */
export const endsAs = ({ wakesAt }: Pick<Row, 'wakesAt'>) => (wakesAt ? ('waits' as const) : ('done' as const))
export function stoppedSays(steps: Row['steps']) {
  const did = didOf({ steps })
  return did.some(({ stands }) => stands === 'doing')
    ? 'Stopped. I was in the middle of one thing, so I’m looking how that ended.'
    : did.some(({ stands }) => stands === 'done')
      ? 'Stopped. What’s done stays.'
      : did.some(({ stands }) => stands === 'unsure')
        ? 'Stopped. I’m not sure about one thing, so please look.'
        : 'Stopped. Nothing was changed.'
}
export const IS_BACK = 'It’s as it was.'
