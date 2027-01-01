// A new email in a browser, as the Mac sees it: the page comes, the words go into its big box, and its own button is held. Nothing is pressed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeThere } from '../src/engine/write-there.ts'

const DAD = 'dad@example.com',
  WORDS = 'I’ll be late.',
  MESSAGE = { key: 'gmail', app: 'Gmail', to: 'Dad', address: DAD, about: 'Late today', words: WORDS },
  asks = { next: () => assert.fail('no AI is needed for that'), isStopped: () => false }
const box = (words, top, high, now = '') => ({ words, is: 'box', at: [80, top, 900, high], now })

/** `pages`: what stands there at each look, until the words are in. */
function browser(pages, { signature = '' } = {}) {
  const did = []
  let looks = 0,
    written
  const mail = [
    box('To recipients', 120, 28, DAD),
    box('Subject', 160, 28, 'Late today'),
    { ...box('Message Body', 200, 400), now: signature },
    { words: 'Send ‪(⌘Enter)‬', is: 'button', at: [80, 620, 90, 36] },
  ]
  const page = () =>
    written
      ? mail.map((one) => (one.words === 'Message Body' ? { ...one, now: written } : one))
      : (pages[looks++] ?? mail)
  return {
    did,
    presses: {
      begin: async (what) => (did.push(['begin', what]), { app: 'Zen', run: 'run', isBrowser: true }),
      async look() {
        const now = page()
        return {
          app: 'Zen',
          changed: true,
          sees: { width: 1200, height: 800, title: 'Compose', pieces: now === 'sign in' ? [] : now },
          ...(now === 'sign in' && { isOut: true }),
        }
      },
      whole: async () => ({ name: 'Send ‪(⌘Enter)‬', is: 'button' }),
      async act(_, { does, piece, words, isFirst }) {
        did.push([does, mail[piece].words, words, isFirst])
        written = words + signature
        return { is: 'did' }
      },
      async hold(_, { to, text }) {
        did.push(['hold', to, text])
        return { id: 'held', stood: [] }
      },
      light: async () => {},
      end: async () => void did.push(['end']),
    },
  }
}

test('the page comes late, and the words go into its big box', async () => {
  const { presses, did } = browser([[], [box('Search', 20, 40)]]),
    how = await writeThere(presses, MESSAGE, asks)
  assert.deepEqual(how.holds, {
    id: 'held',
    app: 'Gmail',
    to: DAD,
    words: WORDS,
    button: 'Send ‪(⌘Enter)‬',
    isSeen: true,
  })
  const [[, { page }], ...rest] = did
  assert.match(page, /^https:\/\/mail\.google\.com\/mail\/\?/)
  // Not in the browser's history, and not on a page to sign in on.
  assert.ok(!decodeURIComponent(page).includes(WORDS))
  assert.deepEqual(rest, [['write', 'Message Body', WORDS, true], ['hold', undefined, WORDS], ['end']])
})

test('their signature stays, and then the words are changed there', async () => {
  const { presses } = browser([], { signature: '\n\n--\nSam' }),
    { holds } = await writeThere(presses, MESSAGE, asks)
  assert.deepEqual([holds.words, holds.isFixed, holds.isSeen], [WORDS, true, true])
})

test('nobody is signed in there, so nothing is written', async () => {
  const { presses, did } = browser([[], 'sign in']),
    how = await writeThere(presses, MESSAGE, asks)
  assert.deepEqual([how.isShut, how.holds], [true, undefined])
  assert.deepEqual(
    did.map(([name]) => name),
    ['begin', 'end'],
  )
})

test('who gets it can’t be read, so the card says to look there', async () => {
  const { presses } = browser([]),
    { holds } = await writeThere(presses, { ...MESSAGE, address: 'mom@example.com' }, asks)
  assert.equal(holds.isSeen, undefined)
  assert.match(holds.more[0].is, /Look there first/)
})

test('a chat in an app this Mac doesn’t have is looked for in the browser', async () => {
  const begun = [],
    presses = {
      begin: async (what) => (
        begun.push(typeof what === 'string' ? what : what.page),
        typeof what === 'string' ? { cannot: 'Not on this Mac.', isMissing: true } : { app: 'Zen', run: 'run' }
      ),
      look: async () => ({ app: 'Zen', changed: true, isOut: true, sees: { width: 1, height: 1, pieces: [] } }),
      end: async () => {},
    },
    how = await writeThere(presses, { key: 'whatsapp', app: 'WhatsApp', to: 'Dad', words: WORDS }, asks)
  assert.deepEqual(begun, ['WhatsApp', 'https://web.whatsapp.com/'])
  assert.equal(how.isShut, true)
})
