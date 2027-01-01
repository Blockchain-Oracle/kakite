// “Remind Sam?” Two days after they asked Sam something, and nobody has answered in that chat.
import type { Card } from '@kakite/core/cards/card'
import type { Step } from '@kakite/core/kept/job'
import type { Moment } from '../../moment.ts'
import { ago, app, card, type Facts } from '../../outside/facts.ts'
import { TOP } from '../../outside/mac.ts'

const DAY = 60 * 24,
  SLACK = app('Slack', 'slack'),
  GMAIL = app('Gmail', 'gmail'),
  SAM = { name: 'Sam' },
  QUESTION = 'Dinner at mine on Sunday? Can you come?',
  LETTER =
    'Dear Mr. Ode, last winter the heating in the kitchen stopped working twice, and both times it took more than a week until somebody came. It makes a noise again since Monday, and the room stays cold in the morning. Could you send somebody who looks at it before it gets really cold?'
const went = (words: string, more: Partial<Card> = {}) =>
    card(words, {
      to: [SAM],
      app: 'Slack',
      logo: 'slack',
      stands: 'sent',
      stoodAt: ago(2 * DAY + 90),
      madeAt: ago(2 * DAY + 91),
      awaits: { at: SLACK.id, thread: 'D1/SAM', late: ago(1) },
      ...more,
    }),
  again = ({ id, app: name, logo }: Card, says: string): Step => ({
    id: 'letter-answers',
    says,
    stands: 'waits',
    ...(name && { app: name }),
    ...(logo && { logo }),
    ...(logo && { at: (logo === 'slack' ? SLACK : GMAIL).id }),
    card: id,
  })
const late = (its: Card, sees: string, next: Card, then?: string): Moment => {
  const facts: Partial<Facts> = {
    apps: [SLACK, GMAIL],
    cards: [its, next],
    does: { steps: [again(next, 'Ask Sam again')] },
    mac: { facts: () => ({ awake: true, shared: false, sounds: [], there: true }) },
  }
  return {
    facts,
    async notch(it) {
      await it.sees(sees)
      if (!then) return
      await it.press('Yes')
      await it.sees('Send')
      if (then === 'Send') return
      await it.press('Send')
      await it.passes(5_200)
      await it.sees(then)
    },
  }
}
const waiting = (words: string, more: Partial<Card> = {}) =>
    card(words, { to: [SAM], app: 'Slack', logo: 'slack', ...more }),
  ODE: Partial<Card> = {
    to: [{ name: 'Mr. Ode', called: 'Your landlord', address: 'rent@example.com' }],
    app: 'Gmail',
    logo: 'gmail',
  }

/** They sign it instead of pressing it. */
const signed = (says: string, sees: string): Moment => {
  const its = late(went(QUESTION), 'Remind Sam?', waiting(QUESTION))
  return {
    ...its,
    async notch(it) {
      await it.sees('Remind Sam?')
      if (document.documentElement.dataset.over === undefined) await it.press('Sign')
      else await it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
      await it.signs(says)
      if (sees) await it.sees(sees)
    },
  }
}

export const REMIND = {
  remindyes: signed('Yes.', 'Send'),
  remindno: signed('No.', ''),
  remind: late(went(QUESTION), 'Remind Sam?', waiting(QUESTION)),
  remindcard: late(went(QUESTION), 'Remind Sam?', waiting(QUESTION), 'Send'),
  remindsent: late(went(QUESTION), 'Remind Sam?', waiting(QUESTION), 'Sent'),
  remindlong: late(
    went(LETTER, { ...ODE, stoodAt: ago(5 * DAY) }),
    'Remind your landlord?',
    waiting('Did you get my email about the heating in the kitchen?', ODE),
    'Send',
  ),
}
