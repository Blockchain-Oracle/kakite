// Everything a person made: what the server has, with what's still waiting to be sent laid over it.
import { type Card, type ToCards } from '@kakite/core/cards/card'
import { TONE_WITHIN_MS, type ToTone } from '@kakite/core/cards/tone'
import { asFault, Fault } from '@kakite/core/faults'
import { isOpen, type Job } from '@kakite/core/kept/job'
import { laidOver, together, type Kept, type Waiting } from '@kakite/core/kept/kept'
import type { Me, Person } from '@kakite/core/me'
import { MOST_CHANGES_AT_ONCE, type Change, type News, type Thing } from '@kakite/core/kept/thing'
import { queryOptions, skipToken } from '@tanstack/react-query'
import { ask } from '../ask.ts'
import { ME, THINGS } from '../copy.ts'
import type { Engine } from '../engine.ts'
import { isFor, waiting } from './waiting.ts'

const WAITING = ['waiting']
const keyOf = (person: string) => [...THINGS, person]
/** The live line says when there's something new. This is for when that line is down. */
export const LOOK_ANYWAY_MS = 60_000
/** Something is on its way, and they're looking at it. */
export const LOOK_NOW_MS = 1_000
/** A job can go on for minutes, and the live line tells of every step. */
export const LOOK_SOON_MS = 3_000

/** There and back, on a slow line. */
const ON_THE_WAY_MS = 10_000

const asksForSignIn = ({ code }: Fault) => code === 'sign-in-first' || code === 'who-is-this'

/** Whose a change is. Nobody's in particular: a guest's, and that belongs to whoever is at this device. */
export const ownerOf = (me: Person | null | undefined) => (me && !me.guest ? me.id : undefined)

export const stopsForSignIn = (error: unknown) => asksForSignIn(asFault(error))

/** What waits on this device. The question itself: a window asks with this very object, so it still works when that window is closed. */
const waits = { queryKey: WAITING, queryFn: waiting.all, networkMode: 'always' as const, staleTime: Infinity }

export function newThings(engine: Engine) {
  /** An answer of our server that already says how something stands now. */
  const putNews = (person: string, news: Partial<Pick<News, 'cards' | 'jobs' | 'apps' | 'files'>>) =>
    engine.asks.setQueryData<Kept>(keyOf(person), (kept) => together(kept, news))

  async function catchUp(person: string): Promise<Kept> {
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
    return catchUp(person)
  }

  const lookAgain = () => engine.asks.invalidateQueries({ queryKey: THINGS })
  const lookAtWaiting = () => engine.asks.invalidateQueries({ queryKey: WAITING })

  /** Everything of theirs our server has. */
  const theirs = (person: string | undefined) =>
    queryOptions({ queryKey: keyOf(person ?? 'nobody'), queryFn: person ? () => catchUp(person) : skipToken })
  /** One of them as it is now, also when it went somewhere else. */
  const jobsNow = () => {
    const person = engine.asks.getQueryData<Me>(ME)?.person?.id
    return person ? engine.asks.getQueryData<Kept>(keyOf(person))?.jobs : undefined
  }
  const openNow = (): Job[] => Object.values(jobsNow() ?? {}).filter((job) => !job.gone && isOpen(job))
  /** Those that still go on, and those that were over just now. */
  const recentJobs = (within: number): Job[] =>
    Object.values(jobsNow() ?? {}).filter(
      (job) => !job.gone && !job.movedTo && (isOpen(job) || Date.now() - Date.parse(job.stoodAt) < within),
    )
  /** What was said for it, and for those whose words were passed on to it. */
  const partsOf = (id: string): string[] => [
    id,
    ...Object.values(jobsNow() ?? {})
      .filter(({ movedTo }) => movedTo === id)
      .map((job) => job.id),
  ]
  const jobNow = (id: string | undefined): Job | undefined => {
    const all = jobsNow(),
      one = id ? all?.[id] : undefined
    return one?.movedTo ? all?.[one.movedTo] : one?.gone ? undefined : one
  }
  /** The apps they connected. */
  const appsNow = () => {
    const person = engine.asks.getQueryData<Me>(ME)?.person?.id,
      kept = person ? engine.asks.getQueryData<Kept>(keyOf(person)) : undefined
    return Object.values(kept?.apps ?? {}).filter(({ gone }) => !gone)
  }
  /** What Kakite made for them or brought here, as far as this device knows. */
  const filesNow = () => {
    const person = engine.asks.getQueryData<Me>(ME)?.person?.id,
      kept = person ? engine.asks.getQueryData<Kept>(keyOf(person)) : undefined
    return Object.values(kept?.files ?? {}).filter(({ gone }) => !gone)
  }
  const cardsNow = () => {
    const person = engine.asks.getQueryData<Me>(ME)?.person?.id
    return (person && engine.asks.getQueryData<Kept>(keyOf(person))?.cards) || {}
  }
  const cardNow = (id: string) => cardsNow()[id]
  const toCardsOf = (person: string, asked: ToCards) => changesCards(person, '/api/cards', asked)
  /** The same words said warmer or shorter. Somebody writes them, so it takes a little longer. */
  const inOtherWords = (person: string, asked: ToTone) =>
    changesCards(person, '/api/cards/tone', asked, TONE_WITHIN_MS + ON_THE_WAY_MS)
  async function changesCards(person: string, path: string, asked: ToCards | ToTone, within?: number) {
    try {
      const { cards } = await ask<{ cards: Card[] }>(path, {
        method: 'POST',
        as: person,
        body: asked,
        ...(within && { within }),
      })
      putNews(person, { cards })
      return cards
    } catch (error) {
      // It's different on the server. So it's looked at again, and shown the way it is.
      if (['card-changed', 'not-yours'].includes(asFault(error).code)) await lookAgain()
      throw asFault(error)
    }
  }
  /** The same, asked once and not from the screen. */
  async function thingsNow() {
    const person = engine.asks.getQueryData<Me>(ME)?.person?.id
    return laidOver(
      person ? engine.asks.getQueryData<Kept>(keyOf(person)) : undefined,
      (await waiting.all()).filter(isFor(person)),
    )
  }

  /** Names and words they told Kakite to get right, as far as this page knows them. */
  const namesNow = () => {
    const person = engine.asks.getQueryData<Me>(ME)?.person?.id,
      kept = person ? engine.asks.getQueryData<Kept>(keyOf(person)) : undefined
    return Object.values(kept?.things ?? {})
      .filter(({ kind, gone }) => kind === 'word' && !gone)
      .map(({ words }) => words)
  }

  async function sendAll(): Promise<void> {
    const person = (await waiting.all()).some((one) => !one.stuck) ? await engine.me.somebody() : undefined
    if (!person) return
    const next = (await waiting.all())
      .filter((one) => !one.stuck && isFor(person.id)(one))
      .slice(0, person.guest ? 1 : MOST_CHANGES_AT_ONCE)
    if (!next.length) return
    await sendSome(person.id, next)
    if (person.guest) await engine.me.askAgain()
    return sendAll()
  }

  async function sendSome(person: string, some: Waiting[]) {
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
      for (const one of some) await sendSome(person, [one])
    } finally {
      await lookAtWaiting()
    }
  }

  /** Two open tabs take turns, so nothing goes twice. */
  const send = (): Promise<void> =>
    navigator.locks ? navigator.locks.request('kakite-send', () => sendAll()) : sendAll()
  /** Keeps a change on the device first, then sends it, and says who it's kept for. It throws when it isn't on the server yet, and it's still safe here. `owner`: whose it was when it was begun, because somebody else may sit here by now. */
  async function saveOf(change: Change, owner = ownerOf(engine.me.person())) {
    const kept = await waiting.add(change, owner)
    await lookAtWaiting()
    try {
      await send()
      const left = (await waiting.all()).find((one) => one.change.mark === change.mark)
      if (left) throw new Fault(left.stuck ?? 'somebody-else')
      return engine.me.person()
    } catch (error) {
      const fault = asFault(error)
      if (fault.code === 'who-is-this') await engine.me.askAgain()
      throw kept ? fault : new Fault('only-on-this-page', error)
    }
  }

  return {
    putNews,
    lookAgain,
    lookAtWaiting,
    waits,
    theirs,
    openJobs: openNow,
    recentJobs,
    partsOf,
    jobNow,
    appsNow,
    filesNow,
    cardNow,
    cardsNow,
    toCards: toCardsOf,
    inOtherWords,
    now: thingsNow,
    namesNow,
    send,
    save: saveOf,
  }
}
