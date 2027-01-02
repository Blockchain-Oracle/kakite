// Maya's letter is open in Gmail in their browser, and somebody thought of three answers to it. “Reply” there opens a box, and only then there's a place for one.
import type { Answers } from '@kakite/core/asking/answers'
import type { Piece } from '@kakite/core/asking/seeing'
import type { Presses } from '@kakite/core/deeds/pressing'
import type { Moment } from '../moment.ts'
import type { Facts } from './facts.ts'
import { inABox } from './in-a-box.ts'

export const LUNCH = 'Lunch on Friday? There’s a new place by the river. Does one o’clock work?'
export const THREE: Answers['offered'] = [
    { says: 'Yes, at one', words: 'Yes, one o’clock is good. See you there!' },
    { says: 'Not this week', words: 'I can’t this week, I’m sorry. Can we do it another time?' },
    { says: 'Later', words: 'Friday is good, but one is too early for me. Can we say [what time?]?' },
  ],
  FRIDAY: Answers['offered'] = [
    { says: 'Yes, gladly', words: 'Yes, let’s meet on Friday.' },
    { says: 'Not this week', words: 'I can’t this week, I’m sorry. Can we do it another time?' },
    { says: 'What time?', words: 'Friday is good. What time?' },
  ]
const THINKS_MS = 1_200
/** What comes back when somebody thinks of answers. `to`: everybody it was written to, when that isn't settled yet. */
export const thinks =
  (offered: Answers['offered'], to: string[] = []) =>
  async ({ to: whom }: { to?: string }): Promise<Answers> => {
    await new Promise((next) => {
      setTimeout(next, THINKS_MS)
    })
    const isOpen = to.length > 0 && !whom
    return {
      is: !offered.length ? 'nothing' : isOpen ? 'choose' : 'message',
      from: offered.length ? 'Maya' : '',
      wants: offered.length ? 'Maya asks if you can have lunch on Friday at one.' : '',
      isGroup: false,
      to: isOpen ? to : [],
      offered: isOpen ? [] : offered,
      learned: { all: 0, same: 0 },
    }
  }

/** `offers`: what they said when Kakite asked if it may. */
export function inGmail(
  says: string[],
  offered: Answers['offered'] = THREE,
  { offers, to }: { offers?: boolean; to?: string[] } = {},
): { facts: Partial<Facts>; behind: NonNullable<Moment['behind']> } {
  let isOpen = false,
    lies = '',
    may = offers
  const pieces: Piece[] = [
    ...says.map((words, i): Piece => ({ words, is: 'text', at: [280, 120 + i * 60, 700, 40] })),
    { words: 'Reply', is: 'button', at: [280, 520, 90, 36] },
    { words: to ? 'Reply all' : 'Forward', is: 'button', at: [384, 520, 104, 36] },
  ]
  const sees = { width: 1240, height: 686, isCut: false, title: 'Lunch on Friday - Gmail', pieces },
    answers: { [Name in keyof Presses]?: unknown } = {
      begin: { app: 'Chrome', run: 'run' },
      look: { app: 'Chrome', changed: true, sees },
      whole: { name: 'Reply', is: 'button' },
    }
  return {
    behind: { name: 'Gmail', says },
    facts: {
      mac: {
        here: () => ({
          cursor: isOpen ? 'box' : 'nowhere',
          app: 'Chrome',
          target: isOpen ? 'the reply' : 'the letter',
        }),
        sees: () => ({ when: 'always', apps: [], allowed: [], ...(may !== undefined && { offers: may }) }),
        setSees: (its) => {
          may = its.offers ?? may
          return { when: 'always', apps: [], allowed: [], ...(may !== undefined && { offers: may }) }
        },
        look: () => sees,
        put: (words) => {
          lies = words
          return 'in'
        },
        presses(name) {
          if (lies) return inABox({ app: 'Gmail', to: 'Maya', words: lies })(name)
          if (name !== 'act') return answers[name]
          isOpen = true
          return { is: 'did' }
        },
      },
      server: { 'POST /api/answering': thinks(offered, to) },
    },
  }
}
