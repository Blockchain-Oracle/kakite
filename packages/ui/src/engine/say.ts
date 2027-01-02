// The one door for a sentence to Kakite: signed, typed or pressed, at the notch, in the window or in the first minute. What a plain rule can take is done here at once. The rest goes on to whoever can think.
import type { AppRef } from '@kakite/core/apps/reach'
import { permissions, usable, type App, type Offered } from '@kakite/core/apps/app'
import { appAt } from '@kakite/core/apps/pages'
import { WITH_A_PAGE } from '@kakite/core/apps/sites'
import type { ToDo } from '@kakite/core/deeds/deed'
import type { DidHere, With } from '@kakite/core/deeds/index'
import { askedNow, canUndo, isOpen } from '@kakite/core/kept/job'
import { routineName } from '@kakite/core/deeds/again'
import { isWhole, roundsIn } from '@kakite/core/inbox/round'
import { isDue, isDueKind } from '@kakite/core/kept/due'
import { off } from '@kakite/core/kept/off'
import { NO_SECRETS } from '@kakite/core/memory/never'
import { isRoutine } from '@kakite/core/kept/routine'
import { asChange, isKind, type Mine } from '@kakite/core/kept/kept'
import type { Known } from '@kakite/core/now/now'
import { hearers } from '@kakite/core/now/wants'
import type { Here, Order, Question, Running, Taken } from '@kakite/core/sentence/here'
import { canBeForIt } from '@kakite/core/sentence/an-order'
import { canBeName } from '@kakite/core/sentence/name-for'
import { path } from '@kakite/core/sentence/path'
import { toDo } from '@kakite/core/sentence/takers/order'
import type { Store } from '@kakite/core/store'
import { asName } from '@kakite/core/deeds/teach'
import { asWritten, type Change } from '@kakite/core/kept/thing'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { newDoes, openPage, STILL_THERE_MS, type Orders, type SeveralNow } from './does.ts'
import type { DayLooks, TimesLooks } from './days.ts'
import type { HeapLooks, InboxLooks, LetterLooks } from './inbox.ts'
import { GET_KAKITE, type WhichFile } from './found.ts'
import type { PapersLooks } from './papers.ts'
import { zoneHere } from './told-here.ts'

/** Something they can open themselves. */
export type Way = { says: string; does: () => void; isMain?: true }
/** How the place they're in shows it. Each of these takes the place of the one before. */
/** `first`: a job has just begun. `all`: several go on, and they want to see each. */
export type GoesOnWhy = 'how far' | 'twice' | 'first' | 'all'
export type Shows = {
  /** It's done. Without `undo` there's no way back, or nothing to go back to. `more`: a little more of the same. */
  did: (says: string, undo?: () => void, more?: Way) => void
  asks: (says: string, choices: readonly Way[]) => void
  tells: (says: string, way?: Way) => void
  /** A code to sign in: where it came. */
  code: (ways: readonly Way[]) => void
  /** A timer, an alarm, a reminder or a note. It's there already. */
  kept: (one: Change, undo: () => void) => void
  /** It's still at it: how far it is, or that the same isn't begun twice. `first`: it has just begun, for the first of many times. */
  goesOn: (id: string, why: GoesOnWhy) => void
  /** Several orders in one sentence, or what a name they taught does. Each turns into what came of it. */
  several: (its: Store<SeveralNow>) => void
  /** What people wrote to them. `words`: how they asked for it. */
  inbox: (its: InboxLooks, words: string) => void
  /** Many emails at once: how many, from whom, and if they go. */
  heap: (its: HeapLooks, words: string) => void
  /** What one person or one company wrote. */
  letter: (its: LetterLooks, words: string) => void
  /** Several files of one name. */
  file: (its: WhichFile) => void
  /** What somebody attached. */
  papers: (its: PapersLooks, words: string) => void
  /** What's in their calendar. */
  day: (its: DayLooks, words: string) => void
  /** When they're free to do something with somebody. */
  times: (its: TimesLooks, words: string) => void
  /** A form that's being filled in. What's going on with it is in `engine.form`. */
  form: () => void
  /** It needs an app they haven't connected. */
  connects: (says: string, app: Pick<Offered, 'app' | 'name'>) => void
}
/** What lies in front of them in this place. */
export type Around = Partial<Pick<Here, 'question' | 'card' | 'box' | 'file' | 'running' | 'answers' | 'letters'>> & {
  /** They sign in Kakite itself, and not over another app. */ inKakite?: true
  /** It was written in the box they're in, and they said that it wasn't meant to be. */ isOrder?: true
  /** Somebody signs here, or something waits for them. It hears "stop" and "again" by itself. */ hears?: boolean
  /** The first minute: nobody has an account yet, and nothing of it is kept. */ isPractice?: true
}
const /** Somebody can have put a new app on their computer meanwhile. */ APPS_ARE_OLD_MS = 60_000,
  /** The first sentence waits for them, and never longer than this. */ LOOKS_AT_MOST_MS = 500
/** Done at once, and about something else than what's being signed to them. */
const IS_NEW: readonly Taken['is'][] = [
  'deed',
  'several',
  'taught',
  'asks',
  'not-here',
  'answered',
  'goes-on',
  'nothing-runs',
]
const CAN_DO: readonly Taken['is'][] = ['deed', 'several', 'taught', 'asks']
const SIGNER_CAN = ['stop', 'again', 'slower', 'back'] as const

/** Nothing of what lies in front of them is meant by it. */
const onlyWords = (here: Here): Here => ({
  ...here,
  now: { ...here.now, front: { app: 'Kakite', box: 'none' } },
  running: [],
  question: undefined,
  card: undefined,
  box: undefined,
  file: undefined,
  answers: undefined,
  letters: undefined,
  taught: [],
})

export function newSay(engine: Engine) {
  const does = newDoes(engine),
    { done } = does
  let asked: { question: Question; it: ToDo; key: string; of: unknown[] } | undefined,
    installed: Known<AppRef[]> = 'unknown',
    lookedAt = 0
  engine.me.whenLeft(() => void (asked = undefined))

  /** Which apps are on this computer. Asked when the camera opens, so that almost no sentence waits for it. */
  async function lookAtApps() {
    const list = device().does?.with.apps as ((what: object, job: string) => Promise<DidHere>) | undefined
    if (!list || Date.now() - lookedAt < APPS_ARE_OLD_MS) return
    lookedAt = Date.now()
    const all = await list({}, 'looks').catch(() => undefined)
    if (!all) return
    const { installed: names } = JSON.parse(all.said) as { installed: string[] }
    installed = names.map((name) => ({ id: name, name, installed: true }))
  }
  /** With nothing installed to look at, an app is a page of its own. */
  const apps = (): Known<AppRef[]> => (device().does?.with.apps ? installed : WITH_A_PAGE)

  /** A rule only looks where they always may. Where they want to be asked first, a job asks. */
  const mine = (app: App) => ({
    ...app,
    mayRead: !app.host && permissions({ ...engine.me.ways().apps, ...app.may }).reads === 'always',
  })

  const dueOf = (all: readonly Mine[]) =>
    [...engine.practice.all.now(), ...all].filter((one) => isDueKind(one) || isRoutine(one))
  const runningNow = (due: ReturnType<typeof dueOf>, at: number): Running[] => [
    ...done
      .now()
      .filter((one) => one.backs.length && at - one.at < STILL_THERE_MS)
      .map(({ id, at: then }) => ({ id, is: 'deed' as const, at: then, can: ['undo' as const] })),
    // One that runs quietly is only meant by its name.
    ...due.map((one) => ({
      id: one.id,
      is: 'due' as const,
      ...(isRoutine(one)
        ? { at: Date.parse(one.madeAt), called: [one.words, routineName(one.words)], can: [] }
        : {
            at: isDue(one, at) ? at : Date.parse(one.madeAt),
            called: [one.kind, ...(one.words ? [one.words, `${one.words} ${one.kind}`] : [])],
            can: isDue(one, at) ? ['stop' as const] : one.kind === 'timer' ? ['tell' as const] : [],
          }),
    })),
    ...roundsIn(Object.values(engine.things.cardsNow()))
      .filter((one) => !isWhole(one))
      .map(({ id, asked: [one] }) => ({
        id,
        is: 'round' as const,
        at: Date.parse(one!.stoodAt),
        can: ['tell' as const],
      })),
    ...engine.things.recentJobs(STILL_THERE_MS).map((job) => ({
      id: job.id,
      is: 'job' as const,
      at: Date.parse(job.stoodAt),
      asked: askedNow(job),
      can: [
        ...(isOpen(job) ? ['stop' as const, 'tell' as const] : job.isBig ? ['stop' as const] : []),
        ...(canUndo(job) ? ['undo' as const] : []),
      ],
    })),
  ]

  /** What lies there right now, and what this sentence is then. */
  async function look(words: string, around: Around) {
    const looks = lookAtApps()
    if (apps() === 'unknown') await Promise.race([looks, new Promise((go) => setTimeout(go, LOOKS_AT_MOST_MS))])
    const at = Date.now(),
      all = await engine.things.now().catch((): Mine[] => []),
      due = dueOf(all),
      tricks = all.filter(isKind('trick')),
      facts = engine.first.facts.now(),
      { front: theirs } = facts,
      front = theirs === 'unknown' || theirs.app === 'Kakite' || around.inKakite ? undefined : theirs.app,
      now =
        around.inKakite || (around.isOrder && theirs !== 'unknown')
          ? { ...facts, front: { app: front ?? 'Kakite', box: 'none' as const } }
          : facts,
      heardBy = hearers(facts)
    const here: Here = {
      now,
      isHeard: heardBy === 'unknown' || heardBy.length > 0,
      device: engine.deeds.now(),
      apps: apps(),
      mine: engine.things.appsNow().filter(usable).map(mine),
      at,
      zone: zoneHere(),
      running: [
        ...(around.hears ? [{ id: 'here', is: 'signer' as const, at, can: [...SIGNER_CAN] }] : []),
        ...(around.running ?? []),
        ...runningNow(due, at),
      ],
      question: asked?.question ?? around.question,
      card: around.card,
      box: around.box,
      file: around.file,
      answers: around.answers,
      letters: around.letters,
      people: all.filter(isKind('person')),
      taught: tricks.map(({ id, body: { name } }) => ({ id, name })),
      knows: [],
    }
    return { here, front, due, tricks, way: path({ words, to: 'kakite' }, here) }
  }
  /** They wrote it somewhere, and it could have been for Kakite. */
  const couldBeOrder = async (words: string) =>
    canBeForIt(words) || CAN_DO.includes((await look(words, { isOrder: true })).way.is)

  /** Says whether a rule took it. Otherwise nothing has happened yet, and whoever stands behind this goes on with it. `way`: what it is, as far as a rule can tell. */
  async function say(words: string, around: Around, shows: Shows): Promise<{ isTaken: boolean; way: Taken }> {
    const { here, front, due, tricks, way } = await look(words, around),
      place = { front, around, shows }
    /** What stands behind a name: each order in it, when a rule is sure of all of them. */
    const ordersOf = (said: string): Orders | undefined => {
      const its = path({ words: said, to: 'kakite' }, onlyWords(here))
      return its.is === 'several' ? its.all : its.is === 'deed' ? [{ words: said, way: its }] : undefined
    }
    const teach = (its: With<'teach'>) =>
      canBeName(its.name, here)
        ? does.teach(its, words, ordersOf(its.does), place)
        : shows.tells(`“${asName(its.name)}” already means something. Pick another name.`)
    const carryOut = (taken: Order): Promise<void> | void => {
      if (taken.is === 'deed')
        return taken.it.deed === 'teach' ? teach(taken.it.with as With<'teach'>) : does.one(taken.it, words, place)
      if (taken.to) {
        const { to } = taken
        return shows.tells('I can’t open it from here. You can.', {
          says: `Open ${appAt(to) ?? String(taken.it.with.what)}`,
          does: () => openPage(to),
        })
      }
      if (taken.onTheMac) shows.tells('A web page can’t do that. The Mac app can.', GET_KAKITE)
      else shows.tells('That can’t be done here.')
    }
    const pick = (its: NonNullable<typeof asked>, value: unknown) => {
      asked = undefined
      return carryOut(toDo({ ...its.it, with: { ...its.it.with, [its.key]: value } }, here))
    }
    const taken = { isTaken: true, way }
    // Anything else they want first is what they want.
    const was = asked
    if (way.is !== 'ai') asked = undefined
    if (IS_NEW.includes(way.is)) engine.signer.somethingElse()
    if (way.is === 'deed' || way.is === 'not-here') {
      await carryOut(way)
      return taken
    }
    // The first minute shows one thing at a time.
    if ((way.is === 'several' || way.is === 'taught') && around.isPractice) return { isTaken: false, way }
    if (way.is === 'several') {
      await does.several(way.all, words, place)
      return taken
    }
    if (way.is === 'taught') {
      const { words: behind } = tricks.find(({ id }) => id === way.id)!
      await does.named(ordersOf(behind), behind, place)
      return taken
    }
    if (way.is === 'asks') {
      const { it, which } = way,
        question: Question = { id: crypto.randomUUID(), wants: 'one', choices: which.of.map(({ says }) => says) },
        now = { question, it, key: which.key, of: which.of.map(({ is }) => is) }
      asked = now
      shows.asks(
        'Which one?',
        which.of.map(({ says, is }) => ({ says: asWritten(says), does: () => void pick(now, is) })),
      )
      return taken
    }
    if (way.is === 'answered' && was && way.id === was.question.id && typeof way.with === 'number') {
      await pick(was, was.of[way.with])
      return taken
    }
    if (way.is === 'running') {
      if (way.does === 'undo' && done.now().some(({ id }) => id === way.id)) {
        await does.takeBack(way.id, around, shows)
        return taken
      }
      const one = due.find(({ id }) => id === way.id)
      if (one) {
        const { change, says } = off(asChange(one), here.at)
        void does.save(change, around)
        shows.tells(says)
        return taken
      }
    }
    if (way.is === 'refused') {
      shows.tells(way.isBox ? 'The password is yours.' : NO_SECRETS)
      return taken
    }
    // No note comes before it, like it does for everything else they sign.
    if (way.is === 'letter' && !around.isPractice) {
      await does.asks(words, place)
      return taken
    }
    if (way.is === 'goes-on') {
      shows.goesOn(way.id, way.why)
      return taken
    }
    if (way.is === 'nothing-runs') {
      shows.tells(way.wanted === 'undo' ? 'There’s nothing to undo.' : 'Nothing is running.')
      return taken
    }
    return { isTaken: false, way }
  }
  /** It was written, and they wanted it done. */
  async function doIt(words: string, shows: Shows) {
    const around = { isOrder: true } as const
    if (!(await say(words, around, shows)).isTaken) await does.asks(words, { around, shows })
  }
  /** What a rule did last, while it can still be what they mean. */
  const justDid = () => {
    const last = done.now().at(-1)
    return last && Date.now() - last.at < STILL_THERE_MS ? last : undefined
  }
  return {
    say,
    /** The names of the apps on this computer, as far as that's known. */
    here: () => (Array.isArray(installed) ? installed.map(({ name }) => name) : []),
    couldBeOrder,
    doIt,
    justDid,
    lookAtApps,
    /** They closed the question. */ letsGo: () => void (asked = undefined),
  }
}
