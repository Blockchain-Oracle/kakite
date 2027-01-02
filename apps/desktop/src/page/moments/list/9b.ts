// You open something, or you're in the middle of something, and Kakite says once what it could do there.
import { LIMIT, type Example } from '@kakite/core/now/offers'
import type { Moment, Moments, Outside } from '../moment.ts'
import { TOP } from '../outside/mac.ts'
import { FORM } from './9b/form.ts'
import { OPENED } from './9b/opened.ts'

const KEYS = ['⌥', 'Space']
const SAYS = [
  'Daniel: My brother cooks for eight. Come hungry!',
  'Priya: I bring the bread.',
  'Sam: I found your keys! They were in the car.',
  'Daniel: Who comes by train? I can pick you up at six.',
]
const opens = (app: Example, id = 1) => ({ id, could: [{ kind: 'app' as const, app }], keys: KEYS })
/** They've opened this app. `first`: what was there before. */
const app = (
  which: Example,
  name: string,
  sees: string,
  { before, after }: { before?: (it: Outside) => Promise<void>; after?: (it: Outside) => Promise<void> } = {},
): Moment => ({
  behind: { name, says: SAYS },
  facts: { mac: { here: () => ({ cursor: 'box', app: name, target: 'the window' }) } },
  async notch(it) {
    await before?.(it)
    it.tell('offer', opens(which))
    await it.sees(sees)
    await after?.(it)
  },
})
const MISSED = 'What did I miss?',
  discord = (more?: Parameters<typeof app>[3]) => app('discord', 'Discord', MISSED, more)
const until = (ms: number) => new Promise((done) => setTimeout(done, ms))
const camera = (it: Outside) => it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'the window', top: TOP })

const LETTER =
  'Hi Maya, I looked at the pictures for the new menu. The first one is too dark, but I like the second one a lot. The prices are easy to read, and the green is nice. I also found two small mistakes on the last page.'
const onWeb = () => document.documentElement.dataset.over === undefined
/** They write a letter, and after many words they pause. */
const type = (after?: (it: Outside) => Promise<void> | void): Moment => ({
  behind: { name: 'Gmail', says: [], box: LETTER },
  facts: { mac: { here: () => ({ cursor: 'box', app: 'Gmail', target: 'the letter' }) } },
  async notch(it) {
    if (onWeb()) {
      // A person is never faster than the page.
      for (const word of LETTER.split(/(?<= )/)) {
        await it.type(word)
        await until(20)
      }
      await it.sees('Go on by signing')
    } else {
      it.tell('offer', { id: 1, could: [{ kind: 'typing', where: 'Gmail' }], keys: KEYS })
      await it.sees('Go on by signing')
    }
    await after?.(it)
  },
})

export default {
  ...OPENED,
  ...FORM,
  app: discord(),
  gmail: app('gmail', 'Chrome', 'Which emails need an answer?'),
  notes: app('notes', 'Notes', 'Sign, and I write it here.'),
  notnow: discord({ after: ({ press }) => press('Not now') }),
  never: discord({
    async after({ press }) {
      await press('Not now')
      await press('Never in Discord')
    },
  }),
  nothing: discord({
    async after({ press }) {
      await press('Not now')
      await press('Never offer anything')
    },
  }),
  // Two went by before, and now this one.
  three: {
    ...discord(),
    async notch({ tell, sees }) {
      localStorage.setItem('kakite-offers', JSON.stringify({ hints: { app: { ignored: 2 } } }))
      dispatchEvent(new StorageEvent('storage', { key: 'kakite-offers' }))
      tell('offer', opens('discord'))
      await sees(MISSED)
      await until(LIMIT.hintMs)
      await sees('I won’t offer this any more.')
    },
  },
  type: type(),
  'type-on': type(async ({ tell, type: types }) => {
    if (onWeb()) await types(' And the last picture is upside down.')
    // The Mac takes it away with the first key.
    else tell('offer', null)
  }),
  'type-notnow': type((it) => it.press('Not now')),
  'type-never': type(async (it) => {
    await it.press('Not now')
    await it.press('Never while I type')
  }),
  // On the web the button that's always there says it.
  'type-signs': type(async (it) => {
    if (onWeb()) return it.press('Go on by signing')
    it.tell('start', {
      cursor: 'box',
      app: 'Gmail',
      target: 'the letter',
      top: TOP,
      offered: { kind: 'typing', where: 'Gmail' },
    })
  }),
  cam: discord({ before: async (it) => camera(it) }),
  // They've just signed something, so their picture is small.
  seen: discord({
    async before(it) {
      camera(it)
      await it.signs('I’m on my way.')
      await it.sees('Sign it to me')
      // What was said about it passes, and the camera stays.
      await until(6_500)
    },
  }),
} satisfies Moments
