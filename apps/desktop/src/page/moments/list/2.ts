// You sign, and it's written where you were. What can be in the way of that.
import type { Moment, Moments } from '../moment.ts'
import { TOP } from '../outside/mac.ts'
import type { CameraIs } from '../outside/facts.ts'
import type { HandsAre } from '../outside/hands.ts'

/** They press their key, and this is what there is to see. */
const pressed = (says: string, hands: HandsAre, camera: CameraIs = 'there'): Moment => ({
  facts: { hands, camera },
  notch: async ({ tell, press, sees }) => {
    if (document.documentElement.dataset.over === undefined) await press('Sign')
    else tell('start', { cursor: 'box', app: 'WhatsApp', target: 'a box', top: TOP })
    await sees(says)
  },
})

export default {
  near: pressed('further back', 'near'),
  dark: pressed('It’s dark', 'dark', 'dark'),
  covered: pressed('covers the camera', 'covered', 'covered'),
  used: pressed('your camera', 'down', 'taken'),
  two: pressed('I only read you', 'two people'),
} satisfies Moments
