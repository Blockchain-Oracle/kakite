// Something for somebody: what it says, who gets it, and your yes. At the notch, over whatever they're doing.
import type { Card } from '@kakite/core/cards/card'
import type { HowItIs } from '@kakite/core/deeds/pressing'
import type { Moment, Moments, Outside } from '../moment.ts'
import {
  AT_ONCE,
  becomes,
  BOTH,
  forThree,
  FROM_YESTERDAY,
  IN_DRAFTS,
  KNOWS_DAD,
  LAST_MESSAGE,
  LATE,
  LATE_FIRST,
  LIES_IN_GMAIL,
  late,
  NOBODY_CALLED_DAD,
  NOT_CONNECTED,
  NOT_THERE,
  ON_FRIDAY,
  OR_MONDAY,
  SENT_THERE,
  THREE_WAIT,
  REFUSED,
  TO_DANIEL,
  TO_LAUNCH,
  TO_MAYA,
  waitSince,
  WHERE_TO_DAD,
  WHICH_DAD,
} from '../outside/for-somebody.ts'
import { inABox } from '../outside/in-a-box.ts'
import { TOP } from '../outside/mac.ts'

/** What they sign, and what the same film says when it's read a second time. */
type Says = string | readonly [says: string, again: string]
const signed = (says: Says, then: string, after?: Moment['notch']) => async (it: Outside) => {
  const { tell, signs, press, sees } = it
  if (document.documentElement.dataset.over === undefined) await press('Sign')
  else tell('start', { cursor: 'box', app: 'Slack', target: 'a box', top: TOP })
  await (typeof says === 'string' ? signs(says) : signs(...says))
  await sees(then)
  await after?.(it)
}
/** The camera is there, and small. */
const small = async ({ tell, press, sees }: Outside) => {
  if (document.documentElement.dataset.over === undefined) await press('Sign')
  else tell('start', { cursor: 'box', app: 'Slack', target: 'a box', top: TOP })
  await sees('You')
  await press('Shrink camera')
}
const asked = (says: Says, cards: Parameters<typeof becomes>[0], after?: Moment['notch']): Moment => ({
  facts: becomes(cards),
  notch: signed(says, cards[0]!.words, after),
})

/** They were in Gmail meanwhile, and come back to the card. */
const backFromGmail = (inDrafts: Partial<Card>, then: string): Moment => ({
  facts: { ...becomes([IN_DRAFTS]), inDrafts },
  notch: signed(LATE, IN_DRAFTS.words, async ({ sees }) => {
    await sees('Send')
    window.dispatchEvent(new Event('focus'))
    await sees(then)
  }),
})

/** “Friday” first, and only after they pressed Send the same film reads “Monday”. */
const readsLate = (after: Moment['notch']): Moment => ({
  facts: { ...becomes([ON_FRIDAY]), stillReads: true },
  notch: signed(OR_MONDAY[0], ON_FRIDAY.words, after),
})

const HOME = 'I’m on my way home.'
/** The words lie in a box of another app already, and they sign “Send.” */
const inTheirBox = (app: string, to: string, says: string[], then: string, theyDo: HowItIs): Moment => ({
  behind: { name: app, says, box: HOME },
  facts: { mac: { presses: inABox({ app, to, words: HOME }, theyDo) } },
  notch: async ({ tell, signs, sees }) => {
    tell('start', { cursor: 'box', app, target: 'a box', top: TOP })
    await signs('Send.')
    await sees(then)
  },
})
const inMomsChat = (then: string, theyDo: HowItIs) =>
  inTheirBox('WhatsApp', 'Mom', ['Did you eat today?', 'Dinner is ready. When will you be home?'], then, theyDo)

const ONE_MORE = becomes([late()])

export default {
  two: { facts: WHICH_DAD, notch: signed(LATE, 'Which Dad?') },
  where: { facts: WHERE_TO_DAD, notch: signed(LATE, 'Where do you write to Dad?') },
  nobody: { facts: NOBODY_CALLED_DAD, notch: signed(LATE, 'Where do you write to Dad?') },
  many: asked(AT_ONCE, forThree()),
  pile: {
    facts: { ...ONE_MORE, cards: [...THREE_WAIT, ...ONE_MORE.cards!] },
    notch: signed(LATE, late().words),
  },
  old: {
    facts: waitSince(FROM_YESTERDAY),
    notch: async (it) => {
      await small(it)
      await it.press('Dad waits for your yes')
      await it.sees('yesterday')
    },
  },
  // Nothing says it a second time: the email is right there, with his words in it.
  open: {
    behind: { name: 'Gmail', says: ['To: Dad', 'Late today'], box: LIES_IN_GMAIL.cards![0]!.words },
    facts: LIES_IN_GMAIL,
    notch: async ({ tell, signs, sees }) => {
      tell('start', { cursor: 'box', app: 'Gmail', target: 'a box', top: TOP })
      await signs(LATE)
      await sees('Expand camera')
    },
  },
  con: { facts: NOT_CONNECTED, notch: signed(LATE, 'Connect') },
  things: {
    facts: BOTH,
    notch: signed('Tell him I’ll come, and put dinner in my calendar.', TO_DANIEL.words),
  },
  changed: inMomsChat('You changed it.', { is: 'changed', joined: [] }),
  chat: inMomsChat('This is for Mom.', { is: 'another' }),
  joined: inTheirBox('Gmail', 'Dad', ['When will you be home?'], 'Maya gets it too now.', {
    is: 'changed',
    joined: ['Maya'],
  }),
  // Their camera is on, and they click into a box for a password.
  pass: {
    behind: { name: 'Chrome', says: ['Sign in to your bank'] },
    notch: async ({ tell, sees }) => {
      tell('start', { cursor: 'box', app: 'Chrome', target: 'a box', top: TOP })
      await sees('You')
      tell('secure', 'password')
      await sees('The password is yours.')
    },
  },
  other: asked(LATE, [late()], async ({ hands, sees }) => {
    hands('two people')
    await sees('Only you can send it.')
  }),
  nod: asked(LATE, [late()], async ({ signs, sees }) => {
    await signs('Yes, that’s fine.')
    await sees('and it goes')
  }),
  back: asked(LATE, [late()], async ({ press, sees }) => {
    await press('Send')
    await press('Undo')
    await sees('I’ll be late.')
  }),
  away: asked(LATE, [late()], async ({ press, sees }) => {
    await press('Throw it away')
    await sees('Thrown away')
  }),
  no: {
    facts: {
      ...becomes([TO_LAUNCH]),
      goes: REFUSED,
    },
    notch: signed('Tell launch I need one more day.', TO_LAUNCH.words, async ({ press, passes, sees }) => {
      await press('Send')
      await sees('Undo')
      passes(6_000)
      await sees('Only Daniel')
    }),
  },
  conn: asked(LATE, [late()]),
  nuts: { notch: signed('Remember that I can’t eat nuts.', 'You can’t eat nuts.') },
  how: {
    facts: { ...becomes([late()]), things: KNOWS_DAD },
    notch: signed(LATE, late().words, async ({ signs, sees }) => {
      await signs('How did you know that?')
      await sees('I remembered')
    }),
  },
  sure: asked(LATE, [late()], async ({ signs, sees }) => {
    void signs('Send.')
    await sees('Making sure you said send')
  }),
  maybe: asked(LATE, [late()], async ({ signs, sees }) => {
    void signs('Send.', 'Spend it.')
    await sees('I’m not sure you said “send”.')
  }),
  not: asked(LATE, [late()], async ({ signs, sees }) => {
    void signs('Send.', 'Don’t send it.')
    await sees('It wasn’t “send”. Nothing went.')
  }),
  learn: asked(LATE, [LATE_FIRST]),
  gone: asked('Delete my last message.', [LAST_MESSAGE]),
  unsure: asked(LATE, [late({ stands: 'unsure' })]),
  lostnot: asked(['Yes, that’s fine.', 'That’s not fine.'], [TO_MAYA], async ({ sees }) => {
    await sees('Which one did you sign?')
  }),
  friday: asked(OR_MONDAY, [ON_FRIDAY], async ({ sees }) => {
    await sees('Friday or Monday?')
  }),
  fridaysend: readsLate(async ({ comes, press, sees }) => {
    await press('Send')
    await sees('Undo')
    comes({ readsAgain: OR_MONDAY[1], stillReads: false })
    await sees('Friday or Monday?')
  }),
  fridaygone: readsLate(async ({ comes, press, sees, passes }) => {
    await press('Send')
    await sees('Undo')
    passes(6_000)
    await sees('Sent')
    comes({ readsAgain: OR_MONDAY[1], stillReads: false })
    await sees('Friday or Monday?')
  }),
  stop: asked(LATE, [late()], async ({ signs, sees }) => {
    void signs('Send.')
    await sees('Making sure you said send')
    await signs('Stop.')
    await sees('dad@example.com')
  }),
  lift: asked(LATE, [late()], async ({ press, sees, hands }) => {
    await press('Send')
    await sees('Undo')
    hands('up')
  }),
  drafted: backFromGmail(SENT_THERE, 'You sent it from Gmail'),
  noldraft: backFromGmail(NOT_THERE, 'Did you send it from there?'),
} satisfies Moments
