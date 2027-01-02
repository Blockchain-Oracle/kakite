// Step 10: a file by its name, "Open my CV.", and the two orders that got a line of their own.
import type { Moment, Outside } from '../../moment.ts'
import type { Facts } from '../../outside/facts.ts'
import { CAKE } from '../../outside/made.ts'
import { TOP } from '../../outside/mac.ts'
import { CV, disk, MOMS, onDisk } from '../../outside/on-disk.ts'

const isWeb = () => document.documentElement.dataset.over === undefined
const signed = (words: string, its: string, facts: Partial<Facts>, after?: (it: Outside) => Promise<void>): Moment => ({
  facts,
  async notch(it) {
    if (isWeb()) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Mail', target: 'Mail', top: TOP })
    await it.signs(words)
    await it.sees(isWeb() && !('files' in facts) ? 'The Mac app can' : its)
    await after?.(it)
  },
})
const MAC: NonNullable<Facts['mac']> = { here: () => ({ cursor: 'nowhere', app: 'Slack', target: 'Slack' }) },
  CVS = [
    CV,
    onDisk('cv-old', 'CV', 'Jobs', '2026-10-02T09:00:00', { inside: 'Documents' }),
    onDisk('card', 'CV', 'Downloads', '2026-09-12T09:00:00'),
    onDisk('word', 'CV', 'Desktop', '2026-08-01T09:00:00', { kind: 'docx' }),
  ]
/** How soft the screen is, on a Mac that does it. */
const softens = (to: number): Partial<Facts> => ({
  mac: {
    ...MAC,
    doHere: (name) => ({
      did: {
        said: name === 'apps' ? JSON.stringify({ installed: ['Slack'] }) : 'Softer. Is that better?',
        undo: { does: 'softer', with: { how: 0 } },
        ...(to < 100 && { more: { says: 'A little more', does: 'softer', with: {} } }),
      },
    }),
  },
})
const IT = { files: CAKE, server: { 'GET /api/files/cake': () => new Blob(['a card']) } },
  moved: Partial<Facts> = { ...IT, mac: { ...disk({}).mac, openFile: () => ({ among: MOMS }) } }

export const FIND = {
  /** They made it with Kakite, and it isn't where it was. */
  file: signed('Open Mom’s card.', 'Which one', moved),
  'find-picked': signed('Open Mom’s card.', 'Which one', moved, async (it) => {
    await it.signs('The one in Downloads.')
    await it.sees('is open')
  }),
  /** The same from its own page. */
  'find-moved': {
    path: '/library/cake',
    facts: moved,
    async window(it) {
      await it.press('Open it')
      await it.sees('Which one')
    },
  },
  'find-made': signed('Open Mom’s card.', 'is open', { ...IT, mac: disk({}).mac! }),
  'find-one': signed('Open my CV.', 'is open', disk({ here: { files: [CV] } })),
  'find-where': signed('Where’s my CV?', 'is in Documents', disk({ here: { files: [CV] } })),
  'find-many': signed('Open my CV.', 'Which one', disk({ here: { files: CVS } })),
  /** Two that are called differently. */
  'find-names': signed(
    'Open the file called contract.',
    'Which one',
    disk({
      here: {
        files: [
          onDisk('word', 'Contract Harbor Garages', 'Documents', '2026-12-29T09:12:00', { kind: 'docx' }),
          onDisk('sheet', 'Contract costs', 'Downloads', '2026-12-11T09:12:00', { kind: 'xlsx' }),
        ],
      },
    }),
  ),
  /** A web page can't look on their computer, and it says who can. */
  'find-web': signed('Find my CV on my Mac.', 'The Mac app can', {}),
  'find-page': signed('Open Mom’s card.', 'A PDF, made by Kakite', IT),
  'find-none': signed('Open the file called tax return.', 'There’s no file', disk({})),
  'find-asks': signed('Open my CV.', 'Your computer asks', disk({ asks: true, here: { files: [CV] } })),
  'find-shut': signed('Find my CV on my Mac.', 'I can’t look', disk({ here: { files: [], isShut: true } })),
  'find-itself': signed(
    'Open the file called setup.',
    'does something by itself',
    disk({
      here: { files: [onDisk('x', 'Setup', 'Downloads', '2026-12-29T09:12:00', { kind: 'dmg' })] },
      opens: 'shown',
    }),
  ),
  eyes: signed('My eyes hurt.', 'Is that better', softens(45)),
  'eyes-more': signed('My eyes hurt.', 'Is that better', softens(45), async (it) => {
    await it.press('A little more')
    await it.sees('Is that better')
  }),
  side: signed('Put Gmail and Slack side by side.', 'Side by side', {
    mac: {
      ...MAC,
      doHere: (name) => ({
        did:
          name === 'apps'
            ? { said: JSON.stringify({ installed: ['Slack', 'Gmail', 'Notes'] }) }
            : { said: 'Side by side', undo: { does: 'as_before', with: { which: 'x' } } },
      }),
    },
  }),
} satisfies Record<string, Moment>
