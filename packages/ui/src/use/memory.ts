// What Kakite remembers, on the device: what they tell it is done at once and without internet, every line can be taken back, and "How did you know that?" has an answer.
// Whoever draws it takes everything from here: the words, the lines, and what a press does.
import type { Reader } from '@kakite/core/cards/card'
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { sayHere, type KnownHere } from '@kakite/core/device/known-here'
import { asForgotten, askToForgetAll, linesToForget } from '@kakite/core/memory/forgetting'
import { calledAs, isSamePerson } from '@kakite/core/memory/who'
import { fromOf, lineOf, linesTogether } from '@kakite/core/memory/says'
import { isClose, isSecret, NO_SECRETS, SAYS_REMEMBER } from '@kakite/core/memory/never'
import { isFact, isPerson, tellFact, tellPerson, type Fact } from '@kakite/core/memory/keeping'
import { isOver } from '@kakite/core/memory/until'
import { toldToKeep, type Told } from '@kakite/core/memory/told'
import { MOST_FACT, MOST_NAME, nextOf, type Body, type Change, type Place } from '@kakite/core/kept/thing'
import type { Tone } from '@kakite/core/ways'
import { useQuery } from '@tanstack/react-query'
import { device } from '../engine/device.ts'
import { I_REMEMBER, isTo, undoOf, zoneHere } from '../engine/told-here.ts'
import { useWays } from './me.ts'
import { useEngine } from './provider.tsx'
import { useSave, useThings } from './things.ts'

export type MyPerson = Mine & { kind: 'person'; body: Body<'person'> }
export type MyFact = Mine & { kind: 'fact'; body: Body<'fact'> }
/** Who that is to them: "Dad" for dad@example.com. The first time, the card says the whole name: then nobody is known by that address yet. */
export const calledFor = (people: readonly MyPerson[], reader: Reader, app?: string) =>
  people.find((one) => isTo(one, reader, app))

export type Learned = { says: typeof I_REMEMBER; line: string; undo: () => Promise<unknown> }
/** What came of a card or a job that was sent, a second after "Sent". One line, however many are new. Nothing, when there was nothing new. */
export function useLearned(of: { job?: string | undefined; card?: string | undefined }): Learned | undefined {
  const { remembered } = useThings(),
    save = useSave()
  const its = (remembered.filter(isPerson) as MyPerson[]).filter(
    ({ body: { from } }) =>
      from.by === 'sent' &&
      ((of.job !== undefined && from.job === of.job) || (of.card !== undefined && from.card === of.card)),
  )
  return its.length
    ? {
        says: I_REMEMBER,
        line: linesTogether(its),
        undo: () => Promise.all(its.map((one) => save(asBefore(asChange(one))))),
      }
    : undefined
}
/** Said until then, on this device. What was learned longer ago than a day stands with their people, and nobody is told again. */
const SAID = 'kakite-learned-until',
  A_DAY_MS = 86_400_000
export const saidUntil = (at: string) => {
  try {
    localStorage.setItem(SAID, at)
  } catch {
    /* a private window: it may say it twice */
  }
}
export const newlyLearned = (all: readonly MyPerson[]) => {
  let said = ''
  try {
    said = localStorage.getItem(SAID) ?? ''
  } catch {
    /* nothing was kept */
  }
  return all.filter(
    ({ body: { from } }) => from.by === 'sent' && from.at > said && Date.now() - Date.parse(from.at) < A_DAY_MS,
  )
}
/** Dad was known already, and only the new place goes. Somebody who's new goes whole. */
export const asBefore = (one: Change) => {
  const { was, ...body } = one.body as Body<'person'>,
    { words, name, at } = was ?? {}
  const { name: _, at: __, ...rest } = body
  return was
    ? nextOf(one, { words: words!, body: { ...rest, ...(name && { name }), ...(at && { at }) } })
    : nextOf(one, { words: '', gone: true })
}

/* ---------- on this Mac ---------- */

/** Goes with everything else, when everything goes. What it learned about a computer can't be put back. */
export const forgetThisComputer = () =>
  device()
    .knows?.forget()
    .catch(() => []) ?? Promise.resolve([])
/** "Gmail is signed in, in Zen." Nothing at all where a page can't know it: on the web and on a phone. */
export function useKnownHere() {
  const engine = useEngine(),
    { knows } = device(),
    asked = engine.questions.knownHere(),
    all = useQuery(asked).data ?? []
  return {
    can: Boolean(knows),
    all,
    line: sayHere,
    forget: async (one?: KnownHere) => {
      if (knows) engine.asks.setQueryData(asked.queryKey, await knows.forget(one?.name))
    },
  }
}

/** Everything it remembers, and all that can be done with it. Every act gives back what puts it right again. */
function toldHereForInput(words: string, everything: Change[]) {
  const parsed = toldToKeep(SAYS_REMEMBER.test(words) ? words : `Remember ${words}`, { zone: zoneHere() })
  if (parsed?.is !== 'fact') return
  return tellFact(everything, parsed, { at: new Date().toISOString(), by: 'typed' })
}
export function useMemory() {
  const { remembered, loading, fault } = useThings(),
    save = useSave(),
    { remembers } = useWays(),
    everything = remembered.map(asChange)
  const people = remembered.filter(isPerson) as MyPerson[],
    facts = remembered.filter(isFact) as MyFact[]
  const doIt = async (...changes: Change[]) => {
    const undo = undoOf(remembered, changes)
    await Promise.all(changes.map((one) => save(one)))
    return () => Promise.all(undo.map((one) => save(one)))
  }
  const change = (one: Mine, body: Record<string, unknown>, words = one.words) =>
    doIt(
      nextOf(asChange(one), {
        words,
        body: Object.fromEntries(Object.entries({ ...one.body, ...body }).filter(([, is]) => is !== undefined)),
      }),
    )
  return {
    loading,
    fault,
    isOn: remembers,
    people,
    /** About themselves, the newest first. What's over isn't there. */
    facts: facts.filter(({ body }) => !body.about && !isOver(body)),
    /** What it knows about one of them. */
    about: (one: MyPerson) =>
      facts.filter(({ body }) => body.about !== undefined && !isOver(body) && isSamePerson(body.about, one)),
    /** Those that never stand where somebody beside them could read them by chance. They're one press away. */
    isPrivate: ({ words, body }: Pick<Fact, 'words' | 'body'>) =>
      Boolean(body.close) ||
      Boolean(body.quiet) ||
      isClose(words) ||
      people.some((one) => one.body.quiet && body.about !== undefined && isSamePerson(body.about, one)),
    line: lineOf,
    from: fromOf,
    forget: (one: Mine) =>
      doIt(
        ...asForgotten(
          isPerson(one) && !isTwice(people, one) ? linesToForget(everything, { called: one.words }) : [asChange(one)],
        ),
      ),
    /** What it asks first, with what would really be lost. */
    asksToForgetAll: askToForgetAll(everything),
    hasAny: remembered.length > 0,
    forgetAll: async () => {
      await forgetThisComputer()
      return doIt(...asForgotten(linesToForget(everything, 'everything')))
    },
    /** They wrote over a line. Nothing happens with a password in it: then it says why. */
    write: async (one: MyFact, words: string) => {
      const its = words.trim().slice(0, MOST_FACT)
      if (isSecret(its)) return { why: NO_SECRETS }
      if (!its) return { why: undefined }
      return {
        undo: await change(
          one,
          { from: { at: new Date().toISOString(), by: 'typed' }, close: isClose(its) || undefined },
          its,
        ),
      }
    },
    bringUp: (one: Mine, may: boolean) => change(one, { quiet: may ? undefined : true }),
    write_to: (one: MyPerson, how: Tone | undefined) => change(one, { how }),
    /** What they call them, and what they're really called. */
    call: (one: MyPerson, { called, name }: { called?: string; name?: string }) =>
      change(
        one,
        { ...(name !== undefined && { name: name.trim().slice(0, MOST_NAME) || undefined }) },
        called?.trim() ? calledAs(called).slice(0, MOST_NAME) : one.words,
      ),
    dropPlace: (one: MyPerson, place: Place) => change(one, { at: one.body.at?.filter((its) => its !== place) }),
    /** The one they write to now stands first. */
    usePlace: (one: MyPerson, place: Place) =>
      change(one, { at: [place, ...(one.body.at ?? []).filter((its) => its !== place)] }),
    /** The first day's boxes, and "Add somebody". */
    tell: (words: string) => {
      if (!remembers || !words.trim() || isSecret(words) || (isClose(words) && !SAYS_REMEMBER.test(words))) return
      const spoken = toldHereForInput(words, everything)
      if (spoken) return doIt(spoken)
    },
    add: (called: string, name?: string, app?: string) => {
      if (!remembers || !called.trim() || isSecret([called, name, app].join(' '))) return
      return doIt(tellPerson([], { called, name, app }, { at: new Date().toISOString(), by: 'typed' }))
    },
  }
}
/** Two of one name are two rows, and each says more than the name. */
export const isTwice = (people: readonly MyPerson[], one: MyPerson) =>
  people.some((other) => other.id !== one.id && isSamePerson(one.words, other))
export type { Told }
