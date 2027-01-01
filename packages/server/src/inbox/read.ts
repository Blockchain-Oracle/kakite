// What others wrote to them, for a question a rule understood. Like the days in their calendar it only goes to their own page: never to the AI, never into a list, never into the log of a job.
import { Fault } from '@kakite/core/faults'
import type { Asks, Inbox, Message, Thread, ToInbox } from '@kakite/core/inbox/thread'
import { newFrom } from '@kakite/core/inbox/who-wrote'
import { runIn } from '../apps/asking-them.ts'
import { oneOf, type Connected } from '../apps/connected.ts'
import { gmail } from './gmail.ts'

type Call = { name: string; args: Record<string, unknown> }
/** One for each app that can be read this way. The names here are the ones in `INBOXES`. */
export type Reader = {
  /** `page`: the `next` of the page before. */ look: (asks: Asks, page?: string) => Call
  read: (data: unknown, me: string | null) => { threads: Omit<Thread, 'at' | 'app'>[]; partial?: true; next?: string }
  /** As if they had opened it there. */ wasRead: (thread: string) => Call
  /** One of them, read again for whoever answers it. */ open: (thread: string) => Call
  /** What came of that, the way the agent keeps it. */ said: (
    data: unknown,
    me: string | null,
  ) => { about?: string; said: Message[] }
  reply: (thread: string, words: string, to: Message) => Call | undefined
}
export const READERS: Record<string, Reader> = { gmail }
/** With nothing from people on the first page, the next ones are looked through too, or “nothing new” wouldn't be true. */
const MOST_PAGES = 3

/** Only what may always be read. Where they want to be asked first, a job asks. */
const maySee = (one: Connected | undefined): one is Connected =>
  one !== undefined &&
  !one.isOwn &&
  one.works &&
  one.account !== null &&
  one.app in READERS &&
  one.may.reads === 'always' &&
  (one.expires === undefined || one.expires > Date.now())

const FITS: Record<Asks, (all: readonly Thread[]) => Thread[]> = { new: newFrom }

export async function inboxFor(person: string, to: ToInbox): Promise<Inbox> {
  const one = await oneOf(person, to.at)
  if (!maySee(one)) throw new Fault('not-yours')
  const reader = READERS[one.app]!
  if (to.do === 'read') {
    // It changes only their own mailbox, and every mail program does it. But what they said about it counts here too.
    if (one.may.mine === 'always') {
      const { name, args } = reader.wasRead(to.thread)
      await runIn(person, one, name, args)
    }
    return { threads: [] }
  }
  let isPartial = false,
    page: string | undefined
  for (let i = 0; i < MOST_PAGES; i++) {
    const { name, args } = reader.look(to.asks, page),
      ran = await runIn(person, one, name, args)
    if (!ran.worked) throw new Fault('apps-down')
    // It took a while. Whoever disconnected it meanwhile doesn't get to see it any more.
    const now = await oneOf(person, to.at)
    if (!maySee(now) || now.account !== one.account) throw new Fault('not-yours')
    const { threads, partial, next } = reader.read(ran.data, one.as.who),
      fits = FITS[to.asks](threads.map((thread) => ({ ...thread, at: one.id, app: one.app })))
    isPartial ||= partial === true
    page = next
    if (fits.length || !page) return { threads: fits, ...(isPartial && { partial: true }) }
  }
  return { threads: [], partial: true }
}
