// A meeting somewhere else, on this computer.
import type { Call } from '../../../contract.ts'
import type { Moments } from '../moment.ts'

const MEET: Call = {
    id: 'com.google.Chrome',
    key: 'page:Google Meet',
    name: 'Google Meet',
    since: 1,
    logo: 'googlemeet',
    hearsUs: false,
  },
  ways = { away: [] }

export default {
  seen: {
    notch: async ({ tell, sees }) => {
      const { id, name, logo, since } = MEET
      tell('call', { call: MEET, ways })
      tell('facts', { sounds: [{ app: id, name: 'Chrome', plays: 1, hears: 1, call: { name, logo: logo!, since } }] })
      await sees('Shall I sign it')
    },
  },
} satisfies Moments
