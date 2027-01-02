// Everything around Kakite, pretended in one go. Only the edges: whatever is inside the app is the real one.
import type { Address, Outside } from '../moment.ts'
import { loud, pretendCamera } from './camera.ts'
import { passes, setClock, sleeps, waits } from './clock.ts'
import { USUAL, type Facts } from './facts.ts'
import { pretendHands } from './hands.ts'
import { pretendMac, TOP } from './mac.ts'
import { pretendPeople } from './people.ts'
import { pretendServer } from './server.ts'

const LOOKS_EVERY_MS = 50,
  /** Then it isn't coming. */ AT_MOST_MS = 8_000,
  /** Nothing changed for so long, so it stands. */ QUIET_MS = 350,
  /** A short sentence, and how long the camera is there before it. */ SENTENCE_MS = 1_800,
  BEFORE_MS = 600,
  SLEPT_MS = 20 * 60_000

const CAMERA = '.watch-panel video, .watch-panel canvas, .stage-you video, .stage-you canvas'
const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
async function until<T>(what: string, look: () => T | undefined | false) {
  for (let waited = 0; waited < AT_MOST_MS; waited += LOOKS_EVERY_MS) {
    const found = look()
    if (found) return found
    await later(LOOKS_EVERY_MS)
  }
  throw new Error(`Waited for ${what}, and it never came`)
}
const nameOf = (one: Element) =>
  (one.getAttribute('aria-label') ?? (one as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').trim()
/** And without what nobody reads out, like the letter in a face. */
const bareName = (one: Element) => {
  const its = one.cloneNode(true) as Element
  for (const hidden of its.querySelectorAll('[aria-hidden=true]')) hidden.remove()
  return its.textContent.trim()
}
const PRESSED = 'button, a, [role=button], [role=tab], [role=switch], [role=menuitem]'
const isSeen = (one: Element) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true })

/** What there's only one of, however many pages look at it: the server, your hands, and the time that goes by. */
export type Shared = {
  comes: ReturnType<typeof pretendServer>
  hands: ReturnType<typeof pretendHands>
  talks: Outside['talks']
  loud: Outside['loud']
  tell: Outside['tell']
  passes: Outside['passes']
  waits: Outside['waits']
  fetch: typeof window.fetch
  WebSocket: typeof window.WebSocket
}
function hasInternet(is: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: is })
  dispatchEvent(new Event(is ? 'online' : 'offline'))
}
/** `shared`: the notch's page is there already, and this is Kakite's window beside it. */
export function outside(
  is: string,
  address: Address,
  own: Partial<Facts>,
  shared?: Shared,
): { it: Outside; isQuiet: () => Promise<void>; shares: Shared } {
  const facts = { ...USUAL, ...own },
    { missing } = window.bench
  setClock(facts.at)
  Object.defineProperty(navigator, 'connection', {
    configurable: true,
    value: { effectiveType: facts.isSlow ? '3g' : '4g' },
  })
  pretendCamera(facts.camera, facts.hearing !== 'refused')
  const hands = shared?.hands ?? pretendHands(facts.hands),
    server = shared?.comes ?? pretendServer(facts, missing),
    comes: typeof server = (change, ...more) => {
      if (change.offline !== undefined) hasInternet(!change.offline)
      server(change, ...more)
    },
    /** Sign, in the window: the camera comes on at the notch. */
    signInKakite = () => shared?.tell('start', { cursor: 'nowhere', app: 'Kakite', top: TOP, inKakite: true }),
    tellsHere = is === 'web' ? () => {} : pretendMac({ signInKakite, ...facts.mac }, missing)
  if (shared) {
    window.fetch = shared.fetch
    window.WebSocket = shared.WebSocket
  }
  const tell: Outside['tell'] = (name, what) => {
      shared?.tell(name, what)
      tellsHere(name, what)
    },
    goesBy: Outside['passes'] = (ms) => {
      shared?.passes(ms)
      passes(ms)
    },
    waitsHere: Outside['waits'] = (ms) => {
      shared?.waits(ms)
      waits(ms)
    }
  if (!facts.isNew) {
    localStorage.setItem('kakite-first-minute', 'done')
    localStorage.setItem('kakite-suggestions', 'yes')
    localStorage.setItem('kakite-camera', JSON.stringify({ yes: facts.camera !== 'never' }))
  }
  // The talk lives where the engine is, and that's the notch on a Mac.
  const talks = shared?.talks ?? pretendPeople(tell, facts.hearing !== 'never'),
    atNotch = shared && (window.opener as Window).document
  let changed = performance.now()
  new MutationObserver(() => {
    changed = performance.now()
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true })
  return {
    shares: {
      comes,
      hands,
      talks,
      loud: shared?.loud ?? loud,
      tell,
      passes: goesBy,
      waits: waitsHere,
      fetch: window.fetch,
      WebSocket: window.WebSocket,
    },
    it: {
      tell,
      hands,
      talks,
      // The microphone is where the engine is.
      loud: shared?.loud ?? loud,
      comes,
      passes: goesBy,
      waits: waitsHere,
      // A Mac says it. A page finds out by its own clock.
      sleeps: ({ isLocked = false } = {}) => {
        if (address.on === 'web') return sleeps(SLEPT_MS)
        tell('facts', { awake: false, locked: isLocked })
        setTimeout(() => tell('facts', { awake: true, locked: false }), BEFORE_MS)
      },
      signs: async (words, again) => {
        await until('the camera', () => [document, atNotch].some((one) => one?.querySelector(CAMERA)))
        await later(BEFORE_MS)
        hands('up')
        await later(SENTENCE_MS)
        // Only now: the film of the sentence before may just be read a second time.
        comes({ reads: words, ...(again && { readsAgain: again }) }, true)
        hands('down')
      },
      press: async (words) => {
        const button = await until(`“${words}” to press`, () =>
          // In a talk some of it stands at the notch, and some in the window.
          [document, ...(atNotch ? [atNotch] : [])]
            .flatMap((page) => [...page.querySelectorAll<HTMLElement>(PRESSED)])
            .find((one) => isSeen(one) && [nameOf(one), bareName(one)].some((its) => its.startsWith(words))),
        )
        button.click()
      },
      type: async (words) => {
        const box = await until('something to type in', () =>
          [...document.querySelectorAll<HTMLElement>('textarea, input:not([type=file]), [contenteditable=true]')].find(
            isSeen,
          ),
        )
        box.focus()
        // The page knows by a key that somebody sits there.
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', bubbles: true }))
        document.execCommand('insertText', false, words)
      },
      sees: async (words) => {
        // An arrow has a name too, and no letters.
        const isNamed = () =>
          [...document.querySelectorAll('button[aria-label]')].some((one) => isSeen(one) && nameOf(one).includes(words))
        // It may stand at the notch, while it's pressed in the window.
        await until(
          `“${words}”`,
          () => [document, atNotch].some((one) => one?.body.innerText.includes(words)) || isNamed(),
        )
      },
    },
    /** The letters are there and nothing moves any more. What never stops moving isn't waited for. */
    isQuiet: async () => {
      await document.fonts.ready
      for (let waited = 0; waited < AT_MOST_MS / 2; waited += LOOKS_EVERY_MS) {
        if (document.querySelector('#page')?.childElementCount && performance.now() - changed > QUIET_MS) return
        await later(LOOKS_EVERY_MS)
      }
    },
  }
}
