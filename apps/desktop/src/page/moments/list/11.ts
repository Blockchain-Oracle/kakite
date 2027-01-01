// Somebody waits for your answer: who wrote, one of them open, and your words under it.
import { Fault } from '@kakite/core/faults'
import type { Moment, Moments, Outside } from '../moment.ts'
import { card, type Facts } from '../outside/facts.ts'
import {
  DANIEL,
  FIFTEEN,
  has,
  inbox,
  LONG,
  MAYA,
  MAYA_ASKS,
  PRIYA,
  SAM,
  SAM_ASKS,
  TOLA,
  waits,
} from '../outside/inbox.ts'
import { TOP } from '../outside/mac.ts'

const CHECK = 'Check my Gmail.'
const look = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>, says = CHECK): Moment => ({
  facts,
  async notch(it) {
    if (document.documentElement.dataset.over === undefined) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
    await it.signs(says)
    await it.sees(sees)
    await after?.(it)
  },
})
const THREE = has(MAYA, TOLA, SAM),
  YES = 'Tomorrow after five is good.',
  ANSWER = card(YES, {
    to: [{ name: 'Maya Cole', address: 'maya@example.com' }],
    about: 'The new pictures',
    asked: 'They’re done. When do you have time?',
  }),
  /** It went through this one, so its picture may stand on the card. */
  GMAIL_STEP = { app: 'Gmail', logo: 'gmail', at: MAYA.at }

const WHO = 'Who’s still waiting for me?',
  NEVER = 'Who never answered me?',
  who = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>, says = WHO) =>
    look(facts, sees, after, says),
  ALL = [DANIEL, SAM_ASKS, MAYA_ASKS],
  COMING = 'Yes, I’m coming. I’ll bring a cake.',
  TO_DANIEL = card(COMING, {
    to: [{ name: 'Daniel Weber', address: 'daniel@example.com' }],
    about: 'Saturday',
    asked: 'My brother cooks on Saturday at seven. Are you coming?',
  }),
  /** Daniel's answer became a card. */
  withCard: Partial<Facts> = {
    cards: [TO_DANIEL],
    does: {
      steps: [
        { id: 'letter-answers', says: 'Answer Daniel Weber', stands: 'waits', card: TO_DANIEL.id, ...GMAIL_STEP },
      ],
    },
  },
  answers = async (it: Outside) => {
    await it.signs(COMING)
    await it.sees('Send')
  }

export default {
  looks: look(THREE, 'Looking'),
  mail: look(THREE, '3 from people'),
  letter: look(has(MAYA), 'They’re done'),
  /** With others beside it, and more who read it. */
  picked: look(THREE, '3 from people', async (it) => {
    await it.signs('The one from Tola.')
    await it.sees('I’m cooking')
  }),
  long: look(has(LONG), 'Picture 1'),
  /** Your answer, while it becomes the card. */
  says: look({ ...has(MAYA), does: { stands: 'going' } }, 'They’re done', async (it) => {
    await it.signs(YES)
    await it.sees('Tomorrow after five')
  }),
  answered: look(
    {
      ...has(MAYA),
      cards: [ANSWER],
      does: {
        steps: [{ id: 'letter-answers', says: 'Answer Maya Cole', stands: 'waits', card: ANSWER.id, ...GMAIL_STEP }],
      },
    },
    'They’re done',
    async (it) => {
      await it.signs(YES)
      await it.sees('Send')
    },
  ),
  nomail: look(has(), 'Nothing new'),
  partly: look(
    inbox(() => ({ threads: [], partial: true })),
    'Nothing from people',
  ),
  silent: look(
    inbox(() => new Fault('apps-down')),
    'doesn’t answer',
  ),

  /* ---------- who waits for an answer ---------- */

  who: who(waits(ALL), 'Are you coming?'),
  many: who(waits(FIFTEEN), 'Are you coming?'),
  none: who(waits([]), 'Nobody’s waiting'),
  fails: who(waits(ALL, { slack: () => new Fault('apps-down') }), 'Slack doesn’t answer'),
  next: who(waits(ALL), 'Are you coming?', async (it) => {
    await it.signs('Next.')
    await it.sees('since yesterday')
  }),
  busy: who(waits(ALL, { does: { stands: 'going' } }), 'Are you coming?', async (it) => {
    await it.signs(COMING)
    await it.sees(COMING)
  }),
  yours: who(waits(ALL, withCard), 'Are you coming?', answers),
  sends: who(waits(ALL, withCard), 'Are you coming?', async (it) => {
    await answers(it)
    await it.press('Send')
    await it.sees('Sending')
  }),
  done: who(waits(ALL), 'Are you coming?', async (it) => {
    await it.signs('Done.')
    await it.sees('since yesterday')
  }),
  never: who(waits([PRIYA]), 'the new pictures', undefined, NEVER),
  everybody: who(waits([]), 'Everybody answered', undefined, NEVER),
} satisfies Moments
