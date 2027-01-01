// A new email to one person, from an account of theirs. For an answer that has no conversation to stand in.
import type { Asked } from '../apps/as-it-is.ts'

type Email = { to: string; about: string; words: string }
const WRITES: Record<string, (its: Email) => Asked> = {
  gmail: ({ to, about, words }) => ({
    name: 'GMAIL_SEND_EMAIL',
    args: { recipient_email: to, subject: about, body: words },
  }),
  outlook: ({ to, about, words }) => ({ name: 'OUTLOOK_SEND_EMAIL', args: { to, subject: about, body: words } }),
}
export const newEmail = (app: string, its: Email): Asked | undefined => WRITES[app]?.(its)
