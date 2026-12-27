import { LETTERS } from '@app/core/constants/reading'
import { MESSAGE } from '@app/core/constants/samples'
import type { Front, Look } from '@app/core/front/contract'

export type Shown = { front: Front; look?: Look; isLooking: boolean }

const sam: Front = { app: 'WhatsApp', text: MESSAGE }
const wants: Look = {
  says: 'Sam wants to meet tomorrow at 3. Dana is coming too.',
  wants: 'Sam needs a yes or no.',
  replies: [
    { kind: 'yes', text: 'Yes, tomorrow at 3 works.' },
    { kind: 'no', text: 'No, I can’t do tomorrow at 3.' },
    { kind: 'later', text: 'Can I tell you later?' },
  ],
}

/** What someone could be answering, for the lab. */
export const FRONTS = {
  message: { front: sam, look: wants, isLooking: false },
  /** Ours, waiting for whoever comes for the first time. */
  ours: { front: sam, isLooking: false },
  looking: { front: sam, isLooking: true },
  // The words still count when nobody could say it shorter.
  unseen: { front: sam, isLooking: false },
  form: {
    front: { app: 'Safari', site: 'leedspottery.org', title: 'Join the evening class', text: 'Join the evening class\nTwelve weeks, on Mondays at 6.' },
    look: { says: 'A form to join a pottery class on Mondays at 6.', wants: 'Your name, address and phone, when you start and why.', replies: [] },
    isLooking: false,
  },
  letter: {
    front: { text: LETTERS.en },
    look: {
      says: 'The water in Marta’s building will be off on Tuesday, January 12, from 9 until 1.',
      wants: 'Say if you can be home at 2. If you can’t, write before Friday.',
      replies: [
        { kind: 'yes', text: 'Yes, I can be there at 2.' },
        { kind: 'no', text: 'No, I can’t be there on Tuesday.' },
      ],
    },
    isLooking: false,
  },
} satisfies Record<string, Shown>
export type FrontId = keyof typeof FRONTS
