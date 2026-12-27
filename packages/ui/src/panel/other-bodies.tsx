'use client'

import { AudioLines, Captions, ClipboardPaste, ScanText, Upload, Video } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { READER_STILL } from '@app/core/constants/reading'
import { SIGNER } from '@app/core/constants/samples'
import type { Language } from '@app/core/i18n'
import type { MacWords } from '@app/core/i18n/mac'
import type { Tip } from '@app/core/mac/tips'
import type { ReadingWords } from '@app/core/i18n/reading'
import type { SigningWords } from '@app/core/i18n/signing'
import type { Failure } from '@app/core/signing/contract'
import { Button, TextButton } from '../components/button'
import { Keys } from '../components/keys'
import type { OpenLetter, Opening } from '../hooks/use-letter'
import type { ReaderView } from '../hooks/use-reader'
import { linesOf } from '@app/core/reading/sentences'
import { LetterText } from '../reading/letter-text'
import { saysWhy } from '../reading/read-screen'
import { Signing } from '../reading/signing'
import { troubleLine } from '../reading/trouble-line'
import { WordNote } from '../reading/word-note'
import { Later } from '../signing/sentence'

const Cap = ({ children }: { children: ReactNode }) => <kbd className="rounded-md border border-current/40 px-1.5 py-0.5 font-sans text-small font-medium">{children}</kbd>
const TILE = 'group cursor-pointer rounded-[1.25rem] text-left'
const TILE_PICTURE = 'flex h-40 items-end justify-center overflow-clip rounded-[1.25rem]'
const TILE_SIGNER = 'h-[112%] w-auto max-w-none shrink-0 translate-y-[12%] transition-[scale] duration-settle ease-settle group-hover:scale-105 motion-reduce:transition-none'
const TILE_NAME = 'flex min-h-11 items-center justify-between gap-2 px-1.5 text-body font-semibold whitespace-nowrap'

type MenuBodyProps = { mac: MacWords; signCaps: string; actCaps: string; last?: string; onSign: () => void; onRead: () => void; onFilm: () => void; onCall: () => void; /** Unset while something is already being captioned. */ onCaptions?: () => void; onLast: () => void }
const ROW = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-left text-body'

type RowProps = { name: string; Icon: typeof Video; onPress: () => void; title?: string }
const Row = ({ name, Icon, onPress, title }: RowProps) => (
  <button type="button" onClick={onPress} title={title} className={`${ROW} flex-auto justify-between bg-blush font-semibold whitespace-nowrap hover:bg-studio`}>
    {name}
    <Icon aria-hidden className="size-5 shrink-0 text-ink-quiet" />
  </button>
)

/** What opens when you point at the camera: what it does, and the last thing you said. */
export const MenuBody = ({ mac: { menu, panel }, signCaps, actCaps, last, onSign, onRead, onFilm, onCall, onCaptions, onLast }: MenuBodyProps) => (
  <div className="grid grid-cols-1 gap-1 p-3">
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={onSign} className={TILE}>
        <span className={`${TILE_PICTURE} studio`}>
          <img src={SIGNER.still} alt="" className={TILE_SIGNER} />
        </span>
        <span className={TILE_NAME}>
          {menu.sign} <Cap>{signCaps}</Cap>
        </span>
      </button>
      <button type="button" onClick={onRead} className={TILE}>
        <span className={`${TILE_PICTURE} bg-reader`}>
          <img src={READER_STILL} alt="" className={TILE_SIGNER} />
        </span>
        <span className={TILE_NAME}>
          {menu.read} <Cap>{actCaps}</Cap>
        </span>
      </button>
    </div>
    <div className="mb-1 flex flex-wrap gap-2">
      <Row name={menu.film} Icon={Video} onPress={onFilm} />
      <Row name={menu.followCall} Icon={AudioLines} onPress={onCall} />
      {onCaptions && <Row name={menu.captionsShort} Icon={Captions} onPress={onCaptions} title={menu.captions} />}
    </div>
    {last ? (
      <button type="button" onClick={onLast} title={menu.pasteLast} aria-label={`${menu.pasteLast}: ${last}`} className={`${ROW} bg-blush hover:bg-studio`}>
        <span lang="en" className="min-w-0 grow truncate">
          {last}
        </span>
        <ClipboardPaste aria-hidden className="size-5 shrink-0 text-ink-quiet" />
      </button>
    ) : (
      <p className="px-3 pb-1 text-body text-ink-quiet">{panel.last}</p>
    )}
  </div>
)

type AskBodyProps = { title: string; body: string; yes: ReactNode; no?: ReactNode; onYes: () => void; onNo?: () => void }

/** One question with one clear answer. */
export const AskBody = ({ title, body, yes, no, onYes, onNo }: AskBodyProps) => (
  <div role="alertdialog" aria-labelledby="ask-title" className="grid gap-2 p-6">
    <h2 id="ask-title" className="text-title font-semibold text-balance">
      {title}
    </h2>
    <p className="text-lead text-pretty text-ink-quiet">{body}</p>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <Button look="primary" onClick={onYes} className="min-h-11 px-5">
        {yes}
      </Button>
      {no && <TextButton onClick={onNo}>{no}</TextButton>}
    </div>
  </div>
)

type LateBodyProps = { second: string; words: SigningWords; onUse: () => void; onKeep: () => void }

/** The second reading came back after the words were put in. */
export const LateBody = ({ second, words, onUse, onKeep }: LateBodyProps) => (
  <div className="p-3">
    <Later second={second} words={words.sentence} onUse={onUse} onKeep={onKeep} />
  </div>
)

/** Someone is carrying a video over. The whole space under the camera takes it. */
export function VideoBody({ words, onVideo }: { words: MacWords['panel']['video']; onVideo: (film: File) => void }) {
  const [isOver, setIsOver] = useState(false)
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setIsOver(true)
      }}
      onDragLeave={({ currentTarget, relatedTarget }) => currentTarget.contains(relatedTarget as Node | null) || setIsOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        const [film] = event.dataTransfer.files
        if (film) onVideo(film)
      }}
      className="p-3"
    >
      <div role="status" data-over={isOver} className="cam-land">
        <Upload aria-hidden className="size-8 text-accent" />
        <p className="text-title font-semibold">{words.drop}</p>
        <p className="text-body text-ink-quiet">{words.body}</p>
      </div>
    </div>
  )
}

type TipBodyProps = { tip: Tip; mac: MacWords; actKeys: readonly string[]; onPoint: () => void }

/** One thing worth knowing, once. She signs to you, so the tips about reading show her. */
export const TipBody = ({ tip, mac: { tips, menu }, actKeys, onPoint }: TipBodyProps) => {
  const isHers = tip === 'read' || tip === 'point'
  return (
    <div className="flex items-center gap-5 p-4">
      <span className={`flex h-28 w-32 shrink-0 items-end justify-center overflow-clip rounded-[1.25rem] ${isHers ? 'bg-reader' : 'studio'}`}>
        <img src={isHers ? READER_STILL : SIGNER.still} alt="" className="h-[112%] w-auto max-w-none shrink-0 translate-y-[12%]" />
      </span>
      <div role="status" className="grid justify-items-start gap-3">
        <p className="text-lead font-medium text-pretty">{tips[tip]}</p>
        {(tip === 'read' || tip === 'act') && <Keys keys={actKeys} />}
        {tip === 'point' && <Button look="quiet" onClick={onPoint}>{menu.point}</Button>}
      </div>
    </div>
  )
}

export type ReadBodyProps = {
  view: ReaderView
  letter?: OpenLetter
  opening?: Opening
  /** The picture of what they pointed at. */
  photo?: string
  trouble?: Failure
  isSlow: boolean
  /** They pressed the key with nothing selected. */
  note?: string
  /** We may look at what's selected. If not, they copy it. */
  canSelect: boolean
  language: Language
  words: ReadingWords
  mac: MacWords
  actCaps: string
  onGo: (at: number) => void
  onWord: (word: string, sentence: string) => void
  onDropWord: () => void
  onPause: () => void
  onOn: () => void
  onAgain: () => void
  onSlow: () => void
  onEnded: () => void
  onAnswer: () => void
  /** Not there for a picture: there's no text to put it back into. */
  onRewrite?: () => void
  onPaste: () => void
  onPoint: () => void
}

/** Her on the left, the words on the right with her place lit. */
export function ReadBody({ view, letter, opening, photo, trouble, isSlow, note, canSelect, language, words, mac: { panel }, actCaps, onGo, onWord, onDropWord, onPause, onOn, onAgain, onSlow, onEnded, onAnswer, onRewrite, onPaste, onPoint }: ReadBodyProps) {
  const { phase, lines, at, film, take, word } = view
  const isRunning = phase === 'waiting' || phase === 'signing'
  const isPlaced = isRunning || phase === 'paused' || phase === 'stopped'
  return (
    <div className="grid grid-cols-[21rem_minmax(0,1fr)] gap-5 p-4">
      <Signing film={film} take={take} isPlaying={phase === 'signing'} isSlow={isSlow} label={words.signer} says={saysWhy(view, language, words)} onEnded={onEnded} className="h-64 [--radius-panel:1.25rem]" />
      <div className="flex max-h-[26rem] min-h-64 min-w-0 flex-col">
        <div data-sheet="" className="-ml-2 min-h-0 grow overflow-y-auto px-2 [scrollbar-width:thin]">
          {trouble && (
            <p role="alert" className="mb-3 rounded-card bg-blush px-4 py-3 text-body text-pretty">
              {troubleLine(trouble, language, words)}
            </p>
          )}
          {opening && <output className="block animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{words.opening[opening]}</output>}
          {opening && photo && <img src={photo} alt="" className="mt-3 max-h-48 w-fit rounded-xl opacity-70" />}
          {letter ? (
            <LetterText lines={lines} shortCount={letter.short ? linesOf(letter.short).length : 0} at={isPlaced ? at : undefined} onGo={onGo} asked={word?.text} onWord={onWord} names={words} />
          ) : (
            !opening && (
              <>
                <p className="text-title font-semibold text-balance">
                  {canSelect ? panel.read.how : panel.read.howCopied} {canSelect && <Cap>{actCaps}</Cap>}
                </p>
                <output className="mt-2 block min-h-6 text-body font-medium">{note}</output>
                <p className="mt-2 text-small text-pretty text-ink-quiet">{words.sends}</p>
              </>
            )
          )}
          <WordNote word={word} language={language} words={words} onClose={onDropWord} className="sticky bottom-0 z-10 -mx-2 mt-4 shadow-[0_1.75rem_0_0_white]" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {letter ? (
            <>
              <Button look={isRunning ? 'quiet' : 'primary'} onClick={isRunning ? onPause : phase === 'done' || phase === 'ready' ? onAgain : onOn} className="min-h-11 min-w-28 px-5">
                {isRunning ? words.pause : phase === 'done' ? words.again : phase === 'ready' ? words.go : phase === 'stopped' ? words.tryAgain : words.goOn}
              </Button>
              <TextButton onClick={onSlow} aria-pressed={isSlow}>
                {isSlow ? words.normal : words.slower}
              </TextButton>
              <TextButton onClick={onAnswer}>{panel.read.answer}</TextButton>
              {onRewrite && <TextButton onClick={onRewrite}>{panel.read.rewrite}</TextButton>}
            </>
          ) : (
            <>
              <Button look="primary" onClick={onPaste} disabled={opening !== undefined} className="min-h-11 px-5">
                <ClipboardPaste aria-hidden className="size-5" /> {panel.read.paste}
              </Button>
              <TextButton onClick={onPoint} disabled={opening !== undefined}>
                <ScanText aria-hidden className="size-5" /> {panel.read.point}
              </TextButton>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
