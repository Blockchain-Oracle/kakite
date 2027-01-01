// What's in Gmail, as threads. One read brings whole threads with who wrote last and what each email says about itself, so nothing has to be asked twice and no AI sorts it.
import { isMachine } from '@kakite/core/inbox/machine'
import { onlyTheirs } from '@kakite/core/inbox/only-theirs'
import type { Asks, Message, Thread, Who } from '@kakite/core/inbox/thread'
import { convert } from 'html-to-text'
import { z } from 'zod'
import type { Run } from '../apps/look-into.ts'
import { each, type Found, type Reader } from './reader.ts'

/** What lies in these drawers nobody wrote to them by hand, so it isn't even fetched. */
const NOT_THE_DRAWERS = ['promotions', 'social', 'updates', 'forums'].map((one) => `-category:${one}`).join(' '),
  NEW = `in:inbox is:unread newer_than:30d ${NOT_THE_DRAWERS}`,
  /** From so many days ago to so many. Four at the same time take as long as one: 2.5 seconds for a month. */
  between = (from: number, to: number) => `newer_than:${from}d${to ? ` older_than:${to}d` : ''}`,
  WEEKS: Record<Exclude<Asks, 'new'>, string[]> = {
    waits: [between(3, 0), between(8, 3), between(16, 8), between(30, 16)].map(
      (when) => `in:inbox ${when} ${NOT_THE_DRAWERS}`,
    ),
    // Nobody is asked for an answer before two days are over.
    never: [between(10, 2), between(20, 10), between(35, 20), between(60, 35)].map((when) => `in:sent ${when}`),
  },
  MOST_THREADS = 25,
  MOST_OF_A_WEEK = 50,
  /** With nothing from people on the first page, the next ones are looked through too, or “nothing new” wouldn't be true. */
  MOST_PAGES = 3,
  /** The last few of a long one. */ MOST_SAID = 6,
  MOST_WORDS = 4_000

type Part = {
  mimeType?: string | undefined
  body?: { data?: string | undefined } | undefined
  parts?: Part[] | undefined
}
const Part: z.ZodType<Part> = z.object({
  mimeType: z.string().optional(),
  body: z.object({ data: z.string().optional() }).optional(),
  get parts() {
    return z.array(Part).optional()
  },
})
const Email = z.object({
    id: z.string(),
    internalDate: z.string(),
    labelIds: z.array(z.string()).default([]),
    snippet: z.string().optional(),
    payload: z.intersection(
      z.object({ headers: z.array(z.object({ name: z.string(), value: z.string() })).default([]) }),
      Part,
    ),
  }),
  /** One conversation by its name comes back in other words than a list of them. */
  Opened = z.object({
    messages: z.array(
      z.object({
        messageId: z.string(),
        sender: z.string(),
        to: z.string().nullish(),
        subject: z.string().nullish(),
        messageText: z.string().default(''),
        messageTimestamp: z.string(),
        labelIds: z.array(z.string()).default([]),
        payload: z
          .object({ headers: z.array(z.object({ name: z.string(), value: z.string() })).catch([]) })
          .nullish()
          .catch(undefined),
      }),
    ),
  }),
  One = z.object({ id: z.string(), messages: z.array(z.unknown()) }),
  All = z.object({ threads: z.array(z.unknown()).nullish(), nextPageToken: z.string().nullish() })

const ADDRESS = /<([^<>]+@[^<>]+)>\s*$/,
  /** Commas between people, and not the one in "Cole, Maya". */ BETWEEN = /,(?=(?:[^"]*"[^"]*")*[^"]*$)/
export function whoIn(said: string): Who {
  const address = (ADDRESS.exec(said)?.[1] ?? said).trim(),
    name = said.replace(ADDRESS, '').trim().replaceAll(/^"|"$/g, '').replaceAll('\\"', '"').trim()
  return { name: name || address, ...(address.includes('@') && { address: address.toLowerCase() }) }
}
const everybodyIn = (said = '') =>
  said
    .split(BETWEEN)
    .filter((one) => one.includes('@'))
    .map(whoIn)

const inside = (part: Part, type: string): string =>
  part.mimeType === type && part.body?.data
    ? Buffer.from(part.body.data, 'base64url').toString('utf8')
    : ((part.parts ?? []).map((one) => inside(one, type)).find(Boolean) ?? '')
/** Quotes are marked in there, in the way of whichever program wrote it. */
const QUOTES = [
    '.gmail_quote',
    '.gmail_signature',
    'blockquote[type=cite]',
    '#divRplyFwdMsg',
    '#appendonsend',
    '.moz-cite-prefix',
  ],
  AS_TEXT = {
    wordwrap: false as const,
    selectors: [
      ...[...QUOTES, 'img', 'style', 'script'].map((selector) => ({ selector, format: 'skip' })),
      { selector: 'a', options: { ignoreHref: true } },
    ],
  }
const wordsOf = (part: Part) =>
  onlyTheirs(inside(part, 'text/plain') || convert(inside(part, 'text/html'), AS_TEXT)).slice(0, MOST_WORDS)
/** Of an email that has no plain words, its page comes in their place. */
const A_PAGE = /<(?:!doctype|html|body|div|table|p|br)\b[^>]*>/i
const wordsFrom = (text: string) => onlyTheirs(A_PAGE.test(text) ? convert(text, AS_TEXT) : text).slice(0, MOST_WORDS)

/** A calendar sends what it's about along, for other calendars: that they're asked to come, or that somebody said yes or called it off. */
function inviteIn(payload: Part): Pick<Message, 'isInvite' | 'inviteDay'> {
  const its = inside(payload, 'text/calendar'),
    method = /^METHOD:(\w+)/im.exec(its)?.[1]?.toUpperCase(),
    // The zone's own rules stand before it, and they begin some day too.
    [, year, month, day] = /^BEGIN:VEVENT[\s\S]*?^DTSTART[^:]*:(\d{4})(\d\d)(\d\d)/im.exec(its) ?? []
  return method
    ? { isInvite: method === 'REQUEST' ? 'asks' : 'tells', ...(year && { inviteDay: `${year}-${month}-${day}` }) }
    : {}
}

const linkTo = (thread: string, me: string | null) =>
  `https://mail.google.com/mail/u/${me ? `?authuser=${encodeURIComponent(me)}` : '0/'}#all/${thread}`

/** Small names, because every program writes them its own way. */
const headersOf = (all: readonly { name: string; value: string }[]) =>
  Object.fromEntries(all.map(({ name, value }) => [name.toLowerCase(), value]))

/** What it began with. A "Re:" in front says nothing. */
const aboutOf = (subject: string | null | undefined) => {
  const about = subject?.trim().replace(/^(?:(?:re|fwd?|aw|wg)\s*:\s*)+/i, '')
  return about ? { about } : {}
}
/** Theirs is their own address, or what Gmail says it sent. */
const isFromMe = ({ address }: Who, labels: string[], me: string | null) =>
  labels.includes('SENT') || (me !== null && address === me.toLowerCase())
const answerTo = ({ 'reply-to': to }: Record<string, string>, { address }: Who) => {
  const its = to && everybodyIn(to)[0]?.address
  return its && its !== address ? { answerTo: its } : {}
}

/** Whom their own words went to, or if somebody else was asked and they only got to read it too. */
function whoseIs(isMine: boolean, to: Who[], cc: Who[], me: string | null): Pick<Message, 'to' | 'isCopy'> {
  const isMe = ({ address }: Who) => me !== null && address === me.toLowerCase(),
    other = to.find((one) => !isMe(one))
  return isMine ? (other ? { to: other } : {}) : other && !to.some(isMe) && cc.some(isMe) ? { isCopy: true } : {}
}

type Read = { message: Message; isNew: boolean; about: string; people: Who[] }
function readOne(raw: unknown, me: string | null): Read | 'none' | undefined {
  const email = Email.safeParse(raw)
  if (!email.success) return undefined
  const { id, internalDate, labelIds: labels, payload } = email.data
  // A letter they haven't finished isn't said yet.
  if (labels.includes('DRAFT') || labels.includes('TRASH')) return 'none'
  const headers = headersOf(payload.headers),
    by = whoIn(headers.from ?? ''),
    isMine = isFromMe(by, labels, me),
    to = everybodyIn(headers.to),
    cc = everybodyIn(headers.cc)
  return {
    message: {
      id,
      by,
      at: new Date(Number(internalDate)).toISOString(),
      words: wordsOf(payload),
      ...answerTo(headers, by),
      ...whoseIs(isMine, to, cc, me),
      ...inviteIn(payload),
      ...(isMine ? { isMine } : isMachine({ address: by.address, headers, labels }) && { isMachine: true }),
    },
    isNew: !isMine && labels.includes('UNREAD'),
    about: headers.subject?.trim() ?? '',
    people: [...to, ...cc],
  }
}

function readThread(raw: unknown, me: string | null): Omit<Thread, 'at' | 'app'> | 'none' | undefined {
  const one = One.safeParse(raw)
  if (!one.success) return undefined
  const all = one.data.messages.map((message) => readOne(message, me))
  if (all.includes(undefined)) return undefined
  const said = all
      .filter((its) => its !== undefined && its !== 'none')
      .toSorted((a, b) => Date.parse(a.message.at) - Date.parse(b.message.at)),
    last = said.at(-1)
  if (!last) return 'none'
  const others = new Set(
    last.people.flatMap(({ address }) =>
      address && address !== me?.toLowerCase() && address !== last.message.by.address ? [address] : [],
    ),
  ).size
  return {
    id: one.data.id,
    ...aboutOf(said[0]!.about),
    said: said.slice(-MOST_SAID).map(({ message }) => message),
    ...(said.some(({ isNew }) => isNew) && { isNew: true }),
    ...(others && !last.message.isMine && { others }),
    link: linkTo(one.data.id, me),
  }
}

export function readAll(data: unknown, me: string | null): Found & { next?: string } {
  const all = All.safeParse(data)
  if (!all.success) return { threads: [], partial: true }
  const read = (all.data.threads ?? []).map((one) => readThread(one, me)),
    { nextPageToken: next } = all.data
  return {
    threads: read.filter((one) => one !== undefined && one !== 'none'),
    ...(read.includes(undefined) && { partial: true }),
    ...(next && { next }),
  }
}
async function* pages(run: Run, me: string | null, query: string, most: number, pagesAtMost: number) {
  let page: string | undefined
  for (let i = 0; i < pagesAtMost; i++) {
    const { next, ...its } = readAll(
      await run({
        name: 'GMAIL_LIST_THREADS',
        args: { query, max_results: most, verbose: true, ...(page && { page_token: page }) },
      }),
      me,
    )
    page = next
    yield its
    if (!page) return
  }
  // There's more, and nobody waits for that.
  yield { threads: [], partial: true as const }
}
/** A month or two in four pieces at once. Who waits longest is only known when all of it is there. */
async function* weeks(run: Run, me: string | null, asks: Exclude<Asks, 'new'>): AsyncIterable<Found> {
  const { all, partial } = await each(WEEKS[asks], async (query) => {
      const its: Found[] = []
      for await (const one of pages(run, me, query, MOST_OF_A_WEEK, 2)) its.push(one)
      return its
    }),
    pieces = all.flat(),
    // A long conversation lies in two of them.
    threads = new Map(pieces.flatMap((one) => one.threads).map((one) => [one.id, one]))
  yield {
    threads: [...threads.values()],
    ...((partial || pieces.some((one) => one.partial)) && { partial: true }),
  }
}

/** It goes into a question to Gmail, so nothing else may be in it. */
const AN_ADDRESS = /^[^\s"(){}:]+@[^\s"(){}:]+$/,
  Sent = z.object({ threadId: z.string() })

export const gmail: Reader = {
  looks: (asks, run, me) => (asks === 'new' ? pages(run, me, NEW, MOST_THREADS, MOST_PAGES) : weeks(run, me, asks)),
  wasRead: (thread) => ({
    name: 'GMAIL_MODIFY_THREAD_LABELS',
    args: { thread_id: thread, remove_label_ids: ['UNREAD'] },
  }),
  open: (thread) => [{ name: 'GMAIL_FETCH_MESSAGE_BY_THREAD_ID', args: { thread_id: thread } }],
  said([data], me) {
    const all = Opened.safeParse(data)
    if (!all.success) return { said: [] }
    const said = all.data.messages
      .filter(({ labelIds: labels }) => !labels.includes('DRAFT') && !labels.includes('TRASH'))
      .map(
        ({
          messageId: id,
          sender,
          to,
          messageText: text,
          messageTimestamp: at,
          labelIds: labels,
          payload,
        }): Message => {
          const headers = headersOf(payload?.headers ?? []),
            by = whoIn(sender),
            isMine = isFromMe(by, labels, me)
          return {
            id,
            by,
            at,
            words: wordsFrom(text),
            ...answerTo(headers, by),
            ...whoseIs(isMine, everybodyIn(to ?? headers.to), [], me),
            ...(isMine ? { isMine } : isMachine({ address: by.address, headers, labels }) && { isMachine: true }),
          }
        },
      )
      .toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at))
    return { ...aboutOf(all.data.messages[0]?.subject), said }
  },
  async since(whom, since, run, me) {
    const from = [...new Set(whom.flatMap(({ address }) => (address && AN_ADDRESS.test(address) ? [address] : [])))],
      query = `{${from.map((one) => `from:${one}`).join(' ')}} after:${Math.floor(since / 1_000)}`
    if (!from.length) return { threads: [] }
    const { next: _, ...its } = readAll(
      await run({ name: 'GMAIL_LIST_THREADS', args: { query, max_results: MOST_THREADS, verbose: true } }),
      me,
    )
    return its
  },
  async whole(thread, run, me) {
    const opened = await Promise.all(gmail.open(thread).map(run))
    return { ...gmail.said(opened, me), link: linkTo(thread, me) }
  },
  wentTo: async (data) => Sent.safeParse(data).data?.threadId,
  reply(thread, words, { address: to }) {
    return to
      ? { name: 'GMAIL_REPLY_TO_THREAD', args: { thread_id: thread, message_body: words, recipient_email: to } }
      : undefined
  },
}
