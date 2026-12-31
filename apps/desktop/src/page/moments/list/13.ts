// A meeting somewhere else, on this computer.
import type { Call } from '../../../contract.ts'
import type { Moments } from '../moment.ts'
import { TOP } from '../outside/mac.ts'

const MEET: Call = {
    id: 'com.google.Chrome',
    key: 'page:Google Meet',
    name: 'Google Meet',
    logo: 'googlemeet',
    hearsUs: false,
  },
  ways = { away: [] }

export default {
  seen: {
    notch: async ({ tell, sees }) => {
      tell('call', { call: MEET, ways, top: TOP })
      await sees('Shall I sign it')
    },
  },
} satisfies Moments
