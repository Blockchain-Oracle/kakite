// Something for somebody: what it says, who gets it, and your yes. At the notch, over whatever they're doing.
import type { Moment, Moments, Outside } from '../moment.ts'
import {
  AT_ONCE,
  becomes,
  BOTH,
  forThree,
  FROM_YESTERDAY,
  GMAIL,
  KNOWS_DAD,
  LAST_MESSAGE,
  LATE,
  LATE_FIRST,
  late,
  NOBODY_CALLED_DAD,
  NOT_CONNECTED,
  THREE_WAIT,
  REFUSED,
  TO_DANIEL,
  TO_LAUNCH,
  TO_MAYA,
  WHERE_TO_DAD,
  WHICH_DAD,
} from '../outside/for-somebody.ts'
import { inABox } from '../outside/in-a-box.ts'
import { TOP } from '../outside/mac.ts'

const signed = (says: string, then: string, after?: Moment['notch']) => async (it: Outside) => {
  const { tell, signs, press, sees } = it
  if (document.documentElement.dataset.over === undefined) await press('Sign')
  else tell('start', { cursor: 'box', app: 'Slack', target: 'a box', top: TOP })
  await signs(says)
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
const asked = (says: string, cards: Parameters<typeof becomes>[0], after?: Moment['notch']): Moment => ({
  facts: becomes(cards),
  notch: signed(says, cards[0]!.words, after),
})

const HOME = 'I’m on my way home.'
/** The words lie in Mom's chat already, and they sign “Send.” */
const inMomsChat = (then: string, theyDo: Parameters<typeof inABox>[1]): Moment => ({
  behind: { name: 'WhatsApp', says: ['Did you eat today?', 'Dinner is ready. When will you be home?'], box: HOME },
  facts: { mac: { presses: inABox({ app: 'WhatsApp', to: 'Mom', words: HOME }, theyDo) } },
  notch: async ({ tell, signs, sees }) => {
    tell('start', { cursor: 'box', app: 'WhatsApp', target: 'a box', top: TOP })
    await signs('Send.')
    await sees(then)
  },
})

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
    facts: { apps: [GMAIL], cards: [FROM_YESTERDAY] },
    notch: async (it) => {
      await small(it)
      await it.press('Dad waits for your yes')
      await it.sees('yesterday')
    },
  },
  con: { facts: NOT_CONNECTED, notch: signed(LATE, 'Connect') },
  things: {
    facts: BOTH,
    notch: signed('Tell him I’ll come, and put dinner in my calendar.', TO_DANIEL.words),
  },
  changed: inMomsChat('You changed it.', 'changed'),
  chat: inMomsChat('This is for Mom.', 'another'),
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
  lostnot: asked('Yes, that’s fine.', [TO_MAYA]),
} satisfies Moments
