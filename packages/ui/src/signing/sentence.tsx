'use client'

import type { ReactNode } from 'react'
import type { Plan } from '@app/core/doing/contract'
import type { SigningWords } from '@app/core/i18n/signing'
import { isRightToLeft, type Written } from '@app/core/mine/languages'
import type { Correction } from '@app/core/mine/words'
import type { MisreadReport } from '@app/core/signing/contract'
import type { Piece } from '@app/core/signing/marks'
import { TextButton } from '../components/button'
import type { SentenceView } from './view'

export type SentenceAct = {
  /** One of ours, or one of their own ways. */
  show: (which: string) => void
  writeIn: (to: Written) => void
  translateAgain: () => void
  openShortcut: () => void
  /** From now on it's written this way. */
  teach: (correction: Correction) => void
  /** Tells the people who make the reader what was really signed. */
  reportMisread: (pieces: MisreadReport['pieces']) => Promise<unknown>
  edit: (text: string) => void
  revert: () => void
  pickSecond: () => void
  keepFirst: () => void
  checkAgain: () => void
  writeInstead: () => void
  /** `at` says which, when they asked for more than one thing. */
  changePlan: (plan: Plan, at?: number) => void
  /** What they picked when one thing had to be asked first. */
  answer: (answer: string) => void
  /** It was done. What it was is kept beside the words. */
  done: (did: string) => void
  /** Straight on to the next question, where one key does that. */
  askMore?: () => void
  lookAgain: () => void
  /** Nothing they kept says so, so it's looked up after all. */
  lookOnTheWeb: () => void
  /** The app that knows is on now. */
  askAgain: () => void
  /** They took a copy with them, so it's been used. */
  copied?: () => void
  /** Has it signed to them, to see whether it says what they meant. */
  signIt: (text: string) => void
}

const startAtTheEnd = (box: HTMLTextAreaElement | null) => {
  if (!box || document.activeElement === box) return
  box.focus()
  box.setSelectionRange(box.value.length, box.value.length)
}

/** Names, days, numbers and "not" stay marked, and the line below says why. */
export const Marked = ({ pieces }: { pieces: Piece[] }) =>
  pieces.map(({ text, marked }, i) =>
    marked ? (
      <mark key={i} className="worth-a-look">
        {text}
      </mark>
    ) : (
      <span key={i}>{text}</span>
    ),
  )

type SentenceProps = { view: SentenceView; words: SigningWords; isEditing: boolean; onDone: () => void; act: SentenceAct }

/** What was signed, in words. While the two readings disagree, choosing between them is the only thing to do. */
export function SentenceText({ view, words, isEditing, onDone, act }: SentenceProps) {
  const { readings, text, pieces } = view
  const { sentence } = words
  if (readings && !view.isEdited)
    return (
      <fieldset className="grid gap-3 pt-1">
        <legend className="mb-4 text-card font-semibold text-balance max-[22.5rem]:mb-3 max-[22.5rem]:text-reading">{view.by === 'sample' ? sentence.differsHers : sentence.differs}</legend>
        <Choice name={sentence.first} pieces={readings.first} onPick={act.keepFirst} />
        <Choice name={sentence.second} pieces={readings.second} onPick={act.pickSecond} />
      </fieldset>
    )
  if (isEditing)
    return (
      <textarea
        ref={startAtTheEnd}
        lang="en"
        aria-label={sentence.edit}
        value={text}
        onChange={(event) => act.edit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onDone()
        }}
        className="-mx-3 field-sizing-content w-[calc(100%+1.5rem)] resize-none rounded-card bg-blush px-3 py-2 text-title font-medium outline-2 outline-offset-0 outline-field"
      />
    )
  const { written } = view
  if (!written || written.step === 'failed') return <Said><Marked pieces={pieces} /></Said>
  return (
    <>
      <p lang="en" className="text-reading text-pretty whitespace-pre-line text-ink-quiet [overflow-wrap:anywhere]">
        <Marked pieces={pieces} />
      </p>
      <div className="mt-3">
        {written.text === undefined ? <Waiting /> : <Said lang={written.to}>{written.text}</Said>}
      </div>
    </>
  )
}

const Said = ({ lang = 'en', children }: { lang?: Written; children: ReactNode }) => (
  <p lang={lang} dir={isRightToLeft(lang) ? 'rtl' : undefined} className="text-title font-medium text-pretty whitespace-pre-line [overflow-wrap:anywhere]">
    {children}
  </p>
)
/** The place the other language is about to take. */
const Waiting = () => <span aria-hidden className="block h-[1.08em] w-3/5 animate-pulse rounded-full bg-studio text-title motion-reduce:animate-none" />

/** One of two readings, as a key to press. */
export const Choice = ({ name, pieces, onPick }: { name: string; pieces: Piece[]; onPick: () => void }) => (
  <button
    type="button"
    onClick={onPick}
    className="cursor-pointer rounded-card bg-blush px-5 py-4 text-left max-[22.5rem]:px-4 max-[22.5rem]:py-3 shadow-[inset_0_0_0_1.5px_#d9bccb,0_4px_0_#d9bccb] transition-[background-color,translate,box-shadow] duration-touch hover:bg-studio active:translate-y-[3px] active:shadow-[inset_0_0_0_1.5px_#d9bccb,0_1px_0_#d9bccb]"
  >
    <span className="block text-small text-ink-quiet">{name}</span>
    <span lang="en" className="mt-1 block text-card font-medium whitespace-pre-line max-[22.5rem]:text-reading">
      <Marked pieces={pieces} />
    </span>
  </button>
)

type LaterProps = { second: string; words: SigningWords['sentence']; onUse: () => void; onKeep: () => void }

/** The second reading came back different after the words were already used or changed. It's offered, never swapped in. */
export const Later = ({ second, words, onUse, onKeep }: LaterProps) => (
  <div className="rounded-card bg-blush mb-4 px-4 py-3 text-body text-ink">
    <output>
      {words.later} <q lang="en">{second}</q>
    </output>
    <div className="-mx-2">
      <TextButton onClick={onUse}>{words.useIt}</TextButton>
      <TextButton onClick={onKeep}>{words.keepIt}</TextButton>
    </div>
  </div>
)
