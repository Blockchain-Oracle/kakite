'use client'

import { Camera, FolderOpen } from 'lucide-react'
import { type DragEvent, useEffect, useEffectEvent, useRef, useState } from 'react'
import { pathTo } from '@app/core/constants/jobs'
import { LETTERS, LETTER_FILES } from '@app/core/constants/reading'
import type { Language } from '@app/core/i18n'
import { type ReadingWords, readingWords } from '@app/core/i18n/reading'
import type { Line } from '@app/core/reading/sentences'
import { takeShared } from '@app/core/shared/box'
import type { Failure } from '@app/core/signing/contract'
import { Button, buttonLook, TextButton } from '../components/button'
import { useDevice } from '../frame/device'
import { useFrame } from '../frame/frame'
import { JobBar } from '../frame/job-bar'
import { useArrival } from '../hooks/use-arrival'
import { ANSWERING, useKept } from '../hooks/use-kept'
import { useLetter } from '../hooks/use-letter'
import type { ReaderView } from '../hooks/use-reader'
import { KEY } from '../signing/controls'
import { DeskLayout } from '../signing/desk-layout'
import { ROOM } from '../signing/room'
import { Goes, LetterSheet } from './letter-sheet'
import { Signing } from './signing'
import { troubleLine, trustLine } from './trouble-line'

/** Trying again can't help until tomorrow. */
const FINAL = new Set<Failure>(['your-day-used', 'day-used', 'no-credit', 'not-allowed'])
/** She's done, or can't go on today. Either way it's their turn. */
const isOver = ({ phase, trouble }: ReaderView) => phase === 'done' || (phase === 'stopped' && trouble !== undefined && FINAL.has(trouble))

/** On a phone she takes less of the screen while she waits for a letter, and while they read what a word means. */
export const roomFor = ({ phase, word }: Pick<ReaderView, 'phase' | 'word'>) =>
  phase === 'empty' || word ? ROOM.still : ROOM.signing

/** What she says while her hands are still: that she's coming, or why she stopped. */
export const saysWhy = ({ phase, film, trouble }: ReaderView, language: Language, words: ReadingWords) =>
  phase === 'waiting' && !film ? words.ready : phase === 'stopped' && trouble ? troubleLine(trouble, language, words) : undefined
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.closest('input, textarea, select, button, a, [role="button"], [contenteditable]') !== null

/** Held in the hand, with a camera on its back. */
const ON_PHONE = 'lg:hidden pointer-fine:hidden'
const ELSEWHERE = 'max-lg:pointer-coarse:hidden'

export type ReadAct = { paste: () => void; photo: () => void; start: () => void; pause: () => void; goOn: () => void; answer: () => void }
type ReadKeyProps = { view: ReaderView; /** Words or a photo are waiting for a press. */ hasSomething: boolean; isOpening: boolean; answerHref: string; words: ReadingWords; act: ReadAct }

/** The key for this job. It's always the next thing anyone would want. */
export function ReadKey({ view, hasSomething, isOpening, answerHref, words, act }: ReadKeyProps) {
  const { LinkTo } = useFrame()
  const { phase } = view
  if (isOver(view))
    return (
      <span onClickCapture={act.answer} className="contents">
        <LinkTo href={answerHref} className={`${buttonLook.primary} ${KEY}`}>
          {words.answer}
        </LinkTo>
      </span>
    )
  const [name, onClick] =
    phase === 'empty'
      ? hasSomething
        ? [words.go, act.start]
        : [words.paste, act.paste]
      : phase === 'ready'
        ? [words.go, act.start]
        : phase === 'paused'
          ? [words.goOn, act.goOn]
          : phase === 'stopped'
            ? [words.tryAgain, act.goOn]
            : [words.pause, act.pause]
  const isRunning = phase === 'waiting' || phase === 'signing'
  const key = (className = '') => (
    <Button look={isRunning ? 'quiet' : 'primary'} onClick={onClick} disabled={isOpening && phase === 'empty'} className={`${KEY} ${className}`}>
      {name}
    </Button>
  )
  if (phase !== 'empty' || hasSomething) return key()
  // A letter on paper is what a phone is held over. Words to paste are on the screen of a computer.
  return (
    <>
      {key(ELSEWHERE)}
      <Button look="primary" onClick={act.photo} disabled={isOpening} className={`${KEY} ${ON_PHONE}`}>
        <Camera aria-hidden className="size-5 shrink-0 max-[22.5rem]:hidden" /> {words.photo}
      </Button>
    </>
  )
}

type ReadExtrasProps = { view: ReaderView; onFile?: () => void; onPaste?: () => void; isSlow: boolean; onSlow: () => void; onAgain: () => void; answerHref: string; onAnswer: () => void; words: ReadingWords }

export function ReadExtras({ view, onFile, onPaste, isSlow, onSlow, onAgain, answerHref, onAnswer, words }: ReadExtrasProps) {
  const { LinkTo } = useFrame()
  const { phase } = view
  if (phase === 'empty')
    return (
      <>
        <Button look="quiet" onClick={onFile} disabled={!onFile} className={`min-h-14 max-lg:min-h-12 ${ELSEWHERE}`}>
          <FolderOpen aria-hidden className="size-5" /> {words.file}
        </Button>
        {onPaste && <TextButton onClick={onPaste} className={ON_PHONE}>{words.paste}</TextButton>}
        <TextButton onClick={onFile} disabled={!onFile} className={ON_PHONE}>
          {words.file}
        </TextButton>
      </>
    )
  if (phase === 'stopped' && isOver(view)) return null
  // Nothing is left to slow down.
  if (phase === 'done') return <TextButton onClick={onAgain}>{words.again}</TextButton>
  return (
    <>
      <TextButton onClick={onSlow} aria-pressed={isSlow}>
        {isSlow ? words.normal : words.slower}
      </TextButton>
      <span onClickCapture={onAnswer} className="contents">
        <LinkTo href={answerHref} className="inline-flex min-h-11 items-center px-2 text-body font-semibold underline decoration-1 underline-offset-4 hover:text-accent">
          {words.answer}
        </LinkTo>
      </span>
    </>
  )
}

/** English that's hard work to read, signed to you a sentence at a time, with the words always beside it. */
export function ReadScreen({ language }: { language: Language }) {
  const words = readingWords(language)
  const device = useDevice()
  const { view, letter, opening, photo, trouble, send, act } = useLetter(device.base)
  const [typed, setTyped] = useState('')
  const [isSlow, setIsSlow] = useState(false)
  const [isDropping, setIsDropping] = useState(false)
  const [cannotPaste, setCannotPaste] = useState(false)
  /** Shared from another app. Any page could send one, so nothing goes anywhere until they press. */
  const [offered, setOffered] = useState<File>()
  const [notice, setNotice] = useState<keyof ReadingWords['shared']>()
  const [, setAnswering] = useKept('session', ANSWERING)
  const chooser = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const { phase } = view
  const answerHref = pathTo(language, 'sign')

  const open = (text: string) => {
    // It stays on the sheet while it's opened, and if that goes wrong.
    setTyped(text)
    setCannotPaste(false)
    setOffered(undefined)
    setNotice(undefined)
    setAnswering('')
    act.open(text)
  }
  const openFile = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setOffered(undefined)
    setNotice(undefined)
    setAnswering('')
    void act.openFile(file)
  }
  /** An empty sheet again. */
  const clear = () => {
    setTyped('')
    setOffered(undefined)
    setNotice(undefined)
    setAnswering('')
    act.close()
  }
  const keyAct: ReadAct = {
    // Firefox and a "no" both end here: then their own way of pasting still works.
    paste: () => void device.paste().then((text) => (text.trim() ? open(text) : setCannotPaste(true)), () => setCannotPaste(true)),
    photo: () => camera.current?.click(),
    start: () => {
      if (phase !== 'empty') return send({ type: 'start' })
      if (!offered) return open(typed)
      setNotice(undefined)
      void act.openFile(offered)
    },
    pause: () => send({ type: 'pause' }),
    goOn: () => send({ type: 'go-on' }),
    answer: () => setAnswering('yes'),
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.code !== 'Space' || event.repeat || isTyping(event.target) || phase === 'empty' || phase === 'done') return
    event.preventDefault()
    if (phase === 'ready') send({ type: 'start' })
    else send({ type: phase === 'signing' || phase === 'waiting' ? 'pause' : 'go-on' })
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    addEventListener('keydown', listen)
    return () => removeEventListener('keydown', listen)
  }, [])

  const takeIn = async () => {
    const shared = await takeShared()
    if (!shared || (!shared.file && !shared.words && !shared.isOnlyLink)) return setNotice('lost')
    clear()
    setNotice(shared.isOnlyLink ? 'link' : shared.isFirst ? 'first' : undefined)
    if (shared.file?.type.startsWith('text/')) setTyped(await shared.file.text())
    else if (shared.file) setOffered(shared.file)
    else setTyped(shared.words)
  }
  // The front page's example starts by itself: they pressed it there.
  useArrival({ example: () => open(LETTERS[language]), shared: () => void takeIn(), 'share-lost': () => setNotice('lost') })

  const drop = {
    onDragOver: (event: DragEvent) => {
      if (!event.dataTransfer.types.some((type) => type === 'Files' || type === 'text/plain')) return
      event.preventDefault()
      setIsDropping(true)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDropping(false)
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      setIsDropping(false)
      if (event.dataTransfer.files.length > 0) openFile(event.dataTransfer.files)
      else open(event.dataTransfer.getData('text/plain'))
    },
  }

  return (
    <div {...drop} className={isDropping ? 'rounded-panel outline-3 outline-offset-4 outline-stroke' : ''}>
      <input
        ref={chooser}
        type="file"
        accept={[...LETTER_FILES, 'image/heic', 'text/plain'].join()}
        aria-label={words.file}
        hidden
        onChange={({ currentTarget }) => {
          openFile(currentTarget.files)
          currentTarget.value = ''
        }}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={words.photo}
        hidden
        onChange={({ currentTarget }) => {
          openFile(currentTarget.files)
          currentTarget.value = ''
        }}
      />
      <DeskLayout
        isFixed
        picture={
          <Signing
            film={view.film}
            take={view.take}
            isPlaying={phase === 'signing'}
            isSlow={isSlow}
            label={words.signer}
            says={isDropping ? words.drop : saysWhy(view, language, words)}
            onEnded={() => send({ type: 'ended' })}
            className={roomFor(view)}
          />
        }
        bar={
          <JobBar at="read">
            <ReadKey view={view} hasSomething={Boolean(typed.trim() || offered)} isOpening={opening !== undefined} answerHref={answerHref} words={words} act={keyAct} />
          </JobBar>
        }
        extras={
          <ReadExtras
            view={view}
            onFile={opening ? undefined : () => chooser.current?.click()}
            onPaste={opening || typed.trim() || offered ? undefined : keyAct.paste}
            isSlow={isSlow}
            onSlow={() => setIsSlow(!isSlow)}
            onAgain={() => send({ type: 'start' })}
            answerHref={answerHref}
            onAnswer={keyAct.answer}
            words={words}
          />
        }
        notes={<ReadNote words={words} lines={view.lines} cannotPaste={cannotPaste} isEmpty={!typed.trim() && !offered} />}
        paper={
          <LetterSheet
            view={view}
            letter={letter}
            opening={opening}
            photo={photo}
            offered={offered}
            notice={trouble ? troubleLine(trouble, language, words) : notice && words.shared[notice]}
            language={language}
            words={words}
            typed={typed}
            onTyped={setTyped}
            onOpen={open}
            onGo={(at) => send(phase === 'ready' || phase === 'done' ? { type: 'start', at } : { type: 'go', at })}
            onWord={act.explain}
            onDropWord={act.dropWord}
            onShort={act.inShort}
            onClose={clear}
          />
        }
      />
    </div>
  )
}

type ReadNoteProps = { words: ReadingWords; lines: Line[]; cannotPaste: boolean; /** Nothing is on the sheet, so the key pastes. */ isEmpty: boolean }

/** One quiet line under her: what to trust once there's a letter, and where it goes before that. A phone gets the short one, right over the keys. */
export function ReadNote({ words, lines, cannotPaste, isEmpty }: ReadNoteProps) {
  if (cannotPaste) return <output className="font-semibold text-ink max-lg:text-center">{words.noPaste}</output>
  const hasLetter = lines.length > 0
  return (
    <>
      <p className="max-w-[62ch] text-pretty max-lg:hidden">{hasLetter ? trustLine(lines, words) : <Goes words={words} />}</p>
      {(hasLetter || isEmpty) && <p className="text-center text-balance lg:hidden">{hasLetter ? words.trustShort : words.sends}</p>}
    </>
  )
}
