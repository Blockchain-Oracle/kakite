// Carries out what a rule found: one order, several in one sentence, or a name they teach it. Each says what came of it, and can be taken back.
import { FIRST_APPS } from '@kakite/core/apps/app'
import { appAt, inboxesOf } from '@kakite/core/apps/pages'
import { isCalendar } from '@kakite/core/day/event'
import { whoseAre } from '@kakite/core/inbox/papers-of'
import { withWhom } from '@kakite/core/inbox/with-whom'
import { Cannot, type ToDo } from '@kakite/core/deeds/deed'
import { Ability, deedOf, isDeed, madeBy, type DidHere, type With } from '@kakite/core/deeds/index'
import { asName } from '@kakite/core/deeds/teach'
import { aboutSecret } from '@kakite/core/deeds/tell'
import { saysEvery } from '@kakite/core/kept/every'
import { asChange, isKind, type Mine } from '@kakite/core/kept/kept'
import { cutOf } from '@kakite/core/kept/parts'
import { cannotSee, isLookout, lookoutOf, newsIn, saysNoMore, saysWatching } from '@kakite/core/kept/lookout'
import { isRoutine, routineOf } from '@kakite/core/kept/routine'
import { bareName, newThing, nextOf, type Change } from '@kakite/core/kept/thing'
import type { Order } from '@kakite/core/sentence/here'
import { newStore, type Store } from '@kakite/core/store'
import { asFault } from '@kakite/core/faults'
import type { Engine } from './engine.ts'
import { begin } from './jobs.ts'
import type { Around, Shows, Way } from './say.ts'
import { zoneHere } from './told-here.ts'

/** One order of several, and what came of it. */
export type Row = {
  /** What they said for it. */ words: string
  /** `gone`: it was done, and was taken back. */ is: 'waits' | 'now' | 'did' | 'missed' | 'gone'
  /** What came of it, or why nothing did. */ says?: string
  /** The app it's about. */ app?: string | undefined
  /** It can't be opened from here, and they can. */ link?: string
  kept?: Change | undefined
  undo?: (() => void) | undefined
}
export type SeveralNow = {
  rows: readonly Row[]
  /** They've just taught it this name, and below is what it does. */ taught?: { name: string; undo: () => void }
  /** Nothing of it is done yet. */ tries?: (() => void) | undefined
}

/** What puts it back: the same or another deed, or the thing itself. `was`: how that thing was before. */
type Back =
  | NonNullable<DidHere['undo']>
  | { kept: Change; was?: Change }
  /** Only what did it knows how. */
  | { back: () => Promise<boolean> }
/** What a rule did, as plain data, so any window can take it back. `asked` and `said` are for whoever thinks: "No, the other one" is about that. */
type Done = {
  id: string
  at: number
  asked: string
  said: string
  backs: readonly Back[]
  /** What stands there about it has to know. */ whenBack?: () => void
}
/** Where they said it, and how it's shown there. */
type Place = { front?: string | undefined; around: Around; shows: Shows }
type Did = Pick<DidHere, 'said' | 'more'> & { kept?: Change; back?: Back | undefined }
type Came = Did | { why: string }
export type Orders = { words: string; way: Order }[]

const MOST_DONE = 10
export const STILL_THERE_MS = 10 * 60_000
const DIDNT = 'That didn’t work.',
  NO_CALENDAR = 'I can’t read your calendar yet.',
  NOBODY = 'I don’t know any more who that is for.',
  NOT_HERE = 'That can’t be done here.',
  ONCE_IN = 'That begins once you’re in.'
export const KEPT_NOTE = 'Kept as a note.'

/** The app a row is about, so its picture stands beside it. */
function appOf({ it, ...way }: Order): string | undefined {
  const { what, left, these, all_but } = it.with as Partial<Record<string, string | string[]>>,
    one = [what, left, these, all_but].flat().find((its) => typeof its === 'string')
  return it.deed === 'timer' || one === undefined ? undefined : (appAt('to' in way && way.to ? way.to : one) ?? one)
}
const rowOf = ({ words, way }: Orders[number]): Row =>
  way.is === 'not-here' && way.to
    ? { words, is: 'did', says: appOf(way) ?? words, app: appOf(way), link: way.to }
    : { words, is: 'waits', app: appOf(way) }
/** Something they'd have to put away again isn't done only to show it. */
const canTry = ({ way }: Orders[number]) => {
  if (way.is === 'not-here') return true
  const { deed } = way.it
  return isDeed(deed) && !['kept', 'apps'].includes(deedOf(deed).by) && !deedOf(deed).asks
}
/** What it finds stands there itself, so it's never one row among others. */
const looksIn = (all: Orders | undefined) => {
  const [only, ...more] = all ?? []
  return only?.way.is === 'deed' &&
    [
      'inbox',
      'day',
      'times',
      'lookout',
      'put_away',
      'attached',
      'letter',
      'answer',
      'code',
      'fill_in',
      'file',
    ].includes(only.way.it.deed) &&
    !more.length
    ? only.way.it
    : undefined
}

/** In their own browser, next to what they have open. */
export const openPage = (to: string) => void window.open(to, '_blank', 'noopener')
const needs = (says: string, app: string, { shows }: Place) =>
  shows.connects(
    says,
    FIRST_APPS.find((its) => its.app === app)!,
  )

/** Opening something has no way back of its own. The app they were in is it. */
const toWhere = (front: string | undefined): Back | undefined =>
  front ? { does: 'open', with: { what: front } } : undefined

export function newDoes(engine: Engine) {
  const done = newStore<readonly Done[]>([])
  engine.me.whenLeft(() => done.set([]))

  const save = (kept: Change, { isPractice }: Around) =>
      isPractice || engine.practice.has(kept.id)
        ? Promise.resolve(engine.practice.save(kept))
        : engine.things.save(kept).then(
            () => {},
            // It's safe on this device, and goes on its way by itself.
            () => {},
          ),
    remember = (asked: string, said: string, backs: readonly Back[], whenBack?: () => void) => {
      const id = crypto.randomUUID()
      done.set([
        ...done.now().slice(1 - MOST_DONE),
        { id, at: Date.now(), asked, said, backs, ...(whenBack && { whenBack }) },
      ])
      return id
    }

  async function come(it: ToDo, around: Around): Promise<Came> {
    const kept = isDeed(it.deed) ? madeBy(it.deed, it.with, { now: Date.now(), zone: zoneHere() }) : undefined
    if (kept) {
      void save(kept, around)
      return { said: kept.kind === 'note' ? KEPT_NOTE : `The ${kept.kind} is set.`, kept, back: { kept } }
    }
    const ability = Ability.safeParse(it.deed).data,
      does = ability && engine.deeds.does(ability)
    if (!does) return { why: NOT_HERE }
    try {
      const { said, undo, more } = await does(it.with, crypto.randomUUID())
      return { said, back: undo, ...(more && { more }) }
    } catch (error) {
      return { why: error instanceof Cannot ? error.message : DIDNT }
    }
  }
  async function goBack(back: Back, around: Around) {
    if ('back' in back) return back.back()
    if (!('kept' in back))
      return engine.deeds
        .does(back.does)?.(back.with, crypto.randomUUID())
        .then(
          () => true,
          () => false,
        )
    const { kept, was } = back
    await save(nextOf(kept, was ? { words: was.words, body: was.body } : { gone: true }), around)
    return true
  }

  /** These only look, and then they say what they saw. With one app, they'd have to connect that first. */
  const LOOKS: Partial<Record<string, (what: never, words: string, place: Place) => void>> = {
    inbox: ({ asks: what, in: where }: With<'inbox'>, words, place) =>
      typeof where === 'string'
        ? needs(`I can’t read your ${isCalendar(where) ? 'calendar' : 'email'} yet.`, where, place)
        : place.shows.inbox(engine.inbox.look(what, where), words),
    put_away: ({ from, in: where }: With<'put_away'>, words, place) =>
      typeof where === 'string'
        ? needs('I can’t read your email yet.', where, place)
        : place.shows.heap(engine.inbox.heap(from, where), words),
    async attached({ from, kind, in: where }: With<'attached'>, words, place) {
      if (typeof where === 'string') return needs('I can’t read your email yet.', where, place)
      const whose = whoseAre(from, (await everything()).filter(isKind('person')))
      if (whose) place.shows.papers(engine.papers.look(whose.of, kind, where, { by: whose.by, said: from }), words)
      else void asks(words, place)
    },
    async letter({ from, newest, signs, in: where }: With<'letter'>, words, place) {
      if (typeof where === 'string') return needs('I can’t read your email yet.', where, place)
      const whose = whoseAre(from, (await everything()).filter(isKind('person')))
      if (!whose) return void asks(words, place)
      const by = whose.by ?? from.replace(/[’']s?$/, '')
      place.shows.letter(engine.inbox.from(whose.of, where, { by, newest, signs }), words)
    },
    async answer({ to, offers, in: where }: With<'answer'>, words, place) {
      const whose = withWhom(to, (await everything()).filter(isKind('person'))),
        hands = () => void asks(words, place)
      if (!whose) return hands()
      // Said twice that there's nothing, it's still one request.
      let isHanded = false
      const otherwise = () => {
        if (!isHanded) hands()
        isHanded = true
      }
      place.shows.inbox({ ...engine.inbox.look('waits', where, whose), to: { offers, otherwise } }, words)
    },
    day: ({ asks: what, when, in: where }: With<'day'>, words, place) =>
      typeof where === 'string'
        ? needs(NO_CALENDAR, where, place)
        : place.shows.day(engine.days.look(what, when, where), words),
    async times({ what, who, when, in: where }: With<'times'>, words, place) {
      if (typeof where === 'string') return needs(NO_CALENDAR, where, place)
      const person = (await everything()).filter(isKind('person')).find(({ id }) => id === who)
      if (person) place.shows.times(engine.days.times(what, person, when, where), words)
      else place.shows.tells(NOBODY)
    },
    lookout: (its: With<'lookout'>, words, place) => lookOut(its, words, place),
    file: (its: With<'file'>, words, place) =>
      void engine.found.find(its, words, {
        shows: place.shows,
        otherwise: () => void asks(words, place),
        did: (said) => didIt(words, { said, back: toWhere(place.front) }, place),
      }),
    fill_in(_its, words, { around, shows }) {
      let id = ''
      void engine.form.fillIn({
        did: () => void (id = remember(words, 'Filled in what I know.', [{ back: engine.form.empties }])),
        undo: () =>
          void takeBack(id, around, {
            ...shows,
            tells(says) {
              engine.form.says(says)
              shows.form()
            },
          }),
      })
      shows.form()
    },
    tell: ({ who, words: theirs }: With<'tell'>, words, place) =>
      void asks(words, place, { writes: { to: who, words: theirs, about: aboutSecret(theirs) } }),
  }
  /** Nobody looks for it. They get the way to where it came, and read it themselves. */
  async function theirCode({ in: where }: With<'code'>, { around, shows }: Place) {
    const open = engine.deeds.does('open'),
      inMessages: Way[] = open
        ? [{ says: 'Open Messages', does: () => void come({ deed: 'open', with: { what: 'Messages' } }, around) }]
        : [],
      who = (await engine.me.somebody().catch(() => null))?.email ?? '',
      mail = inboxesOf(engine.things.appsNow(), who, where === 'mail' || where === 'texts' ? undefined : where)
    shows.code(
      where === 'texts' ? inMessages : mail.map(({ says, is }) => ({ says: `Open ${says}`, does: () => openPage(is) })),
    )
  }
  async function one(it: ToDo, words: string, { front, around, shows }: Place) {
    if (it.deed === 'code') return theirCode(it.with as With<'code'>, { around, shows })
    const looks = LOOKS[it.deed]
    if (looks)
      return around.isPractice ? shows.tells(ONCE_IN) : looks(it.with as never, words, { front, around, shows })
    const kept = it.deed === 'routine' && madeBy(it.deed, it.with, { now: Date.now(), zone: zoneHere() })
    if (kept && isRoutine(kept)) return again(kept, words, { around, shows })
    const came = await come(it, around)
    if ('why' in came) return shows.tells(came.why)
    const isOpened = it.deed === 'open' && front !== it.with.what
    didIt(words, { ...came, back: came.back ?? (isOpened ? toWhere(front) : undefined) }, { around, shows })
  }
  function didIt(words: string, { said, back, kept, more }: Did, { around, shows }: Pick<Place, 'around' | 'shows'>) {
    const id = remember(words, said, back ? [back] : []),
      undo = back && (() => void takeBack(id, around, shows))
    if (kept) return shows.kept(kept, undo!)
    /** However often they want more of it, the way back goes to how it was before. */
    const tells = (says: string, next: typeof more) =>
      shows.did(says, undo, next && { says: next.says, does: () => void goesOn(next) })
    async function goesOn({ does: deed, with: its }: NonNullable<typeof more>) {
      const then = await come({ deed, with: its }, around)
      if ('why' in then) shows.tells(then.why)
      else tells(then.said, then.more)
    }
    tells(said, more)
  }
  /** From now on our server looks out for that one person. Whoever can't be seen from here is said at once, and nobody waits for nothing. */
  async function lookOut({ who, in: where, only, every, stop }: With<'lookout'>, words: string, place: Place) {
    const { around, shows } = place,
      all = await everything(),
      person = all.filter(isKind('person')).find(({ id }) => id === who),
      had = all.filter(isLookout).filter((its) => lookoutOf(its).who === who && !newsIn(lookoutOf(its)))
    if (!person) return shows.tells(NOBODY)
    const did = (said: string, backs: readonly Back[]) => {
      const id = remember(words, said, backs)
      shows.did(said, backs.length ? () => void takeBack(id, around, shows) : undefined)
    }
    if (stop) {
      const gone = had.map((its) => nextOf(asChange(its), { gone: true }))
      for (const its of gone) void save(its, around)
      return did(
        saysNoMore(person.words),
        had.map((its, i) => ({ kept: gone[i]!, was: asChange(its) })),
      )
    }
    const app = [where, only].find((its) => typeof its === 'string')
    if (typeof app === 'string')
      return needs(app === 'slack' ? 'I can’t look into your Slack yet.' : 'I can’t read your email yet.', app, place)
    const ids = typeof only === 'object' ? only : where,
      cannot = cannotSee(
        person,
        engine.things
          .appsNow()
          .filter(({ id }) => ids.includes(id))
          .map(({ id, app: its, called, who: as, name }) => ({ id, app: its, label: called ?? as ?? name })),
      )
    if (cannot === 'unknown') return asks(words, place)
    if (cannot) return cannot.connect ? needs(cannot.says, cannot.connect, place) : shows.tells(cannot.says)
    const body = {
        who,
        since: new Date().toISOString(),
        ...(typeof only === 'object' && { only: [...only] }),
        ...(every && { every }),
      },
      // Asked for again, it's still one.
      [was] = had.filter((its) => JSON.stringify(lookoutOf(its).only) === JSON.stringify(body.only)),
      kept = was ? nextOf(asChange(was), { body }) : newThing('lookout', person.words, body)
    void save(kept, around)
    did(saysWatching(person.words, every), [{ kept, ...(was && { was: asChange(was) }) }])
  }
  /** Our server begins it each time, so it has to be there first. */
  async function again(kept: Change, words: string, { around, shows }: Place) {
    if (around.isPractice) return shows.tells(ONCE_IN)
    const id = remember(words, `It comes ${saysEvery(routineOf(kept).every)}.`, [{ kept }]),
      job = await engine.things
        .save(kept)
        .then(() => begin(engine, words, { routine: kept.id }))
        .catch(() => undefined)
    return job ? shows.goesOn(job, 'first') : shows.kept(kept, () => void takeBack(id, around, shows))
  }

  /** One after the other, as they said them, and each stands there as soon as it's done. */
  async function carryOut(all: Orders, words: string, its: Store<SeveralNow>, around: Around) {
    const backs: (Back | undefined)[] = [],
      put = (at: number, row: Partial<Row>) =>
        its.set({ ...its.now(), rows: its.now().rows.map((was, i) => (i === at ? { ...was, ...row } : was)) }),
      goesBack = async (at: number) => {
        const back = backs[at]
        if (!back) return
        backs[at] = undefined
        put(at, { is: 'gone', undo: undefined })
        if (!(await goBack(back, around))) put(at, { is: 'missed', says: DIDNT })
      },
      said: string[] = []
    for (const [at, { way }] of all.entries()) {
      if (way.is === 'not-here') continue
      put(at, { is: 'now' })
      const came = await come(way.it, around)
      if ('why' in came) put(at, { is: 'missed', says: came.why })
      else {
        backs[at] = came.back
        said.push(came.said)
        put(at, {
          is: 'did',
          says: came.said,
          kept: came.kept,
          undo: came.back && (() => void goesBack(at)),
        })
      }
    }
    // "Undo" is about the sentence, so all of it goes back. What they took back one by one is gone already.
    const left = backs.filter((back) => back !== undefined)
    if (said.length)
      remember(words, said.join('. '), left, () => {
        for (const at of backs.keys()) if (backs[at]) put(at, { is: 'gone', undo: undefined })
        backs.fill(undefined)
      })
  }
  const several = (all: Orders, words: string, { around, shows }: Place) => {
    const its = newStore<SeveralNow>({ rows: all.map(rowOf) })
    shows.several(its)
    return carryOut(all, words, its, around)
  }
  /** Somebody has to read it, so it's a request like any other. */
  const asks = (words: string, { shows }: Place, more: Parameters<typeof begin>[2] = {}) =>
    begin(engine, words, more).then(
      (job) => shows.goesOn(job, 'first'),
      (error) => shows.tells(asFault(error).says),
    )
  /** What stands behind a name. */
  const named = (all: Orders | undefined, words: string, place: Place) => {
    const looks = looksIn(all)
    return looks ? one(looks, words, place) : all ? several(all, words, place) : asks(words, place)
  }

  /** From now on that name does it. What can be shown without leaving anything behind is done once, so they see what they'll get. */
  async function teach({ name, does }: With<'teach'>, words: string, all: Orders | undefined, place: Place) {
    const { around, shows } = place
    if (around.isPractice) return shows.tells(ONCE_IN)
    const had = (await tricks()).find((its) => bareName(its.body.name) === bareName(name)),
      fresh = madeBy('teach', { name, does }, { now: Date.now(), zone: zoneHere() })!,
      kept = had ? nextOf(asChange(had), { words: fresh.words, body: fresh.body }) : fresh
    void save(kept, around)
    const id = remember(words, `“${asName(name)}” is a name for it now.`, [
        { kept, ...(had && { was: asChange(had) }) },
      ]),
      isShown = all?.every(canTry),
      its: Store<SeveralNow> = newStore<SeveralNow>({
        rows: all?.map(rowOf) ?? cutOf(does).map((part) => ({ words: part, is: 'waits' })),
        taught: { name: asName(name), undo: () => void takeBack(id, around, shows) },
        ...(!isShown && {
          tries: () => {
            its.set({ ...its.now(), tries: undefined })
            void (all && !looksIn(all) ? carryOut(all, does, its, around) : named(all, does, place))
          },
        }),
      })
    shows.several(its)
    if (all && isShown) await carryOut(all, does, its, around)
  }
  const everything = () => engine.things.now().catch((): Mine[] => [])
  /** What they taught it, each with its name. */
  const tricks = async () => (await everything()).filter(isKind('trick'))

  async function takeBack(id: string, around: Around, shows: Shows) {
    const its = done.now().find((was) => was.id === id)
    if (!its?.backs.length) return
    done.set(done.now().filter((was) => was !== its))
    its.whenBack?.()
    const all = []
    for (const back of its.backs.toReversed()) all.push(await goBack(back, around))
    shows.tells(all.every(Boolean) ? 'It’s as it was.' : DIDNT)
  }
  return { done, save, one, several, asks, named, teach, takeBack }
}
