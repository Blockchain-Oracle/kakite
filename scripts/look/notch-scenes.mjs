// What `pnpm notch` can go through, each a few moments one after another. A new moment at the notch gets a line here in the same change.
const opens = async ({ mac, shoot, sleep, TOP }) => {
  await shoot('resting')
  await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
  await sleep(900)
  await shoot('the very first time')
  await mac.press('over', 'Use my camera')
  await sleep(2500)
  await shoot('after yes')
}
export const otherFilm = async (its) => {
  await opens(its)
  await its.sleep(4000)
  await its.shoot('4 seconds more')
}

const CALL = { id: 'com.apple.FaceTime', key: 'com.apple.FaceTime', name: 'FaceTime', hearsUs: false },
  MEET = { id: 'com.google.Chrome', key: 'page:Google Meet', name: 'Google Meet', logo: 'googlemeet', hearsUs: false },
  ways = { away: [] }
export const SCENES = {
  async camera(its) {
    const { mac, shoot, sleep, TOP } = its
    await opens(its)
    await mac.over(`document.querySelector('.watch-panel .shut')?.click(); return 1`)
    await sleep(1200)
    await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
    for (const ms of [60, 120, 200, 300]) {
      await sleep(ms)
      await shoot(`opening, a moment later (${ms} ms)`)
    }
    await sleep(1500)
    await shoot('open')
    await sleep(3500)
    await shoot('five seconds later')
    await mac.tell('fold')
    await sleep(700)
    await shoot('folded with the key')
    await mac.over(`document.querySelector('.fold-camera')?.click(); return 1`)
    await sleep(700)
    await shoot('pressed, open again')
    await mac.over(`document.querySelector('.watch-panel .shut')?.click(); return 1`)
    await sleep(700)
    await shoot('closed with the ✕')
  },
  /** What it offers by itself. */
  async asks({ mac, shoot, sleep, TOP }) {
    const over = async () => {
      await mac.tell('call', { call: null, ways })
      await sleep(700)
    }
    await mac.tell('call', { call: MEET, ways, top: TOP })
    await sleep(1200)
    await shoot('a call in a browser')
    await mac.press('over', 'Not now')
    await sleep(500)
    await shoot('Not now')
    await mac.press('over', 'Never in Google Meet')
    await sleep(500)
    await shoot('Never in Google Meet')
    await mac.press('over', 'Undo')
    await sleep(700)
    await shoot('taken back')
    await over()
    await mac.tell('call', { call: CALL, ways, top: TOP })
    await sleep(1200)
    await shoot('a call in an app')
    await over()
    await mac.tell('plays', { apps: [], available: [1], alternatives: [], ways })
    await mac.tell('offerPlay', { id: 'com.apple.Music', name: 'Music', session: 1 })
    await sleep(900)
    await shoot('something plays')
    await mac.press('over', 'Not now')
    await sleep(5600)
    await shoot('gone after five seconds')
    await mac.tell('appOffer', { id: 'x', app: 'discord', keys: ['⌥', 'Space'] })
    await sleep(900)
    await shoot('Discord was opened')
    await mac.press('over', 'Not now')
    await sleep(500)
    await shoot('Not now')
  },
}
