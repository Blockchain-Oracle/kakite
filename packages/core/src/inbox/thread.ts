// What others wrote to them, in any app that has emails or messages. Each app's answer becomes this, and every rule about it is only written once.
import { z } from 'zod'
import { AnAnswer, MOST_ANSWERS } from '../asking/an-answer.ts'
import type { Event } from '../day/event.ts'

export type Who = { name: string; address?: string }
export type Message = {
  id: string
  by: Who
  at: string
  /** They want the answer somewhere else than where they wrote from. */ answerTo?: string
  /** Without what was quoted in it, and without a signature. */ words: string
  /** They wrote it themselves. */ isMine?: true
  /** Whom that went to, when they wrote it. */ to?: Who
  /** Somebody else was asked, and they only got to read it too. */ isCopy?: true
  /** Nobody wrote it: a receipt, a newsletter, a notice. */ isMachine?: true
  /** A calendar wrote it for them: `asks` them to come, or `tells` who said yes. */ isInvite?: 'asks' | 'tells'
  /** The day that's about. */ inviteDay?: string
  /** What they attached to it. */ files?: { name: string; kind: string }[]
}
export type Thread = {
  /** What that app calls it. */ id: string
  /** Which of their connected apps, by our own id for it. */ at: string
  app: string
  about?: string
  /** The oldest first. Never empty. */ said: Message[]
  /** Something in it hasn't been read there yet. */ isNew?: true
  /** Nobody wrote it by hand, so nobody reads an answer to it. They asked for it by name all the same. */ isNotice?: true
  /** So many more people read it. */ others?: number
  /** Where it opens in that app. */ link?: string
  /** It lies in their calendar, and wants a yes or a no. Of one that comes again it's the first time. */ invites?: Event
}

/** Two apps can call theirs the same. */
export const keyOf = ({ at, id }: Pick<Thread, 'at' | 'id'>) => `${at} ${id}`

/** What a rule can look into without an AI. Our server has a reader for each of them. */
export const INBOXES = ['gmail', 'slack'] as const
export type InboxApp = (typeof INBOXES)[number]
/** `new`: what came in and wasn't read yet. `waits`: who still waits for an answer. `never`: who never gave them one. */
export const ASKS = ['new', 'waits', 'never'] as const
export type Asks = (typeof ASKS)[number]

const id = z.uuid(),
  /** What an app calls one of its own. */ theirs = z.string().min(1).max(300)
export const ToInbox = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('look'), at: id, asks: z.enum(ASKS) }),
  /** It was opened here, so it isn't new there any more. */
  z.strictObject({ do: z.literal('read'), at: id, thread: theirs, last: theirs }),
  /** One of them, as it stands there now. */
  z.strictObject({ do: z.literal('open'), at: id, thread: theirs }),
])
export type ToInbox = z.infer<typeof ToInbox>
/** `partial`: that app gave something nobody could read, so it isn't sure that this is all. */
export type Inbox = { threads: Thread[]; partial?: true }

export const INVITE_SAYS = ['yes', 'no', 'maybe'] as const
export type InviteSays = (typeof INVITE_SAYS)[number]
/** One of them, for whoever answers it. */
export const WhichLetter = z.strictObject({
  at: id,
  thread: theirs,
  /** They asked, and nobody answered. So it's asked once more: in new words, or in the `same` ones. */
  again: z.union([z.literal(true), z.literal('same')]).optional(),
  /** What they could pick from, and what they said is one of them, word for word. */
  offered: z.array(AnAnswer).min(1).max(MOST_ANSWERS).optional(),
  /** They're asked to come to something. */
  invite: z
    .strictObject({
      /** Without it, what they said is words for whoever asked them. */ says: z.enum(INVITE_SAYS).optional(),
      /** Which calendar there. */ inside: theirs.optional(),
      /** What lay in front of them, and when it was. It can have been moved since. */ one: theirs,
      start: z.string().min(1).max(40),
    })
    .optional(),
})
export type WhichLetter = z.infer<typeof WhichLetter>
