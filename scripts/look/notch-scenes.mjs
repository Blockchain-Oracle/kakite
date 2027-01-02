// What `pnpm notch` can go through, each a few moments one after another. A new moment at the notch gets a line here in the same change.
const opens = async ({ mac, shoot, sleep, TOP }) => {
  await shoot('resting')
  await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
  await sleep(900)
  await sleep(1600)
  await shoot('their picture')
}
export const otherFilm = async (its) => {
  await opens(its)
  await its.sleep(4000)
  await its.shoot('4 seconds more')
}

/** Stands in for the reader inside the page. The live line is refused, so every sentence goes by film. */
const readsAs = (mac, words) =>
  mac.over(`
    const real = window.fetch, left = ${JSON.stringify(words)}, says = (what) => new Response(JSON.stringify(what), { headers: { 'content-type': 'application/json' } })
    window.readings = []
    window.wrong = []
    const wasError = console.error
    console.error = (...what) => { window.wrong.push(what.map(String).join(' ').slice(0, 300)); wasError(...what) }
    addEventListener('error', (e) => window.wrong.push(String(e.message)))
    addEventListener('unhandledrejection', (e) => window.wrong.push(String(e.reason?.stack ?? e.reason).slice(0, 300)))
    window.fetch = async (to, ...more) => {
      const path = new URL(to.url ?? to, location.href).pathname
      if (path.startsWith('/api/signing/lines')) return new Response('{}', { status: 503 })
      if (path.startsWith('/api/signing/films')) return says({})
      if (path === '/api/signing/readings') return says({})
      if (path.startsWith('/api/signing/readings/')) {
        const read = left.length > 1 ? left.shift() : left[0]
        window.readings.push(read)
        return says({ now: 'read', words: read, phrases: [] })
      }
      return real(to, ...more)
    }
    return 1`)
/** The filmed person rests for seven seconds, signs, and rests again. */
const signs = async ({ mac, shoot, sleep, TOP }, words, { endsEarly = false } = {}) => {
  await readsAs(mac, [words])
  await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
  await sleep(2500)
  await calls(mac, CALL)
  await sleep(1000)
  await shoot('hands down, a call begins')
  await sleep(5000)
  await shoot('hands up')
  if (endsEarly) await calls(mac, null)
  for (let i = 0; i < 60 && !(await mac.over('return window.readings.length')); i++) await sleep(200)
  await sleep(500)
  await shoot(`they signed “${words}”`)
  await sleep(2500)
  await shoot('a moment later')
  const put = (await mac.asked()).filter(([name]) => name === 'put').map(([, what]) => what)
  console.log(
    `written into the app: ${JSON.stringify(put)}\nerrors: ${JSON.stringify(await mac.over('return window.wrong'))}`,
  )
}
/** What the Mac says when a call begins or ends, and when something plays. */
const calls = async (mac, call) => {
    await mac.tell('call', call && { key: call.id, hearsUs: false, ...call })
    await mac.tell('facts', {
      sounds: call
        ? [{ app: call.id, plays: 1, hears: 1, call: { name: call.name, logo: call.logo, since: call.since } }]
        : [],
    })
  },
  plays = async (mac, { id, name }) => mac.tell('facts', { sounds: [{ app: id, name, plays: Date.now() - 2000 }] })
const CALL = { id: 'com.apple.FaceTime', key: 'com.apple.FaceTime', name: 'FaceTime', hearsUs: false, since: 1 },
  MEET = {
    id: 'com.google.Chrome',
    key: 'page:Google Meet',
    name: 'Google Meet',
    logo: 'googlemeet',
    hearsUs: false,
    since: 1,
  }
export const SCENES = {
  /** Without a yes to the camera nothing comes down. The key opens the window, where the page of the first visit asks for it. */
  noYes: async ({ mac, shoot, sleep, TOP }) => {
    await mac.window(`localStorage.setItem('kakite-first-minute', 'done'); location.reload(); return 1`)
    await sleep(2500)
    await mac.over(
      `localStorage.removeItem('kakite-camera'); dispatchEvent(new StorageEvent('storage', { key: 'kakite-camera' })); return 1`,
    )
    await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
    await sleep(1500)
    await shoot('pressed the key without a yes')
    const asked = async (what) => (await mac.asked()).some(([name]) => name === what)
    const page = await mac.window(`return document.querySelector('[role=dialog] h1')?.textContent`)
    if (!(await asked('open')) || !page?.includes('camera')) throw new Error(`The window didn’t ask: ${page}`)
    await mac.press('window', 'I agree')
    await sleep(500)
    if (!(await asked('signThere'))) throw new Error('After the yes nobody signs')
    await mac.tell('start', { cursor: 'box', app: 'Notes', top: TOP })
    await sleep(1600)
    await shoot('after the yes, where they were')
  },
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
  /** The same questions, with the camera on. Their picture has to stay in every one of these. */
  async beside(its) {
    const { mac, shoot, sleep } = its
    const over = async () => {
      await calls(mac, null)
      await sleep(700)
    }
    await opens(its)
    await sleep(3500)
    await calls(mac, CALL)
    await sleep(1000)
    await shoot('big, and a call begins')
    await over()
    await shoot('the call is over')
    await mac.tell('fold')
    await sleep(700)
    await shoot('small')
    await calls(mac, MEET)
    await sleep(1000)
    await shoot('small, and a call begins')
    await mac.press('over', 'Not now')
    await sleep(500)
    await shoot('Not now')
    await over()
    await plays(mac, { id: 'com.apple.Music', name: 'Music' })
    await sleep(900)
    await shoot('something plays')
    await mac.press('over', 'Not now')
    await sleep(6000)
    await shoot('gone after five seconds')
    await mac.tell('offer', { id: 2, could: [{ kind: 'app', app: 'discord' }], keys: ['⌥', 'Space'] })
    await sleep(900)
    await shoot('Discord was opened')
    await mac.press('over', 'Not now')
    await sleep(500)
    await shoot('Not now')
    await mac.press('over', 'Never in Discord')
    await sleep(500)
    await shoot('Never in Discord')
    await mac.press('over', 'Undo')
    await sleep(700)
    await mac.tell('offer', { id: 3, could: [{ kind: 'app', app: 'gmail' }], keys: ['⌥', 'Space'] })
    await sleep(900)
    await shoot('Gmail was opened')
    await mac.over(`document.querySelector('.fold-camera')?.click(); return 1`)
    await sleep(900)
    await shoot('your picture pressed: big')
    await mac.over(`document.querySelector('.watch-panel .shut')?.click(); return 1`)
    await sleep(700)
    await shoot('closed with the ✕: the question stays')
  },
  /** A question stands there and they sign what's on its button. */
  signsNo: (its) => signs(its, 'Not now'),
  /** A question stands there, and they sign a sentence for the app they're in. */
  signsOwn: (its) => signs(its, 'I will be ten minutes late'),
  /** The call ended while they signed yes. That's no message for anybody. */
  signsLate: (its) => signs(its, 'Yes', { endsEarly: true }),
  /** What it offers by itself. */
  async asks({ mac, shoot, sleep }) {
    const over = async () => {
      await calls(mac, null)
      await sleep(700)
    }
    await calls(mac, MEET)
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
    await calls(mac, CALL)
    await sleep(1200)
    await shoot('a call in an app')
    await over()
    await plays(mac, { id: 'com.apple.Music', name: 'Music' })
    await sleep(900)
    await shoot('something plays')
    await mac.press('over', 'Not now')
    await sleep(5600)
    await shoot('gone after five seconds')
    await mac.tell('offer', { id: 'x', could: [{ kind: 'app', app: 'discord' }], keys: ['⌥', 'Space'] })
    await sleep(900)
    await shoot('Discord was opened')
    await mac.press('over', 'Not now')
    await sleep(500)
    await shoot('Not now')
  },
}
// The big picture with a question under it is taller than the others.
SCENES.beside.crop = '700x400+0+0'
// Somebody who signs a sentence, rests, and signs again.
for (const one of [SCENES.signsNo, SCENES.signsOwn, SCENES.signsLate]) one.film = 'hands'
