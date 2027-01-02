// Somebody waits for your answer: who wrote, one of them open, and your words under it.
import { Fault } from '@kakite/core/faults'
import type { Step } from '@kakite/core/kept/job'
import type { Moments, Outside } from '../moment.ts'
import { CALENDAR, days, FREE, FULL, OUTSIDE, WEEK } from '../outside/days.ts'
import { card, type Facts } from '../outside/facts.ts'
import { look as signsIt } from '../outside/look.ts'
import {
  DANIEL,
  FIFTEEN,
  GMAIL,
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
import {
  AGAIN,
  asksHer,
  inCalendar,
  invited,
  LUNCH as TEAM_LUNCH,
  MOVED,
  OFF,
  saysIt,
  TAKEN,
  wentElse,
} from '../outside/invites.ts'
import { asksFirst, LUNCH, moved, moves, YOGA, YOGA_FRIDAY } from '../outside/moves.ts'
import ADVERTS from './11/adverts.ts'
import ATTACHED from './11/attached.ts'
import CODE from './11/code.ts'
import OFFERED from './11/offered.ts'
import PASSWORD from './11/password.ts'
import TIMES from './11/times.ts'
import WARMER from './11/warmer.ts'

const CHECK = 'Check my Gmail.',
  WEEK_IS = () => ({ events: WEEK }),
  EVENING_FREE = () => ({ events: FREE }),
  WEEKS = days(WEEK_IS)
const look = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>, says = CHECK) =>
  signsIt(facts, sees, after, says)
const THREE = has(MAYA, TOLA, SAM),
  YES = 'Tomorrow after five is good.',
  ANSWER = card(YES, {
    to: [{ name: 'Maya Cole', address: 'maya@example.com' }],
    about: 'The new pictures',
    asked: 'They’re done. When do you have time?',
  }),
  /** It went through this one, so its picture may stand on the card. */
  GMAIL_STEP = { app: 'Gmail', logo: 'gmail', at: MAYA.at }

const MOVE_YOGA = 'Move yoga to seven.',
  MOVE_LUNCH = 'Move lunch to two.',
  AT_TWO = 'Lunch at two, not at one.'

const WHO = 'Who’s still waiting for me?',
  NEVER = 'Who never answered me?',
  who = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>, says = WHO) =>
    look(facts, sees, after, says),
  ALL = [DANIEL, SAM_ASKS, MAYA_ASKS],
  HER_ASK = 'half past twelve',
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
  /** And this was for his own calendar. */
  DINNER: Step = {
    id: 'day-puts',
    says: 'Dinner',
    stands: 'done',
    app: 'Google Calendar',
    logo: 'googlecalendar',
    at: CALENDAR.id,
    when: new Date('2027-01-02T19:00').toISOString(),
    until: new Date('2027-01-02T22:00').toISOString(),
    canUndo: true,
  },
  CAME = card('I’ll come.', {
    to: [{ name: 'Daniel Weber', address: 'daniel@example.com' }],
    about: 'Saturday',
    asked: 'My brother cooks on Saturday at seven. Are you coming?',
  }),
  ANSWERS_HIM: Step = {
    ...GMAIL_STEP,
    id: 'letter-answers',
    says: 'Answer Daniel Weber',
    stands: 'waits',
    card: CAME.id,
  },
  both = (steps: Step[]): Partial<Facts> => ({ cards: [CAME], does: { steps } }),
  puts = async (it: Outside) => {
    await it.signs('Tell him I’ll come, and put dinner in my calendar.')
    await it.sees('Dinner, 19:00')
  },
  putsOnly = async (it: Outside) => {
    await it.signs('Put dinner in my calendar.')
    await it.sees('Dinner, 19:00')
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
  // Under a time somebody names lies their own day.
  free: who(waits(ALL, { day: EVENING_FREE }), 'You’re free at seven'),
  busy: who(waits(ALL, { day: WEEK_IS }), 'You have Tola’s birthday then'),
  looksfree: who(waits(ALL, { day: () => new Promise(() => {}) }), 'Saturday at seven'),
  /** Without a calendar nothing is said about it, and it never says they're free. */
  nocal: who(waits(ALL), 'Are you coming?'),
  silentcal: who(waits(ALL, { day: () => new Fault('apps-down') }), 'Are you coming?'),
  freeyours: who(waits(ALL, { ...withCard, day: EVENING_FREE }), 'You’re free at seven', answers),
  put: who(waits(ALL, { ...both([DINNER, ANSWERS_HIM]), day: EVENING_FREE }), 'You’re free at seven', puts),
  putonly: who(waits(ALL, { does: { steps: [DINNER] }, day: EVENING_FREE }), 'You’re free at seven', putsOnly),
  putback: who(
    waits(ALL, { ...both([DINNER, ANSWERS_HIM]), day: EVENING_FREE }),
    'You’re free at seven',
    async (it) => {
      await puts(it)
      await it.signs('Undo.')
      await it.sees('You’re free at seven')
    },
  ),
  putfails: who(
    waits(ALL, { ...both([{ ...DINNER, stands: 'no', canUndo: false }, ANSWERS_HIM]), day: EVENING_FREE }),
    'You’re free at seven',
    async (it) => {
      await it.signs('Tell him I’ll come, and put dinner in my calendar.')
      await it.sees('didn’t get in there')
    },
  ),
  /** Nobody asked for the day, and it went in there all the same. */
  putbacks: look(
    {
      ...has(DANIEL),
      ...both([DINNER, ANSWERS_HIM]),
      apps: [GMAIL, CALENDAR],
      server: { ...has(DANIEL).server, ...days(EVENING_FREE).server },
    },
    'You’re free at seven',
    async (it) => {
      await puts(it)
      await it.signs('Undo.')
      // The card stays, and only the day under it goes.
      await it.passes(1_500)
      await it.sees('I’ll come')
    },
  ),
  /** It may be written into, and not be read. */
  putnocal: who(waits(ALL, both([DINNER, ANSWERS_HIM])), 'Are you coming?', async (it) => {
    await it.signs('Tell him I’ll come, and put dinner in my calendar.')
    await it.sees('Dinner')
  }),
  putletter: look(
    {
      ...has(DANIEL),
      ...both([DINNER, ANSWERS_HIM]),
      apps: [GMAIL, CALENDAR],
      server: { ...has(DANIEL).server, ...days(EVENING_FREE).server },
    },
    'You’re free at seven',
    puts,
  ),
  /** A letter that's open alone. */
  freeletter: look(
    { ...has(MAYA_ASKS), apps: [GMAIL, CALENDAR], server: { ...has(MAYA_ASKS).server, ...days(WEEK_IS).server } },
    'You’re free at one',
  ),
  fails: who(waits(ALL, { slack: () => new Fault('apps-down') }), 'Slack doesn’t answer'),
  next: who(waits(ALL), 'Are you coming?', async (it) => {
    await it.signs('Next.')
    await it.sees('since yesterday')
  }),
  writes: who(waits(ALL, { does: { stands: 'going' } }), 'Are you coming?', async (it) => {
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

  // Somebody asks them to come to something.
  invite: who(invited(TEAM_LUNCH), HER_ASK),
  invitetaken: who(invited(TAKEN), 'You have Call with Maya then'),
  inviteagain: who(invited(AGAIN), 'Every Tuesday'),
  /** No mailbox, so nobody can be asked for another time. */
  invitenomail: who(invited(TEAM_LUNCH, { apps: [CALENDAR] }), HER_ASK),
  inviteyes: who(invited(TEAM_LUNCH, { does: { stands: 'going' } }), HER_ASK, async (it) => {
    await it.press('Yes')
    await it.sees('Lunch, 12:30')
  }),
  invitesends: who(invited(TEAM_LUNCH, saysIt('yes')), HER_ASK, async (it) => {
    await it.press('Yes')
    await it.sees('Sending')
  }),
  inviteno: who(invited(TEAM_LUNCH, saysIt('no')), HER_ASK, async (it) => {
    await it.press('No')
    await it.sees('Saying no')
  }),
  inviteback: who(invited(TEAM_LUNCH, saysIt('no')), HER_ASK, async (it) => {
    await it.press('No')
    await it.sees('Saying no')
    await it.signs('Undo.')
    await it.sees(HER_ASK)
  }),
  invitesigned: who(invited(TEAM_LUNCH, saysIt('yes')), HER_ASK, async (it) => {
    await it.signs('Yes, I’ll be there.')
    await it.sees('Sending')
  }),
  /** Nobody gets a yes that was perhaps a no. */
  inviteunsure: who(invited(TEAM_LUNCH, saysIt('yes')), HER_ASK, async (it) => {
    await it.signs('Yes.', 'No.')
    await it.sees('I’m not sure you said')
  }),
  inviteother: who(invited(TEAM_LUNCH, asksHer('Can we do it at two?')), HER_ASK, async (it) => {
    await it.press('Another time')
    await it.sees('Send')
  }),
  invitewords: who(invited(TEAM_LUNCH, asksHer('Yes, and I’ll bring a cake.')), HER_ASK, async (it) => {
    await it.signs('Yes, and I’ll bring a cake.')
    await it.sees('Send')
  }),
  /** Nobody says yes to another hour than the one they saw. */
  invitemoved: who(invited(TEAM_LUNCH, wentElse('Priya moved it meanwhile.')), HER_ASK, async (it) => {
    it.comes({ server: inCalendar(MOVED) })
    await it.press('Yes')
    await it.sees('half past one')
  }),
  inviteoff: who(invited(TEAM_LUNCH, wentElse('Priya called it off.')), HER_ASK, async (it) => {
    it.comes({ server: inCalendar(OFF) })
    await it.press('Yes')
    await it.sees('called it off')
  }),
  invites: look(invited(TEAM_LUNCH), HER_ASK, undefined, 'Do I have any invitations?'),
  noinvites: look(invited([]), 'No invitations.', undefined, 'Do I have any invitations?'),

  // Another time for something that's in there already.
  own: look(moves({ steps: [moved(YOGA)] }), 'Yoga, 19:00', undefined, MOVE_YOGA),
  ownback: look(
    moves({ steps: [moved(YOGA)] }),
    'Yoga, 19:00',
    async (it) => {
      await it.passes(1_500)
      await it.signs('Undo.')
      await it.sees('Yoga, 18:00')
    },
    MOVE_YOGA,
  ),
  ownday: look(moves({ steps: [moved(YOGA_FRIDAY)] }), 'Yoga, 18:00', undefined, 'Move yoga to Friday.'),
  ownnocal: look(moves({ steps: [moved(YOGA)] }, { server: {}, apps: [] }), 'Yoga', undefined, MOVE_YOGA),
  move: look(asksFirst(LUNCH, AT_TWO), 'gets the new time', undefined, MOVE_LUNCH),
  movesent: look(
    asksFirst(LUNCH, AT_TWO),
    'gets the new time',
    async (it) => {
      await it.press('Send')
      await it.sees('Maya knows')
    },
    MOVE_LUNCH,
  ),
  movethree: look(
    asksFirst({ ...LUNCH, name: 'Team lunch', who: ['Maya Cole', 'Sam Ito', 'Priya Shah'] }, AT_TWO),
    'get the new time',
    undefined,
    'Move the team lunch to two.',
  ),
  movenobody: look(
    asksFirst(LUNCH, AT_TWO, {
      to: [],
      about: LUNCH.name,
      does: 'Do it',
      more: [{ name: 'Who’s in it', is: 'Maya Cole' }],
    }),
    'Do it',
    undefined,
    'Move lunch to two, and don’t tell Maya.',
  ),

  // Their own day.
  tomorrow: look(WEEKS, 'Two people tomorrow', undefined, 'What do I have tomorrow?'),
  full: look(
    days(() => ({ events: FULL })),
    'things tomorrow',
    undefined,
    'What do I have tomorrow?',
  ),
  four: look(WEEKS, 'Yes, until six.', undefined, 'Am I free tomorrow at four?'),
  taken: look(WEEKS, 'you have Lunch with Maya then.', undefined, 'Am I free tomorrow at one?'),
  afternoon: look(WEEKS, 'You’re free until one', undefined, 'Am I free tomorrow afternoon?'),
  seven: look(WEEKS, 'in the evening', undefined, 'Am I free on Saturday at seven?'),
  evening: look(
    WEEKS,
    'in the evening',
    async (it) => {
      await it.signs('In the evening.')
      await it.sees('you have Tola’s birthday then.')
    },
    'Am I free on Saturday at seven?',
  ),
  andfriday: look(
    WEEKS,
    'Yes, until six.',
    async (it) => {
      await it.signs('And on Friday?')
      await it.sees('You’re free until nine')
    },
    'Am I free tomorrow at four?',
  ),
  upnext: look(WEEKS, 'The new pictures', undefined, 'What’s next?'),
  empty: look(
    days(() => ({ events: [] })),
    'Nothing tomorrow',
    undefined,
    'What do I have tomorrow?',
  ),
  looksday: look(WEEKS, 'Looking in Google Calendar', undefined, 'What do I have tomorrow?'),
  silentday: look(
    days(() => new Fault('apps-down')),
    'doesn’t answer',
    undefined,
    'What do I have tomorrow?',
  ),
  unsure: look(
    days(() => ({ events: [], partial: true })),
    'I see nothing then.',
    undefined,
    'Am I free tomorrow at four?',
  ),
  nocalendar: look(
    { apps: [], mac: OUTSIDE },
    'I can’t read your calendar yet.',
    undefined,
    'What do I have tomorrow?',
  ),

  ...TIMES,
  ...ADVERTS,
  ...ATTACHED,
  ...CODE,
  ...PASSWORD,
  ...OFFERED,
  ...WARMER,
} satisfies Moments
