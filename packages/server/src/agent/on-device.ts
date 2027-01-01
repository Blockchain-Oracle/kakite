// Something is done on the computer in front of them. It does it, and we wait to hear how it went.
import { deedOf, type Ability } from '@kakite/core/deeds/index'
import type { Detail } from '@kakite/core/cards/card'
import { DEVICE_ANSWERS_WITHIN_MS, type Wanted } from '@kakite/core/kept/job'
import { leadsTo } from '@kakite/core/deeds/page'
import { lettersOf, MOST_WRITES, NOT_IN_A_PAGE } from '@kakite/core/deeds/pressing'
import { bareName } from '@kakite/core/kept/thing'
import { z } from 'zod'
import { plainName } from '../apps/what-came-back.ts'
import { answer, inTurn, isCall, type Call } from '../kept/jobs.ts'
import { isAddress, isGiven, isMadeUp } from '../kinds.ts'
import { around, hasReadOthers } from './around.ts'
import { mayI, mayTell } from './ask-them.ts'
import { argsOf, isOwnLink, saidIn } from './heard.ts'
import { HERE, type Args } from './tool.ts'
import type { Working } from './working.ts'

/** This list only makes it more careful. One that isn't on it is told apart by the computer itself. */
const BROWSERS =
  /safari|chrom|firefox|edge|brave|opera|vivaldi|arc|zen|orion|duckduckgo|browser|atlas|comet|dia|internet|web/i
const isSaid = (words: string, said: string) =>
  lettersOf(said).includes(lettersOf(words.replace(/^https?:\/\/(?:www\.)?/i, '')))
/** An address counts as theirs only the way it's written. Said as words it could be put together from anything. */
const isWritten = (address: string, said: string) =>
  said.toLowerCase().includes(
    address
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/(?:www\.)?/, '')
      .replace(/\/$/, ''),
  )
const textsToWrite = (writes: unknown) =>
  Array.isArray(writes)
    ? writes
        .map((one: { what?: unknown; words?: unknown }) => ({
          what: String(one?.what ?? 'Words'),
          words: String(one?.words ?? ''),
        }))
        .filter(({ words }) => words)
    : []

export async function onDevice(job: Working, call: Call, name: Ability, args: Args, said: string): Promise<boolean> {
  const its = job.row.from.can.includes(name) ? deedOf(name) : undefined,
    given = its?.takes.safeParse(args)
  const says = said || (its ? plainName(name, '') : name)
  const [had] = job.row.steps.filter(({ id }) => id === call.call_id)
  // It had its time. Nobody answered.
  if (had) {
    await job.save((now) => ({
      steps: now.steps.map((one) =>
        one.id === call.call_id ? { ...one, stands: one.stands === 'doing' ? 'unsure' : 'no' } : one,
      ),
      shows: {},
      ...job.hear(
        answer(
          call,
          had.stands === 'doing'
            ? { unknown: 'Their computer began this and never said how it went.' }
            : { did_not_work: 'Their computer didn’t answer. It may be asleep, or Kakite is closed there.' },
        ),
      )(now),
    }))
    return true
  }
  if (!given?.success) {
    await job.save(
      job.hear(
        answer(call, {
          did_not_work: its
            ? `That isn't what it takes: ${z.prettifyError(given!.error)}`
            : 'This computer can’t do that.',
        }),
      ),
    )
    return true
  }
  const first = asksFirst(job, name, args),
    theySay = first && (await mayI(job, call, first.says, first.yes, first.more))
  if (theySay === 'asked') return false
  if (theySay === 'no') return true
  // Where others read it. A page of theirs may say what it likes.
  if (name === 'use' && args.others === true && theySay !== 'yes') {
    const theyLet = await mayTell(
      job,
      call,
      textsToWrite(args.writes)
        .map(({ words }) => words)
        .join('\n'),
    )
    if (theyLet !== 'yes') return theyLet === 'no'
  }
  const wrote = name === 'use' ? wroteBefore(job, call.call_id) : []
  await want(
    job,
    {
      call: call.call_id,
      does: name,
      with: {
        ...job.filled(given.data as Record<string, unknown>),
        ...(wrote.length && { wrote }),
        ...(name === 'use' && !theySay && readElsewhere(job, args, saidIn(job.heard)) && { notInPages: true }),
      },
    },
    { says, looks: its?.looks ?? false },
  )
  return false
}
/** What Kakite had put into a box right before they asked, and what this same job did in an earlier go. It may lie there still, and then the next press could send it. */
function wroteBefore(job: Working, now: string) {
  return [
    ...(job.row.from.typed ? [job.row.from.typed] : []),
    ...job.heard
      .filter(isCall)
      .filter(({ name, call_id: id }) => name === `${HERE}use` && id !== now)
      .flatMap((call) => {
        const { writes } = argsOf(call)
        return Array.isArray(writes)
          ? writes.map((one: { words?: unknown }) => job.filled(String(one?.words ?? ''))).filter(Boolean)
          : []
      }),
  ].slice(-MOST_WRITES)
}
export function want(job: Working, wants: Omit<Wanted, 'device'>, { says, looks }: { says: string; looks: boolean }) {
  return job
    .step(wants.call, { says, stands: 'waits', ...(looks && { looks }) }, (now) => ({
      shows: { ...now.shows, wants: { device: now.from.device, ...wants } },
    }))
    .then(() =>
      // Nobody works on it meanwhile. When the device says nothing, somebody looks again.
      inTurn(job.row.owner, async ({ write }) => {
        await write(job.row.id, { heldBy: null, heldUntil: new Date(Date.now() + DEVICE_ANSWERS_WITHIN_MS) })
      }),
    )
}

type Asks = { says: string; yes: string; more?: Detail[] }
/** What has to be asked before their computer does it: a page nobody gave it, once it has read something, and quitting what they never named. */
function asksFirst(job: Working, name: Ability, args: Args): Asks | undefined {
  const said = saidIn(job.heard),
    what = String(args.what ?? '')
  if (name === 'use') return asksToWrite(job, args, said)
  if (name === 'page') return asksForPage(job, args)
  // An address that only stood in what it read could take their words anywhere.
  if (
    name === 'open' &&
    job.row.readOthers &&
    /^[a-z][a-z\d+.-]*:/i.test(what) &&
    !isGiven(what.replace(/\/$/, ''), said) &&
    !isOwnLink(what, around(job).read)
  ) {
    const site = URL.canParse(what) ? new URL(what).host : what
    return { says: `Shall I open ${site}? I found that address, it isn’t from you.`, yes: 'Open it' }
  }
  if (deedOf(name).asks && !bareName(said).includes(bareName(what)))
    return { says: `Shall I close ${what}?`, yes: 'Close it' }
  return undefined
}

/** Where they put the cursor themselves, a page of words needs no yes. An address that isn't from them does, and so does what was found, in a place that was opened for them. */
function asksForPage(job: Working, { page, here }: Record<string, unknown>): Asks | undefined {
  const more = [{ name: 'The page', is: job.texts.fill(String(page)) }],
    wasOpened = job.heard.some((item) => isCall(item) && [`${HERE}open`, `${HERE}use`].includes(item.name))
  // An app makes a link of more than what looks like one here.
  const { known, hasRead } = around(job)
  if (isMadeUp({ page }, around(job)) || (hasRead && leadsTo(String(page)).some((to) => !isGiven(to, known))))
    return {
      says: `${here ? 'Click where your page goes, and then press “Write it”.' : 'Shall I write this?'} There’s an address in it that you didn’t give me.`,
      yes: 'Write it',
      more,
    }
  const isFound = wasOpened && around(job).read.length > 0
  if (here) return { says: 'Click where your page goes, and then press “Here”.', yes: 'Here', ...(isFound && { more }) }
  return isFound
    ? {
        says: 'Shall I write this in there? It has something in it that I found, and there it can be read at once.',
        yes: 'Write it',
        more,
      }
    : undefined
}

/** Boxes take anything, and a browser goes wherever its own box says. */
function asksToWrite(job: Working, args: Args, said: string): Asks | undefined {
  if (!hasReadOthers(job)) return undefined
  const { find, writes } = args,
    where = typeof args.app === 'string' ? args.app : 'this window',
    [address] = (Array.isArray(find) ? find.map(String) : []).filter((one) => isAddress(one) && !isWritten(one, said))
  const words =
    readElsewhere(job, args, said) &&
    (typeof args.app !== 'string' ||
      BROWSERS.test(args.app) ||
      job.heard.some(({ output }) => typeof output === 'string' && output.includes(NOT_IN_A_PAGE)))
  const more = words ? textsToWrite(writes).map((one) => ({ name: one.what, is: job.filled(one.words) })) : []
  if (address)
    return {
      says: `Shall I go to ${address} in ${where}? I found that address, it isn’t from you.`,
      yes: 'Go there',
      more,
    }
  if (isMadeUp({ writes }, around(job)))
    return { says: `Shall I put an address you didn’t give me into ${where}?`, yes: 'Do it', more }
  return more.length
    ? {
        says: `Shall I write this into ${where}? It has something in it that I found, and a page can read it at once.`,
        yes: 'Write it',
        more,
      }
    : undefined
}
/** Something from their apps can be in there, and they've never seen these words. An app of theirs keeps them until they're sent. A page doesn't have to. */
function readElsewhere(job: Working, args: Args, said: string) {
  const { typed = '', writes } = job.row.from,
    // What they picked for somebody stood in front of them too.
    seen = [said, typed, writes?.words ?? ''].join('\n')
  return around(job).read.length > 0 && textsToWrite(args.writes).some(({ words }) => !isSaid(words, seen))
}
