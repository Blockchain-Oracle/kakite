// What an offer says: small, why it's there, and large, what Kakite could do. And what "never" means for this one.
import type { CalendarApp } from '../day/event.ts'
import { examples, introName, isExample, mayStill, type Example, type Hint, type History } from './offers.ts'

export type Offered =
  | { kind: 'app'; app: Example }
  /** `where`: what the app or the website is called. */
  | { kind: 'typing'; where: string }
  /** A time in what they've opened. `said`: in their words, if `isQuote`. `calendar`: where it would go. */
  | {
      kind: 'date'
      said: string
      isQuote: boolean
      title: string
      start: string
      end: string
      calendar?: CalendarApp | undefined
    }
  /** `title`: its own. `app`, `where`: what it's open in. */
  | { kind: 'letter'; title: string; words: string; app?: Example | undefined; where: string }
  /** Many empty boxes. `title`: what it's for, as it stands over them. */
  | { kind: 'form'; title: string; app?: Example | undefined; where: string }
  /** They've marked words they can only read. Which ones nobody has looked at. */
  | { kind: 'marked' }
/** These can be turned down. The tip for what they've marked only says how it goes. */
export type Asks = Exclude<Offered, { kind: 'marked' }>
export const marksTip = (keys: readonly string[]) => `Press ${keys.join(' ')}, and I’ll sign it.`

/** Notes and documents have no sentence of their own: there it simply writes. */
export const isForWriting = (app: Example) => app === 'notes' || app === 'googledocs'

type Says = {
  why: string
  what: string
  /** Words for them to sign, not Kakite's own. */ isTheirs?: true
  /** On the button that ends it for good. */ never: string
  /** After that. */ off: string
}
export function offerSays(offered: Asks): Says {
  if (offered.kind === 'typing')
    return {
      why: `You’re writing in ${offered.where}`,
      what: 'Go on by signing',
      never: 'Never while I type',
      off: 'I won’t offer it while you type.',
    }
  if (offered.kind === 'date')
    return {
      why: offered.isQuote ? `“${offered.said}”` : offered.said,
      what: 'Put it in your calendar?',
      never: 'Never for dates',
      off: 'I won’t ask about dates any more.',
    }
  if (offered.kind === 'letter')
    return {
      why: offered.title,
      what: 'Shall I sign it to you?',
      never: 'Never for letters',
      off: 'I won’t ask about letters any more.',
    }
  if (offered.kind === 'form')
    return {
      why: offered.title,
      what: 'Shall I fill it in?',
      never: 'Never for forms',
      off: 'I won’t ask about forms any more.',
    }
  const { app } = offered,
    name = introName(app)
  return {
    why: isForWriting(app) ? `In ${name}` : 'You can sign here:',
    what: examples[app],
    ...(!isForWriting(app) && { isTheirs: true as const }),
    never: `Never in ${name}`,
    off: `I won’t offer anything in ${name}.`,
  }
}
export const OFFERS_NOTHING = 'I won’t offer anything any more.'

/** With these there's something to sign, so the button is their key. With the others it's "Yes", and the key only opens the camera. */
export const isToSign = (kind: Hint) => kind === 'app' || kind === 'typing'
/** What the app or the website is called where they write. */
export const writesIn = ({ app, name }: { app?: string | undefined; name: string }) =>
  app !== undefined && isExample(app) ? introName(app) : name.replace(/^www\./, '')
/** They come in the order of what helps most. The first one they haven't had enough of. */
export const pickOffered = (past: History, all: readonly Offered[]) => all.find((one) => mayStill(past, one))
