// What's left when a talk is over. Without a yes it's on this page and nowhere else, and then it's gone.
// Whoever wants every talk kept has it written down on this device while it goes on, so a window that closes loses nothing.
import { asFault, Fault } from '@kakite/core/faults'
import { AGREED_WITHIN_MS, agreedIn, toAgree, type WhatWasAgreed } from '@kakite/core/talk/agreed'
import { goesOnWith, keptFrom, wereTold } from '@kakite/core/talk/keeping'
import { titleIn, withMore, type KeptTalk } from '@kakite/core/talk/kept'
import type { Line, Talk } from '@kakite/core/talk/talk'
import { changeOf, newThing, nextOf, type Change } from '@kakite/core/things'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { ask } from './ask.ts'
import { nameNow, personNow, setWays, useMe, waysNow, whenLeft } from './me.ts'
import { shared } from './shared.ts'
import { myself } from './signing.ts'
import { drafts } from './talk-drafts.ts'
import { asChange, isKind, ownerOf, saveOf, thingsNow, useThings } from './things.ts'
import { isFor } from './waiting.ts'

/** Often enough that a lost window costs a sentence, and not at every word. */
const WRITES_EVERY_MS = 2_000
const ON_THE_WAY_MS = 5_000

/* ---------- it's over ---------- */

/** `asked`: it waits for their answer. `never`: they don't want any kept, and can still keep this one. `no`: one of them asked not to be kept. */
export type After = {
  /** The one it was. */
  talk: Talk
  its: KeptTalk
  is: 'asked' | 'kept' | 'never' | 'no'
  /** What it's called in the Library, once it's there. */
  id?: string | undefined
  /** Who said no. */
  refused: readonly string[]
  /** Nobody told the others that words are kept. */
  isUntold?: boolean
  /** They want every one of them kept, and this one is still asked about. */
  isEvery?: boolean
  /** It goes on, on another device of theirs. */
  isElsewhere?: boolean
  /** It's only on this page, and this is why. */
  unsafe?: Fault | undefined
}
const afters = shared<readonly After[]>([])
export const useAfters = afters.useNow
const put = (talk: Talk, to: Partial<After> | undefined) =>
  afters.set(afters.now().flatMap((one) => (one.talk !== talk ? [one] : to ? [{ ...one, ...to }] : [])))
whenLeft(() => afters.set([]))

/** They look at something else, and what's been answered is out of the way. */
export const lookedAt = (talk: Talk) => {
  if (afters.now().some((one) => one.talk === talk && one.is !== 'asked')) put(talk, undefined)
}
/** Something in it is put right. Always from how it stands now: what the brain found may come after they've changed a name, or kept it. */
export async function putTalk(client: QueryClient, id: string, to: (now: KeptTalk) => KeptTalk) {
  const thing = (await thingsNow(client)).filter(isKind('talk')).find((one) => one.id === id)
  if (!thing) return
  const body = to(thing.body)
  if (body !== thing.body) await saveOf(client, nextOf(asChange(thing), { words: titleIn(body), body }))
}
export function putAfter(client: QueryClient, talk: Talk, to: (now: KeptTalk) => KeptTalk) {
  const one = afters.now().find((it) => it.talk === talk)
  if (one?.id) return putTalk(client, one.id, to)
  if (one) put(talk, { its: to(one.its) })
  return Promise.resolve()
}

const asThing = (its: KeptTalk) => newThing('talk', titleIn(its), its)
/** It's on this device from the first moment, so it's kept with no internet too. What went wrong on its way to our server stands beside it in the Library. What comes back is that it's nowhere but on this page: this device has no room for it either. */
const save = (client: QueryClient, thing: Change, owner?: string) =>
  saveOf(client, thing, owner).then(
    () => undefined,
    (error: unknown) => {
      const fault = asFault(error)
      return fault.code === 'only-on-this-page' ? fault : undefined
    },
  )
const inLibrary = async (client: QueryClient, id: string) =>
  (await thingsNow(client)).filter(isKind('talk')).find((one) => one.id === id)
/** What was written along goes in. When it's there already and they've put something right in it, that stays, and only what's new comes to it. `gone`: it was there, and they threw it away. */
async function intoLibrary(client: QueryClient, thing: Change, owner?: string): Promise<Fault | 'gone' | undefined> {
  const there = await inLibrary(client, thing.id),
    mark = there?.saw.at(-1)
  if (!there || !mark) return thing.saw.length ? 'gone' : save(client, thing, owner)
  if (mark === thing.mark) return undefined
  if (thing.saw.includes(mark)) return save(client, thing, owner)
  const body = withMore(there.body, thing.body as KeptTalk)
  return body === there.body ? undefined : save(client, nextOf(asChange(there), { words: titleIn(body), body }), owner)
}
async function outOfLibrary(client: QueryClient, id: string, owner?: string) {
  const there = await inLibrary(client, id)
  if (there) await save(client, nextOf(asChange(there), { words: '', gone: true }), owner)
}

/** `everyTime`: from now on it's like that, and this is what to do when that didn't work. This one is kept or gone all the same. `unsafe`: what's wrong, when it's only on this page. */
export function keepIt(client: QueryClient, { talk }: After, everyTime?: (why: unknown) => void) {
  // The way it stands now: a name may have been put right since they were asked, or they've answered already.
  const one = afters.now().find((it) => it.talk === talk && (it.is === 'asked' || it.is === 'never'))
  if (!one) return Promise.resolve(undefined)
  const thing = asThing(one.its)
  put(talk, { is: 'kept', id: thing.id })
  if (everyTime) void setWays(client, { keeps: 'always' }).catch(everyTime)
  return save(client, thing).then((unsafe) => {
    put(talk, { unsafe })
    return unsafe
  })
}
export const isAsked = (talk: Talk) => afters.now().some((one) => one.talk === talk && one.is === 'asked')
/** There may be room by now, or internet. */
export async function keepAgain(client: QueryClient, { talk, id }: After) {
  const there = id && (await inLibrary(client, id))
  if (there) put(talk, { unsafe: await save(client, nextOf(asChange(there), {})) })
}
/** They've kept it, and take that back at once. */
export async function takesOut(client: QueryClient, talk: Talk) {
  const id = afters.now().find((one) => one.talk === talk)?.id
  put(talk, undefined)
  if (id) await outOfLibrary(client, id)
}
/** Nobody can bring it back. */
export function throwAway(client: QueryClient, { talk }: After, everyTime?: (why: unknown) => void) {
  put(talk, undefined)
  if (everyTime) void setWays(client, { keeps: 'never' }).catch(everyTime)
}

/* ---------- while it goes on ---------- */

const lockOf = (id: string) => `kakite-talk ${id}`
const isWhole = (one: Line) => (one.by === 'them' ? !one.isDraft : one.is === 'said' || one.is === 'read')

type Where = Pick<KeptTalk, 'where' | 'app'>
/** `thing`: how it was written down last. `saved`: how it went into the Library last, when it's there. */
export type SoFar = { thing?: Change | undefined; saved?: Change | undefined }
/** The same with what was said, and who asked not to be kept. */
export type Earlier = SoFar & { lines: Line[]; refused?: readonly string[] }
/** One for each talk. `refused`: who asked not to be kept. `before`: they left the page and came back to the same talk, or it was somewhere else before. `code`: it's by link. */
export function newKeeper(
  client: QueryClient,
  talk: Talk,
  {
    where,
    app,
    code,
    refused = () => [],
    before,
  }: Where & { code?: string; refused?: () => readonly string[]; before?: SoFar | undefined },
) {
  const from = (): KeptTalk => keptFrom(talk.now, { where, ...(app && { app }), ended: new Date().toISOString() })
  /** Whose it is. A talk can begin before this page knows who's here. From then on it stays theirs. */
  let me = personNow(client)
  let { thing, saved } = before ?? {},
    isWritten = Boolean(thing),
    held: string | undefined,
    whole = -1,
    timer: ReturnType<typeof setTimeout> | undefined,
    letsGo: (() => void) | undefined,
    last: Promise<unknown> = Promise.resolve()
  /** Its name in the Library stays the same from the first sentence on. What was only written down here counts as no version of it. */
  const asNext = (its: KeptTalk) => {
    const to = { words: titleIn(its), body: its }
    return saved ? nextOf(saved, { ...to, gone: false }) : thing ? changeOf({ ...thing, ...to, saw: [] }) : asThing(its)
  }
  const isRefused = () => talk.now.isForgetting || refused().length > 0
  const isWanted = () => waysNow(client).keeps === 'always' && wereTold(talk.now, where) && !isRefused()
  /** As long as this page holds it, no other one takes it for a talk that got lost. */
  const holds = (id: string) => {
    if (held === id) return
    held = id
    letsGo?.()
    const { promise, resolve } = Promise.withResolvers<void>()
    letsGo = resolve
    void navigator.locks?.request(lockOf(id), () => promise).catch(() => {})
  }
  const dropsDraft = () => {
    if (isWritten && thing) {
      const { id } = thing
      isWritten = false
      last = last.then(() => drafts.drop(id))
    }
  }
  /** Nothing of it is to be kept, so what there is of it already goes, wherever it is. What's said later is another one. */
  const takesBack = () => {
    const id = (saved ?? thing)?.id
    dropsDraft()
    if (id) last = last.then(() => outOfLibrary(client, id, ownerOf(me)))
    thing = saved = undefined
  }
  const write = () => {
    clearTimeout(timer)
    timer = undefined
    me ??= personNow(client)
    if (!me) return
    const its = isWanted() ? from() : undefined
    if (!its?.lines.length) return dropsDraft()
    thing = asNext(its)
    holds(thing.id)
    isWritten = true
    const draft = { owner: ownerOf(me), thing, code }
    last = last.then(() => drafts.put(draft))
  }
  /** A whole sentence is written down at once, and what they're still saying a little later. */
  const looks = () => {
    if (isRefused()) {
      if (thing || saved) takesBack()
      return
    }
    const many = talk.now.lines.filter(isWhole).length
    if (many !== whole) {
      whole = many
      write()
    } else timer ??= setTimeout(write, WRITES_EVERY_MS)
  }
  // Nobody says when a window is closed. That it can't be seen any more is the last thing that's sure to be heard.
  const hides = () => {
    if (document.hidden && timer !== undefined && !isRefused()) write()
  }
  document.addEventListener('visibilitychange', hides)
  if (thing) holds(thing.id)
  const stop = talk.listen(looks),
    done = () => {
      stop()
      clearTimeout(timer)
      timer = undefined
      document.removeEventListener('visibilitychange', hides)
    }
  /** First it's safe in the Library, and then the page that was written along can go. */
  const settle = async (into: Promise<Fault | 'gone' | undefined>) => {
    const how = await into
    if (!(how instanceof Fault)) dropsDraft()
    await last
    letsGo?.()
    return how
  }
  return {
    /** Somebody asked not to be kept, or takes that back. */
    looks,
    /** They went to another page. The talk waits for them, and what's kept every time is in the Library meanwhile. */
    leaves(): SoFar {
      done()
      if (isRefused()) takesBack()
      const its = isWanted() ? from() : undefined
      if (its?.lines.length) {
        thing = asNext(its)
        void settle(intoLibrary(client, thing, ownerOf(me)))
        saved = thing
      } else void settle(Promise.resolve(undefined))
      return { thing, saved }
    },
    /** It goes on in another window of this browser, which has all of it now. */
    hands: (): SoFar => ({ thing, saved }),
    /** `isElsewhere`: it goes on, on another device of theirs. What was said here isn't there, so it's asked about here. */
    ends({ isElsewhere = false } = {}) {
      done()
      const its = from(),
        no = refused(),
        { keeps } = waysNow(client),
        isTold = wereTold(talk.now, where)
      // Nothing is left of it when only somebody who asked not to be kept has talked. They still hear why.
      if (talk.now.isForgetting || (!its.lines.length && !no.length)) {
        takesBack()
        return void settle(Promise.resolve(undefined))
      }
      // By the time that's answered, somebody may have asked not to be kept. There's no knowing that here, so it's never kept by itself.
      const is = no.length
        ? 'no'
        : isElsewhere || (keeps === 'always' && !isTold)
          ? 'asked'
          : ({ ask: 'asked', always: 'kept', never: 'never' } as const)[keeps]
      const after: After = {
        talk,
        its,
        is,
        refused: no,
        ...(!isTold && { isUntold: true }),
        ...(keeps === 'always' && is === 'asked' && { isEvery: true }),
        ...(isElsewhere && { isElsewhere }),
      }
      if (is === 'kept') thing = asNext(its)
      else takesBack()
      afters.set([
        ...afters.now().filter((one) => one.is === 'asked'),
        { ...after, ...(is === 'kept' && { id: thing?.id }) },
      ])
      // They threw away what was there of it already, while it went on. So the rest isn't put there unasked.
      void settle(is === 'kept' && thing ? intoLibrary(client, thing, ownerOf(me)) : Promise.resolve(undefined)).then(
        (how) => {
          if (how === 'gone') put(talk, { is: 'asked', id: undefined })
          else if (how) put(talk, { unsafe: how })
        },
      )
    },
    /** Another one sits here now, or another window has it. What was written along waits on this device for whoever it belongs to, like everything that wasn't sent yet. */
    leftAlone: () => {
      done()
      letsGo?.()
    },
  }
}
export type Keeper = ReturnType<typeof newKeeper>

/** The window was closed in the middle of a talk that's kept every time. It goes where it would have gone. */
export function useFindsLost() {
  const client = useQueryClient(),
    { loading, fault } = useThings(),
    person = useMe().data?.person?.id,
    isKnown = Boolean(person) && !loading && !fault
  useEffect(() => {
    if (isKnown && person) void findLost(client, person)
  }, [client, person, isKnown])
}
async function findLost(client: QueryClient, person: string) {
  const all = Object.entries(await drafts.all()).filter(([, one]) => isFor(person)(one) && !one.isSaved)
  await Promise.all(
    all.map(([id]) => {
      const take = async () => {
        const its = (await drafts.all())[id]
        // It can have waited long, and then somebody else may be here.
        if (!its || its.isSaved || personNow(client)?.id !== person) return
        if ((await intoLibrary(client, its.thing, its.owner)) instanceof Fault) return
        // One by link may go on when they open it again. Then it's still the same one.
        await (its.code ? drafts.put({ ...its, isSaved: true }) : drafts.drop(id))
      }
      // Another window may still be in that talk. Then this waits, and looks once more when that one has ended or was closed.
      return navigator.locks ? navigator.locks.request(lockOf(id), take) : take()
    }),
  )
}
/** Nobody waits longer than this for what was said before. */
const EARLIER_WITHIN_MS = 1_500
/** What this device wrote down of the talk behind a link, before its page was loaded again. */
export async function earlierOf(client: QueryClient, code: string): Promise<Earlier | undefined> {
  const all = Object.entries(await drafts.all()),
    [id] = all.find(([, one]) => one.code === code && isFor(personNow(client)?.id)(one)) ?? []
  await drafts.drop(...all.filter(([, one]) => one.isSaved && one.code !== code).map(([old]) => old))
  if (!id) return undefined
  const look = async () => {
    const its = (await drafts.all())[id],
      there = await inLibrary(client, id),
      body = its?.isSaved ? there?.body : (its?.thing.body as KeptTalk | undefined)
    return its && body && { thing: its.thing, ...(there && { saved: asChange(there) }), lines: goesOnWith(body) }
  }
  try {
    return await (navigator.locks
      ? navigator.locks.request(lockOf(id), { signal: AbortSignal.timeout(EARLIER_WITHIN_MS) }, look)
      : look())
  } catch {
    return undefined
  }
}
/** What was said here before it went to another device, and what became of it. Thrown away, it stays thrown away. */
export async function backFrom(client: QueryClient, talk: Talk): Promise<Earlier | undefined> {
  const one = afters.now().find((it) => it.talk === talk && it.isElsewhere)
  if (!one) return undefined
  const there = one.id && (await inLibrary(client, one.id))
  put(talk, undefined)
  return one.id && !there
    ? undefined
    : {
        refused: one.refused,
        lines: goesOnWith(there ? there.body : one.its),
        ...(there && { saved: asChange(there) }),
      }
}

/* ---------- what came out of it ---------- */

export async function whatWeAgreed(client: QueryClient, talk: KeptTalk) {
  const { asked, skipped } = toAgree(talk, nameNow(client) ?? 'Me')
  try {
    return agreedIn(
      talk,
      skipped,
      await ask<WhatWasAgreed>('/api/talk/agreed', {
        method: 'POST',
        as: await myself(client),
        body: asked,
        within: AGREED_WITHIN_MS + ON_THE_WAY_MS,
      }),
    )
  } catch (error) {
    throw asFault(error)
  }
}
