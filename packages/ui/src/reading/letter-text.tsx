'use client'

import { type KeyboardEvent, useEffect, useRef } from 'react'
import { hardWordsIn } from '@app/core/reading/hard'
import type { Line } from '@app/core/reading/sentences'
import { markFacts } from '@app/core/signing/marks'

/** How far down the sheet the sentence she's on is kept. */
const EYE_LINE = 0.3
/** A word they pressed stands clear of both ends of the sheet, which fade. */
const CLEAR = { above: 24, below: 40 }

type LetterTextProps = {
  lines: Line[]
  /** The first lines are the short version. */
  shortCount: number
  /** The sentence she's on. Unset before she starts and after she's done. */
  at?: number
  onGo: (at: number) => void
  /** The word they asked about. */
  asked?: string
  /** They pressed a word that has dots under it. */
  onWord: (word: string, sentence: string) => void
  names: { short: string; shortNote: string; letter: string }
}

type Placed = Line & { i: number }
type Piece = { text: string; marked?: boolean; isHard?: boolean }

/** A sentence, cut only where a word can be pressed by itself. */
function pressable(text: string) {
  const pieces: Piece[] = markFacts(text).flatMap((piece) => (piece.marked ? piece : hardWordsIn(piece.text)))
  const parts: Piece[][] = []
  for (const piece of pieces) {
    const before = parts.at(-1)
    if (piece.isHard || !before || before[0]?.isHard) parts.push([piece])
    else before.push(piece)
  }
  return parts
}

/** The sheet moves, never the page, so she stays in sight. */
function moveSheet(line: HTMLElement | null, place: (top: number, height: number, seen: number) => number) {
  const sheet = line?.closest('[data-sheet]')
  if (!line || !sheet) return
  const { top, height } = line.getBoundingClientRect()
  // In a small panel what a word means lies over the end of the letter.
  const covered = sheet.querySelector('[data-note]')?.clientHeight ?? 0
  const by = place(top - sheet.getBoundingClientRect().top, height, sheet.clientHeight - covered)
  if (by !== 0) sheet.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}

type WordsProps = { text: string; asked?: string; onGo: () => void; onWord: (word: string, element: HTMLElement) => void }

/** One sentence. Its words take you to it, except a hard one, which says what it means. */
function Words({ text, asked, onGo, onWord }: WordsProps) {
  const parts = pressable(text)
  const first = parts.findIndex(([piece]) => !piece?.isHard)
  return parts.map((pieces, n) => {
    const [{ text: word = '', isHard = false } = {}] = pieces
    if (isHard)
      return (
        <span
          key={n}
          role="button"
          tabIndex={0}
          onClick={({ currentTarget }) => onWord(word, currentTarget)}
          onKeyDown={(event) => event.key === 'Enter' && onWord(word, event.currentTarget)}
          data-asked={word === asked || undefined}
          className="hard-word"
        >
          {word}
        </span>
      )
    return (
      // One stop for the Tab key, however many pieces it's in.
      <span key={n} role="button" tabIndex={n === first ? 0 : -1} onClick={onGo} onKeyDown={(event: KeyboardEvent) => event.key === 'Enter' && onGo()}>
        {pieces.map((piece, nth) =>
          piece.marked ? (
            <b key={nth} className="font-bold">
              {piece.text}
            </b>
          ) : (
            piece.text
          ),
        )}
      </span>
    )
  })
}

/** One paragraph for each line of the letter. */
const paragraphs = (lines: Placed[]) => {
  const all: Placed[][] = []
  for (const line of lines) {
    if (line.isNewLine || all.length === 0) all.push([line])
    else all.at(-1)?.push(line)
  }
  return all
}

/** The letter, with the sentence she's on lit. Press any sentence and she goes there. Press a word with dots under it and she says what it means. */
export function LetterText({ lines, shortCount, at, onGo, asked, onWord, names }: LetterTextProps) {
  const lit = useRef<HTMLSpanElement>(null)
  const pressed = useRef<HTMLElement>(null)

  useEffect(() => {
    if (at !== undefined) moveSheet(lit.current, (top, _height, seen) => top - seen * EYE_LINE)
  }, [at])

  // What it means opens at the foot of the sheet, and never over the word itself.
  useEffect(() => {
    if (asked) moveSheet(pressed.current, (top, height, seen) => Math.max(top + height - (seen - CLEAR.below), Math.min(0, top - CLEAR.above)))
  }, [asked])

  const placed = lines.map((line, i) => ({ ...line, i }))
  const show = (part: Placed[]) =>
    paragraphs(part).map((paragraph) => (
      <p key={paragraph[0]?.i} className={paragraph[0]?.isNewPart ? 'mt-4' : ''}>
        {paragraph.map(({ i, text, signed }) => {
          const isLit = i === at
          return (
            <span
              key={i}
              ref={isLit ? lit : undefined}
              aria-current={isLit || undefined}
              className={`rounded-[0.3em] box-decoration-clone whitespace-pre-line py-[0.1em] transition-colors duration-300 ${signed === undefined ? '' : 'cursor-pointer hover:text-ink'} ${isLit ? `bg-reader-pale text-ink shadow-[-0.25em_0_0_var(--color-reader-pale),0.25em_0_0_var(--color-reader-pale)]` : at === undefined ? '' : 'text-ink-waiting'}`}
            >
              {signed === undefined ? (
                text
              ) : (
                <Words
                  text={text}
                  asked={asked}
                  onGo={() => onGo(i)}
                  onWord={(word, element) => {
                    pressed.current = element
                    onWord(word, signed)
                  }}
                />
              )}
            </span>
          )
        })}
      </p>
    ))

  return (
    <div lang="en" className="text-card leading-[1.45] font-medium text-pretty [overflow-wrap:anywhere]">
      {shortCount > 0 && (
        <section aria-label={names.short} className="mb-7">
          <h2 className="mb-1 text-body font-semibold text-ink-quiet">{names.short}</h2>
          {show(placed.slice(0, shortCount))}
          <p className="mt-2 text-small font-normal text-ink-quiet">{names.shortNote}</p>
          <h2 className="mt-7 -mb-6 text-body font-semibold text-ink-quiet">{names.letter}</h2>
        </section>
      )}
      {show(placed.slice(shortCount))}
    </div>
  )
}
