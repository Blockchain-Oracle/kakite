// Something they said about what Kakite remembers, that nobody has to think about: keep this, forget that, how do you know. It is done here at once, and says what it did.
import type { Reader } from '@kakite/core/cards/card'
import type { Job } from '@kakite/core/kept/job'
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { isFact, isPerson, tellFact, tellPerson, tellQuiet } from '@kakite/core/memory/keeping'
import { asForgotten, askToForgetAll, linesToForget } from '@kakite/core/memory/forgetting'
import { addressOf, fromOf, lineOf, linesTogether } from '@kakite/core/memory/says'
import { toldToKeep } from '@kakite/core/memory/told'
import { isSamePerson } from '@kakite/core/memory/who'
import { inside, isClose, NO_SECRETS, SAYS_REMEMBER } from '@kakite/core/memory/never'
import { bareName, MOST_FACT, nextOf, type Body, type Change } from '@kakite/core/kept/thing'
import type { Engine } from './engine.ts'

export const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone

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

export const asks = (says: string, yes: string, changes: Change[]): { told: ToldBack; changes: Change[] } => ({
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

export const isTo = (one: { body: Body<'person'> }, reader: Reader, app: string | undefined) => {
  const { name } = reader,
    address = addressOf(reader)
  return (one.body.at ?? []).some((place) =>
    address && place.address
      ? place.address.toLowerCase() === address.toLowerCase()
      : !address && place.app === app && bareName(place.called ?? '') === bareName(name),
  )
}
