// Everything around Kakite, pretended in one go. Only the edges: whatever is inside the app is the real one.
import type { Address, Outside } from '../moment.ts'
import { pretendCamera } from './camera.ts'
import { passes, setClock } from './clock.ts'
import { USUAL, type Facts } from './facts.ts'
import { pretendHands } from './hands.ts'
import { pretendMac } from './mac.ts'
import { pretendServer } from './server.ts'

const LOOKS_EVERY_MS = 50,
  /** Then it isn't coming. */ AT_MOST_MS = 8_000,
  /** Nothing changed for so long, so it stands. */ QUIET_MS = 350,
  /** A short sentence, and how long the camera is there before it. */ SENTENCE_MS = 1_800,
  BEFORE_MS = 600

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
const isSeen = (one: Element) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true })

export function outside(
  is: string,
  address: Address,
  own: Partial<Facts>,
): { it: Outside; isQuiet: () => Promise<void> } {
  const facts = { ...USUAL, ...own },
    { missing } = window.bench
  setClock(facts.at)
  pretendCamera(facts.camera)
  const hands = pretendHands(facts.hands),
    comes = pretendServer(facts, missing),
    tell = is === 'web' ? () => {} : pretendMac(facts.mac, missing)
  if (!facts.isNew) {
    localStorage.setItem('kakite-first-minute', 'done')
    localStorage.setItem('kakite-suggestions', 'yes')
    localStorage.setItem('kakite-camera', JSON.stringify({ yes: true }))
  }
  let changed = performance.now()
  new MutationObserver(() => {
    changed = performance.now()
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true })
  return {
    it: {
      tell,
      hands,
      comes,
      passes,
      signs: async (words) => {
        comes({ reads: words }, true)
        await until('the camera', () => document.querySelector('.watch-panel video, .watch-panel canvas'))
        await later(BEFORE_MS)
        hands('up')
        await later(SENTENCE_MS)
        hands('down')
      },
      press: async (words) => {
        const button = await until(`“${words}” to press`, () =>
          [...document.querySelectorAll<HTMLElement>('button, a, [role=button], [role=tab], [role=switch]')].find(
            (one) => isSeen(one) && nameOf(one).startsWith(words),
          ),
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
        document.execCommand('insertText', false, words)
      },
      sees: async (words) => {
        await until(`“${words}”`, () => document.body.innerText.includes(words))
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
