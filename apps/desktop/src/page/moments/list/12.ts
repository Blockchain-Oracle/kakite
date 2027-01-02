// People near you talk, somebody signs it to you, you sign, and they hear it. And what can be in the way of that.
import { USUAL_WAYS } from '@kakite/core/ways'
import type { Moment, Moments, Outside } from '../moment.ts'
import { USUAL, type Facts } from '../outside/facts.ts'

const DESIGN = 'When can you finish the design?',
  HELP = 'Do you want me to help you?',
  DINNER = 'Dinner is at my house on Saturday.',
  DRINKS = 'Can you bring drinks?',
  FAMILY = 'Please bring your family.',
  DAY = 'I need one more day.',
  YES = 'Yes, that’s fine.'
const LONG = 'I looked at the first page, the second one, and the one with the pictures.'

/** They've talked through Kakite before, so nobody explains the microphone again. */
const KNOWS: Partial<Facts> = { person: { ...USUAL.person!, ways: { ...USUAL_WAYS, knowsTalks: true } } },
  later = (ms: number) =>
    new Promise<void>((done) => {
      setTimeout(done, ms)
    })
/** With the people around you, and it has just begun. */
const here = (
  then: (it: Outside) => Promise<void> | void,
  { by = 'Start', ...facts }: Partial<Facts> & { by?: string } = {},
): Moment => ({
  path: '/in-person',
  facts: { ...KNOWS, ...facts },
  window: async (it) => {
    await it.press(by)
    await later(400)
    await then(it)
  },
})
/** One person, and they've asked something. */
const desk = (then: (it: Outside) => Promise<void> | void = () => {}, facts: Partial<Facts> = {}) =>
  here(async (it) => {
    await it.talks(DESIGN)
    await later(600)
    await then(it)
  }, facts)
/** Three of them round a table. Each has to talk a while before their voice is known. */
const table = (then: (it: Outside) => Promise<void> | void = () => {}, facts: Partial<Facts> = {}) =>
  here(async (it) => {
    await it.talks(DINNER, { who: 1, ms: 2_600 })
    await later(500)
    await it.talks(DRINKS, { who: 2, ms: 2_600 })
    await later(500)
    await it.talks(FAMILY, { who: 3, ms: 2_600 })
    await later(1_500)
    await then(it)
  }, facts)
/** Their hands are up, and this is what's read. It's about to be said. */
const signs = async (it: Outside, words: string) => {
  await it.signs(words)
  await it.sees('about to say it')
}

export default {
  opening: { path: '/in-person', facts: KNOWS, window: () => {} },
  first: {
    path: '/in-person',
    facts: { mac: {} },
    window: async ({ press, sees }) => {
      await press('Start')
      await sees('Can I use your microphone?')
    },
  },
  first2: {
    path: '/in-person',
    window: async ({ press, sees }) => {
      await press('Start')
      await sees('Can I use your microphone?')
    },
  },
  listens: here(() => {}),
  theirs: desk(),
  hands: desk(async ({ hands }) => {
    hands('up')
    await later(900)
  }),
  wrong: desk((it) => signs(it, 'I need one more date.')),
  saying: desk(async (it) => {
    await signs(it, DAY)
    await it.sees('Saying it')
  }),
  said: desk(async (it) => {
    await signs(it, DAY)
    await it.sees('Said out loud')
  }),
  type: desk(({ press }) => press('Type')),
  elsewhere: {
    ...desk(async (it) => {
      await it.press('Home')
      await later(900)
      await it.talks(HELP)
      await later(600)
    }),
  },
  line: desk(async ({ press, waits }) => {
    await press('Home')
    await later(2_500)
    waits(10_000)
    await later(600)
  }),
  number: desk(({ talks }) => talks('It costs 3.15.', { sure: 0.4, others: ['It costs 3.50.'] })),
  unsure: desk(({ talks }) => talks('Is the red one better?', { sure: 0.3 })),
  spanish: here(
    async ({ talks }) => {
      await talks('¿Cuándo puedes terminar el diseño?')
      await later(1_500)
    },
    {
      server: {
        'POST /api/signing/again': () => ({ words: '¿Cuándo puedes terminar el diseño?', language: 'es' }),
        'POST /api/signing/short': () => ({ words: DESIGN, language: 'es' }),
      },
    },
  ),
  nowrite: desk(async ({ talks }) => {
    await talks('Please don’t write this down.')
    await later(600)
  }),
  unwritten: desk(({ press }) => press('Write nothing down')),
  behind: desk(({ talks }) => talks(LONG)),
  offline: desk(async ({ comes, sees }) => {
    comes({ offline: true })
    await sees('No internet')
  }),
  camoff: { path: '/in-person', facts: { ...KNOWS, camera: 'never' }, window: () => {} },
  camzoom: desk(() => {}, { camera: 'taken' }),
  camused: {
    path: '/in-person',
    facts: { ...KNOWS, server: { 'GET /api/signing': () => ({ left: 0, until: '2026-12-31T09:00:00' }) } },
    window: () => {},
  },
  novoice: desk((it) => signs(it, DAY), {
    server: { 'POST /api/speaking': () => new Promise(() => {}) },
  }),
  nohear: here(() => later(800), { hearing: 'refused' }),
  nolisten: here(() => later(800), { hearing: 'never' }),
  loud: desk(async ({ loud, sees }) => {
    loud(true)
    await sees('It’s loud here.')
  }),
  crowd: here(
    async ({ loud, sees }) => {
      loud(true)
      await sees('I can’t follow.')
    },
    { by: 'What are they saying?' },
  ),
  gone: desk(({ talks }) => talks('Is the red one better?'), { isSlow: true }),
  leaves: table(async ({ press }) => {
    await press('Person 2')
    await press('They left')
    await later(500)
  }),
  keyoff: desk(async ({ press }) => {
    await press('Stop camera')
    await later(400)
    await press('Ask Kakite')
    await later(900)
  }),
  remember: desk(async (it) => {
    await it.press('Ask Kakite')
    await it.signs('Remember that I can’t eat nuts.')
    await later(2_000)
  }),
  roomquiet: here(
    async ({ talks, passes, sees }) => {
      await talks(DINNER)
      // A minute at a time, or it thinks that the computer slept.
      for (let i = 0; i < 5; i += 1) {
        await later(2_200)
        passes(61_000)
      }
      await sees('I’m still listening.')
    },
    { by: 'What are they saying?' },
  ),
  two: table(),
  table: table(async ({ talks }) => {
    await talks(DINNER, { who: 1, ms: 2_600 })
    await later(1_200)
  }),
  names: table(({ press }) => press('Ask for their names')),
  laugh: table(async ({ talks }) => {
    await talks('My brother will cook dinner.', { who: 2, with: 'laughing' })
    await later(700)
  }),
  turn: table(({ press }) => press('My turn')),
  person: table(async ({ press }) => {
    await press('Person 3')
    await later(500)
  }),
  show: desk(({ press }) => press('Let them sign')),
  theytype: desk(({ press }) => press('Let them type')),
  teach: desk(({ press }) => press('Show them a sign')),
  learns: desk(async ({ press }) => {
    await press('Show them a sign')
    await press('Thank you')
    await later(900)
  }),
  nonames: table(),
  missed: table(({ press }) => press('What did I miss?')),
  end: desk(async (it) => {
    await signs(it, YES)
    await it.sees('Said out loud')
    await it.press('End')
    await later(600)
  }),
  room: here(
    async ({ talks }) => {
      await talks(DINNER)
      await later(600)
    },
    { by: 'What are they saying?' },
  ),
  roomjoin: here(
    async ({ talks, press }) => {
      await talks(DINNER)
      await later(600)
      await press('Answer')
      await later(900)
    },
    { by: 'What are they saying?' },
  ),
  between: desk(async ({ press }) => {
    await press('Ask Kakite')
    await later(600)
  }),
  answered: desk(async (it) => {
    await it.press('Ask Kakite')
    await it.signs('What time is it?')
    await it.sees('Nobody heard it')
    await later(300)
  }),
  forty: desk(async ({ waits }) => {
    await later(1_500)
    waits(41_000)
    await later(700)
  }),
  locked: desk(async ({ sleeps, sees }) => {
    sleeps({ isLocked: true })
    await sees('I’ve stopped listening.')
  }),
  slept: desk(async ({ sleeps, sees }) => {
    sleeps()
    await sees('I’ve stopped listening.')
  }),
} satisfies Moments
