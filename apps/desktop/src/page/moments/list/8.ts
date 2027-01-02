// Somebody signs to you: what you marked in another app, a letter on Home's paper, or what Kakite answered. And what's said when nobody can come.
import { Fault } from '@kakite/core/faults'
import type { Moment, Moments, Outside } from '../moment.ts'
import type { Thread } from '@kakite/core/inbox/thread'
import { ago, type Facts } from '../outside/facts.ts'
import { GMAIL, has } from '../outside/inbox.ts'
import { TOP } from '../outside/mac.ts'

const onWeb = () => document.documentElement.dataset.over === undefined
const LETTER = [
    'Hello,',
    'Once a year we look at what every garage costs us. The new rent is $14.50 more. From 1 April you pay $76.50 a month, and until then it stays $62.00.',
    'In January we paint the gates. On 14 and 15 January nobody can drive in or out, so please park somewhere else on those two days. The side door stays open the whole time. From February there’s light in the yard all night, and every garage gets a second key.',
    'You have to answer before Friday. Call Maya if you have a question.',
    'Harbor Garages',
  ],
  LAST_TWO = LETTER[3]!,
  BEFORE = 'You have to answer before Friday.',
  ASK = 'Call Maya if you have a question.',
  SHORT = 'From 1 April your garage costs $76.50 a month. On 14 and 15 January you can’t drive in or out.'
const IN_SHORT: Facts['server'] = { 'POST /api/signing/short': () => ({ words: SHORT }) }

type Then = (it: Outside) => Promise<void> | void
/** They mark these words in their app and press their key, and leave their hands down. */
function marked(words: string, then?: Then, facts: Partial<Facts> = {}, app = 'Gmail', says = LETTER): Moment {
  const where = {
    cursor: 'nowhere' as const,
    app,
    target: 'the window',
    selected: { words, canChange: false, isCut: false },
  }
  return {
    behind: { name: app, says, selected: words },
    facts: { ...facts, mac: { ...facts.mac, here: () => where } },
    async notch(it) {
      if (onWeb()) return
      it.tell('start', { ...where, top: TOP })
      await then?.(it)
    },
  }
}
const atTheRight = (moment: Moment): Moment => ({ ...moment, behind: { ...moment.behind!, isRight: true } })
/** What lies in their Gmail, and nobody at Harbor Garages reads an answer to it. */
const wrote = (id: string, about: string, words: string, days: number): Thread => ({
    id,
    at: GMAIL.id,
    app: 'gmail',
    about,
    said: [
      {
        id: `${id}-1`,
        by: { name: 'Harbor Garages', address: 'office@harborgarages.example' },
        at: ago(60 * 24 * days + 40),
        words,
      },
    ],
    isNotice: true,
  }),
  RENT = wrote('rent', 'The rent', LETTER.join('\n\n'), 0),
  /** Short enough to be signed as it stands. */ FRIDAY = wrote('friday', 'The rent', LAST_TWO, 0),
  GATES = wrote('gates', 'The gates', LETTER[2]!, 27),
  ASKS = 'Sign me the letter from Harbor Garages.'
const inGmail = (letters: readonly Thread[], server: Facts['server'] = IN_SHORT): Partial<Facts> => {
  const its = has(...letters)
  return { ...its, server: { ...its.server, ...server } }
}
/** The same on a web page: their letter lies on the paper, because they asked for it. On the Mac it's what they marked in Gmail. */
const onPaper = (mac: Moment, letter: Thread, then?: Then): Moment => ({
  ...mac,
  facts: { ...mac.facts, ...inGmail([letter], { ...IN_SHORT, ...mac.facts?.server }) },
  async notch(it) {
    if (!onWeb()) return mac.notch?.(it)
    await it.press('Sign')
    await it.signs(ASKS)
    // While it looks there's a "Stop" too.
    await it.sees('You have to answer')
    await then?.(it)
  },
})
const askedFor = (letters: readonly Thread[], then?: Then): Moment => ({
  facts: inGmail(letters),
  async notch(it) {
    if (onWeb()) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
    await it.signs(ASKS)
    await then?.(it)
  },
})
/** They asked for somebody, and it takes long. */
const NOBODY_YET = { 'POST /api/signing/back': () => new Promise<never>(() => {}) }
const nobody = (code: 'places-taken' | 'sign-speak-down') => ({ 'POST /api/signing/back': () => new Fault(code) })
const SPANISH = '¿Quieres que te ayude?'

const stops: Then = async (it) => {
    await it.sees('Stop')
    await it.press('Stop')
  },
  /** Their hands go up. */ puts: Then = async (it) => {
    await it.sees('Stop')
    it.hands('up')
  },
  signsIt: Then = (it) => it.sees('Stop'),
  isFull: Then = (it) => it.sees('Everybody’s signing'),
  cannot: Then = (it) => it.sees('It isn’t you')

export default {
  lines: marked(LAST_TWO),
  after: marked(ASK, (it) => it.sees('Slower')),
  stopped: marked(LAST_TWO, stops),
  whole: onPaper(marked(LETTER.join('\n'), undefined, { server: IN_SHORT }), RENT, signsIt),
  // On paper: it's over, and there are Again, Slower and Bigger.
  next: onPaper(
    marked(BEFORE, async (it) => {
      await it.sees('Slower')
      it.tell('start', {
        cursor: 'nowhere',
        app: 'Gmail',
        target: 'the window',
        selected: { words: ASK, canChange: false, isCut: false },
        top: TOP,
      })
    }),
    FRIDAY,
    (it) => it.sees('Slower'),
  ),
  hands: onPaper(marked(LAST_TWO, puts), FRIDAY, puts),
  held: onPaper(marked(LAST_TWO, stops), FRIDAY, stops),
  full: onPaper(marked(LAST_TWO, isFull, { server: nobody('places-taken') }), FRIDAY, isFull),
  cant: onPaper(marked(LAST_TWO, cannot, { server: nobody('sign-speak-down') }), FRIDAY, cannot),
  right: atTheRight(
    marked('Could you help me on Saturday?', undefined, {}, 'Slack', [
      'Daniel',
      'Could you help me on Saturday?',
      'I have to move a wardrobe.',
    ]),
  ),
  // They've marked it, and haven't pressed anything yet.
  tip: {
    ...marked(LAST_TWO),
    notch(it) {
      if (!onWeb()) it.tell('offer', { id: 1, could: [{ kind: 'marked' }], keys: ['⌥', 'Space'] })
    },
  },
  late: onPaper(
    marked(LAST_TWO, (it) => it.sees('on its way'), { server: NOBODY_YET }),
    FRIDAY,
    (it) => it.sees('on its way'),
  ),
  // For watching nobody needs a camera.
  off: marked(LAST_TWO, undefined, { camera: 'refused' }),
  spanish: marked(
    SPANISH,
    undefined,
    {
      server: {
        'POST /api/signing/short': () => ({ words: 'Do you want me to help you?', language: 'es' }),
      },
    },
    'Slack',
    ['Daniel', SPANISH],
  ),
  // At the notch the letter itself only stands there when they've gone.
  ask: askedFor([RENT], (it) => it.sees('All of it')),
  asklies: askedFor([RENT], (it) => it.sees('Ask me about it')),
  // The third paper on a new desk.
  starter: {
    facts: { jobs: [], things: [] },
    async notch(it) {
      if (onWeb()) await it.press('Sign this letter to me.')
    },
  },
  two: askedFor([RENT, GATES], (it) => it.sees('Which letter')),
  none: askedFor([], (it) => it.sees('There’s no letter')),
  nogmail: {
    facts: { apps: [] },
    async notch(it) {
      if (onWeb()) await it.press('Sign')
      else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
      await it.signs('Check my Gmail.')
      await it.sees('I can’t read')
    },
  },
} satisfies Moments
