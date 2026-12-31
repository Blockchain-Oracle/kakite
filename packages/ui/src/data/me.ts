// Who's here, and coming in and going out.
import { asFault, Fault } from '@kakite/core/faults'
import type { Pass } from '@kakite/core/hand-over'
import type { InOther, Me, MeNow, Person } from '@kakite/core/me'
import { USUAL_WAYS, type SomeWays } from '@kakite/core/ways'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ask, needsInternet } from './ask.ts'
import { COPY, forget, tellTabs } from './device.ts'
import { filmsHere, heldFilms } from './films.ts'
import { theLast } from './last.ts'
import { forgetOften } from './often.ts'
import { forgetComputer } from './phone.ts'
import { forgetCamera } from './signing.ts'
import { drafts } from './talk-drafts.ts'
import { isFor, isOnly, passedOn, waiting, type Held } from './waiting.ts'
import { heldReviews } from './letter-reviews.ts'
import { device } from './this-device.ts'
import { heldWishes } from './wishes.ts'

/** Goes up each time somebody leaves this device and takes their things along. */
let left = 0
const seers = new Set<() => void>()
const gone = () => {
  left += 1
  for (const seen of seers) seen()
}
/** An answer that comes after they've gone isn't for whoever is here now. */
export const whileHere = () => {
  const then = left
  return () => then === left
}
/** Hear of it. What comes back stops it. */
export const whenLeft = (seen: () => void) => {
  seers.add(seen)
  return () => {
    seers.delete(seen)
  }
}
/** For what's still on the screen about them. */
export const useLeft = () =>
  useSyncExternalStore(
    whenLeft,
    () => left,
    () => 0,
  )

export const ME = ['me']
export const THINGS = ['things']

/** Everything that lies on this device and nowhere else. A new kind of it belongs here, or it stays behind when they leave. */
const held = (client: QueryClient): Held[] => [
  waiting,
  drafts,
  heldWishes(client),
  heldFilms(client),
  heldReviews(client),
]
const waitFor = async (client: QueryClient) => [
  ...new Set((await Promise.all(held(client).map((its) => its.owners()))).flat().filter((one) => one !== undefined)),
]
/** What would be gone for good if they signed out now. */
export async function onlyHere(client: QueryClient) {
  const its = isFor(personNow(client)?.id)
  return (
    (await heldReviews(client).owners()).filter((owner) => its({ owner })).length +
    (await waiting.all()).filter(its).length +
    (await filmsHere()).filter(its).length +
    Object.values(await drafts.all()).filter((one) => !one.isSaved && its(one)).length
  )
}

/**
 * Asks who's here. If it's somebody else than before, what was theirs leaves this page, and the other open tabs hear of it.
 * What wasn't sent yet still waits on this device for them, unless they deleted everything, from wherever.
 */
async function askMe(client: QueryClient) {
  const before = client.getQueryData<Me>(ME),
    was = before?.person?.id
  const {
      deleted,
      over = [],
      before: numbers = [],
      ...now
    } = await ask<MeNow>('/api/me', { ...(was && { as: was }), waits: await waitFor(client) }),
    here = now.person?.id
  // They were a guest before, or another account of theirs is in this one now. It's the same person, so what still waits here under that number is this one's.
  if (here && numbers.length) {
    for (const one of numbers) passedOn(one, here)
    for (const one of await waitFor(client))
      if (numbers.includes(one)) for (const its of held(client)) await its.passOn(one, here)
  }
  // Signed out here long ago, and since then they've deleted everything.
  for (const one of over) if (one !== was) for (const its of held(client)) await its.forget(isOnly(one))
  if (before && was !== here) {
    if (was) client.removeQueries({ predicate: ({ queryKey }) => queryKey.includes(was) })
    if (deleted) await forgetOf(client, was)
    // Signed out somewhere else. A guest who signs in is still the same person, and takes everything along. So is somebody whose two accounts are one now.
    else if (was && !numbers.includes(was)) takesLeave()
    tellTabs('person')
  }
  return now
}

const who = (client: QueryClient) => ({ queryKey: ME, queryFn: () => askMe(client) })
export const useMe = () => useQuery(who(useQueryClient()))
export const askAgain = (client: QueryClient) => client.fetchQuery({ ...who(client), staleTime: 0 })

let coming: Promise<Person | null> | undefined
/** Somebody to keep things for. A guest is only made now, when there's really something to keep, and only once, however many parts ask at the same time. */
export async function somebody(client: QueryClient) {
  return (
    client.getQueryData<Me>(ME)?.person ??
    (coming ??= inTurn(() => newGuest(client)).finally(() => {
      coming = undefined
    }))
  )
}
/** Two open pages take turns. The second one finds the guest that the first one made. */
const inTurn = <T>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('kakite-guest', work) as Promise<T>) : work()
async function newGuest(client: QueryClient) {
  needsInternet()
  // Asked first, because an old sign-in that has run out would sign the new guest out again.
  const found = (await askAgain(client)).person
  if (found) return found
  await ask('/api/auth/sign-in/anonymous', { method: 'POST', body: {} })
  // Somebody may have been asking already. That answer is from before.
  await client.cancelQueries({ queryKey: ME })
  return (await askAgain(client)).person
}

/** Whoever is here right now, asked once and not from the screen. */
export const personNow = (client: QueryClient) => client.getQueryData<Me>(ME)?.person ?? undefined
/** For what doesn't change on the screen when they do. */
export const waysNow = (client: QueryClient) => client.getQueryData<Me>(ME)?.person?.ways ?? USUAL_WAYS
/** What they're called when somebody talks about them: only the first name. */
export const nameNow = (client: QueryClient) =>
  client.getQueryData<Me>(ME)?.person?.name.trim().split(' ')[0] || undefined
export const useWays = () => useMe().data?.person?.ways ?? USUAL_WAYS

/** Changed with no internet. It stays on this page and goes when it's back, all of it at once. */
let later: { person: string; change: SomeWays } | undefined
/** It changes on the screen at once. If it can't be kept, it goes back and says so. */
export async function setWays(client: QueryClient, change: SomeWays) {
  const person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  const put = (to: SomeWays) =>
    client.setQueryData<Me>(
      ME,
      (me) =>
        me &&
        (me.person?.id === person.id ? { ...me, person: { ...me.person, ways: { ...me.person.ways, ...to } } } : me),
    )
  put(change)
  try {
    await ask('/api/me/ways', { method: 'PUT', as: person.id, body: change })
  } catch (error) {
    if (asFault(error).code === 'no-internet') {
      if (!later) addEventListener('online', () => void sendLater(client), { once: true })
      later = { person: person.id, change: { ...(later?.person === person.id && later.change), ...change } }
    } else {
      put(Object.fromEntries(Object.entries(person.ways).filter(([its]) => its in change)))
      // It may have got there, and only the answer was lost.
      void askAgain(client).catch(() => {})
    }
    throw error
  }
}
async function sendLater(client: QueryClient) {
  const its = later
  later = undefined
  if (!its || personNow(client)?.id !== its.person) return
  await setWays(client, its.change)
    .then(() => askAgain(client))
    .catch(() => {})
}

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

/** Out of this device, for good. */
export async function deleteEverything(client: QueryClient, person: string, guestOnly = false) {
  await device().stopWriting?.()
  await ask(guestOnly ? '/api/me?guest=1' : '/api/me', { method: 'DELETE', as: person })
  await forgetHere(client)
}

/** Out of this device, and everything of theirs with it. */
export async function signOut(client: QueryClient) {
  await device().stopWriting?.()
  const person = client.getQueryData<Me>(ME)?.person?.id
  if ((await askAgain(client)).person?.id !== person) throw new Fault('somebody-else')
  await ask('/api/auth/sign-out', { method: 'POST', body: {} })
  await forgetHere(client)
}

export async function forgetHere(client: QueryClient) {
  const person = client.getQueryData<Me>(ME)?.person?.id
  client.removeQueries({ queryKey: THINGS })
  await forgetOf(client, person)
  await askAgain(client)
}

/** Whoever comes next says yes to the camera for themselves. */
function takesLeave() {
  void device()
    .stopWriting?.()
    .catch(() => {})
  gone()
  theLast.forget()
  forgetOften()
  forgetCamera()
  forgetComputer()
}
async function forgetOf(client: QueryClient, person: string | undefined) {
  takesLeave()
  // Straight away: the copy is written a moment late, and the page may be closed before that.
  await forget(COPY)
  // Somebody else's still waits for them.
  for (const its of held(client)) await its.forget(isFor(person))
}
