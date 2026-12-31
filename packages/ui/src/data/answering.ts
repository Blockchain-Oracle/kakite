// A few answers to a message, and the letter that one of them becomes. The others stay with it for as long as the page is open.
import {
  MOST_FOUND,
  MOST_TO_SAY,
  SAID_WITHIN_MS,
  toSay,
  type Answers,
  type Offered,
  type ToAnswer,
} from '@kakite/core/answering'
import { Fault } from '@kakite/core/faults'
import { baseOf, ENGLISH } from '@kakite/core/languages'
import { toSend } from '@kakite/core/seeing'
import { newNote, nextOf, type Body, type Change } from '@kakite/core/things'
import type { Voice } from '@kakite/core/ways'
import { WRITTEN_WITHIN_MS } from '@kakite/core/writing'
import type { QueryClient } from '@tanstack/react-query'
import { ask, take } from './ask.ts'
import { canGiveToApps, giveToApps, type Gave } from './give-out.ts'
import { theLast } from './last.ts'
import { begin } from './jobs.ts'
import { remember, type Made } from './making.ts'
import { somebody } from './me.ts'
import { jobNow } from './things.ts'
import { device } from './this-device.ts'

/** A little longer than the server gives itself, so its own answer comes first. */
const ON_THE_WAY_MS = 5_000

const who = async (client: QueryClient) => {
  const person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  return person.id
}
export const answersTo = async (client: QueryClient, asked: ToAnswer) =>
  ask<Answers>('/api/answering', {
    method: 'POST',
    as: await who(client),
    body: { ...asked, ...(asked.sees && { sees: toSend(asked.sees) }) },
    within: WRITTEN_WITHIN_MS + ON_THE_WAY_MS,
  })

const LOOK_IT_UP =
  'Look in my apps for what I need to answer this message, such as when I’m free, or what we agreed. Only tell me what you found, in a few lines: write to nobody, and change nothing.'
/** Part of the answer may stand in their own apps. It's a job like any other, so it's shown while it looks. `found`: nothing when it has to ask them something, or came to nothing. */
export async function lookUp(client: QueryClient, { sees, selected }: ToAnswer) {
  const id = await begin(client, LOOK_IT_UP, { sees: sees && toSend(sees), selected })
  const found = new Promise<string | undefined>((resolve) => {
    const look = () => {
        const job = jobNow(client, id)
        if (job?.stands === 'going') return
        stop()
        const rows =
          job?.rows?.map(({ what, who: whose, when }) => [what, whose, when].filter(Boolean).join(', ')) ?? []
        resolve(
          job?.stands === 'done'
            ? [job.says, ...rows].filter(Boolean).join('\n').slice(0, MOST_FOUND) || undefined
            : undefined,
        )
      },
      stop = client.getQueryCache().subscribe(look)
    look()
  })
  return { id, found }
}

/* ---------- the one they picked ---------- */

const others = new Map<string, Answers>()
/** What else this letter could have said. Nothing to choose from when there was only one. */
export const othersOf = ({ id }: Pick<Change, 'id'>) => {
  const got = others.get(id)
  return got && got.offered.length > 1 ? got : undefined
}

/** It becomes a letter of theirs like any other. Another one takes the place of the first, so there are never two. */
export function asLetter({ words, language, english }: Offered, got: Answers, was?: Change): Made {
  const to = got.isGroup ? '' : got.from,
    said = { ...(language && { language }), ...(english !== undefined && { english }), to }
  const body = { ...said, offered: true } satisfies Body<'note'>,
    note = was ? nextOf(was, { words, body }) : { ...newNote(words), body }
  others.set(note.id, got)
  theLast.is(note.id)
  if (was) remember(was)
  return { note, written: { is: 'write', words, look: [], left: [], ...said }, ...(was && { was, old: was.words }) }
}

/* ---------- somebody hears it ---------- */

export const VOICES = [
  ['woman', 'A woman’s voice'],
  ['man', 'A man’s voice'],
] as const satisfies [Voice, string][]
/** The voice speaks English, and a page at the most. */
export const cannotSay = ({ words, body }: Pick<Change, 'words' | 'body'>) => {
  const { language = ENGLISH } = body as Body<'note'>
  return baseOf(language) !== ENGLISH ? 'language' : toSay(words).length > MOST_TO_SAY ? 'long' : undefined
}
export const sayIt = async (client: QueryClient, words: string, voice: Voice) =>
  take('/api/speaking', {
    method: 'POST',
    as: await who(client),
    body: { words, voice },
    within: SAID_WITHIN_MS + ON_THE_WAY_MS,
  })

const SOUND = { name: 'Voice message', kind: 'mp3', type: 'audio/mpeg' },
  SAVED_BY_THEN_MS = 60_000
/** `saved`: this browser can't hand a sound on, so it's in their downloads. */
export type Handed = Gave | 'saved'
export async function giveSound(sound: Blob): Promise<Handed> {
  const { files } = device()
  if (files) {
    await files.share({ id: crypto.randomUUID(), name: SOUND.name, kind: SOUND.kind, bytes: await sound.arrayBuffer() })
    return 'perhaps'
  }
  const file = new File([sound], `${SOUND.name}.${SOUND.kind}`, { type: SOUND.type })
  if (canGiveToApps(file)) return giveToApps(file)
  const at = URL.createObjectURL(sound)
  Object.assign(document.createElement('a'), { href: at, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(at), SAVED_BY_THEN_MS)
  return 'saved'
}
