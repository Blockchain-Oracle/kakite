// The one door for a sentence to Kakite: signed, typed or pressed, at the notch, in the window or in the first minute. What a plain rule can take is done here at once. The rest goes on to whoever can think.
import type { AppRef } from '@kakite/core/apps/reach'
import { usable } from '@kakite/core/apps/app'
import { appAt } from '@kakite/core/apps/pages'
import { WITH_A_PAGE } from '@kakite/core/apps/sites'
import { Cannot, type ToDo } from '@kakite/core/deeds/deed'
import { Ability, isDeed, madeBy, type DidHere } from '@kakite/core/deeds/index'
import { askedNow, canUndo, isOpen } from '@kakite/core/kept/job'
import { routineName } from '@kakite/core/deeds/again'
import { isDue, isDueKind } from '@kakite/core/kept/due'
import { saysEvery } from '@kakite/core/kept/every'
import { off } from '@kakite/core/kept/off'
import { isRoutine, routineOf } from '@kakite/core/kept/routine'
import { asChange } from '@kakite/core/kept/kept'
import type { Known } from '@kakite/core/now/now'
import { hearers } from '@kakite/core/now/wants'
import type { Here, Question, Running, Taken } from '@kakite/core/sentence/here'
import { path } from '@kakite/core/sentence/path'
import { toDo } from '@kakite/core/sentence/takers/order'
import { newStore } from '@kakite/core/store'
import { asWritten, nextOf, type Change } from '@kakite/core/kept/thing'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { begin } from './jobs.ts'
import { zoneHere } from './told-here.ts'

/** How the place they're in shows it. Each of these takes the place of the one before. */
/** `first`: a job has just begun. `all`: several go on, and they want to see each. */
export type GoesOnWhy = 'how far' | 'twice' | 'first' | 'all'
export type Shows = {
  /** It's done. Without `undo` there's no way back, or nothing to go back to. */
  did: (says: string, undo?: () => void) => void
  asks: (says: string, choices: { says: string; does: () => void }[]) => void
  /** `to`: a page they can open themselves. */
  tells: (says: string, to?: { says: string; href: string }) => void
  /** A timer, an alarm, a reminder or a note. It's there already. */
  kept: (one: Change, undo: () => void) => void
  /** It's still at it: how far it is, or that the same isn't begun twice. `first`: it has just begun, for the first of many times. */
  goesOn: (id: string, why: GoesOnWhy) => void
}
/** What lies in front of them in this place. */
export type Around = Partial<Pick<Here, 'question' | 'card' | 'box' | 'file' | 'running'>> & {
  /** They sign in Kakite itself, and not over another app. */ inKakite?: true
  /** Somebody signs here, or something waits for them. It hears "stop" and "again" by itself. */ hears?: boolean
  /** The first minute: nobody has an account yet, and nothing of it is kept. */ isPractice?: true
}
/** What a rule did, as plain data, so any window can take it back. `asked` and `said` are for whoever thinks: "No, the other one" is about that. */
type Done = { id: string; at: number; asked: string; said: string; back?: DidHere['undo'] | { kept: Change } }

const MOST_DONE = 10,
  STILL_THERE_MS = 10 * 60_000,
  /** Somebody can have put a new app on their computer meanwhile. */ APPS_ARE_OLD_MS = 60_000,
  /** The first sentence waits for them, and never longer than this. */ LOOKS_AT_MOST_MS = 500
/** Done at once, and about something else than what's being signed to them. */
const IS_NEW: readonly Taken['is'][] = ['deed', 'asks', 'not-here', 'answered', 'goes-on', 'nothing-runs']
const SIGNER_CAN = ['stop', 'again', 'slower', 'back'] as const
const DIDNT = 'That didn’t work.'
export const KEPT_NOTE = 'Kept as a note.'

export function newSay(engine: Engine) {
  const done = newStore<readonly Done[]>([])
  let asked: { question: Question; it: ToDo; key: string; of: unknown[] } | undefined,
    installed: Known<AppRef[]> = 'unknown',
    lookedAt = 0
  engine.me.whenLeft(() => {
    done.set([])
    asked = undefined
  })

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

  const save = (one: Change, { isPractice }: Around) =>
    isPractice || engine.practice.has(one.id)
      ? Promise.resolve(engine.practice.save(one))
      : engine.things.save(one).then(
          () => {},
          // It's safe on this device, and goes on its way by itself.
          () => {},
        )

  async function carryOut(it: ToDo, words: string, front: string | undefined, around: Around, shows: Shows) {
    const at = Date.now(),
      id = crypto.randomUUID()
    const add = (said: string, back?: Done['back']) => {
        done.set([...done.now().slice(1 - MOST_DONE), { id, at, asked: words, said, ...(back && { back }) }])
        return back && (() => void takeBack(id, around, shows))
      },
      kept = isDeed(it.deed) ? madeBy(it.deed, it.with, { now: at, zone: zoneHere() }) : undefined
    if (kept && isRoutine(kept)) {
      if (around.isPractice) return shows.tells('That begins once you’re in.')
      const back = add(`It comes ${saysEvery(routineOf(kept).every)}.`, { kept })!
      // Our server begins it each time, so it has to be there first.
      const job = await engine.things
        .save(kept)
        .then(() => begin(engine, words, { routine: kept.id }))
        .catch(() => undefined)
      return job ? shows.goesOn(job, 'first') : shows.kept(kept, back)
    }
    if (kept) {
      void save(kept, around)
      return shows.kept(kept, add(kept.kind === 'note' ? KEPT_NOTE : `The ${kept.kind} is set.`, { kept })!)
    }
    const ability = Ability.safeParse(it.deed).data,
      does = ability && engine.deeds.does(ability)
    if (!does) return shows.tells('That can’t be done here.')
    try {
      const { said, undo } = await does(it.with, id),
        // Opening something has no way back of its own. The app they were in is it.
        back =
          undo ??
          (ability === 'open' && front && front !== it.with.what
            ? { does: 'open' as const, with: { what: front } }
            : undefined)
      shows.did(said, add(said, back))
    } catch (error) {
      shows.tells(error instanceof Cannot ? error.message : DIDNT)
    }
  }
  async function takeBack(id: string, around: Around, shows: Shows) {
    const one = done.now().find((its) => its.id === id)
    if (!one?.back) return
    done.set(done.now().filter((its) => its !== one))
    if ('kept' in one.back) await save(nextOf(one.back.kept, { gone: true }), around)
    else {
      const worked = await engine.deeds
        .does(one.back.does)?.(one.back.with, id)
        .then(
          () => true,
          () => false,
        )
      if (!worked) return shows.tells(DIDNT)
    }
    shows.tells('It’s as it was.')
  }

  async function dueNow() {
    const all = [...engine.practice.all.now(), ...(await engine.things.now().catch(() => []))]
    return all.filter((one) => isDueKind(one) || isRoutine(one))
  }
  const runningNow = (due: Awaited<ReturnType<typeof dueNow>>, at: number): Running[] => [
    ...done
      .now()
      .filter((one) => one.back && at - one.at < STILL_THERE_MS)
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

  /** Says whether a rule took it. Otherwise nothing has happened yet, and whoever stands behind this goes on with it. `way`: what it is, as far as a rule can tell. */
  async function say(words: string, around: Around, shows: Shows): Promise<{ isTaken: boolean; way: Taken }> {
    const looks = lookAtApps()
    if (apps() === 'unknown') await Promise.race([looks, new Promise((go) => setTimeout(go, LOOKS_AT_MOST_MS))])
    const at = Date.now(),
      due = await dueNow(),
      facts = engine.first.facts.now(),
      now = around.inKakite ? { ...facts, front: { app: 'Kakite', box: 'none' as const } } : facts,
      heardBy = hearers(facts)
    const here: Here = {
      now,
      isHeard: heardBy === 'unknown' || heardBy.length > 0,
      device: engine.deeds.now(),
      apps: apps(),
      mine: engine.things.appsNow().filter(usable),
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
      taught: [],
      knows: [],
    }
    const way = path({ words, to: 'kakite' }, here),
      front = now.front === 'unknown' || now.front.app === 'Kakite' ? undefined : now.front.app
    const does = (taken: Taken): Promise<void> | void => {
      if (taken.is === 'deed') return carryOut(taken.it, words, front, around, shows)
      if (taken.is !== 'not-here') return
      if (taken.to) {
        const { what } = taken.it.with
        return shows.tells('I can’t open it from here. You can.', {
          says: `Open ${appAt(taken.to) ?? String(what)}`,
          href: taken.to,
        })
      }
      shows.tells(taken.onTheMac ? 'That works in Kakite for Mac.' : 'That can’t be done here.')
    }
    const pick = (its: NonNullable<typeof asked>, value: unknown) => {
      asked = undefined
      return does(toDo({ ...its.it, with: { ...its.it.with, [its.key]: value } }, { ...here, now }))
    }
    const taken = { isTaken: true, way }
    // Anything else they want first is what they want.
    const was = asked
    if (way.is !== 'ai') asked = undefined
    if (IS_NEW.includes(way.is)) engine.signer.somethingElse()
    if (way.is === 'deed' || way.is === 'not-here') {
      await does(way)
      return taken
    }
    if (way.is === 'asks') {
      const { it, which } = way,
        question: Question = { id: crypto.randomUUID(), wants: 'one', choices: which.of.map(({ says }) => says) },
        mine = { question, it, key: which.key, of: which.of.map(({ is }) => is) }
      asked = mine
      shows.asks(
        'Which one?',
        which.of.map(({ says, is }) => ({ says: asWritten(says), does: () => void pick(mine, is) })),
      )
      return taken
    }
    if (way.is === 'answered' && was && way.id === was.question.id && typeof way.with === 'number') {
      await pick(was, was.of[way.with])
      return taken
    }
    if (way.is === 'running') {
      if (way.does === 'undo' && done.now().some(({ id }) => id === way.id)) {
        await takeBack(way.id, around, shows)
        return taken
      }
      const one = due.find(({ id }) => id === way.id)
      if (one) {
        const { change, says } = off(asChange(one), at)
        void save(change, around)
        shows.tells(says)
        return taken
      }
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
  /** What a rule did last, while it can still be what they mean. */
  const justDid = () => {
    const last = done.now().at(-1)
    return last && Date.now() - last.at < STILL_THERE_MS ? last : undefined
  }
  return { say, justDid, lookAtApps, /** They closed the question. */ letsGo: () => void (asked = undefined) }
}
