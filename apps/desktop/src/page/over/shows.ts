// How the notch shows what a plain rule did: one line with its way back, a question with its choices, or the clock that was just set.
import { isDueKind } from '@kakite/core/kept/due'
import { isRoutine } from '@kakite/core/kept/routine'
import { KEPT_NOTE } from '@kakite/ui/engine/does'
import type { Shows } from '@kakite/ui/engine/say'
import { JustSet } from '@kakite/ui/moments/due-runs'
import { FindsTime } from '@kakite/ui/moments/finds-time'
import { InForm } from '@kakite/ui/moments/form'
import { GoesOn } from '@kakite/ui/moments/goes-on'
import { Heap } from '@kakite/ui/moments/heap'
import { Inbox } from '@kakite/ui/moments/inbox'
import { LetterFrom } from '@kakite/ui/moments/letter-from'
import { Attached } from '@kakite/ui/moments/papers'
import { Several } from '@kakite/ui/moments/several'
import { TheirCode } from '@kakite/ui/moments/their-code'
import { ToConnect } from '@kakite/ui/moments/to-connect'
import { WhichFile } from '@kakite/ui/moments/which-file'
import { YourDay } from '@kakite/ui/moments/your-day'
import { createElement, type ReactNode } from 'react'
import { undoes, type Act } from '@kakite/ui/moments/line'
import type { Line } from './shown.ts'

/** They look if it's enough, and then press. */
const MORE_MS = 12_000

type Notch = {
  says: (says: string, more?: Partial<Line>) => void
  hang: (what: ReactNode) => void
  next: () => void
  /** A job comes in front. */ look: (job: string) => void
  /** One was begun here, so it comes back here when it's done. */ begun: (job: string) => void
  /** It was meant as words after all. */ instead: Act[]
}
export const showsAtNotch = ({ says, hang, next, look, begun, instead }: Notch): Shows => ({
  did: (what, undo, more) =>
    says(what, {
      ...(more ? { lasts: MORE_MS } : { stays: 'long' }),
      acts: [...(more ? [more] : []), ...(undo ? [undoes(undo)] : []), ...instead],
      done: Boolean(undo) && !instead.length && !more,
    }),
  asks: (what, choices) => says(what, { stays: 'waits', acts: [...choices] }),
  tells: (what, way) => says(what, { stays: way ? 'waits' : 'long', acts: way ? [way, ...instead] : instead }),
  code: (ways) => hang(createElement(TheirCode, { ways, done: next })),
  kept: (one, undo) =>
    isDueKind(one) || isRoutine(one)
      ? hang(createElement(JustSet, { one, undo, done: next }))
      : says(KEPT_NOTE, { stays: 'long', acts: [undoes(undo), ...instead] }),
  goesOn: (id, why) => {
    if (why === 'first') begun(id)
    hang(createElement(GoesOn, { key: `${id} ${why}`, id, why, look, done: next }))
  },
  several: (its) => hang(createElement(Several, { its, done: next })),
  inbox: (its, words) => hang(createElement(Inbox, { its, words, look, begun, done: next })),
  letter: (its, words) => hang(createElement(LetterFrom, { its, words, look, begun, done: next })),
  file: (its) => hang(createElement(WhichFile, { its, done: next })),
  heap: (its, words) => hang(createElement(Heap, { its, words, begun, done: next })),
  papers: (its, words) => hang(createElement(Attached, { its, words, look, begun, done: next })),
  day: (its, words) => hang(createElement(YourDay, { its, words, done: next })),
  times: (its, words) => hang(createElement(FindsTime, { its, words, begun, done: next })),
  form: () => hang(createElement(InForm, { instead, done: next })),
  connects: (what, app) => hang(createElement(ToConnect, { says: what, app, done: next })),
})
