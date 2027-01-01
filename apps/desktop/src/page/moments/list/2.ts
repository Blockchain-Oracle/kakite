// You sign, and it's written where you were. What can be in the way of that.
import type { Cursor } from '../../../contract.ts'
import type { Moment, Moments } from '../moment.ts'
import { TOP } from '../outside/mac.ts'
import type { CameraIs, Facts } from '../outside/facts.ts'
import type { HandsAre } from '../outside/hands.ts'

/** They press their key, and this is what there is to see. */
const pressed = (says: string, hands: HandsAre, camera: CameraIs = 'there'): Moment => ({
  facts: { hands, camera },
  notch: async ({ tell, press, sees }) => {
    if (document.documentElement.dataset.over === undefined) await press('Sign')
    else tell('start', { cursor: 'box', app: 'WhatsApp', target: 'a box', top: TOP })
    if (says) await sees(says)
  },
})
/** You were there alone this long, so it knows which one is you. */
const KNOWN_MS = 2_500
const FORTY_MS = 41_000

/** They sign this over an app, with the cursor there. `then`: what there is to see when it's done. */
const over = (
  says: string,
  then: string,
  {
    app = 'Slack',
    cursor = 'box',
    after,
    ...facts
  }: Partial<Facts> & { app?: string; cursor?: Cursor; after?: Moment['notch'] } = {},
): Moment => ({
  facts: { ...facts, mac: { here: () => ({ cursor, app, target: 'a box' }), ...facts.mac } },
  notch: async (it) => {
    if (document.documentElement.dataset.over === undefined) await it.press('Sign')
    else it.tell('start', { cursor, app, target: 'a box', top: TOP })
    if (says) await it.signs(says)
    await it.sees(then)
    await after?.(it)
  },
})
const FRIDAY = 'Can we meet on Friday?',
  LETTER = 'Good morning, how are you? Can you help me move my table? Thank you for your help.'

export default {
  quick: over(FRIDAY, 'Sign it to me', { app: 'Gmail' }),
  long: over(LETTER, 'Sign it to me', {
    app: 'Gmail',
    writes: { words: 'Good morning!\n\nHow are you? Can you help me move my table?\n\nThank you for your help.' },
  }),
  both: over('What do I have tomorrow?', '10:00', {
    writes: { is: 'answer', words: '10:00 Meeting with Daniel\n13:00 Lunch with Maya' },
  }),
  do: over('Make a birthday card for my mom.', 'Do it instead'),
  nobox: over('I’m on my way home.', 'Copied', {
    app: 'Finder',
    cursor: 'nowhere',
    mac: { put: () => 'nowhere' },
    after: async ({ signs, sees }) => {
      await signs('Yes, that’s fine.')
      await sees('that’s fine')
    },
  }),
  cant: over('I need one more day.', 'let me write here', { mac: { put: () => 'notTaken' } }),
  pass: over('', 'password is yours', { app: 'Chrome', cursor: 'password' }),
  moved: over('I’m on my way home.', 'In WhatsApp', {
    app: 'WhatsApp',
    mac: { put: () => 'behind' },
    after: ({ tell }) => tell('click', { cursor: 'box', target: 'another box' }),
  }),
  // Their film is read once more, and the second time it says Monday.
  unsure: over(FRIDAY, 'Friday or Monday?', {
    writes: { look: ['Friday'] },
    readsAgain: 'Can we meet on Monday?',
  }),
  nothing: over(' ', 'see signing', { app: 'WhatsApp' }),
  plain: over(LETTER, 'tidy it', { app: 'Gmail', server: { 'POST /api/writing': { code: 'busy' } } }),
  near: pressed('further back', 'near'),
  dark: pressed('It’s dark', 'dark', 'dark'),
  covered: pressed('covers the camera', 'covered', 'covered'),
  used: pressed('your camera', 'down', 'taken'),
  // Their first words are written. Then no hands come for 40 seconds.
  forty: {
    facts: { mac: { here: () => ({ cursor: 'box', app: 'WhatsApp', target: 'a box' }) } },
    notch: async (it) => {
      await pressed('', 'down').notch!(it)
      await new Promise((done) => setTimeout(done, KNOWN_MS))
      it.passes(FORTY_MS)
      await it.sees('No hands for a while')
    },
  },
  two: {
    facts: {},
    notch: async (it) => {
      await pressed('', 'down').notch!(it)
      await new Promise((done) => setTimeout(done, KNOWN_MS))
      it.hands('two people')
      await it.sees('I only read you')
    },
  },
  which: pressed('Which one is you?', 'two people'),
} satisfies Moments
