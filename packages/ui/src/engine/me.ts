// Who's here, and coming in and going out. Everybody's things hang on this, so it's asked in one place, however many windows are open.
import { asFault, Fault } from '@kakite/core/faults'
import type { Pass } from '@kakite/core/hand-over'
import type { InOther, Me, MeNow, Person } from '@kakite/core/me'
import { newStore } from '@kakite/core/store'
import { USUAL_WAYS, type SomeWays } from '@kakite/core/ways'
import { ask, needsInternet } from '../data/ask.ts'
import { forget, tellTabs } from '../data/device.ts'
import { filmsHere, heldFilms } from '../data/films.ts'
import { theLast } from '../data/last.ts'
import { heldReviews } from '../data/letter-reviews.ts'
import { forgetOften } from '../data/often.ts'
import { forgetComputer } from '../data/phone.ts'
import { forgetCamera } from '../data/signing.ts'
import { drafts } from '../data/talk-drafts.ts'
import { device } from '../data/this-device.ts'
import { isFor, isOnly, passedOn, waiting, type Held } from '../data/waiting.ts'
import { heldWishes } from '../data/wishes.ts'
import { COPY, ME, THINGS } from './copy.ts'
import type { Engine } from './engine.ts'

export function newMe(engine: Engine) {
  const { asks } = engine
  /** Goes up each time somebody leaves this device and takes their things along. */
  const left = newStore(0)
  /** An answer that comes after they've gone isn't for whoever is here now. */
  const whileHere = () => {
    const then = left.now()
    return () => then === left.now()
  }

  /** Whoever is here right now, asked once and not from the screen. */
  const person = () => asks.getQueryData<Me>(ME)?.person ?? undefined
  /** For what doesn't change on the screen when they do. */
  const ways = () => person()?.ways ?? USUAL_WAYS
  /** What they're called when somebody talks about them: only the first name. */
  const name = () => person()?.name.trim().split(' ')[0] || undefined

  /** Everything that lies on this device and nowhere else. A new kind of it belongs here, or it stays behind when they leave. */
  const held: Held[] = [waiting, drafts, heldWishes(engine), heldFilms(engine), heldReviews(engine)]
  const waitFor = async () => [
    ...new Set((await Promise.all(held.map((its) => its.owners()))).flat().filter((one) => one !== undefined)),
  ]
  /** How many things would be gone for good if they signed out now. */
  async function onlyHere() {
    const its = isFor(person()?.id)
    return (
      (await heldReviews(engine).owners()).filter((owner) => its({ owner })).length +
      (await waiting.all()).filter(its).length +
      (await filmsHere()).filter(its).length +
      Object.values(await drafts.all()).filter((one) => !one.isSaved && its(one)).length
    )
  }

  /** Whoever comes next says yes to the camera for themselves. */
  function takesLeave() {
    void device()
      .stopWriting?.()
      .catch(() => {})
    left.set(left.now() + 1)
    theLast.forget()
    forgetOften()
    forgetCamera()
    forgetComputer()
  }
  async function forgetOf(whose: string | undefined) {
    takesLeave()
    // Straight away: the copy is written a moment late, and the page may be closed before that.
    await forget(COPY)
    // Somebody else's still waits for them.
    for (const its of held) await its.forget(isFor(whose))
  }

  /**
   * Asks who's here. If it's somebody else than before, what was theirs leaves this page, and the other open tabs hear of it.
   * What wasn't sent yet still waits on this device for them, unless they deleted everything, from wherever.
   */
  async function look() {
    const before = asks.getQueryData<Me>(ME),
      was = before?.person?.id
    const {
        deleted,
        over = [],
        before: numbers = [],
        ...now
      } = await ask<MeNow>('/api/me', { ...(was && { as: was }), waits: await waitFor() }),
      here = now.person?.id
    // They were a guest before, or another account of theirs is in this one now. It's the same person, so what still waits here under that number is this one's.
    if (here && numbers.length) {
      for (const one of numbers) passedOn(one, here)
      for (const one of await waitFor()) if (numbers.includes(one)) for (const its of held) await its.passOn(one, here)
    }
    // Signed out here long ago, and since then they've deleted everything.
    for (const one of over) if (one !== was) for (const its of held) await its.forget(isOnly(one))
    if (before && was !== here) {
      if (was) asks.removeQueries({ predicate: ({ queryKey }) => queryKey.includes(was) })
      if (deleted) await forgetOf(was)
      // Signed out somewhere else. A guest who signs in is still the same person, and takes everything along. So is somebody whose two accounts are one now.
      else if (was && !numbers.includes(was)) takesLeave()
      tellTabs('person')
    }
    return now
  }
  /** The question itself. A window asks it with this very function, so an answer still comes when that window is closed by then. */
  const who = { queryKey: ME, queryFn: look }
  const askAgain = (): Promise<Me> => asks.fetchQuery({ ...who, staleTime: 0 })

  let coming: Promise<Person | null> | undefined
  /** Somebody to keep things for. A guest is only made now, when there's really something to keep, and only once, however many parts ask at the same time. */
  const somebody = async (): Promise<Person | null> =>
    person() ??
    (coming ??= inTurn(newGuest).finally(() => {
      coming = undefined
    }))
  async function newGuest() {
    needsInternet()
    // Asked first, because an old sign-in that has run out would sign the new guest out again.
    const found = (await askAgain()).person
    if (found) return found
    await ask('/api/auth/sign-in/anonymous', { method: 'POST', body: {} })
    // Somebody may have been asking already. That answer is from before.
    await asks.cancelQueries({ queryKey: ME })
    return (await askAgain()).person
  }

  /** Changed with no internet. It stays on this page and goes when it's back, all of it at once. */
  let later: { person: string; change: SomeWays } | undefined
  /** It changes on the screen at once. If it can't be kept, it goes back and says so. */
  async function setWays(change: SomeWays) {
    const its = await somebody()
    if (!its) throw new Fault('who-is-this')
    const put = (to: SomeWays) =>
      asks.setQueryData<Me>(
        ME,
        (me) =>
          me &&
          (me.person?.id === its.id ? { ...me, person: { ...me.person, ways: { ...me.person.ways, ...to } } } : me),
      )
    put(change)
    try {
      await ask('/api/me/ways', { method: 'PUT', as: its.id, body: change })
    } catch (error) {
      if (asFault(error).code === 'no-internet') {
        if (!later) addEventListener('online', () => void sendLater(), { once: true })
        later = { person: its.id, change: { ...(later?.person === its.id && later.change), ...change } }
      } else {
        put(Object.fromEntries(Object.entries(its.ways).filter(([one]) => one in change)))
        // It may have got there, and only the answer was lost.
        void askAgain().catch(() => {})
      }
      throw error
    }
  }
  async function sendLater() {
    const its = later
    later = undefined
    if (!its || person()?.id !== its.person) return
    await setWays(its.change)
      .then(askAgain)
      .catch(() => {})
  }

  /** Out of this device, for whoever was here. */
  async function forgetHere() {
    const was = person()?.id
    asks.removeQueries({ queryKey: THINGS })
    await forgetOf(was)
    await askAgain()
  }
  /** Out of this device, for good. */
  async function deleteEverything(whose: string, guestOnly = false) {
    await device().stopWriting?.()
    await ask(guestOnly ? '/api/me?guest=1' : '/api/me', { method: 'DELETE', as: whose })
    await forgetHere()
  }
  /** Out of this device, and everything of theirs with it. */
  async function signOut() {
    await device().stopWriting?.()
    const was = person()?.id
    if ((await askAgain()).person?.id !== was) throw new Fault('somebody-else')
    await ask('/api/auth/sign-out', { method: 'POST', body: {} })
    await forgetHere()
  }

  return {
    left,
    /** Hear of it. What comes back stops it. */
    whenLeft: left.hear,
    whileHere,
    person,
    ways,
    name,
    who,
    askAgain,
    somebody,
    onlyHere,
    setWays,
    forgetHere,
    deleteEverything,
    signOut,
  }
}

/** Two open pages take turns. The second one finds the guest that the first one made. */
const inTurn = <T>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('kakite-guest', work) as Promise<T>) : work()

/* ---------- coming in ---------- */

export const sendCode = (email: string) =>
  ask('/api/auth/email-otp/send-verification-otp', { method: 'POST', body: { email, type: 'sign-in' } })
export const signInWithCode = (email: string, otp: string) =>
  ask('/api/auth/sign-in/email-otp', { method: 'POST', body: { email, otp } })
/** Another account of theirs: what's in it, and then, when they press it, all of that in this one. */
export const inOther = (person: string, email: string, code: string) =>
  ask<InOther>('/api/me/other', { method: 'POST', as: person, body: { email, code } })
export const joinOther = (person: string, email: string, code: string) =>
  ask<InOther>('/api/me/other', { method: 'POST', as: person, body: { email, code, join: true } })

/** What they came back with from their browser. */
export const signInWithPass = (pass: Pass) => ask('/api/auth/sign-in/app', { method: 'POST', body: pass })

/** Google and Apple happen on their own page, and come back here. */
export async function signInWith(provider: 'google' | 'apple') {
  const back = location.pathname + location.search
  const { url } = await ask<{ url: string }>('/api/auth/sign-in/social', {
    method: 'POST',
    body: { provider, callbackURL: back, errorCallbackURL: back },
  })
  location.assign(url)
}
