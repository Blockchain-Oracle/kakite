// What Kakite remembers: somebody they write to, and plain sentences about them. Here is what may never become one, what a sentence says by itself, and the words people see.
// It only ever holds what's true, never what to do. What's in front of them always goes first.
import {
  bareName,
  MOST_FACT,
  MOST_NAME,
  MOST_PLACES,
  newThing,
  nextOf,
  type Body,
  type Change,
  type From,
  type Place,
  type Thing,
} from '../kept/thing.ts'
import { isClose } from './never.ts'
import { bareCalled, calledAs, isSameLine, isSamePerson } from './who.ts'

export type Person = { id: string; words: string; body: Body<'person'> }
export type Fact = { id: string; words: string; body: Body<'fact'> }
export type Kept = Pick<Thing, 'id' | 'kind' | 'words' | 'body'>
export const isPerson = <T extends Pick<Kept, 'kind'>>(one: T): one is T & { kind: 'person'; body: Body<'person'> } =>
  one.kind === 'person'
export const isFact = <T extends Pick<Kept, 'kind'>>(one: T): one is T & { kind: 'fact'; body: Body<'fact'> } =>
  one.kind === 'fact'

/* ---------- making them ---------- */

const cut = (said: string) => said.trim().slice(0, MOST_FACT)
export const newFact = (words: string, body: Body<'fact'>): Change =>
  newThing('fact', words, {
    ...body,
    ...(isClose(words) && { close: true as const }),
    from: { ...body.from, ...(body.from.said && { said: cut(body.from.said) }) },
  })
export const newPerson = (words: string, body: Body<'person'>): Change =>
  newThing('person', words.slice(0, MOST_NAME), {
    ...body,
    from: { ...body.from, ...(body.from.said && { said: cut(body.from.said) }) },
  })

/* ---------- told something, on a device or by way of the brain. `all`: every line there is now ---------- */

export const lines = (all: readonly Change[]) => all.filter(({ gone }) => !gone)
/** "Mum is Ngozi, we use WhatsApp." */
export function tellPerson(
  all: readonly Change[],
  { called, name, app }: { called: string; name?: string | undefined; app?: string | undefined },
  from: From,
): Change {
  const had = lines(all)
      .filter(isPerson)
      .find((one) => isSamePerson(called, one)),
    its = name?.trim().slice(0, MOST_NAME),
    place: Place | undefined = app
      ? { app, ...(its && app !== 'Email' && { called: its }), times: 0, last: from.at }
      : undefined
  if (!had)
    return newPerson(calledAs(called), {
      ...(its && bareName(its) !== bareCalled(called) && { name: its }),
      ...(place && { at: [place] }),
      from,
    })
  // Somebody else is that now: the places of the one before go with them.
  const { at = [], was: _, ...body } = had.body,
    isAnother = Boolean(its && body.name && bareName(its) !== bareName(body.name)),
    stays = isAnother ? [] : at,
    there = place && stays.find((one) => one.app === place.app),
    top = there ?? place
  const now = [...(top ? [top] : []), ...stays.filter((one) => one !== there)].slice(0, MOST_PLACES)
  return nextOf(had, {
    body: {
      ...body,
      ...(its && bareName(its) !== bareCalled(had.words) && { name: its }),
      ...(now.length && { at: now }),
      from,
    },
  })
}
/** "You're in Lisbon" and "You're in Rome", "Your sister lives in Porto" and "Your sister lives in Oslo": only one of them can be true now. */
const WHERE_SOMEBODY_IS = /^(.{1,60}?(?:[’']re|[’']s| are| is| live| lives) in) /iu,
  whereSaid = (line: string) =>
    WHERE_SOMEBODY_IS.exec(line)?.[1]
      ?.toLowerCase()
      .replaceAll(/ are\b|[’']re\b/g, ' are')
/** The new line takes the old one's place, and never stands beside it. */
export function tellFact(
  all: readonly Change[],
  {
    words,
    about,
    until,
    isHow,
    topic,
    insteadOf,
  }: {
    words: string
    about?: string | undefined
    until?: string | undefined
    isHow?: boolean | undefined
    topic?: string | undefined
    insteadOf?: string | undefined
  },
  from: From,
): Change {
  const where = whereSaid(words),
    had = lines(all)
      .filter(isFact)
      .find(
        (one) =>
          isSameLine(one.words, words) ||
          (insteadOf && isSameLine(one.words, insteadOf)) ||
          (topic && one.body.topic === topic) ||
          (where && whereSaid(one.words) === where),
      )
  const fresh = newFact(words.slice(0, MOST_FACT), {
    ...(about && { about: calledAs(about).slice(0, MOST_NAME) }),
    ...(isHow && { isHow }),
    ...(topic && { topic }),
    ...(until && { until }),
    from,
  })
  return had
    ? nextOf(had, { words: fresh.words, body: had.body.quiet ? { ...fresh.body, quiet: true } : fresh.body })
    : fresh
}
/** "Never bring up Tom", and "You can bring up Tom". Nothing, when that's how it is. */
export function tellQuiet(all: readonly Change[], called: string, isQuiet: boolean, from: From): Change | undefined {
  const had = lines(all)
    .filter(isPerson)
    .find((one) => isSamePerson(called, one))
  if (!isQuiet) {
    if (!had?.body.quiet) return undefined
    const { quiet: _, ...body } = had.body
    // Somebody it only knew so as not to say a word about them.
    return !body.name && !body.at?.length ? nextOf(had, { words: '', gone: true }) : nextOf(had, { body })
  }
  return had
    ? had.body.quiet
      ? undefined
      : nextOf(had, { body: { ...had.body, quiet: true } })
    : newPerson(calledAs(called), { quiet: true, from })
}
