// Somebody waits for your answer: who wrote, one of them open, and your words under it.
import { Fault } from '@kakite/core/faults'
import type { Moment, Moments, Outside } from '../moment.ts'
import { card, type Facts } from '../outside/facts.ts'
import { has, inbox, LONG, MAYA, SAM, TOLA } from '../outside/inbox.ts'
import { TOP } from '../outside/mac.ts'

const CHECK = 'Check my Gmail.'
const look = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>): Moment => ({
  facts,
  async notch(it) {
    if (document.documentElement.dataset.over === undefined) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
    await it.signs(CHECK)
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
} satisfies Moments
