// A message is open in front of you: up to three short names, and pressing one writes the whole answer where it belongs.
import type { Moment, Moments, Outside } from '../../moment.ts'

import { on } from '../../outside/days.ts'
import { card, type Facts } from '../../outside/facts.ts'
import { MAYA, waits } from '../../outside/inbox.ts'
import { look } from '../../outside/look.ts'
import { TOP } from '../../outside/mac.ts'
import { FRIDAY, inGmail, LUNCH, thinks, THREE } from '../../outside/offered.ts'
import { MAYA_IS } from '../../outside/times.ts'

const FRI = '2027-01-01'
const onWeb = () => document.documentElement.dataset.over === undefined
const HERS = { ...MAYA, about: 'Lunch on Friday', said: [{ ...MAYA.said[0]!, words: LUNCH }] },
  ON_FRIDAY = () => ({ events: [on(FRI, 'Walk', '09:00', '11:00'), on(FRI, 'Cooking', '16:00', '19:00')] })
/** Her letter in Kakite itself. The one they picked becomes the card there. */
const inKakite = (picked = 0, offered = THREE): Partial<Facts> => {
  const { words } = offered[picked]!,
    its = card(words, {
      to: [{ name: 'Maya Cole', address: 'maya@example.com' }],
      about: 'Lunch on Friday',
      asked: LUNCH,
      answers: offered,
    })
  return waits([HERS], {
    day: ON_FRIDAY,
    things: [MAYA_IS()],
    cards: [its],
    does: {
      steps: [
        {
          id: 'letter-answers',
          says: 'Answer Maya Cole',
          stands: 'waits',
          card: its.id,
          app: 'Gmail',
          logo: 'gmail',
          at: HERS.at,
        },
      ],
    },
  })
}
/** At the notch with her letter in the browser, and on the web where Kakite shows it itself. */
const there = (
  { facts, behind }: ReturnType<typeof inGmail>,
  sees: string,
  after?: (it: Outside) => Promise<void>,
  kept = inKakite(),
): Moment => ({
  behind,
  facts: { ...kept, ...facts, server: { ...kept.server, ...facts.server } },
  async notch(it) {
    if (onWeb()) {
      await it.press('Sign')
      await it.signs('What should I say to Maya?')
    } else it.tell('start', { cursor: 'nowhere', app: 'Chrome', target: 'the letter', top: TOP })
    await it.sees(sees)
    await after?.(it)
  },
})
const MEET = 'Can we meet on Friday?'
/** On the Mac they mark her words and press their key: somebody signs them, and then the answers stand there. On the web it's a button under her letter. */
function signedFirst(after?: (it: Outside) => Promise<void>): Moment {
  const its = there(inGmail([MEET], FRIDAY, { offers: true }), 'Yes, gladly', after),
    where = {
      cursor: 'nowhere' as const,
      app: 'Chrome',
      target: 'the letter',
      selected: { words: MEET, canChange: false, isCut: false },
    }
  return {
    behind: its.behind && { ...its.behind, selected: MEET },
    facts: { ...its.facts, mac: { ...its.facts?.mac, here: () => where } },
    async notch(it) {
      if (onWeb()) return its.notch?.(it)
      it.tell('start', { ...where, top: TOP })
      await it.sees('Yes, gladly')
      await after?.(it)
    },
  }
}
const may = { offers: true },
  hers = inGmail([LUNCH], THREE, may)

export default {
  names: there(hers, 'Yes, at one'),
  yes: there(hers, 'Yes, at one', async ({ press, sees }) => {
    await press('Yes, at one')
    await sees(onWeb() ? 'Send' : 'See you there!')
  }),
  first: there(inGmail([LUNCH], undefined), 'Shall I offer'),
  no: there(inGmail([LUNCH], undefined), 'Shall I offer', async ({ press, sees }) => {
    await press('No')
    await sees('You can change it')
  }),
  all: there(inGmail([LUNCH], THREE, { ...may, to: ['Maya', 'Everybody'] }), 'to everybody'),
  advert: there(inGmail(['Everything is 30% off until Sunday.'], [], may), 'You'),
  gap: there(
    hers,
    'Later',
    async ({ press, sees }) => {
      await press('Later')
      await sees('What time?')
    },
    inKakite(2),
  ),
  gapsend: there(
    hers,
    'Later',
    async ({ press, sees, signs }) => {
      await press('Later')
      await sees('What time?')
      if (onWeb()) await press('Send')
      else await signs('Send.')
      await sees('There’s a gap in it')
    },
    inKakite(2),
  ),
  gapfill: there(
    hers,
    'Later',
    async ({ press, sees, signs }) => {
      await press('Later')
      await sees('What time?')
      await signs('At two.')
      await sees('Can we say two?')
    },
    inKakite(2),
  ),
  signed: signedFirst(),
  // Long after her words were signed, they can still sign their answer.
  signedstays: signedFirst(async ({ passes }) => {
    await passes(12_000)
  }),
  signedyes: signedFirst(async ({ press, sees }) => {
    await press('Yes, gladly')
    await sees(onWeb() ? 'Send' : 'Yes, gladly')
  }),
  // And once more, when the answers stand there already.
  signedto: signedFirst(async ({ signs, sees }) => {
    await signs('Sign it to me.')
    if (onWeb()) await sees('Slower')
  }),
  // “Answer Maya.”, and nothing of hers is there: somebody who thinks looks for it.
  answerno: look(
    {
      ...waits([]),
      does: {
        stands: 'going',
        steps: [{ id: 'looks', says: 'Look for Maya', stands: 'doing', looks: true, app: 'Gmail', logo: 'gmail' }],
      },
    },
    'Look for Maya',
    undefined,
    'Answer Maya.',
  ),
  answeryes: look(
    { ...inKakite(2), server: { ...inKakite().server, 'POST /api/answering': thinks(THREE) } },
    'Lunch on Friday?',
    async ({ press, sees }) => {
      await press('What should I say?')
      await sees('Later')
      await press('Later')
      await sees('What time?')
    },
    'Answer Maya.',
  ),
  answer: look({ ...inKakite(), cards: [] }, 'Lunch on Friday?', undefined, 'Answer Maya.'),
} satisfies Moments
