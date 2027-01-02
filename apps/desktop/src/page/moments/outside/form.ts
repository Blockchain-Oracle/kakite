// The form of a library in a pretend browser: its boxes, what somebody wrote into them, and which ones are theirs. The page behind the notch shows it, and the pretend Mac writes in it.
import type { Piece, Sees } from '@kakite/core/asking/seeing'
import type { LeftToThem, Presses } from '@kakite/core/deeds/pressing'
import { newStore } from '@kakite/core/store'
import type { AskedOfMac } from './mac.ts'

const SITE = 'Harbor Library',
  TITLE = 'Get a library card',
  DONE = 'On its way.'
export type PretendForm = {
  title: string
  pieces: Piece[]
  /** Which ones have a ring, in the order of their numbers. */ yours: number[]
  /** A line under each empty box: Kakite asks about it. */ isAsked: boolean
}
const box = (words: string): Piece => ({ words, is: 'box', now: '' }),
  isEmpty = ({ is, now }: Piece) => (is === 'checkbox' ? now !== 'on' : !now)

const THEY_WRITE = 'theyWrite'
/** One for each moment. The page behind has its own copy of it, and does whatever is asked of the Mac once more. */
export function newPretendForm() {
  const page = newStore<PretendForm>({
    title: SITE,
    yours: [],
    isAsked: false,
    pieces: [
      { words: TITLE, is: 'heading' },
      ...['Name', 'Street', 'Postcode', 'Date of birth', 'Phone'].map(box),
      { words: 'I’ve read the rules', is: 'checkbox', now: 'off' },
      { words: 'Get my card', is: 'button' },
    ],
  })
  const change = (its: Partial<PretendForm>) => page.set({ ...page.now(), ...its }),
    /** Somebody writes there, or ticks it. */
    fills = (label: string, now: string) =>
      change({ pieces: page.now().pieces.map((one) => (one.words === label ? { ...one, now } : one)) }),
    left = (): LeftToThem => {
      const { yours, pieces } = page.now()
      return yours.length
        ? { is: 'here', left: yours.filter((piece) => isEmpty(pieces[piece]!)).length }
        : { is: 'gone' }
    },
    sees = (): Sees => ({ pieces: page.now().pieces, title: SITE, width: 1240, height: 700 })
  const does: Partial<Presses> = {
    begin: async () => ({ app: 'Chrome', run: 'run', isBrowser: true }),
    look: async () => ({ app: 'Chrome', changed: true, sees: sees() }) as never,
    whole: async (_run, { piece }) => ({ name: page.now().pieces[piece]!.words, is: 'button' }) as never,
    async act(_run, step) {
      const { pieces } = page.now()
      if (step.does === 'write') fills(pieces[step.piece]!.words, step.words)
      if (step.does === 'empty') fills(pieces[step.piece]!.words, '')
      if (step.does === 'press') change({ pieces: [{ words: DONE, is: 'heading' }], yours: [] })
      return { is: 'did' }
    },
    yours: async (_run, groups) => change({ yours: groups.flatMap(([piece]) => piece ?? []) }),
    left: async () => left(),
  }
  return {
    page,
    /** They write in it by themselves. */
    fills(label: string, now: string) {
      fills(label, now)
      const detail: AskedOfMac = { name: THEY_WRITE, with_: [label, now], answer: undefined }
      window.parent.dispatchEvent(new CustomEvent('asked-of-mac', { detail }))
    },
    /** On the page behind. */
    follows({ name, with_ }: AskedOfMac) {
      if (name === THEY_WRITE) fills(...(with_ as [string, string]))
      if (name === 'presses') {
        const [does_, its] = with_ as [keyof Presses, unknown[]]
        void this.presses(does_, its)
      }
      if (name === 'offerVisible') change({ isAsked: with_[2] === true })
    },
    presses: (name: keyof Presses, with_: unknown[]) =>
      (does[name] as ((...all: unknown[]) => unknown) | undefined)?.(...with_),
  }
}
export type ALibrary = ReturnType<typeof newPretendForm>
