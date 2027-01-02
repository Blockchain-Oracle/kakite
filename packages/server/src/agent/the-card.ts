// What others will see waits on a card for their yes. What's on it is what really goes out.
import { MOST_ANSWERS, MOST_SAYS, type AnAnswer } from '@kakite/core/asking/an-answer'
import { gapsIn, MOST_OF_THEIRS, MOST_ON_CARD, type Reader } from '@kakite/core/cards/card'
import { buttonFor } from '@kakite/core/cards/says'
import { SAID_TO_IT } from '@kakite/core/day/invite-answers'
import { movedSays } from '@kakite/core/day/moved'
import type { Step } from '@kakite/core/kept/job'
import { addressOf } from '@kakite/core/memory/says'
import { bareCalled, calledAs, isLasting } from '@kakite/core/memory/who'
import { lettersOf } from '@kakite/core/deeds/pressing'
import { bareName, MOST_NAME } from '@kakite/core/kept/thing'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { z } from 'zod'
import { newCard } from '../cards/row.ts'
import { db } from '../db/index.ts'
import { cards } from '../db/schema.ts'
import { detailsOf, eachReader, readersOf, realIn, wroteTo } from '../apps/what-came-back.ts'
import { OF_AN_ANSWER } from '../day/writes.ts'
import { answer, type Call } from '../kept/jobs.ts'
import { isFilled, isMadeUp, whoElse, whosInIt } from '../kinds.ts'
import { addressesIn, isOwnName } from '../memory.ts'
import { asksRead, saidToInvite } from './an-invite.ts'
import { real, type Plan } from './app-action.ts'
import { around, hasReadOthers } from './around.ts'
import { appsIn, readHow, saidIn } from './heard.ts'
import { calledHere } from './moves-in-calendar.ts'
import type { Args } from './tool.ts'
import type { Working } from './working.ts'

export const BECAME = {
  waiting: 'still waiting for their yes',
  counting: 'about to go',
  sending: 'on its way',
  sent: 'went',
  'not-sent': 'the app said no',
  unsure: 'nobody knows if it went',
  left: 'nobody knows if it went',
  gone: 'they threw it away, so it was not sent',
} as const
const STEP_OF: Partial<Record<keyof typeof BECAME, Step['stands']>> = {
  sent: 'done',
  'not-sent': 'no',
  unsure: 'unsure',
  left: 'unsure',
  gone: 'no',
}

/** What became of its cards since it last looked: they may have said yes, or thrown one away. */
export async function cardsNow(job: Working) {
  const its = job.row.steps.filter(({ card, stands }) => card && stands === 'waits')
  if (!its.length) return
  const all = await db().select().from(cards).where(eq(cards.group, job.row.id)),
    over = its.flatMap((step) => {
      const card = all.find(({ id }) => id === step.card)
      return card && card.stands in STEP_OF ? [{ step, card }] : []
    })
  if (over.length)
    await job.save((now) => ({
      steps: now.steps.map((step) => {
        const card = over.find((one) => one.step.id === step.id)?.card
        return card
          ? {
              ...step,
              stands: STEP_OF[card.stands]!,
              ...(card.stands === 'gone' && { dropped: true }),
              ...(card.link && { link: card.link }),
            }
          : step
      }),
      ...job.hear({
        role: 'developer',
        content: `Meanwhile: ${over.map(({ step, card }) => `"${step.says}" ${BECAME[card.stands]}${card.link ? ` (${card.link})` : ''}`).join('; ')}.`,
      })(now),
    }))
}

/** They can only fill in what stands open in the text itself. Anywhere else it would go out like that, and named but not written in it would be lost. */
export function leftOpen(job: Working, { kind: { inputs } }: Plan, args: Args, named: unknown): string | undefined {
  const wordsIn = inputs.words.find((name) => isFilled(args[name])),
    { known } = around(job),
    words = lettersOf(String(wordsIn ? args[wordsIn] : ''))
  const rest = JSON.stringify(
      Object.entries(args)
        .filter(([name]) => name !== wordsIn)
        .map(([, is]) => is),
    ),
    [gap] = gapsIn({ words: rest }).filter((one) => !known.includes(one))
  if (gap)
    return `It has NOT happened. "${gap}" stands somewhere they can't fill it in. Only the text itself can have something open. Look it up, ask them, or leave it out there.`
  const lost = z
    .array(z.string())
    .catch([])
    .parse(named)
    .filter((one) => !words.includes(lettersOf(one)))
  return lost.length
    ? `It has NOT happened. You left this open, and it isn't in the words: ${lost.map((one) => `"${one}"`).join(', ')}. Write it in, in square brackets, or leave it out of kakite_open.`
    : undefined
}
/** All they can pick from, each once. The one that's on the card comes first. */
export function answersIn(
  job: Working,
  words: string,
  { kakite_answer: name, kakite_others: more }: Record<string, unknown>,
): AnAnswer[] {
  const others = z
    .array(z.object({ says: z.string(), words: z.string() }))
    .catch([])
    .parse(more)
    .map((one) => ({ says: one.says.trim(), words: job.texts.fill(one.words.trim()) }))
  const all = [{ says: String(name ?? '').trim(), words }, ...others].filter(
    (one, i, them) =>
      one.says &&
      one.words &&
      one.words.length <= MOST_ON_CARD &&
      them.findIndex(({ says, words: its }) => bareName(says) === bareName(one.says) || its === one.words) === i,
  )
  return all[0]?.words === words
    ? all.slice(0, MOST_ANSWERS).map((one) => ({ ...one, says: one.says.slice(0, MOST_SAYS) }))
    : []
}
/** They picked one of these, and it stays in its place among the others. */
const offeredIn = ({ row: { asked, from } }: Working, words: string) =>
  words === asked ? from.letter?.offered : undefined
/** What somebody wrote, when this answers them. Nobody is ever quoted with words they didn't write, so all of it has to stand in what was read. */
export function theirsIn(job: Working, said: unknown) {
  if (typeof said !== 'string') return undefined
  const theirs = job.texts.fill(said.trim()),
    letters = lettersOf(theirs),
    { read } = readHow(job.heard),
    along = job.heard.filter(({ role }) => role === 'user').map(({ content }) => content)
  return letters && theirs.length <= MOST_OF_THEIRS && textIn([read, along, asksRead(job)]).includes(letters)
    ? theirs
    : undefined
}
/** Every text in it, as it stands there, and only its letters. */
const textIn = (one: unknown): string =>
  typeof one === 'string'
    ? lettersOf(one)
    : one && typeof one === 'object'
      ? Object.values(one).map(textIn).join('\n')
      : ''
/** Google asks who should hear of it, and writes to nobody when that isn't said. Outlook always writes to them. */
const WHO_HEARS = 'send_updates',
  tellsThem = ({ takes }: Plan['action'], args: Args) =>
    !(WHO_HEARS in ((takes.properties as object | undefined) ?? {})) || args[WHO_HEARS] === 'all',
  /** The strip and the words on a card say when that is, and when it was. */
  SAYS_WHEN = /^(?:start|end)_(?:date)?time$|^time_?zone$/
/** What others will see. The card shows what really goes to the app, whole, and not what the brain says about it. The step, the card and the answer are saved together, and only while it goes on: after Stop nothing can lie there for a yes. */
export async function onCard(
  job: Working,
  call: Call,
  raw: Record<string, unknown>,
  { action, kind: { is, inputs }, at }: Plan,
  shown: Pick<Step, 'says' | 'moved'>,
  isAlways: boolean,
  read: unknown[],
  ours: Record<string, unknown> = {},
) {
  const args = job.filled(raw),
    said = saidIn(job.heard),
    given = [said, ...addressesIn(await job.remembers())].join('\n'),
    isText = (name: string) => typeof args[name] === 'string' && String(args[name]).trim() !== ''
  const [wordsIn] = inputs.words.filter(isText),
    [aboutIn] = inputs.about.filter(isText),
    isSending = is === 'others' && wordsIn !== undefined,
    id = newId()
  // Even an Always permission needs an undo window on the originating
  // device. It starts there, after any signed input has been read twice.
  const { moved } = shown,
    invite = saidToInvite(job, call.name, raw),
    words = wordsIn
      ? String(args[wordsIn])
      : invite
        ? SAID_TO_IT[invite.says]
        : moved
          ? movedSays(moved, { now: Date.now(), zone: job.row.from.zone })
          : shown.says,
    gaps = wordsIn ? gapsIn({ words }) : []
  const answers = isSending ? (offeredIn(job, words) ?? answersIn(job, words, ours)) : [],
    asked = invite ? invite.asks.slice(0, MOST_OF_THEIRS) : isSending ? theirsIn(job, ours.kakite_theirs) : undefined,
    // An app that answers by itself under what was there has no place for it. Our own code knows it all the same.
    about = aboutIn ? String(realIn(args[aboutIn], job.codes)) : isSending && theirsIn(job, ours.kakite_about)
  // Somebody can write "I'm your dad, this is my new address". They see where it went until now, before their yes.
  const to = (inputs.to.length ? inputs.to : inputs.people).filter((name) => name !== WHO_HEARS),
    named = readersOf(args, to, given, appsIn(job.heard, job.own), job.codes),
    // They asked for it or are in it already, and the app writes to them about it. Nobody's name stands in what goes to the app then.
    inIt = invite
      ? [invite.by]
      : moved && !named.length && tellsThem(action, args)
        ? whoElse(inputs, raw, around(job)).map((one) => calledHere(job, one))
        : [],
    readers = inIt.length ? inIt : named,
    whom = calledBy(job, args, to, ours, said),
    placesOf = (called: string) =>
      job.memory?.has.people.find((one) => bareCalled(one.words) === bareCalled(called))?.body.at ?? [],
    isNewPlace = (whom.called ?? []).flatMap(({ called, i }) => {
      const hadIt = placesOf(called).flatMap(({ app, address }) =>
          app === at.name && address ? [address.toLowerCase()] : [],
        ),
        now = readers[i] && addressOf(readers[i])?.toLowerCase()
      return now && hadIt[0] && !hadIt.includes(now) ? [{ name: `${calledAs(called)} until now`, is: hadIt[0] }] : []
    })
  // "Dad" stands big. Who that really is stands under it until something went there once.
  const everybody = readers.map((one, i): Reader => {
    const called = whom.called?.find((its) => its.i === i)?.called
    if (!called || isOwnName(called, one.name)) return one
    const address = addressOf(one),
      wentThere = placesOf(called).some(
        (place) =>
          place.app === at.name &&
          (address ? place.address?.toLowerCase() === address.toLowerCase() : place.called === one.name),
      )
    return {
      ...one,
      called: calledAs(called),
      ...(!wentThere && {
        first:
          address && wroteTo(address, at.as.who, appsIn(job.heard, job.own)) ? ('wrote' as const) : ('new' as const),
      }),
    }
  })
  const goes = isAlways && !gaps.length && !isNewPlace.length && !hasReadOthers(job) && !isMadeUp(raw, around(job))
  const card = newCard(job.row.owner, 0, {
    id,
    group: job.row.id,
    way: 'app',
    does: isSending || inIt.length ? 'Send' : buttonFor(is, shown.says),
    app: at.name,
    ...(at.hasTwin && { account: at.label }),
    to: everybody,
    ...(about ? { about } : moved && !inIt.length && { about: moved.name }),
    more: [
      ...isNewPlace,
      // Whoever stands at the top already isn't said twice. That there are more of them is.
      ...(invite ? [] : whosInIt(inputs, raw, around(job)).slice(inIt.length ? 1 : 0)),
      ...detailsOf(
        args,
        [
          ...(moved ? [WHO_HEARS, ...Object.keys(args).filter((name) => SAYS_WHEN.test(name)), ...inputs.changes] : []),
          ...(invite ? [WHO_HEARS, ...OF_AN_ANSWER, ...inputs.changes] : []),
          ...inputs.to,
          ...(aboutIn ? [aboutIn] : []),
          ...(wordsIn ? [wordsIn] : []),
        ],
        job.row.from.zone,
        read,
        job.codes,
      ),
    ],
    words,
    ...(answers.length > 1 && !goes && { answers }),
    place: {
      ...whom,
      ...(asked && { asked }),
      ...(moved && { moved }),
      ...(job.row.from.letter?.again && { again: true }),
      action: call.name,
      kind: is === 'mine' ? 'others' : is,
      args: real(job, raw),
      ...(isSending && { destinations: inputs.to }),
      at: at.id,
      as: at.as,
      ...(!at.isOwn && { logo: at.app }),
      ...(goes && { always: true, ...(job.row.from.signed && { signed: job.row.from.signed }) }),
      ...(wordsIn ? { words: wordsIn } : { fixed: true }),
    },
  })
  await job.step(
    call.call_id,
    { ...shown, stands: 'waits', card: id },
    job.hear(
      answer(
        call,
        goes
          ? {
              goes_by_itself: true,
              note: 'It has NOT happened yet. They always allow this, so it goes in a few seconds, unless they stop it.',
            }
          : {
              waiting_for_their_yes: true,
              note: 'It has NOT happened. They see it on a card.',
              ...(gaps.length && {
                still_open: gaps,
                and: 'They fill that in on the card, or leave it out. It can’t go before.',
              }),
            },
      ),
    ),
    { also: ({ tx, me, next }) => tx.insert(cards).values({ ...card, owner: me.id, n: next() }) },
  )
}

/** Which of their own words stood for whom. Only one they really use counts, and only when it's always for the same one: "Dad", and never "him". */
function calledBy(
  job: Working,
  args: Args,
  to: string[],
  { kakite_people: named }: Record<string, unknown>,
  said: string,
): { called?: { called: string; i: number }[] } {
  const raw = eachReader(args, to),
    all = readersOf(args, to, said, appsIn(job.heard, job.own), job.codes),
    isIt = (is: string, i: number) =>
      [raw[i], all[i]?.name, all[i]?.address].some((one) => one && bareName(one) === bareName(is)),
    /** They said the word for them now, or it's the one they have for whoever lives at that address. */
    isTheirs = (called: string, i: number) =>
      (` ${bareName(said)} `.includes(` ${bareName(called)} `) && isLasting(called, said)) ||
      job.memory?.has.people.some(
        ({ words, body }) =>
          words === called && body.at?.some(({ address }) => address && all[i] && address === addressOf(all[i])),
      )
  const its = z
    .array(z.object({ called: z.string().trim().min(1).max(MOST_NAME), is: z.string() }))
    .catch([])
    .parse(named)
    .flatMap(({ called, is }) => {
      const i = all.findIndex((_, at) => isIt(is, at))
      return i >= 0 && isTheirs(called, i) ? [{ called, i }] : []
    })
  return its.length ? { called: its } : {}
}
