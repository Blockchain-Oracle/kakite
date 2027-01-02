// Your answer says all of it, and reads cold. “Warmer” and “Shorter” stand beside Send, and the arrow brings your own words back.
import type { Moment, Moments, Outside } from '../../moment.ts'
import { CALENDAR, OUTSIDE } from '../../outside/days.ts'
import { app, card, type Facts } from '../../outside/facts.ts'
import { DANIEL } from '../../outside/inbox.ts'
import { look } from '../../outside/look.ts'

const COLD = 'I can’t on Saturday. I have to work.',
  WARM = 'Thank you for asking! I’m sorry, I can’t on Saturday. I have to work.',
  SHORT = 'Thank you! I’m sorry, I can’t on Saturday.'
const GMAIL = app('Gmail', 'gmail')
const toDaniel = (words = COLD) =>
  card(words, {
    to: [{ name: 'Daniel Weber', address: 'daniel@example.com', called: 'Daniel' }],
    about: 'Saturday',
    asked: DANIEL.said[0]!.words,
  })
const stands = (its = toDaniel(), more: Partial<Facts> = {}): Partial<Facts> => ({
  mac: OUTSIDE,
  apps: [GMAIL, CALENDAR],
  cards: [its],
  tones: { [COLD]: { warmer: WARM, shorter: 'I can’t on Saturday.' }, [WARM]: { shorter: SHORT } },
  does: {
    steps: [{ id: 'writes', says: 'Write to Daniel', stands: 'waits', card: its.id, app: 'Gmail', logo: 'gmail' }],
  },
  ...more,
})
const opens = (after?: (it: Outside) => Promise<void>, facts = stands(), sees = 'I have to work'): Moment =>
  look(facts, sees, after, 'Tell Daniel I can’t on Saturday, I have to work.')
const warm = async ({ press, sees }: Outside) => {
  await press('Warmer')
  await sees('Thank you for asking!')
}

export default {
  warmer: opens(),
  // While it's being written.
  warmerruns: opens(async ({ press, passes }) => {
    await press('Warmer')
    await passes(500)
  }),
  warmerwarm: opens(warm),
  warmershort: opens(async (it) => {
    await warm(it)
    await it.press('Shorter')
    await it.sees('Thank you! I’m sorry')
  }),
  warmerback: opens(async (it) => {
    await warm(it)
    await it.press('Undo')
    await it.sees('Shorter')
  }),
  warmerno: opens(
    async ({ press, sees }) => {
      await press('Warmer')
      await sees('I couldn’t make it warmer')
    },
    stands(undefined, { tones: {} }),
  ),
  warmersigned: opens(async ({ signs, sees }) => {
    await signs('Make it kinder.')
    await sees('Thank you for asking!')
  }),
  // It's kind already, so nothing stands there.
  warmernone: opens(undefined, stands(toDaniel('Yes, I’ll come! Thank you.')), 'I’ll come!'),
} satisfies Moments
