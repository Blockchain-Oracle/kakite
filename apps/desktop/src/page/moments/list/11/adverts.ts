// “Put all the adverts away.”: how many there are and from whom, and what comes of pressing it.
import { Fault } from '@kakite/core/faults'
import { saysBack, saysPutAway, type Heap } from '@kakite/core/inbox/heap'
import type { Moments, Outside } from '../../moment.ts'
import { app, ago, type Facts } from '../../outside/facts.ts'
import { OUTSIDE } from '../../outside/days.ts'
import { look } from '../../outside/look.ts'
import { GMAIL } from '../../outside/inbox.ts'

const SAYS = 'Put all the adverts away.',
  FROM_FERN = 'Put everything from Fern away.',
  WORK = app('Gmail', 'gmail', { called: 'Work', id: '00000000-0000-4000-8000-0000000000a2' }),
  SHOPS = ['Fern', 'Bello', 'Kite Shoes', 'Oona', 'Plum & Pear', 'Morrow', 'Tide', 'Juno', 'Harbor Books'],
  newest = [
    { by: 'Fern', about: 'Half price until Sunday', at: ago(40) },
    { by: 'Kite Shoes', about: 'New year, new shoes', at: ago(95) },
    { by: 'Oona', about: 'We miss you', at: ago(200) },
  ],
  HEAP: Omit<Heap, 'at'> = { many: 38, by: SHOPS, newest, before: ago(0) },
  LOOKS_MS = 1_200
/** What lies in each of their mailboxes, and how the job goes that puts it away. */
const heaps = (answer: (at: string) => Omit<Heap, 'at'> | Fault, more: Partial<Facts> = {}): Partial<Facts> => ({
  apps: [GMAIL],
  does: {
    says: saysPutAway(38),
    steps: [
      {
        id: 'puts-away:1',
        says: '38 put away',
        stands: 'done',
        app: 'Gmail',
        logo: 'gmail',
        at: GMAIL.id,
        canUndo: true,
      },
    ],
  },
  ...more,
  server: {
    'POST /api/apps/inbox': async ({ at }: { at: string }) => {
      await new Promise((next) => {
        setTimeout(next, LOOKS_MS)
      })
      return answer(at)
    },
  },
})
const asked = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>, says = SAYS) =>
    look(facts, sees, after, says),
  ALL = heaps(() => HEAP),
  press = async (it: Outside) => it.press('Put away')
const notYet = (stands: 'going' | 'stuck', says?: string): Partial<Facts> => ({
  does: {
    stands,
    ...(says && { says, again: true }),
    steps: [
      {
        id: 'puts-away:1',
        says: 'Putting them away',
        stands: stands === 'going' ? 'doing' : 'no',
        app: 'Gmail',
        logo: 'gmail',
        at: GMAIL.id,
      },
    ],
  },
})

export default {
  adverts: asked(ALL, '38 emails'),
  advertslooks: asked(ALL, 'Looking in Gmail'),
  advertsaway: asked(ALL, '38 emails', async (it) => {
    await press(it)
    await it.sees('38 put away')
  }),
  advertssigned: asked(ALL, '38 emails', async (it) => {
    await it.signs('Put them away.')
    await it.sees('38 put away')
  }),
  advertsback: asked(ALL, '38 emails', async (it) => {
    await press(it)
    await it.sees('38 put away')
    it.comes({ does: { says: saysBack(38) } })
    await it.press('Undo')
  }),
  advertsgoing: asked({ ...ALL, ...notYet('going') }, '38 emails', async (it) => {
    await press(it)
    await it.sees('Putting them away')
  }),
  advertsfail: asked(
    { ...ALL, ...notYet('stuck', 'Gmail didn’t answer, so nothing was put away.') },
    '38 emails',
    async (it) => {
      await press(it)
      await it.sees('nothing was put away')
    },
  ),
  advertsmany: asked(
    heaps(() => ({
      ...HEAP,
      many: 2_000,
      isMore: true,
      isSome: true,
      by: [...SHOPS, 'Lumen', 'Bramble', 'Otto', 'Pia', 'Ravel', 'Sol'],
    })),
    'More than 2,000',
  ),
  advertsone: asked(
    heaps(
      () => ({
        ...HEAP,
        many: 12,
        by: ['Fern'],
        newest: [
          'Half price until Sunday',
          'Everything green',
          'Your basket is waiting for you, and it won’t be there for ever',
        ].map((about, i) => ({ by: 'Fern', about, at: ago(40 + i * 900) })),
      }),
      { mac: OUTSIDE },
    ),
    '12 emails from Fern',
    undefined,
    FROM_FERN,
  ),
  advertsnone: asked(
    heaps(() => ({ ...HEAP, many: 0, by: [], newest: [] })),
    'No adverts',
  ),
  advertstwo: asked(
    heaps((at) => (at === WORK.id ? new Fault('apps-down') : HEAP), { apps: [{ ...GMAIL, called: 'Private' }, WORK] }),
    '38 emails',
  ),
  advertssilent: asked(
    heaps(() => new Fault('apps-down')),
    'doesn’t answer',
  ),
  advertsnever: asked(
    heaps(() => HEAP, { apps: [{ ...GMAIL, may: { ...GMAIL.may, mine: 'never' } }] }),
    'You said I may never',
  ),
  advertsnomail: asked({ apps: [] }, 'I can’t read your email yet'),
} satisfies Moments
