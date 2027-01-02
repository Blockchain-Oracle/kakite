// Daniel, Maya and Sam answer one after the other: “2 of 3”, and then “Sunday. All three can.”
import { Fault } from '@kakite/core/faults'
import type { Inbox, Thread } from '@kakite/core/inbox/thread'
import type { Moment, Outside } from '../../moment.ts'
import { CALENDAR, OUTSIDE } from '../../outside/days.ts'
import { ago, app, card, NOW, thing, type Facts } from '../../outside/facts.ts'
import { TOP } from '../../outside/mac.ts'

const SLACK = app('Slack', 'slack'),
  WORDS = 'Dinner at mine? Which evening can you come?',
  GROUP = '00000000-0000-4000-9000-000000000011',
  WENT = 60 * 5,
  NAMES = ['Daniel', 'Maya', 'Sam'] as const,
  PUTS = 'Put it in my calendar'
type Said = Partial<Record<(typeof NAMES)[number], string>>
const SUNDAY: Said = { Daniel: 'Sunday is good.', Maya: 'Any day but Saturday!', Sam: 'Sunday, after six' }

const threadOf = (name: string) => `D1/${name.toUpperCase()}`
/** One answer each, and the last one has just come. */
const APART = 20,
  /** So many others answered after this one. */ after = (said: Said, name: string) =>
    Object.keys(said).length - 1 - Object.keys(said).indexOf(name)
const asked = (said: Said, { minutes = 3, ...more }: { minutes?: number; seen?: true } = {}) =>
  NAMES.map((name, i) =>
    card(WORDS, {
      id: `00000000-0000-4000-9000-00000000010${i}`,
      to: [{ name }],
      app: 'Slack',
      logo: 'slack',
      group: GROUP,
      stands: 'sent',
      stoodAt: ago(WENT),
      madeAt: ago(WENT + 1),
      awaits: {
        at: SLACK.id,
        thread: threadOf(name),
        many: true,
        ...(said[name] !== undefined && { came: ago(minutes + after(said, name) * APART) }),
        ...more,
      },
    }),
  )
const answered = (said: Said): Thread[] =>
  NAMES.map((name) => ({
    id: threadOf(name),
    at: SLACK.id,
    app: 'slack',
    said: [
      { id: `${name}-0`, by: { name: 'Adaeze' }, to: { name }, at: ago(WENT), words: WORDS, isMine: true as const },
      ...(said[name] === undefined
        ? []
        : [{ id: `${name}-1`, by: { name }, at: ago(3 + after(said, name) * APART), words: said[name] }]),
    ],
  }))
const PUT = {
  id: 'put',
  says: 'Dinner with Daniel, Maya and Sam',
  stands: 'done',
  app: 'Google Calendar',
  logo: 'googlecalendar',
  when: '2027-01-03',
  canUndo: true,
} as const
const evening = (said: Said, more: Partial<Facts> = {}, cards = asked(said)): Partial<Facts> => ({
  apps: [SLACK, CALENDAR],
  cards,
  does: { steps: [PUT], stands: 'done' },
  mac: { ...OUTSIDE, facts: () => ({ awake: true, shared: false, sounds: [], there: true }) },
  server: {
    'POST /api/apps/inbox': ({ do: what, thread }: { do: string; thread?: string }): Inbox => ({
      threads: what === 'open' ? answered(said).filter(({ id }) => id === thread) : [],
    }),
  },
  ...more,
})
const comes = (said: Said, sees: string, then?: (it: Outside) => Promise<void>, more?: Partial<Facts>): Moment => ({
  facts: evening(said, more),
  async notch(it) {
    await it.sees(sees)
    await then?.(it)
  },
})
/** They press it where it lies: beside the notch, or on Home. */
const opened = (said: Said, sees: string, then?: (it: Outside) => Promise<void>, seen?: true): Moment => ({
  facts: evening(said, {}, asked(said, { ...(seen && { seen }) })),
  async notch(it) {
    await it.press(document.documentElement.dataset.over === undefined ? 'Dinner at yours' : '2 of 3')
    await it.sees(sees)
    await then?.(it)
  },
})
const isSigned = (says: string, sees: string) => async (it: Outside) => {
  if (document.documentElement.dataset.over === undefined) await it.press('Sign')
  else await it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
  await it.signs(says)
  await it.sees(sees)
}
/** “What are you doing?” */
const doing = (sees: string, more: Partial<Facts> = {}): Moment => ({
  facts: evening(TWO, more),
  async notch(it) {
    await it.passes(700)
    await isSigned('What are you doing?', sees)(it)
  },
})
const TWO: Said = { Daniel: 'Sunday is good.', Maya: 'Any day but Saturday!' }

export const EVENING = {
  evening: comes(SUNDAY, 'Sunday. All three can.'),
  eveningput: comes(SUNDAY, 'Sunday. All three can.', async (it) => {
    await it.press(PUTS)
    await it.sees('No time yet')
  }),
  eveningsigned: comes(SUNDAY, 'Sunday. All three can.', isSigned('Put it in my calendar.', 'No time yet')),
  eveningletter: comes(SUNDAY, 'Sunday. All three can.', async (it) => {
    await it.press('Open “Maya”')
    await it.sees('Maya')
  }),
  eveningor: comes(
    { Daniel: 'Saturday or Sunday.', Maya: 'Sunday or Saturday', Sam: 'Any day is fine.' },
    'instead',
    (it) => it.press('Sunday instead'),
  ),
  eveningnone: comes(
    { Daniel: 'Saturday.', Maya: 'Only Sunday.', Sam: 'Friday works' },
    'No evening works for everybody.',
  ),
  /** One word nobody has a rule for, so nothing is claimed. */
  eveningunsure: comes(
    {
      ...SUNDAY,
      Sam: 'Sunday if my sister can look after the kids, I’ll tell you tomorrow. Otherwise the week after.',
    },
    'All three answered.',
  ),
  eveningsilent: comes(SUNDAY, 'All three answered.', undefined, {
    server: { 'POST /api/apps/inbox': () => new Fault('apps-down') },
  }),
  eveningnocal: comes(SUNDAY, 'Sunday. All three can.', undefined, { apps: [SLACK] }),
  eveningwaits: {
    facts: evening(TWO),
    async notch(it) {
      await it.sees(document.documentElement.dataset.over === undefined ? 'Which evening?' : '2 of 3')
    },
  },
  eveningasked: doing('No answer yet'),
  eveninglist: doing('2 of 3 answered', {
    things: [
      thing('timer', 'Pasta', { ends: new Date(NOW.getTime() + 6 * 60_000).toISOString(), long: 10 * 60_000 }, 4),
    ],
  }),
  eveningearly: opened(TWO, 'No answer yet'),
  eveningstop: opened(TWO, 'No answer yet', async (it) => {
    await it.press('Stop waiting')
    await it.sees('any more')
  }),
  /** The last one answers while they look at it. */
  eveninglast: opened(TWO, 'No answer yet', async (it) => {
    await it.passes(1_500)
    it.comes(evening(SUNDAY))
    await it.sees('All three can.')
  }),
} satisfies Record<string, Moment>
