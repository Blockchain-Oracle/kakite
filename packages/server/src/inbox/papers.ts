// "What did Tola attach?" Finds the newest email from them that has something with it, and brings one of those here as a file of theirs, for a day. It only ever goes to their own page.
import { Fault } from '@kakite/core/faults'
import type { PaperKind, Papers, ToPaper, ToPapers } from '@kakite/core/inbox/papers'
import { MOST_FILE_BYTES, type MadeFile } from '@kakite/core/kept/file'
import { z } from 'zod'
import { lookInto } from '../apps/look-into.ts'
import { filesOf, newFile } from '../files.ts'
import { HERE_FOR_MS, takeOut } from '../taken-out.ts'
import { AN_ADDRESS, linkTo, whoIn } from './gmail.ts'
import { nameIn } from './heaps.ts'
import { papersIn, Part } from './parts.ts'

/** So many emails that say they have something with them. Of a shop it can be its logo every time. */
const LOOKS_AT = 15

const Emails = z.object({
  messages: z
    .array(
      z.object({
        messageId: z.string(),
        threadId: z.string().optional(),
        sender: z.string(),
        messageTimestamp: z.string(),
        labelIds: z.array(z.string()).default([]),
        payload: Part.nullish().catch(undefined),
      }),
    )
    .nullish()
    .transform((all) => all ?? []),
})

const KINDS: Record<PaperKind, string> = {
    any: '',
    pdf: 'filename:pdf',
    picture: `{${['jpg', 'jpeg', 'png', 'heic', 'webp', 'gif'].map((kind) => `filename:${kind}`).join(' ')}}`,
  },
  fromIn = (of: Exclude<ToPapers['of'], { thread: string }>) => {
    if ('name' in of) return nameIn(of.name)
    const all = of.addresses.filter((one) => AN_ADDRESS.test(one))
    return all.length ? `{${all.map((one) => `from:${one}`).join(' ')}}` : undefined
  }

/** What to ask Gmail for. Nothing, when nobody is left to look for. */
export function asksFor({ kind, of }: Pick<ToPapers, 'kind' | 'of'>) {
  if ('thread' in of) return { name: 'GMAIL_FETCH_MESSAGE_BY_THREAD_ID', args: { thread_id: of.thread } }
  const from = fromIn(of)
  if (!from) return undefined
  const query = [from, 'has:attachment', KINDS[kind]].filter(Boolean).join(' ')
  return { name: 'GMAIL_FETCH_EMAILS', args: { query, max_results: LOOKS_AT, include_payload: true } }
}
/** The newest of them that really has something in it. */
export const newestOf = (
  data: unknown,
  kind: ToPapers['kind'],
  account: string | null,
): Omit<Papers, 'at'> | undefined =>
  Emails.parse(data)
    .messages.filter(({ labelIds }) => !['SENT', 'DRAFT', 'TRASH'].some((label) => labelIds.includes(label)))
    .toSorted((a, b) => Date.parse(b.messageTimestamp) - Date.parse(a.messageTimestamp))
    .flatMap(({ messageId, threadId, sender, messageTimestamp: when, payload }) => {
      const all = papersIn(payload, messageId, kind)
      return all.length ? [{ by: whoIn(sender), when, all, ...(threadId && { link: linkTo(threadId, account) }) }] : []
    })[0]
export const takesOut = ({ message, id, name }: Pick<ToPaper, 'message' | 'id' | 'name'>) => ({
  name: 'GMAIL_GET_ATTACHMENT',
  args: { message_id: message, attachment_id: id, file_name: name },
})

export async function papersFor(person: string, { at, kind, of }: ToPapers): Promise<Omit<Papers, 'at'> | null> {
  const { one, run, still } = await lookInto(person, at, ['gmail']),
    asks = asksFor({ kind, of })
  if (!asks) return null
  const data = await run(asks)
  await still()
  return newestOf(data, kind, one.as.who) ?? null
}

/** It stays for a day, and that begins anew when they ask for it again. */
const aDay = () => new Date(Date.now() + HERE_FOR_MS)
export async function paperFor(person: string, { at, message, part, id, name, asked }: ToPaper): Promise<MadeFile> {
  const { one, run, still } = await lookInto(person, at, ['gmail']),
    mine = filesOf(person),
    /** It's the same one however often they ask. Gmail's own name for it is another one each time. */
    step = `attached ${message} ${part}`,
    there = await mine.attached(step, aDay())
  if (there) return there
  const data = await run(takesOut({ message, id, name })),
    {
      kept: [its],
    } = await takeOut(data, { job: newFile(), step, asked, app: one.name, room: mine.room })
  if (!its) throw new Fault((await mine.room()) < MOST_FILE_BYTES ? 'files-full' : 'apps-down')
  await still()
  return (await mine.attached(step, aDay(), its))!
}
