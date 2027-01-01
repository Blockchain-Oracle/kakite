// What others wrote to them, for a question a rule understood.
import type { Inbox, InboxApp, Thread, ToInbox } from '@kakite/core/inbox/thread'
import { FITS } from '@kakite/core/inbox/who-waits'
import { runIn } from '../apps/asking-them.ts'
import { lookInto } from '../apps/look-into.ts'
import { gmail } from './gmail.ts'
import type { Reader } from './reader.ts'
import { slack } from './slack.ts'

/** One for each app that can be read this way. */
const ALL: Record<InboxApp, Reader> = { gmail, slack }
export const READERS: Record<string, Reader> = ALL

export async function inboxFor(person: string, to: ToInbox): Promise<Inbox> {
  const { one, run, still } = await lookInto(person, to.at, Object.keys(ALL)),
    reader = READERS[one.app]!
  if (to.do === 'read') {
    // It changes only their own mailbox, and every mail program does it. But what they said about it counts here too.
    if (one.may.mine === 'always') {
      const { name, args } = reader.wasRead(to.thread, to.last)
      await runIn(person, one, name, args)
    }
    return { threads: [] }
  }
  if (to.do === 'open') {
    const its = await reader.whole(to.thread, run, one.as.who)
    await still()
    return { threads: its.said.length ? [{ id: to.thread, at: one.id, app: one.app, ...its }] : [] }
  }
  const found: Thread[] = [],
    fits = () => FITS[to.asks](found, Date.now())
  let isPartial = false
  for await (const { threads, partial } of reader.looks(to.asks, run, one.as.who)) {
    await still()
    found.push(...threads.map((thread) => ({ ...thread, at: one.id, app: one.app })))
    isPartial ||= partial === true
    // The newest come first, so there's no need to look through the older ones too.
    if (to.asks === 'new' && fits().length) break
  }
  return { threads: fits(), ...(isPartial && { partial: true }) }
}
