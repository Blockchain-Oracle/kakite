// What others wrote to them, for a question a rule understood. Like the days in their calendar it only goes to their own page: never to the AI, never into a list, never into the log of a job.
import { Fault } from '@kakite/core/faults'
import type { Inbox, InboxApp, Thread, ToInbox } from '@kakite/core/inbox/thread'
import { FITS } from '@kakite/core/inbox/who-waits'
import { runIn } from '../apps/asking-them.ts'
import { oneOf, type Connected } from '../apps/connected.ts'
import { gmail } from './gmail.ts'
import type { Call, Reader } from './reader.ts'
import { slack } from './slack.ts'

/** One for each app that can be read this way. */
const ALL: Record<InboxApp, Reader> = { gmail, slack }
export const READERS: Record<string, Reader> = ALL

/** Only what may always be read. Where they want to be asked first, a job asks. */
const maySee = (one: Connected | undefined): one is Connected =>
  one !== undefined &&
  !one.isOwn &&
  one.works &&
  one.account !== null &&
  one.app in READERS &&
  one.may.reads === 'always' &&
  (one.expires === undefined || one.expires > Date.now())

export async function inboxFor(person: string, to: ToInbox): Promise<Inbox> {
  const one = await oneOf(person, to.at)
  if (!maySee(one)) throw new Fault('not-yours')
  const reader = READERS[one.app]!
  if (to.do === 'read') {
    // It changes only their own mailbox, and every mail program does it. But what they said about it counts here too.
    if (one.may.mine === 'always') {
      const { name, args } = reader.wasRead(to.thread, to.last)
      await runIn(person, one, name, args)
    }
    return { threads: [] }
  }
  const run = async ({ name, args }: Call) => {
    const ran = await runIn(person, one, name, args)
    if (!ran.worked) throw new Fault('apps-down')
    return ran.data
  }
  const found: Thread[] = [],
    fits = () => FITS[to.asks](found, Date.now())
  let isPartial = false
  for await (const { threads, partial } of reader.looks(to.asks, run, one.as.who)) {
    // It took a while. Whoever disconnected it meanwhile doesn't get to see it any more.
    const now = await oneOf(person, to.at)
    if (!maySee(now) || now.account !== one.account) throw new Fault('not-yours')
    found.push(...threads.map((thread) => ({ ...thread, at: one.id, app: one.app })))
    isPartial ||= partial === true
    // The newest come first, so there's no need to look through the older ones too.
    if (to.asks === 'new' && fits().length) break
  }
  return { threads: fits(), ...(isPartial && { partial: true }) }
}
