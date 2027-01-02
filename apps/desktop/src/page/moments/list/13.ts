// A meeting somewhere else, on this computer.
import type { AppCall } from '@kakite/core/talk/ways/app'
import type { Moment, Moments, Outside } from '../moment.ts'
import type { Facts } from '../outside/facts.ts'

const MEET: AppCall = {
    id: 'com.google.Chrome',
    key: 'page:Google Meet',
    name: 'Google Meet',
    since: 1,
    logo: 'googlemeet',
    hearsUs: true,
  },
  MIC = 'MacBook Pro Microphone'
const DESIGN = 'When can you finish the design?',
  HELP = 'Do you want me to help you?',
  TOMORROW = 'You have a meeting tomorrow morning.',
  COLOURS = 'We can start with the colours.',
  WRITES = 'And who writes the words?',
  DAY = 'I need one more day.'

const later = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })
/** It begins. Nobody has said yes yet. */
const begins = ({ tell }: Outside, call: Partial<AppCall> = {}) => {
  const now = { ...MEET, ...call },
    { id, name, logo, since } = now
  tell('call', now)
  tell('facts', { sounds: [{ app: id, name: 'Chrome', plays: 1, hears: 1, call: { name, logo: logo!, since } }] })
}
/** They've said yes, and it's being signed. */
const meeting = (
  then: (it: Outside) => Promise<void> | void = () => {},
  { mac, call, isCameraOn, ...facts }: Partial<Facts> & { call?: Partial<AppCall>; isCameraOn?: boolean } = {},
): Moment => ({
  facts: { ...facts, mac: { microphone: () => ({ is: 'in', using: MIC }), ...mac } },
  notch: async (it) => {
    begins(it, call)
    if (isCameraOn) {
      await it.press('Sign')
      await later(500)
    }
    await it.press('Yes')
    await later(600)
    await then(it)
  },
})
/** Maya has asked something. */
const maya = (then: (it: Outside) => Promise<void> | void = () => {}, how: Parameters<typeof meeting>[1] = {}) =>
  meeting(async (it) => {
    await it.talks(DESIGN)
    await later(700)
    await then(it)
  }, how)
/** Your hands are up, and this is what's read. */
const answers = async (it: Outside, words: string) => {
  await it.press('Answer')
  await it.signs(words)
}

export default {
  seen: {
    notch: async (it) => {
      begins(it)
      await it.sees('Shall I sign it')
    },
  },
  speak: {
    notch: async (it) => {
      begins(it)
      await it.sees('Shall I sign it')
    },
  },
  room: {
    facts: { mac: { besideCall: () => 'here' } },
    notch: async (it) => {
      begins(it)
      await it.sees('Shall I sign it')
    },
  },
  own: {
    facts: { mac: { besideCall: () => 'corner' } },
    notch: async (it) => {
      begins(it)
      await it.sees('Shall I sign it')
    },
  },
  listens: maya(),
  answers: maya(async ({ press, hands }) => {
    await press('Answer')
    await later(700)
    hands('up')
    await later(1_600)
  }),
  both: maya(async ({ press, hands, talks }) => {
    await press('Answer')
    await later(700)
    hands('up')
    await later(900)
    await talks(HELP, { isOpen: true })
  }),
  dark: maya(async (it) => {
    await answers(it, DAY)
  }),
  said: maya(async (it) => {
    await answers(it, DAY)
    await it.sees('Saying it')
    await later(700)
  }),
  turn: maya(({ press }) => press('My turn')),
  missed: maya(async (it) => {
    await it.talks(HELP)
    await later(700)
    await it.press('What did I miss')
  }),
  some: meeting(({ talks }) => talks(COLOURS)),
  two: meeting(async ({ talks }) => {
    await talks(HELP, { who: 1, ms: 2_600 })
    await later(300)
    await talks(WRITES, { who: 2, ms: 2_600 })
    await later(900)
    await Promise.all([talks(HELP, { who: 1, ms: 2_200 }), later(400)])
  }),
  slides: meeting(({ talks }) => talks(TOMORROW)),
  words: maya(({ press }) => press('Only the words')),
  forty: meeting(),
  type: maya(({ press }) => press('Type')),
  lift: maya(async (it) => {
    await answers(it, 'I need one more date.')
    await it.sees('about to say it')
  }),
  muted: maya((it) => answers(it, DAY), { mac: { isMuted: () => true } }),
  cant: maya((it) => answers(it, DAY), { mac: { isMuted: () => undefined } }),
  mic: maya((it) => answers(it, DAY), { call: { hearsUs: false, microphone: MIC } }),
  first: maya((it) => answers(it, DAY), {
    call: { hearsUs: false, microphone: MIC },
    mac: { microphone: () => ({ is: 'out', using: MIC }) },
  }),
  twocalls: maya(() => {}, { call: { also: { id: 'us.zoom.xos', name: 'Zoom' } } }),
  nohear: meeting(({ tell }) => tell('heard', { ear: { is: 'notAllowed' } })),
  headset: maya(async (it) => {
    await it.press('Answer')
    it.tell('call', { ...MEET, hearsUs: false, microphone: 'AirPods' })
  }),
  nocam: maya(async ({ press, hands }) => {
    await press('Answer')
    hands('covered')
  }),
  stop: maya(({ press }) => press('Stop')),
  end: maya(async (it) => {
    await answers(it, DAY)
    await it.sees('Saying it')
    await later(3_200)
    it.tell('call', null)
    it.tell('facts', { sounds: [] })
  }),
  agreed: meeting(
    async (it) => {
      await it.talks(DESIGN)
      await later(700)
      await answers(it, 'I will send the design on Friday.')
      await it.sees('Saying it')
      await later(3_200)
      it.tell('call', null)
      it.tell('facts', { sounds: [] })
      await it.press('What did we agree')
      await it.sees('What you agreed')
    },
    {
      server: {
        'POST /api/talk/agreed': () => ({
          short: 'You send the design on Friday, and Maya writes the words.',
          agreed: [{ words: 'The first page is blue.', from: [1] }],
          promised: [
            { words: 'Send the design on Friday', who: 0, from: [2] },
            { words: 'Write the words for the first page', who: 1, from: [1] },
          ],
        }),
      },
    },
  ),
} satisfies Moments
