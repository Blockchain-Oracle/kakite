// A letter that waits for their yes also lies in that app's own drafts, when it keeps any. It's there for them alone, and nothing about the yes depends on it.
// Tried for real in Gmail: context/tools/apps/drafts.mjs. No app's name stands here. An app that can't show a draft again and take it away gets none, or old ones would stay behind.
import { createHash } from 'node:crypto'
import { gapsIn } from '@kakite/core/cards/card'
import { isStillAs, oneOf, type As, type Connected } from './apps/connected.ts'
import { findIn, runIn, whereIs } from './apps/asking-them.ts'
import type { Action } from './apps/composio.ts'
import { linkIn } from './apps/what-came-back.ts'
import { isFilled, sorted, type Pay, type Sorted } from './kinds.ts'
import { giveBack, take } from './limits.ts'
import { sentIn } from './sent-there.ts'
import type { Leaving } from './ways-out.ts'

/** `of`: the print of the card it was made from. `looks`: how it looked right after that, so it shows when they've changed it there themselves. `none`: this one isn't kept there, or it's theirs by now. `making`: one was being put there, and nobody has said yet how that ended. `told`: they know that we couldn't look. `talk`: the conversation it lies in there, and `since` when it was put there, so it can be found once it's sent. `sent`: they sent it from there themselves, and when, if the app says so. `gone`: it isn't there any more, and nobody knows why. `look`: the card is in front of them again, so somebody should look, and `lookedAt` when that was asked last. */
export type Draft = {
  of?: string
  id?: string
  link?: string
  looks?: string
  none?: boolean
  isTheirs?: boolean
  making?: boolean
  told?: boolean
  talk?: string
  since?: string
  sent?: string | true
  gone?: boolean
  look?: boolean
  lookedAt?: string
  tries?: number
  /** Somebody is at it until then. */ until?: string
}

const IS_DRAFT = /draft/i,
  A_TALK = /thread|conversation/i,
  STILL_TRUE_MS = 3_600_000,
  A_QUESTION_MICROS = 60_000
type Shape = { type?: string; items?: unknown }
const takesOf = ({ takes }: Action) => (takes.properties ?? {}) as Record<string, Shape>,
  needsOf = ({ takes }: Action) => (takes.required ?? []) as string[]
const has = ({ tags }: Action, tag: string) => tags.includes(tag)

/** How this app keeps drafts. `id`: what it calls the one it means. `talk`: how a whole conversation is read there, if it can be. */
type Ways = {
  makes: { action: Action; kind: Sorted }[]
  reads: Action
  takesAway: Action
  id: string
  talk?: { action: Action; id: string }
}
const known = new Map<string, { at: number; ways: Ways | undefined }>()
async function waysOf(at: Connected, person: string): Promise<Ways | undefined> {
  const had = known.get(at.app)
  if (had && Date.now() - had.at < STILL_TRUE_MS) return had.ways
  const found = await findIn(
    [at],
    [
      `Save a message as a draft in ${at.name}, without sending it`,
      `Read one draft in ${at.name}`,
      `Delete a draft in ${at.name}`,
      `Read one conversation in ${at.name}, with all its messages`,
    ],
  )
  const takesAway = found.find(
      (one) =>
        has(one, 'destructiveHint') && needsOf(one).length === 1 && IS_DRAFT.test(`${one.name} ${one.description}`),
    ),
    [id] = takesAway ? needsOf(takesAway) : [],
    reads = found.find((one) => has(one, 'readOnlyHint') && needsOf(one).length === 1 && needsOf(one)[0] === id),
    talk = found.find(
      (one) => has(one, 'readOnlyHint') && needsOf(one).length === 1 && A_TALK.test(needsOf(one)[0]!) && one !== reads,
    )
  let ways: Ways | undefined
  if (takesAway && reads && id) {
    const pay: Pay = async (work) => {
      const held = await take({ id: person, guest: false }, 'thinking', A_QUESTION_MICROS, { least: 1 })
      let spent = 0
      try {
        return await work((micros) => {
          spent += micros
        })
      } finally {
        await giveBack(held, person, spent, spent)
      }
    }
    const makes = await Promise.all(
      found
        .filter((one) => IS_DRAFT.test(one.name) && has(one, 'createHint') && !has(one, 'destructiveHint'))
        .map(async (action) => ({ action, kind: await sorted(action, false, person, pay) })),
    )
    // Its name says draft, and whoever sorts it says that nobody else sees it. Both, or it isn't one.
    ways = {
      makes: makes.filter(({ kind }) => kind.is === 'mine'),
      reads,
      takesAway,
      id,
      ...(talk && { talk: { action: talk, id: needsOf(talk)[0]! } }),
    }
  }
  known.set(at.app, { at: Date.now(), ways: ways?.makes.length ? ways : undefined })
  return known.get(at.app)!.ways
}

const asked = (value: unknown, { type }: Shape) =>
  type === 'array' && !Array.isArray(value)
    ? [value]
    : type === 'string' && Array.isArray(value)
      ? value.length === 1
        ? value[0]
        : undefined
      : value
/** The same letter, in the words of the action that makes a draft. Nothing at all when a part of it would be lost. */
export function asDraft(
  { words, place }: Pick<Leaving, 'words' | 'place'>,
  sends: Sorted['inputs'],
  { action, kind }: Ways['makes'][number],
): Record<string, unknown> | undefined {
  const { args, words: wordsIn } = place as { args: Record<string, unknown>; words?: string },
    takes = takesOf(action),
    its: Record<string, unknown> = {}
  const free = (some: string[]) => some.find((name) => name in takes && !(name in its) && !isFilled(args[name]))
  for (const [name, value] of Object.entries({ ...args, ...(wordsIn && { [wordsIn]: words }) })) {
    const role =
        name === wordsIn
          ? kind.inputs.words
          : sends.to.includes(name)
            ? kind.inputs.to
            : sends.about.includes(name)
              ? kind.inputs.about
              : [],
      as = name in takes ? name : isFilled(value) ? free(role) : undefined
    if (as) its[as] = asked(value, takes[as]!)
    if (isFilled(value) && (!as || its[as] === undefined)) return undefined
  }
  return needsOf(action).every((name) => isFilled(its[name])) ? its : undefined
}

const camel = (name: string) => name.replaceAll(/_(\w)/g, (_, one: string) => one.toUpperCase())
/** What the app calls the new one: the nearest thing with that name. */
function idIn(data: unknown, names: string[]): string | undefined {
  for (let level: unknown[] = [data]; level.length;) {
    const all = level.filter((one): one is Record<string, unknown> => typeof one === 'object' && one !== null)
    for (const key of names) for (const one of all) if (typeof one[key] === 'string' && one[key]) return one[key]
    level = all.flatMap((one) => Object.values(one))
  }
  return undefined
}
const lettersOf = (text: string) => text.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '')
const holds = (data: unknown, lines: string[]) => {
  const all = lettersOf(JSON.stringify(data))
  return lines.map(lettersOf).every((line) => all.includes(line))
}
/** What it's about, and every address it goes to. */
const aroundIt = ({ about, to }: Leaving) => [
  about ?? '',
  ...to.map(({ name, address }) => address ?? name).filter((one) => one.includes('@')),
]
/** An address made for this one look isn't a part of it. */
const looksOf = (data: unknown) =>
  createHash('sha256')
    .update(
      JSON.stringify(data, (_, value: unknown) => (typeof value === 'string' && /^https?:/.test(value) ? '' : value)),
    )
    .digest('base64url')

/** What an app says about something that isn't there. Any other no only means that we can't look. */
const ISNT_THERE = /not.?found|no longer|n[o’'t]+ (?:longer )?(?:exist|available)|deleted|\bgone\b|trash/i
/** `gone`: they sent it there or threw it away. `theirs`: they've written in it. */
async function standsThere(
  { owner, draft }: Leaving,
  at: Connected,
  { reads, id }: Ways,
): Promise<'ours' | 'theirs' | 'gone' | 'unknown'> {
  const ran = await runIn(owner, at, reads.name, { [id]: draft!.id })
  return ran.worked
    ? looksOf(ran.data) === draft!.looks
      ? 'ours'
      : 'theirs'
    : ran.certain && !ran.broken && ISNT_THERE.test(ran.why)
      ? 'gone'
      : 'unknown'
}
async function where(card: Leaving) {
  const { at, as } = card.place as { at?: string; as?: As },
    its = at ? await oneOf(card.owner, at) : undefined
  // Another account by now has its own drafts, and this one doesn't belong in them.
  return its?.works && !its.isOwn && (!as || isStillAs(its, as)) ? its : undefined
}

/** It's looked at there, and taken away again. So what they never want done there holds for this too. */
const mayKeep = ({ may }: Connected, isWanted: boolean) =>
  (!isWanted || may.mine === 'always') && may.reads !== 'never' && may.gone !== 'never'

/** Brings it to how it should be: there with these words, or not there. Gives back what's to be remembered. `begins` writes down that one is being put there, and says no when somebody else is at it by now. */
export async function keepDraft(
  card: Leaving,
  isWanted: boolean,
  begins: () => Promise<boolean>,
): Promise<Draft | null> {
  const { owner, words, place, print, draft } = card
  // Whoever put it there never came back to say what it's called. So there may be one, and a second one would be worse.
  if (draft?.making) return isWanted ? { none: true } : null
  const at = await where(card)
  if (!at || !mayKeep(at, isWanted)) return { ...draft, none: true }
  const ways = await waysOf(at, owner)
  if (!ways) return { none: true }
  if (draft?.id) {
    const now = await standsThere(card, at, ways)
    if (now === 'unknown') throw new Error('nobody knows')
    if (now === 'theirs') return { ...draft, none: true, isTheirs: true }
    // They took it out themselves, so it isn't put back.
    if (now === 'gone') return isWanted ? { none: true } : null
    const ran = await runIn(owner, at, ways.takesAway.name, { [ways.id]: draft.id })
    if (!ran.worked) throw new Error('it’s still there, or nobody knows')
  }
  if (!isWanted) return null
  // With something open in it, they could send it from there like that.
  if (gapsIn({ words }).length) return { of: print }
  const sends = await whereIs([at], String(place.action)),
    send =
      sends &&
      (await sorted(sends.action, false, owner, () => Promise.reject(new Error('it was sorted for the card')))).inputs,
    its = send && ways.makes.map((one) => ({ one, args: asDraft(card, send, one) })).find(({ args }) => args)
  if (!its) return { none: true }
  if (!(await begins())) throw new Error('somebody else is at it')
  const made = await runIn(owner, at, its.one.action.name, its.args!),
    id = made.worked ? idIn(made.data, [ways.id, camel(ways.id), 'id']) : undefined
  if (!made.worked) return { none: true }
  const read = id ? await runIn(owner, at, ways.reads.name, { [ways.id]: id }) : undefined
  // What it called it isn't what it can be found by. So none are made there from now on.
  if (!id || !read?.worked || !holds(read.data, words.split('\n'))) {
    known.set(at.app, { at: Date.now(), ways: undefined })
    return { none: true }
  }
  // It's ours, and somebody or something is missing in it. They could send it from there like that, so it doesn't stay.
  if (!holds(read.data, aroundIt(card))) {
    await runIn(owner, at, ways.takesAway.name, { [ways.id]: id })
    return { none: true }
  }
  const link = linkIn(made.data),
    talk = ways.talk && idIn(read.data, [ways.talk.id, camel(ways.talk.id)])
  return {
    of: print,
    id,
    looks: looksOf(read.data),
    since: new Date().toISOString(),
    ...(talk && { talk }),
    ...(link && { link }),
  }
}

/** It isn't there any more. If they sent it from there, it lies in the same conversation. Not being able to look proves nothing. */
async function sentItself(card: Leaving, at: Connected, { talk }: Ways) {
  const { talk: where_, since } = card.draft ?? {}
  if (!talk || !where_ || !since) return undefined
  const ran = await runIn(card.owner, at, talk.action.name, { [talk.id]: where_ }).catch(() => undefined)
  return ran?.worked
    ? sentIn(ran.data, { words: card.words, to: aroundIt(card).slice(1), since, mine: at.as.who ?? undefined })
    : undefined
}

/** What became of it there, when it isn't what we put there any more. With a `why` it waits for what they say. Without one they've sent it themselves, and it's done. */
export type Changed = { draft: Draft; why?: string }
/** Asked when the card is in front of them again, and always right before it goes out. They may have sent it from there, or made it better there. Then it says so once, instead of sending the old one. Throws when it can't look: that isn't "nothing changed". */
export async function changedThere(card: Leaving): Promise<Changed | undefined> {
  if (!card.draft?.id || card.draft.none) return undefined
  const at = await where(card)
  // Then it can't go out either, and it's said why.
  if (!at) return undefined
  const ways = at.may.reads === 'never' ? undefined : await waysOf(at, card.owner),
    now = ways ? await standsThere(card, at, ways) : 'unknown'
  if (!ways || now === 'unknown') throw new Error('nobody knows')
  if (now === 'theirs')
    return {
      why: `You changed it in your ${at.name} drafts. This is still the one from here.`,
      draft: { ...card.draft, none: true, isTheirs: true },
    }
  if (now === 'ours') return undefined
  const sent = await sentItself(card, at, ways)
  return sent
    ? { draft: { none: true, sent } }
    : {
        why: `It isn’t in your ${at.name} drafts any more. Did you send it from there?`,
        draft: { none: true, gone: true },
      }
}
