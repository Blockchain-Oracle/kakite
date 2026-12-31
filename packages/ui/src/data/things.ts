// Everything a person made: what the server has, with what's still waiting to be sent laid over it.
import { asFault, Fault, type FaultCode } from '@kakite/core/faults'
import { isOwn, type App } from '@kakite/core/apps'
import type { MadeFile } from '@kakite/core/files'
import { isGoing, isWaiting, type Card, type ToCards } from '@kakite/core/cards'
import { isOpen, isWorking, type Job, type Step } from '@kakite/core/jobs'
import type { Me, Person } from '@kakite/core/me'
import { MOST_CHANGES_AT_ONCE, type Body, type Change, type Kind, type News, type Thing } from '@kakite/core/things'
import { skipToken, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useReviews, type Choice } from './letter-reviews.ts'
import { usable } from './app-examples.ts'
import { ask } from './ask.ts'
import { ME, THINGS } from '../engine/copy.ts'
import { device } from './this-device.ts'
import { isFor, waiting, type Waiting } from './waiting.ts'
import type { Engine } from '../engine/engine.ts'
import { useEngine } from '../use/provider.tsx'
import { useMe } from '../use/me.ts'

/** What the server has, up to change number `n`. */
type Kept = {
  n: number
  withCorrespondence?: boolean
  things: Record<string, Thing>
  /** A copy from before there were any has none. */ cards?: Record<string, MyCard>
  jobs?: Record<string, Job>
  apps?: Record<string, App>
  files?: Record<string, MadeFile>
}
/** `until`: when it leaves. `since`: when it was let out. Both by this device's own clock, because no two agree. */
export type MyCard = Card & { until?: number; since?: number; doubt?: Choice; corrected?: string }
/** `saw` is every change to it that's on the screen: a change made from here says so. */
export type Mine = Omit<Change, 'gone' | 'mark'> & { waiting: boolean; stuck?: FaultCode }

const WAITING = ['waiting']
const keyOf = (person: string) => [...THINGS, person]
/** The live line says when there's something new. This is for when that line is down. */
const LOOK_ANYWAY_MS = 60_000
/** Something is on its way, and they're looking at it. */
const LOOK_NOW_MS = 1_000
/** A job can go on for minutes, and the live line tells of every step. */
const LOOK_SOON_MS = 3_000

/** The newest of each. An answer that comes late never covers a newer one. */
function together(
  kept: Kept | undefined,
  {
    things = [],
    cards = [],
    jobs = [],
    apps = [],
    files = [],
  }: Partial<Pick<News, 'things' | 'cards' | 'jobs' | 'apps' | 'files'>>,
  n = kept?.n ?? 0,
): Kept {
  const all = { ...kept?.things },
    theirs = { ...kept?.cards },
    asked = { ...kept?.jobs },
    theirApps = { ...kept?.apps },
    made = { ...kept?.files },
    now = Date.now()
  for (const thing of things) if (thing.n >= (all[thing.id]?.n ?? 0)) all[thing.id] = thing
  for (const { leavesIn, sendingFor, ...card } of cards)
    if (card.n >= (theirs[card.id]?.n ?? 0))
      theirs[card.id] = {
        ...card,
        ...(leavesIn !== undefined && { until: now + leavesIn }),
        ...(sendingFor !== undefined && { since: now - sendingFor }),
      }
  for (const job of jobs) if (job.n >= (asked[job.id]?.n ?? 0)) asked[job.id] = job
  for (const app of apps) if (app.n >= (theirApps[app.id]?.n ?? 0)) theirApps[app.id] = app
  for (const file of files) if (file.n >= (made[file.id]?.n ?? 0)) made[file.id] = file
  return {
    n,
    withCorrespondence: kept?.withCorrespondence,
    things: all,
    cards: theirs,
    jobs: asked,
    apps: theirApps,
    files: made,
  }
}
/** An answer of our server that already says how something stands now. */
export const putNews = (
  engine: Engine,
  person: string,
  news: Partial<Pick<News, 'cards' | 'jobs' | 'apps' | 'files'>>,
) => engine.asks.setQueryData<Kept>(keyOf(person), (kept) => together(kept, news))

async function catchUp(engine: Engine, person: string): Promise<Kept> {
  // Re-read legacy receipts once, retaining the offline copy during pagination.
  const cache = engine.asks.getQueryData<Kept>(keyOf(person))
  const after = cache?.withCorrespondence ? cache.n : 0
  const news = await ask<News>(`/api/things?after=${after}`).catch((error) => {
    // Signed out in another tab, or from another device. Finding that out takes their things off this page too.
    if (asFault(error).code === 'who-is-this') void engine.me.askAgain()
    throw error
  })
  if (news.person !== person) {
    void engine.me.askAgain()
    throw new Fault('who-is-this')
  }
  const now = together(engine.asks.getQueryData<Kept>(keyOf(person)), news, news.n)
  now.withCorrespondence = true
  if (!news.more) return now
  engine.asks.setQueryData(keyOf(person), now)
  return catchUp(engine, person)
}

export const lookAgain = (engine: Engine) => engine.asks.invalidateQueries({ queryKey: THINGS })
export const lookAtWaiting = (engine: Engine) => engine.asks.invalidateQueries({ queryKey: WAITING })

export function useWaiting() {
  const person = useMe().data?.person?.id
  const { data } = useQuery({ queryKey: WAITING, queryFn: waiting.all, networkMode: 'always', staleTime: Infinity })
  return useMemo(() => (data ?? []).filter(isFor(person)), [data, person])
}

const asMine = ({ id, mark, kind, words, body, madeAt }: Change | Thing, before: string[] = []) => ({
  id,
  saw: [...before, mark],
  kind,
  words,
  body,
  madeAt,
})

export function useThings() {
  const engine = useEngine()
  const me = useMe()
  const person = me.data?.person?.id
  const kept = useQuery({
    queryKey: keyOf(person ?? 'nobody'),
    queryFn: person ? () => catchUp(engine, person) : skipToken,
    refetchInterval: ({ state }) =>
      Object.values(state.data?.cards ?? {}).some(isGoing)
        ? LOOK_NOW_MS
        : Object.values(state.data?.jobs ?? {}).some(isWorking)
          ? LOOK_SOON_MS
          : LOOK_ANYWAY_MS,
  })
  const waits = useWaiting()
  const reviews = useReviews(person)
  const fresh = !me.error && !kept.error
  const records = useMemo(() => recordsOf(kept.data, waits, reviews, fresh), [kept.data, waits, reviews, fresh])
  return {
    ...records,
    records,
    loading: me.isPending || (Boolean(person) && kept.isPending),
    fault: me.error && !me.data ? asFault(me.error) : kept.error && !kept.data ? asFault(kept.error) : undefined,
    // Hydration can briefly restore an empty guest before the account's
    // first read. Treat that as a snapshot, not an arrival notification.
    checked: Boolean(person && kept.data && !me.isFetching && !kept.isFetching),
    returning: (kept.data?.n ?? 0) > 0,
    stale: (me.isRefetchError || kept.isRefetchError) && Boolean(me.data),
    retry: async () => {
      const received = await me.refetch()
      if (person && received.data?.person?.id === person) await kept.refetch()
    },
  }
}

// A new keystroke is not new history. Keep derived lists and receipt
// indexes stable until the owner, cached records or local amendments change.
function recordsOf(
  snapshot: Kept | undefined,
  waits: Waiting[],
  reviews: ReturnType<typeof useReviews>,
  fresh: boolean,
) {
  const cards = cardsIn(snapshot, fresh).map((card): MyCard => {
    const doubt = reviews(card)
    if (doubt) return { ...card, doubt }
    const original = card.correctionOf && snapshot?.cards?.[card.correctionOf]
    if (!original || !isWaiting(card)) return card
    const before = original.words.split(/\s+/),
      after = card.words.split(/\s+/)
    let start = 0,
      end = 0
    while (start < after.length && before[start] === after[start]) start++
    while (end < after.length - start && before.at(-end - 1) === after.at(-end - 1)) end++
    return { ...card, corrected: after.slice(start, after.length - end).join(' ') }
  })
  const removed = new Map(
    Object.values(snapshot?.cards ?? {})
      .filter((one) => one.forgotten && one.group)
      .map((one) => [one.id, one.group]),
  )
  const jobs = jobsIn(snapshot, cards)
  const index = new Map(jobs.map((job) => [job.id, job]))
  const jobOf = (id: string | undefined) => {
    const is = id && (snapshot?.jobs?.[id]?.movedTo ?? id)
    return is ? index.get(is) : undefined
  }

  const all = laidOver(snapshot, waits),
    remembered = all.filter(isOfMemory)
  return {
    things: all.filter((one) => !isOfMemory(one)),
    remembered,
    cards,
    reviewRecords: snapshot?.cards,
    removed,
    jobs,
    jobOf,
    apps: appsIn(snapshot),
    files: filesIn(snapshot),
  }
}

// A pending approval must point at the exact connected account. Keep
// delivered receipts unchanged even when that connection is later removed.
function cardMark(card: MyCard, kept: Kept | undefined, fresh: boolean): MyCard {
  if (!card.logo || (!isWaiting(card) && !isGoing(card))) return card
  const source = card.correctionOf ? kept?.cards?.[card.correctionOf] : card
  const job = source?.group && kept?.jobs?.[source.group]
  const id = job && !job.gone && job.steps.find((step) => step.card === source.id)?.at
  const app = id && kept?.apps?.[id]
  if (fresh && app && !app.gone && !isOwn(app) && app.app === card.logo && usable(app)) return card
  const { logo: _, ...rest } = card
  return rest
}
const cardsIn = (kept: Kept | undefined, fresh: boolean) =>
  Object.values(kept?.cards ?? {})
    .filter(({ stands, forgotten }) => stands !== 'gone' && !forgotten)
    .map((card) => cardMark(card, kept, fresh))
    .toSorted((a, b) => b.madeAt.localeCompare(a.madeAt) || b.id.localeCompare(a.id))
const OF_CARDS: Partial<Record<MyCard['stands'], Step['stands']>> = {
  counting: 'doing',
  sending: 'doing',
  sent: 'done',
  'not-sent': 'no',
  unsure: 'unsure',
  left: 'unsure',
}
// Project the same card onto the step without shifting the boundary of
// the next question when someone discards an earlier approval.
function withCards(job: Job, cards: Map<string, MyCard>, kept: Kept): Job {
  return {
    ...job,
    steps: job.steps.map((step) => {
      if (!step.card) return step
      const record = kept.cards?.[step.card]
      if (record?.forgotten && record.group === job.id) {
        const { link: _, ...base } = step
        return { ...base, stands: step.stands === 'waits' ? 'done' : step.stands }
      }
      if (step.stands !== 'waits') return step
      if (kept.cards?.[step.card]?.stands === 'gone') return { ...step, stands: 'no', dropped: true }
      const card = cards.get(step.card)
      const { logo: _, ...base } = step
      if (!card) return base
      return {
        ...base,
        stands: OF_CARDS[card.stands] ?? 'waits',
        ...(card.logo && { logo: card.logo }),
        ...(card.link && { link: card.link }),
      }
    }),
  }
}
/** Those they began to connect aren't there yet. */
const appsIn = (kept: Kept | undefined) =>
  Object.values(kept?.apps ?? {})
    .filter(({ gone, stands }) => !gone && stands !== 'coming')
    .toSorted((a, b) => a.name.localeCompare(b.name) || (a.who ?? '').localeCompare(b.who ?? ''))
/** All there are, also the versions before and what they didn't pick. `shownOf` says which of them stand in a list. */
const filesIn = (kept: Kept | undefined) =>
  Object.values(kept?.files ?? {})
    .filter(({ gone }) => !gone)
    .toSorted((a, b) => b.madeAt.localeCompare(a.madeAt) || a.id.localeCompare(b.id))
function jobsIn(kept: Kept | undefined, cards: MyCard[]) {
  if (!kept?.jobs) return []
  const byId = new Map(cards.map((card) => [card.id, card]))
  return Object.values(kept.jobs)
    .filter((job) => !job.gone)
    .map((job) => withCards(job, byId, kept))
    .toSorted((a, b) => b.madeAt.localeCompare(a.madeAt))
}
/** One of them as it is now, also when it went somewhere else. */
const jobsNow = (engine: Engine) => {
  const person = engine.asks.getQueryData<Me>(ME)?.person?.id
  return person ? engine.asks.getQueryData<Kept>(keyOf(person))?.jobs : undefined
}
export const openNow = (engine: Engine): Job[] =>
  Object.values(jobsNow(engine) ?? {}).filter((job) => !job.gone && isOpen(job))
/** What was said for it, and for those whose words were passed on to it. */
export const partsOf = (engine: Engine, id: string): string[] => [
  id,
  ...Object.values(jobsNow(engine) ?? {})
    .filter(({ movedTo }) => movedTo === id)
    .map((job) => job.id),
]
export const jobNow = (engine: Engine, id: string | undefined): Job | undefined => {
  const all = jobsNow(engine),
    one = id ? all?.[id] : undefined
  return one?.movedTo ? all?.[one.movedTo] : one?.gone ? undefined : one
}

/** What they do with a card, and how it stands then. It needs our server: nothing is sent later without them knowing. */
export function useToCards() {
  const engine = useEngine(),
    person = useMe().data?.person?.id
  return async (asked: ToCards) => {
    if (!person) throw new Fault('who-is-this')
    // What's pressed on this computer is only pressed while somebody is at it.
    if (asked.do === 'yes') device().presses?.isHere()
    return toCardsOf(engine, person, asked)
  }
}
export async function toCardsOf(engine: Engine, person: string, asked: ToCards) {
  try {
    const { cards } = await ask<{ cards: Card[] }>('/api/cards', { method: 'POST', as: person, body: asked })
    putNews(engine, person, { cards })
    return cards
  } catch (error) {
    // It's different on the server. So it's looked at again, and shown the way it is.
    if (['card-changed', 'not-yours'].includes(asFault(error).code)) await lookAgain(engine)
    throw asFault(error)
  }
}

const isOfMemory = ({ kind }: Mine) => kind === 'person' || kind === 'fact'
/** Newest first. */
function laidOver(kept: Kept | undefined, waits: Waiting[]) {
  const all = new Map<string, Mine>()
  for (const thing of Object.values(kept?.things ?? {}))
    if (!thing.gone) all.set(thing.id, { ...asMine(thing), waiting: false })
  for (const { change, stuck } of waits) {
    if (change.gone) all.delete(change.id)
    else all.set(change.id, { ...asMine(change, change.saw), waiting: true, ...(stuck && { stuck }) })
  }
  return [...all.values()].toSorted((a, b) => b.madeAt.localeCompare(a.madeAt))
}

export type Of<K extends Kind> = Omit<Mine, 'kind' | 'body'> & { kind: K; body: Body<K> }
export const isKind =
  <K extends Kind>(kind: K) =>
  (thing: Mine): thing is Of<K> =>
    thing.kind === kind
/** What's on the screen, as the change it stands for. The next one made from it says that it saw this. */
export const asChange = ({ id, saw, kind, words, body, madeAt }: Mine): Change => ({
  id,
  saw: saw.slice(0, -1),
  mark: saw.at(-1)!,
  kind,
  words,
  body,
  madeAt,
  gone: false,
})
/** Only one kind of them: the notes, the names, the saved texts. */
export function useKind<K extends Kind>(kind: K) {
  const { things, remembered, ...rest } = useThings()
  return { things: [...things, ...remembered].filter(isKind(kind)), ...rest }
}
/** The same, asked once and not from the screen. */
export async function thingsNow(engine: Engine) {
  const person = engine.asks.getQueryData<Me>(ME)?.person?.id
  return laidOver(
    person ? engine.asks.getQueryData<Kept>(keyOf(person)) : undefined,
    (await waiting.all()).filter(isFor(person)),
  )
}

/** Names and words they told Kakite to get right, as far as this page knows them. */
export const namesNow = (engine: Engine) => {
  const person = engine.asks.getQueryData<Me>(ME)?.person?.id,
    kept = person ? engine.asks.getQueryData<Kept>(keyOf(person)) : undefined
  return Object.values(kept?.things ?? {})
    .filter(({ kind, gone }) => kind === 'word' && !gone)
    .map(({ words }) => words)
}

const asksForSignIn = ({ code }: Fault) => code === 'sign-in-first' || code === 'who-is-this'

async function sendAll(engine: Engine): Promise<void> {
  const person = (await waiting.all()).some((one) => !one.stuck) ? await engine.me.somebody() : undefined
  if (!person) return
  const next = (await waiting.all())
    .filter((one) => !one.stuck && isFor(person.id)(one))
    .slice(0, person.guest ? 1 : MOST_CHANGES_AT_ONCE)
  if (!next.length) return
  await sendSome(engine, person.id, next)
  if (person.guest) await engine.me.askAgain()
  return sendAll(engine)
}

async function sendSome(engine: Engine, person: string, some: Waiting[]) {
  try {
    const saved = await ask<{ person: string; things: Thing[] }>('/api/things', {
      method: 'POST',
      as: person,
      body: { changes: some.map((one) => one.change) },
    })
    engine.asks.setQueryData<Kept>(keyOf(saved.person), (kept) => together(kept, saved))
    await waiting.sent(some.map((one) => one.change.mark))
  } catch (error) {
    const fault = asFault(error)
    // This page was wrong about who's here. Now it knows, and what's theirs goes next.
    if (fault.code === 'somebody-else') return void (await engine.me.askAgain())
    if (fault.again || asksForSignIn(fault)) throw fault
    // The server won't take one of them. Each goes by itself, so the others aren't held up, and that one stays here and says why.
    const [only] = some
    if (some.length === 1 && only) return waiting.stick(only.change.mark, fault.code)
    for (const one of some) await sendSome(engine, person, [one])
  } finally {
    await lookAtWaiting(engine)
  }
}

/** Two open tabs take turns, so nothing goes twice. */
export const send = (engine: Engine): Promise<void> =>
  navigator.locks ? navigator.locks.request('kakite-send', () => sendAll(engine)) : sendAll(engine)

/** Whose a change is. Nobody's in particular: a guest's, and that belongs to whoever is at this device. */
export const ownerOf = (me: Person | null | undefined) => (me && !me.guest ? me.id : undefined)
/** Keeps a change on the device first, then sends it, and says who it's kept for. It throws when it isn't on the server yet, and it's still safe here. `owner`: whose it was when it was begun, because somebody else may sit here by now. */
export async function saveOf(engine: Engine, change: Change, owner = ownerOf(engine.me.person())) {
  const kept = await waiting.add(change, owner)
  await lookAtWaiting(engine)
  try {
    await send(engine)
    const left = (await waiting.all()).find((one) => one.change.mark === change.mark)
    if (left) throw new Fault(left.stuck ?? 'somebody-else')
    return engine.me.person()
  } catch (error) {
    const fault = asFault(error)
    if (fault.code === 'who-is-this') await engine.me.askAgain()
    throw kept ? fault : new Fault('only-on-this-page', error)
  }
}
export function useSave() {
  const engine = useEngine(),
    owner = ownerOf(useMe().data?.person)
  return (change: Change) => saveOf(engine, change, owner)
}

export const stopsForSignIn = (error: unknown) => asksForSignIn(asFault(error))
