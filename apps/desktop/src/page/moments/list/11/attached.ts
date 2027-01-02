// “What did Tola attach?”: its first page and what it says, several of them, and what’s said when there’s none.
import { Fault } from '@kakite/core/faults'
import type { Papers } from '@kakite/core/inbox/papers'
import type { Thread } from '@kakite/core/inbox/thread'
import type { Moments, Outside } from '../../moment.ts'
import { OUTSIDE } from '../../outside/days.ts'
import { ago, thing, type Facts } from '../../outside/facts.ts'
import { MAYA, TOLA } from '../../outside/inbox.ts'
import { look } from '../../outside/look.ts'
import { attached, BIG, CAKE, FLOWERS, from, LETTER, RENT, SHEET } from '../../outside/papers.ts'

const SAYS = 'What did Tola attach?',
  THERE = 'It’s 40 dollars more'
const asked = (facts: Partial<Facts>, sees: string, after?: (it: Outside) => Promise<void>, says = SAYS) =>
    look({ mac: OUTSIDE, ...facts }, sees, after, says),
  ONE = attached(() => from('Tola Ade', RENT)),
  WORD = attached(() => from('Tola Ade', LETTER), undefined, {
    does: { says: 'Nobody may play the drums after ten.' },
  }),
  MUM = thing(
    'person',
    'Mum',
    {
      from: { at: ago(60 * 24 * 90), by: 'sent' },
      at: [{ app: 'Gmail', address: 'mum@example.com', times: 9, last: ago(60 * 30) }],
    },
    60 * 30,
  ),
  PHOTOS = attached(() => from('Mum', FLOWERS, CAKE), undefined, { things: [MUM] }),
  A_LETTER = [{ ...TOLA, said: TOLA.said.map((one) => ({ ...one, files: [{ name: RENT.name, kind: RENT.kind }] })) }],
  /** The same mailbox, asked for letters and for what's attached to them. */
  lettersToo = (threads: Thread[], all: Papers['all']): Partial<Facts> => {
    const facts = attached(() => from('Tola Ade', ...all)),
      papers = facts.server!['POST /api/apps/inbox'] as (its: { do: string }) => unknown
    return {
      ...facts,
      server: {
        ...facts.server,
        'POST /api/apps/inbox': (its: { do: string }) => (its.do.startsWith('paper') ? papers(its) : { threads }),
      },
    }
  },
  MAIL = lettersToo(A_LETTER, [RENT]),
  FILES = attached(() => from('Tola Ade', RENT, LETTER, SHEET))

export default {
  attach: asked(ONE, THERE),
  attachlooks: asked(ONE, 'Looking in Gmail'),
  attachkept: asked(ONE, THERE, async (it) => {
    await it.press('Keep it')
    await it.sees('In Library')
  }),
  attachsigns: asked(ONE, THERE, async (it) => it.press('Sign it to me')),
  attachsigned: asked(ONE, THERE, async (it) => {
    await it.signs('Keep it.')
    await it.sees('In Library')
  }),
  attachword: asked(WORD, 'House rules', async (it) => it.sees('Sign it to me')),
  attachreads: asked(WORD, 'House rules', async (it) => {
    await it.press('Sign it to me')
    await it.sees('drums')
  }),
  attachphotos: asked(PHOTOS, 'Two pictures', undefined, 'Show me the photos Mum attached.'),
  attachphoto: asked(
    PHOTOS,
    'Two pictures',
    async (it) => {
      await it.signs('The second one.')
      await it.sees('The others')
    },
    'Show me the photos Mum attached.',
  ),
  attachfiles: asked(FILES, 'Three files'),
  attachwhich: asked(FILES, 'Three files', async (it) => {
    await it.press('Rent for 2027')
    await it.sees(THERE)
  }),
  attachbig: asked(
    attached(() => from('Tola Ade', BIG)),
    'too big',
  ),
  attachnone: asked(
    attached(() => null),
    'nothing attached',
  ),
  attachsilent: asked(
    attached(() => new Fault('apps-down')),
    'doesn’t answer',
  ),
  attachfails: asked(
    attached(() => from('Tola Ade', RENT), undefined, {
      server: { [`GET /api/files/00000000-0000-4000-8000-00000000f001`]: () => new Fault('broke') },
    }),
    'Rent for 2027',
  ),
  attachmail: asked(MAIL, 'Are you coming', undefined, 'Check my Gmail.'),
  attachmailopen: asked(
    MAIL,
    'Are you coming',
    async (it) => {
      await it.signs('What did she attach?')
      await it.sees(THERE)
    },
    'Check my Gmail.',
  ),
  attachmailback: asked(
    MAIL,
    'Are you coming',
    async (it) => {
      await it.press('Rent for 2027')
      await it.sees(THERE)
      await it.signs('Back.')
      await it.sees('Are you coming')
    },
    'Check my Gmail.',
  ),
  attachpile: asked(
    lettersToo([...A_LETTER, MAYA], [RENT, SHEET]),
    'Are you coming',
    async (it) => it.press('Rent for 2027'),
    'Who’s still waiting for me?',
  ),
  attachnomail: asked({ apps: [] }, 'I can’t read your email yet.'),
} satisfies Moments
