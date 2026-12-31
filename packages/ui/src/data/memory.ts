// What Kakite remembers, on the device: what they tell it is done at once and without internet, every line can be taken back, and "How did you know that?" has an answer.
// Whoever draws it takes everything from here: the words, the lines, and what a press does.
import type { Reader } from '@kakite/core/cards'
import type { Job } from '@kakite/core/jobs'
import {
  addressOf,
  askToForgetAll,
  asForgotten,
  calledAs,
  fromOf,
  inside,
  isClose,
  isFact,
  isOver,
  isPerson,
  isSamePerson,
  isSecret,
  lineOf,
  linesTogether,
  linesToForget,
  NO_SECRETS,
  SAYS_REMEMBER,
  tellFact,
  tellPerson,
  tellQuiet,
  toldToKeep,
  type Fact,
  type Told,
} from '@kakite/core/memory'
import { bareName, MOST_FACT, MOST_NAME, nextOf, type Body, type Change, type Place } from '@kakite/core/things'
import type { Tone } from '@kakite/core/ways'
import { sayHere, type KnownHere } from '@kakite/core/known-here'
import { useQuery } from '@tanstack/react-query'
import { asChange, useSave, useThings, type Mine } from './things.ts'
import { device } from './this-device.ts'
import type { Engine } from '../engine/engine.ts'
import { useEngine } from '../use/provider.tsx'
import { useWays } from '../use/me.ts'

export type MyPerson = Mine & { kind: 'person'; body: Body<'person'> }
export type MyFact = Mine & { kind: 'fact'; body: Body<'fact'> }
const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/* ---------- something they said that nobody has to think about ---------- */

/** What there is to say, in the words that stand there. `line`: what it's about. `from`: where that's from. `undo`: puts it back. `asks`: nothing has happened yet, and this is what happens after a yes. */
export type ToldBack = {
  says: string
  line?: string
  from?: string
  undo?: Change[]
  asks?: { yes: string; says: string; changes: Change[] }
  /** These can be forgotten right there. */ lines?: Change[]
  /** What they signed doesn’t stay on the screen either. */ hides?: true
}
/** The four small headings. */
export const I_REMEMBER = 'I’ll remember',
  I_REMEMBERED = 'I remembered',
  I_FORGOT = 'I’ve forgotten that.',
  IS_OFF = 'You switched off that I remember new things.',
  NOT_THIS = 'You don’t want this kept, so I won’t remember that either.'

const back = (before: Change, now: Change) => nextOf(now, { words: before.words, body: before.body, gone: before.gone })
/** Every one of these again as it was. New ones are gone. */
export const undoOf = (all: readonly Mine[], changes: readonly Change[]) =>
  changes.map((now) => {
    const was = all.find(({ id }) => id === now.id)
    return was ? back(asChange(was), now) : nextOf(now, { words: '', gone: true })
  })

/** What it knew for this one, before they asked for it: the lines that stand in its answer, and whoever it wrote to. */
type Readers = readonly { reader: Reader; app?: string | undefined }[]
export function usedIn(
  all: readonly Mine[],
  job: Pick<Job, 'id' | 'remembered'> | undefined,
  readers: Readers = [],
): Mine[] {
  if (!job) return []
  return all.filter(
    (one) =>
      job.remembered?.includes(one.id) ||
      (isPerson(one) && one.body.from.job !== job.id && readers.some(({ reader, app }) => isTo(one, reader, app))),
  )
}
const learnedIn = (all: readonly Mine[], job: string) =>
  all.filter((one) => (isPerson(one) || isFact(one)) && one.body.from.job === job)

const asks = (says: string, yes: string, changes: Change[]): { told: ToldBack; changes: Change[] } => ({
  told: { says, asks: { says, yes, changes } },
  changes: [],
})
/** What Kakite did last and lies in front of them, and who that went to. */
export type InFront = { job: Pick<Job, 'id' | 'remembered' | 'isUnkept'>; readers: Readers }
/** Nothing, when it's for the writer to find out. */
export function toldHere(
  engine: Engine,
  all: readonly Mine[],
  said: string,
  { isSigned, front: { job, readers } = {} }: { isSigned: boolean; front?: Partial<InFront> | undefined },
): { told: ToldBack; changes: Change[] } | undefined {
  const used = usedIn(all, job, readers),
    its = [...used, ...(job ? learnedIn(all, job.id) : [])],
    everything = all.map(asChange)
  const told = toldToKeep(said, {
    zone: zoneHere(),
    isAbout: its.length > 0,
    knows: (called) => linesToForget(everything, { called }).length > 0,
  })
  if (!told) return undefined
  const from = {
    at: new Date().toISOString(),
    by: isSigned ? ('signed' as const) : ('typed' as const),
    said: said.trim().slice(0, MOST_FACT),
  }
  const keeps = (change: Change) => ({
    told: { says: I_REMEMBER, line: lineOf(change), undo: undoOf(all, [change]) },
    changes: [change],
  })
  const forgets = (lines: Change[], says = I_FORGOT) => {
    const changes = asForgotten(lines)
    return { told: { says, undo: undoOf(all, changes) }, changes }
  }
  if (told.is === 'secret') return { told: { says: NO_SECRETS, hides: true }, changes: [] }
  if (told.is === 'how') {
    const [first] = used
    return (
      first && {
        told: { says: I_REMEMBERED, line: linesTogether(used), from: fromOf(first), lines: used.map(asChange) },
        changes: [],
      }
    )
  }
  if (told.is === 'forget') {
    if (told.what === 'everything')
      return linesToForget(everything, 'everything').length
        ? asks(askToForgetAll(everything), 'Forget everything', asForgotten(linesToForget(everything, 'everything')))
        : { told: { says: 'There’s nothing I remember about you.' }, changes: [] }
    if (typeof told.what === 'object' && 'called' in told.what) {
      const name = told.what.called
      if (all.filter(isPerson).filter((one) => isSamePerson(name, one)).length > 1)
        return { told: { says: 'Which one? Choose them in Contacts and memories.' }, changes: [] }
    }
    const lines = told.what === 'that' ? its.map(asChange) : linesToForget(everything, told.what)
    // It isn't one of these lines. A note, perhaps, or something in an app.
    if (!lines.length) return undefined
    return forgets(
      lines,
      typeof told.what === 'object' && 'called' in told.what ? `I’ve forgotten ${inside(told.what.called)}.` : I_FORGOT,
    )
  }
  if ('called' in told && all.filter(isPerson).filter((one) => isSamePerson(told.called, one)).length > 1)
    return { told: { says: 'Which one? Choose them in Contacts and memories.' }, changes: [] }
  if ('called' in told && told.is !== 'person') {
    const isQuiet = told.is === 'quiet',
      change = tellQuiet(everything, told.called, isQuiet, from),
      who = inside(told.called)
    return change
      ? {
          told: {
            says: isQuiet ? `I’ll never bring up ${who}.` : `I may bring up ${who} again.`,
            undo: undoOf(all, [change]),
          },
          changes: [change],
        }
      : { told: { says: 'It’s like that already.' }, changes: [] }
  }
  if (!engine.me.ways().remembers) return { told: { says: IS_OFF }, changes: [] }
  if (job?.isUnkept) return { told: { says: NOT_THIS }, changes: [] }
  if (told.is === 'person')
    return keeps(tellPerson(everything, { called: told.called, name: told.name, app: told.app }, from))
  // "Make a note that I'm ill" is a note.
  if (isClose(told.words) && !SAYS_REMEMBER.test(said)) return undefined
  return keeps(tellFact(everything, told, from))
}

/* ---------- for whoever draws it ---------- */

const isTo = (one: { body: Body<'person'> }, reader: Reader, app: string | undefined) => {
  const { name } = reader,
    address = addressOf(reader)
  return (one.body.at ?? []).some((place) =>
    address && place.address
      ? place.address.toLowerCase() === address.toLowerCase()
      : !address && place.app === app && bareName(place.called ?? '') === bareName(name),
  )
}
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

const HERE = ['known-here']
/** Goes with everything else, when everything goes. What it learned about a computer can't be put back. */
export const forgetThisComputer = () =>
  device()
    .knows?.forget()
    .catch(() => []) ?? Promise.resolve([])
/** "Gmail is signed in, in Zen." Nothing at all where a page can't know it: on the web and on a phone. */
export function useKnownHere() {
  const engine = useEngine(),
    { knows } = device(),
    all =
      useQuery({
        queryKey: HERE,
        queryFn: () => knows!.now(),
        enabled: Boolean(knows),
        networkMode: 'always',
        staleTime: 0,
        refetchOnWindowFocus: 'always',
      }).data ?? []
  return {
    can: Boolean(knows),
    all,
    line: sayHere,
    forget: async (one?: KnownHere) => {
      if (knows) engine.asks.setQueryData(HERE, await knows.forget(one?.name))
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
