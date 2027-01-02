// What lies in a mailbox by the hundred: all the adverts, or everything from one sender. It's only looked at here, and what it finds goes to their own page and nowhere else.
import { eachOnce, type Heap, type ToHeap } from '@kakite/core/inbox/heap'
import { z } from 'zod'
import { lookInto, type Call, type Run } from '../apps/look-into.ts'
import { whoIn } from './gmail.ts'

/** So many it takes to say how many there are. Four pages come as fast as the newest hundred with their senders: 3 seconds. */
const COUNTS_TO = 2_000,
  /** Of these somebody looks who sent them. All of them would take 15 seconds. */ NEWEST = 100,
  A_PAGE = 500,
  SHOWN = 3
/** Gmail changes so many at once, and never more. */
export const AT_A_TIME = 1_000

/** It goes into a question to Gmail, so nothing in it may end the name. */
export const nameIn = (from: string) => `from:"${from.replaceAll(/["\\]/g, ' ').trim()}"`
/** Whatever they've starred they want to keep in front of them, and what Gmail holds for important isn't just an advert. Rather one is left than one too many goes. */
export const heapIn = (from: string | undefined, before: Date) =>
  [
    'in:inbox',
    from ? nameIn(from) : 'category:promotions -is:important',
    '-is:starred',
    `before:${Math.ceil(before.getTime() / 1_000)}`,
  ].join(' ')

const Ids = z.object({
    messages: z
      .array(z.object({ messageId: z.string() }))
      .nullish()
      .transform((all) => all ?? []),
    nextPageToken: z.string().nullish(),
  }),
  Newest = z.object({
    messages: z
      .array(z.object({ sender: z.string(), subject: z.string().nullish(), messageTimestamp: z.string() }))
      .nullish()
      .transform((all) => all ?? []),
  })
/** Their names there, as many as `most`. */
export async function idsIn(run: Run, query: string, most: number): Promise<{ ids: string[]; isMore: boolean }> {
  const ids: string[] = []
  for (let page: string | null | undefined; ;) {
    const its = Ids.parse(
      await run({
        name: 'GMAIL_FETCH_EMAILS',
        args: { query, ids_only: true, max_results: A_PAGE, ...(page && { page_token: page }) },
      }),
    )
    ids.push(...its.messages.map(({ messageId }) => messageId))
    page = its.nextPageToken
    if (!page || ids.length >= most) return { ids: ids.slice(0, most), isMore: Boolean(page) || ids.length > most }
  }
}
/** "no-reply@fern.example" is "fern.example" to a person. */
const senderIn = (said: string) => {
  const { name } = whoIn(said)
  return name.includes('@') ? name.slice(name.indexOf('@') + 1) : name
}

export async function heapFor(person: string, { at, from }: ToHeap): Promise<Omit<Heap, 'at'>> {
  const { run, still } = await lookInto(person, at, ['gmail']),
    before = new Date(),
    query = heapIn(from, before),
    [{ ids, isMore }, newest] = await Promise.all([
      idsIn(run, query, COUNTS_TO),
      run({
        name: 'GMAIL_FETCH_EMAILS',
        args: { query, max_results: NEWEST, verbose: false, include_payload: false },
      }).then((data) => Newest.parse(data).messages),
    ])
  await still()
  const all = newest
    .map(({ sender, subject, messageTimestamp }) => ({
      by: senderIn(sender),
      about: subject?.trim() ?? '',
      at: messageTimestamp,
    }))
    .toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return {
    many: ids.length,
    by: eachOnce(all.map(({ by }) => by)),
    newest: all.slice(0, SHOWN),
    before: before.toISOString(),
    ...(isMore && { isMore }),
    ...((isMore || ids.length > all.length) && { isSome: true as const }),
  }
}

/** Out of the inbox. They stay in Gmail, under "All Mail". */
export const putsAwayIn = (ids: readonly string[]): Call => ({
  name: 'GMAIL_BATCH_MODIFY_MESSAGES',
  args: { messageIds: ids, removeLabelIds: ['INBOX'] },
})
export const bringsBackIn = (ids: readonly string[]): Call => ({
  name: 'GMAIL_BATCH_MODIFY_MESSAGES',
  args: { messageIds: ids, addLabelIds: ['INBOX'] },
})
