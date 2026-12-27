'use client'

import { FileText } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { LETTERS } from '@app/core/constants/reading'
import type { Language } from '@app/core/i18n'
import type { ReadingWords } from '@app/core/i18n/reading'
import { linesOf } from '@app/core/reading/sentences'
import { BlobImage } from '../components/blob-image'
import { TextButton } from '../components/button'
import { Notice } from '../components/notice'
import { Sheet } from '../components/sheet'
import type { OpenLetter, Opening } from '../hooks/use-letter'
import { useRemembers } from '../hooks/use-memory'
import type { ReaderView } from '../hooks/use-reader'
import { LetterText } from './letter-text'
import { trustLine } from './trouble-line'
import { WordNote } from './word-note'

/** "es" is "Spanish" to one reader and "español" to another. */
const nameOf = (code: string, language: Language) => {
  try {
    return new Intl.DisplayNames(language, { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

/** Enough of the example to see what it is. */
const EXAMPLE_LENGTH = 90

type LetterSheetProps = {
  view: ReaderView
  letter?: OpenLetter
  opening?: Opening
  /** The photo being read. */
  photo: string
  /** A photo or a file that was shared to the app, waiting for a press. */
  offered?: File
  /** What stopped the letter from opening, or something to know about it. What stops her signing it is in `view`. */
  notice?: string
  language: Language
  words: ReadingWords
  typed: string
  onTyped: (text: string) => void
  onOpen: (text: string) => void
  onGo: (at: number) => void
  onWord: (word: string, sentence: string) => void
  onDropWord: () => void
  onShort: () => void
  onClose: () => void
}

/** The sheet the letter lies on. Empty, it takes anything: pasted words, a photo, a file. */
export function LetterSheet({ view, letter, opening, photo, offered, notice, language, words, typed, onTyped, onOpen, onGo, onWord, onDropWord, onShort, onClose }: LetterSheetProps) {
  const [isOriginal, setIsOriginal] = useState(false)
  const { phase, lines, at, word } = view
  const isRunning = phase === 'waiting' || phase === 'signing' || phase === 'paused' || phase === 'stopped'

  return (
    <Sheet name={words.title} foot={letter && <WordNote word={word} language={language} words={words} onClose={onDropWord} className="m-2 mt-0 flex-none" />}>
      <h1 className="sr-only">{words.title}</h1>
      {notice && <Notice>{notice}</Notice>}
      {opening && <output className="mb-4 block animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{words.opening[opening]}</output>}
      {letter ? (
        <>
          {letter.language && (
            <div className="mb-4 flex flex-wrap items-baseline gap-x-2 text-body text-ink-quiet">
              <span>{words.was.replace('{language}', nameOf(letter.language, language))}</span>
              <TextButton onClick={() => setIsOriginal(!isOriginal)} className="-ml-2 min-h-8 text-ink">
                {isOriginal ? words.seeEnglish : words.seeWas}
              </TextButton>
            </div>
          )}
          {isOriginal && letter.original ? (
            <p className="text-reading whitespace-pre-line text-pretty">{letter.original}</p>
          ) : (
            <LetterText
              lines={lines}
              shortCount={letter.short ? linesOf(letter.short).length : 0}
              at={isRunning ? at : undefined}
              onGo={onGo}
              asked={word?.text}
              onWord={onWord}
              names={words}
            />
          )}
          <p className="mt-6 text-small text-ink-quiet lg:hidden">{trustLine(lines, words)}</p>
          <div className="-mx-2 mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-7">
            {letter.short ? <span /> : <TextButton onClick={onShort} disabled={opening !== undefined}>{words.asks}</TextButton>}
            <TextButton onClick={onClose}>{words.other}</TextButton>
          </div>
        </>
      ) : (
        <>
          {offered && !photo && <Offered file={offered} isBusy={opening !== undefined} />}
          {photo && <img src={photo} alt={words.file} className="mb-4 max-h-64 w-fit rounded-card opacity-70 lg:max-h-96" />}
          <textarea
            aria-label={words.empty}
            hidden={Boolean(photo || offered)}
            value={typed}
            placeholder={words.empty}
            disabled={opening !== undefined}
            onChange={(event) => onTyped(event.target.value)}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData('text')
              if (typed.trim() || !pasted.trim()) return
              event.preventDefault()
              onOpen(pasted)
            }}
            className={`-mx-3 -mt-3 field-sizing-content min-h-20 shrink-0 grow lg:min-h-32 resize-none rounded-card p-3 font-medium outline-offset-0 placeholder:text-ink-quiet placeholder:opacity-100 focus-visible:outline-2 disabled:opacity-60 ${typed.length > 140 ? 'text-card max-lg:text-reading' : 'text-title max-lg:text-card'}`}
          />
          <div className="mt-3 lg:mt-5">
            {!typed && !opening && !offered && (
              <Example title={words.example}>
                <button
                  type="button"
                  lang={language}
                  onClick={() => onOpen(LETTERS[language])}
                  className="min-h-12 w-full cursor-pointer rounded-card bg-reader-pale px-4 py-2.5 text-left text-body font-medium transition-colors duration-touch hover:bg-reader"
                >
                  {LETTERS[language].slice(0, EXAMPLE_LENGTH).replace(/[.,]?\s\S*$/, '')}…
                </button>
              </Example>
            )}
            {offered && !opening && (
              <TextButton onClick={onClose} className="-ml-2">
                {words.other}
              </TextButton>
            )}
          </div>
          <p className="mt-5 text-small text-pretty text-ink-quiet lg:hidden"><Goes words={words} /></p>
        </>
      )}
    </Sheet>
  )
}

/** Where what they read goes, as long as that's true. */
export function Goes({ words }: { words: ReadingWords }) {
  const [remembers] = useRemembers()
  return remembers ? `${words.goes} ${words.goesToo}` : words.goes
}

/** What was shared, so they can see it's the right one before it goes anywhere. */
const Offered = ({ file, isBusy }: { file: File; isBusy: boolean }) => (
  <div className={`grid gap-3 ${isBusy ? 'opacity-70' : ''}`}>
    {file.type.startsWith('image/') ? (
      <BlobImage blob={file} className="max-h-32 w-fit rounded-field lg:max-h-96" />
    ) : (
      <p className="flex items-center gap-3 text-card font-semibold">
        <FileText aria-hidden className="size-8 shrink-0" /> <span className="min-w-0 break-words">{file.name}</span>
      </p>
    )}
  </div>
)

const Example = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="w-full">
    <h2 className="mb-2 text-body text-ink-quiet">{title}</h2>
    {children}
  </section>
)
