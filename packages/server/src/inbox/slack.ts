// What people wrote to them in Slack, in the chats with one person each. Our sign-in asks for nothing else, so there's no channel and no search.
// Since May 2025 an app like ours may read the lines of a chat only once a minute, but may ask what it's called and what was said last as often as it needs to (docs.slack.dev, “Rate limit changes for non-Marketplace apps”). So the last words come from there, and the ones before them only when Slack gives them.
import type { Asks, Message, Who } from '@kakite/core/inbox/thread'
import { z } from 'zod'
import type { Run } from '../apps/look-into.ts'
import { each, type Found, type Reader } from './reader.ts'

/** Slack asks for patience after about fifty questions a minute. */
const MOST_CHATS = 40,
  MOST_LISTED = 200,
  MOST_SAID = 6,
  MOST_WORDS = 4_000,
  DAY_MS = 86_400_000,
  /** As far back as in their email. */ BACK_MS: Record<Asks, number> = {
    new: 30 * DAY_MS,
    waits: 30 * DAY_MS,
    never: 60 * DAY_MS,
  },
  /** It writes to everybody, and nobody has to answer it. */ SLACK_ITSELF = 'USLACKBOT'

const Said = z.object({
    ts: z.string(),
    text: z.string().default(''),
    user: z.string().optional(),
    bot_id: z.string().optional(),
    subtype: z.string().optional(),
    blocks: z.unknown().optional(),
    files: z.array(z.object({ title: z.string().nullish(), name: z.string().nullish() })).optional(),
  }),
  Me = z.object({ user_id: z.string(), team_id: z.string() }),
  Chats = z.object({
    channels: z.array(
      z.object({
        id: z.string(),
        user: z.string(),
        is_user_deleted: z.boolean().default(false),
        priority: z.number().default(0),
      }),
    ),
    response_metadata: z.object({ next_cursor: z.string().default('') }).nullish(),
  }),
  Chat = z.object({
    channel: z.object({
      id: z.string(),
      user: z.string(),
      last_read: z.string().default('0'),
      latest: Said.nullish(),
    }),
  }),
  Person = z.object({
    user: z.object({
      id: z.string(),
      is_bot: z.boolean().default(false),
      real_name: z.string().nullish(),
      name: z.string().default(''),
    }),
  }),
  Lines = z.object({ messages: z.array(Said) }),
  Went = z.object({ channel: z.string() })
type Said = z.infer<typeof Said>

/* ---------- its way of writing ---------- */

/** A smile stands in there as “:+1:”, and beside it, for whoever draws it, what it looks like. */
function smilesIn(block: unknown): [string, string][] {
  if (typeof block !== 'object' || block === null) return []
  const { type, name, unicode } = block as Record<string, unknown>
  return type === 'emoji' &&
    typeof name === 'string' &&
    typeof unicode === 'string' &&
    /^[\da-f]+(?:-[\da-f]+)*$/i.test(unicode)
    ? [[name, String.fromCodePoint(...unicode.split('-').map((one) => Number.parseInt(one, 16)))]]
    : Object.values(block).flatMap(smilesIn)
}
/** “<@U1>” is a name, “<https://…|the plan>” is the plan, and “&amp;” an “&”. */
export function wordsOf(
  { text, blocks, files = [] }: Pick<Said, 'text' | 'blocks' | 'files'>,
  who: Who & { id: string },
) {
  const smiles = new Map(smilesIn(blocks)),
    words = text
      .replaceAll(/<([@#!]?)([^<>|]+)(?:\|([^<>]*))?>/g, (_, sign: string, its: string, called = '') =>
        sign === '@'
          ? `@${called || (its === who.id ? who.name : 'you')}`
          : sign === '#'
            ? `#${called || 'channel'}`
            : sign === '!'
              ? `@${called || its.split('^')[0]}`
              : called || its.replace(/^mailto:/, ''),
      )
      .replaceAll(/:([\w+-]+):/g, (as: string, name: string) => smiles.get(name) ?? as)
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&amp;', '&')
      .trim(),
    sent = files.flatMap(({ title, name }) => title || name || []).join(', ')
  return (words || sent).slice(0, MOST_WORDS)
}

/** What an app put there, and what Slack says about the chat itself, like that there was a huddle. */
const BY_HAND = new Set(['file_share', 'me_message', 'thread_broadcast'])
/** `other`: who's in the chat with them. What Kakite sent there for them has an app on it too, and it's theirs all the same. */
const isByMachine = ({ bot_id: bot, subtype, user }: Said, other: string) =>
  (bot !== undefined && (user === undefined || user === other)) || (subtype !== undefined && !BY_HAND.has(subtype))
const atOf = (ts: string) => new Date(Number(ts) * 1_000).toISOString()
/** Two people are in there, so whatever isn't the other one's is theirs. */
function asMessage(one: Said, other: Who & { id: string }): Message {
  const byMachine = isByMachine(one, other.id),
    isMine = one.user !== other.id && !byMachine,
    who = { name: other.name }
  return {
    id: one.ts,
    by: isMine ? { name: '' } : who,
    at: atOf(one.ts),
    words: wordsOf(one, other),
    ...(isMine ? { isMine, to: who } : byMachine && { isMachine: true }),
  }
}

/* ---------- one chat ---------- */

/** One chat and who's in it, in one name, because an answer needs both. */
const nameOf = (chat: string, user: string) => `${chat}/${user}`,
  chatOf = (thread: string) => thread.split('/')[0]!,
  userOf = (thread: string) => thread.split('/')[1] ?? ''
const info = (channel: string) => ({ name: 'SLACK_RETRIEVE_CONVERSATION_INFORMATION', args: { channel } }),
  person = (user: string) => ({ name: 'SLACK_RETRIEVE_DETAILED_USER_INFORMATION', args: { user } })

const whoIs = (data: unknown) => {
  const { user } = Person.parse(data)
  return { id: user.id, name: user.real_name || user.name, isBot: user.is_bot }
}

/** What was said there since then. Slack may not give the lines right now, and then it's only the last of them. */
async function linesIn(run: Run, chat: string, latest: Said, since: number): Promise<Said[]> {
  const all = await run({
    name: 'SLACK_FETCH_CONVERSATION_HISTORY',
    args: { channel: chat, limit: MOST_SAID, oldest: String(since / 1_000) },
  }).then(
    (data) => Lines.parse(data).messages,
    () => [],
  )
  return (all.some(({ ts }) => ts === latest.ts) ? all : [latest]).toSorted((a, b) => Number(a.ts) - Number(b.ts))
}
const linkTo = (team: string, chat: string) => `https://slack.com/app_redirect?team=${team}&channel=${chat}`

async function* looks(asks: Asks, run: Run): AsyncIterable<Found> {
  const [me, chats] = await Promise.all([
      run({ name: 'SLACK_TEST_AUTH', args: {} }).then((data) => Me.parse(data)),
      run({
        name: 'SLACK_LIST_CONVERSATIONS',
        args: { types: 'im', exclude_archived: true, limit: MOST_LISTED },
      }).then((data) => Chats.parse(data)),
    ]),
    people = chats.channels
      .filter(({ user, is_user_deleted: isGone }) => user !== me.user_id && user !== SLACK_ITSELF && !isGone)
      // Whom they write with most.
      .toSorted((a, b) => b.priority - a.priority),
    asked = await each(people.slice(0, MOST_CHATS), async ({ id }) => Chat.parse(await run(info(id))).channel),
    since = Date.now() - BACK_MS[asks],
    could = asked.all.flatMap(({ id, user, latest, last_read: read }) =>
      latest &&
      !isByMachine(latest, user) &&
      Number(latest.ts) * 1_000 >= since &&
      (latest.user === user) === (asks !== 'never') &&
      (asks !== 'new' || Number(latest.ts) > Number(read))
        ? [{ id, user, latest, isNew: latest.user === user && Number(latest.ts) > Number(read) }]
        : [],
    ),
    whole = await each(could, async ({ id, user, latest, isNew }) => {
      const [who, said] = await Promise.all([run(person(user)).then(whoIs), linesIn(run, id, latest, since)])
      if (who.isBot) return undefined
      return {
        id: nameOf(id, user),
        said: said.map((one) => asMessage(one, who)),
        ...(isNew && { isNew: true as const }),
        link: linkTo(me.team_id, id),
      }
    }),
    isPartial =
      asked.partial || whole.partial || people.length > MOST_CHATS || Boolean(chats.response_metadata?.next_cursor)
  yield { threads: whole.all.filter((one) => one !== undefined), ...(isPartial && { partial: true }) }
}

const chatIn = async (run: Run, thread: string) => Chat.parse(await run(info(chatOf(thread)))).channel

export const slack: Reader = {
  looks: (asks, run) => looks(asks, run),
  wasRead: (thread, last) => ({
    name: 'SLACK_SET_READ_CURSOR_IN_A_CONVERSATION',
    args: { channel: chatOf(thread), ts: last },
  }),
  open: (thread) => [info(chatOf(thread)), person(userOf(thread))],
  said([chat, who]) {
    const its = Chat.safeParse(chat),
      other = Person.safeParse(who)
    return {
      said: its.data?.channel.latest && other.success ? [asMessage(its.data.channel.latest, whoIs(who))] : [],
    }
  },
  async since(whom, since, run) {
    const chats = [...new Set(whom.flatMap(({ chat }) => chat ?? []))],
      { all, partial } = await each(chats, async (thread) => {
        const { id, user, latest } = await chatIn(run, thread)
        if (!latest || Number(latest.ts) * 1_000 <= since) return undefined
        const [who, said] = await Promise.all([run(person(user)).then(whoIs), linesIn(run, id, latest, since)])
        return { id: thread, said: said.map((one) => asMessage(one, who)) }
      })
    return { threads: all.filter((one) => one !== undefined), ...(partial && { partial }) }
  },
  async whole(thread, run) {
    const { id, user, latest } = await chatIn(run, thread)
    if (!latest) return { said: [] }
    const [who, said, { team_id: team }] = await Promise.all([
      run(person(user)).then(whoIs),
      linesIn(run, id, latest, Date.now() - BACK_MS.waits),
      run({ name: 'SLACK_TEST_AUTH', args: {} }).then((data) => Me.parse(data)),
    ])
    return { said: said.map((one) => asMessage(one, who)), link: linkTo(team, id) }
  },
  async wentTo(data, run) {
    const chat = Went.safeParse(data).data?.channel,
      its = chat ? Chat.safeParse(await run(info(chat))).data?.channel : undefined
    // A channel has nobody it's with.
    return its && nameOf(its.id, its.user)
  },
  reply: (thread, words) => ({
    name: 'SLACK_SEND_MESSAGE',
    args: { channel: chatOf(thread), markdown_text: words },
  }),
}
