// What others wrote to them, in any app that has emails or messages. Each app's answer becomes this, and every rule about it is only written once.
import { z } from 'zod'

export type Who = { name: string; address?: string }
export type Message = {
  id: string
  by: Who
  at: string
  /** They want the answer somewhere else than where they wrote from. */ answerTo?: string
  /** Without what was quoted in it, and without a signature. */ words: string
  /** They wrote it themselves. */ isMine?: true
  /** Nobody wrote it: a receipt, a newsletter, a notice. */ isMachine?: true
}
export type Thread = {
  /** What that app calls it. */ id: string
  /** Which of their connected apps, by our own id for it. */ at: string
  app: string
  about?: string
  /** The oldest first. Never empty. */ said: Message[]
  /** Something in it hasn't been read there yet. */ isNew?: true
  /** So many more people read it. */ others?: number
  /** Where it opens in that app. */ link?: string
}

/** What a rule can look into without an AI. Our server has a reader for each of them. */
export const INBOXES = ['gmail'] as const
export type InboxApp = (typeof INBOXES)[number]
/** `new`: what came in and wasn't read yet. */
export const ASKS = ['new'] as const
export type Asks = (typeof ASKS)[number]

const id = z.uuid(),
  /** What an app calls one of its own. */ theirs = z.string().min(1).max(300)
export const ToInbox = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('look'), at: id, asks: z.enum(ASKS) }),
  /** It was opened here, so it isn't new there any more. */
  z.strictObject({ do: z.literal('read'), at: id, thread: theirs }),
])
export type ToInbox = z.infer<typeof ToInbox>
/** `partial`: that app gave something nobody could read, so it isn't sure that this is all. */
export type Inbox = { threads: Thread[]; partial?: true }

/** One of them, for whoever answers it. */
export const WhichLetter = z.strictObject({ at: id, thread: theirs })
export type WhichLetter = z.infer<typeof WhichLetter>
