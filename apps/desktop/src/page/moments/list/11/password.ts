// A password in your own letter: it goes where you said, exactly as you said it, and Kakite keeps none.
import type { Moments } from '../../moment.ts'
import { OUTSIDE } from '../../outside/days.ts'
import { app, card } from '../../outside/facts.ts'
import { look } from '../../outside/look.ts'
import { TOP } from '../../outside/mac.ts'
import { MAYA_IS, writes } from '../../outside/times.ts'

const WORDS = 'The wifi password is sunflower'
const GMAIL = app('Gmail', 'gmail')
const toMaya = card(WORDS, {
  to: [{ name: 'Maya Cole', address: 'maya@example.com', called: 'Maya' }],
  about: 'The wifi password',
  app: 'Gmail',
  logo: 'gmail',
})

export default {
  password: look(
    { mac: OUTSIDE, apps: [GMAIL], things: [MAYA_IS()], cards: [toMaya], does: { steps: [writes(toMaya)] } },
    'I won’t keep this one',
    undefined,
    `Tell Maya ${WORDS.toLowerCase()}`,
  ),
  passwordnone: look({ mac: OUTSIDE }, 'I don’t keep passwords.', undefined, WORDS),
  passwordbox: {
    notch: async ({ tell, signs, sees }) => {
      tell('start', { cursor: 'box', app: 'WhatsApp', target: 'a box', top: TOP })
      await signs(WORDS)
      await sees('Undo')
    },
  },
} satisfies Moments
