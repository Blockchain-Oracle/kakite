// How everything a person made is laid together: what the server has, and what still waits here laid over it. Nothing is asked in here.
import { isOwn, usable, type App } from '../apps/app.ts'
import { isGoing, isWaiting, type Card } from '../cards/card.ts'
import { type FaultCode } from '../faults.ts'
import type { MadeFile } from './file.ts'
import { type Job, type Step } from './job.ts'
import { type Body, type Change, type Kind, type News, type Thing } from './thing.ts'
import type { Choice } from '../signing/disputes.ts'

/** What hasn't reached the server yet. `owner` is who was signed in when it was made: nobody else sees it, and it's never sent as somebody else's. `stuck` is why the server won't take it. */
export type Waiting = { change: Change; owner?: string; stuck?: FaultCode }

/** What the server has, up to change number `n`. */
export type Kept = {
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

/** The newest of each. An answer that comes late never covers a newer one. */
export function together(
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

export const asMine = ({ id, mark, kind, words, body, madeAt }: Change | Thing, before: string[] = []) => ({
  id,
  saw: [...before, mark],
  kind,
  words,
  body,
  madeAt,
})

// A new keystroke is not new history. Keep derived lists and receipt
// indexes stable until the owner, cached records or local amendments change.
export function recordsOf(
  snapshot: Kept | undefined,
  waits: Waiting[],
  doubtOf: (card: Card) => Choice | undefined,
  fresh: boolean,
) {
  const cards = cardsIn(snapshot, fresh).map((card): MyCard => {
    const doubt = doubtOf(card)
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

// A pending approval must point at the exact connected account, or at the
// app in front of them on their own computer. Keep
// delivered receipts unchanged even when that connection is later removed.
function cardMark(card: MyCard, kept: Kept | undefined, fresh: boolean): MyCard {
  if (!card.logo || card.here || (!isWaiting(card) && !isGoing(card))) return card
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

const isOfMemory = ({ kind }: Mine) => kind === 'person' || kind === 'fact'
/** Newest first. */
export function laidOver(kept: Kept | undefined, waits: Waiting[]) {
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
