'use client'

import { FolderOpen, Hand } from 'lucide-react'
import { useId, useState } from 'react'
import type { SigningWords } from '@app/core/i18n/signing'
import { isFinal } from '@app/core/signing/contract'
import { Button, TextButton } from '../components/button'
import { MoreKey } from './more'
import type { SentenceView, StageView } from './view'

export type Act = {
  /** The pointer or the keyboard is on the button, so the press is probably coming. */
  near: () => void
  sign: () => void
  signHere: () => void
  signAgain: () => void
  another: () => void
  stop: () => void
  cancel: () => void
  undo: () => void
  retry: () => void
  /** Treat what was signed as something to do. */
  doIt: () => void
}

type ControlsProps = {
  view: StageView
  read?: SentenceView
  words: SigningWords
  act: Act
  /** The words beside it ask for something first, so nothing here should shout. */
  isQuiet?: boolean
  onFile: () => void
}

/** Two readings, and they haven't said which. Until then there's nothing to add to. */
const isChoosing = (read?: SentenceView) => read?.readings !== undefined && !read.isEdited && !read.task?.isUsed && read.by !== 'sample'
const isRunning = ({ phase }: StageView) => phase === 'signing' || phase === 'asking' || phase === 'opening' || phase === 'reading' || phase === 'recording'
/** In the bar on a phone, a long name takes two lines instead of running over the other jobs. */
export const KEY = 'min-h-14 min-w-40 max-lg:w-full max-lg:min-w-0 max-lg:px-3 max-lg:text-center max-lg:leading-tight max-lg:text-balance max-lg:whitespace-normal max-[22.5rem]:text-small'

/** The key for this job. One dark key leads at a time, so it goes quiet when the words beside it ask for something first. */
export function SignKey({ view, read, words, act, isQuiet = false }: Omit<ControlsProps, 'onFile'>) {
  const { phase, by } = view
  if (phase === 'signing' && by === 'camera')
    return (
      <div className="flex items-center gap-1 lg:contents">
        <Button look="primary" onClick={act.stop} className={KEY}>
          {words.stop} <Space words={words} />
        </Button>
        {/* On a phone the way out is under the thumb too. */}
        <TextButton onClick={act.cancel} className="shrink-0 px-4 lg:hidden">
          {words.cancel}
        </TextButton>
      </div>
    )
  if (isRunning(view))
    return (
      <Button look="quiet" onClick={act.cancel} className={KEY}>
        {words.cancel}
      </Button>
    )
  const isRead = phase === 'rest' && read !== undefined
  if (isRead && isChoosing(read))
    return (
      <Button look="quiet" onPointerEnter={act.near} onFocus={act.near} onClick={act.signAgain} className={KEY}>
        {words.sentence.neither}
      </Button>
    )
  return (
    <Button
      look={isQuiet || isRead ? 'quiet' : 'primary'}
      // Nothing can be read any more today. The sheet says so, and when it starts again.
      disabled={phase === 'failed' && isFinal(view.trouble)}
      onPointerEnter={act.near}
      onFocus={act.near}
      onClick={act.sign}
      className={KEY}
    >
      {isRead ? (read.by === 'sample' ? words.signYourself : words.signMore) : words.sign} {!isRead && <Space words={words} />}
    </Button>
  )
}

/** Smaller choices beside the key. */
export function SignExtras({ view, read, words, act, onFile, onWaves, send }: Omit<ControlsProps, 'isQuiet'> & { /** What they signed, as a film to send. */ send?: { name: string; open: () => void }; /** Not there while it's on: the picture says so, and has its own way out. */ onWaves?: () => void }) {
  if (view.phase === 'signing' && view.by === 'camera') return <TextButton onClick={act.cancel} className="max-lg:hidden">{words.cancel}</TextButton>
  if (isRunning(view) || (view.phase === 'failed' && isFinal(view.trouble))) return null
  // There's no film of what was typed: nothing to send, and nothing to sign again.
  if (view.phase === 'rest' && read?.by === 'typed') return null
  if (view.phase === 'rest' && read)
    return (
      <>
        {read.by === 'sample' && <TextButton onClick={act.another}>{words.samples.another}</TextButton>}
        {read.by === 'camera' && !isChoosing(read) && <TextButton onClick={act.signAgain}>{words.signAgain}</TextButton>}
        {!read.task && send && <TextButton onClick={send.open}>{send.name}</TextButton>}
      </>
    )
  return <OtherStarts words={words} onFile={onFile} onWaves={onWaves} />
}

/** The camera is how nearly everybody starts, so the rest waits behind one word. */
function OtherStarts({ words, onFile, onWaves }: { words: SigningWords; onFile: () => void; onWaves?: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  return (
    <>
      {/* Waving is only for where the camera stands still and the hands are free of it. Without it there's one other way, and one thing needs no word to hide behind. */}
      {onWaves && <MoreKey name={words.page.ways} isOpen={isOpen} opens={id} onPress={() => setIsOpen(!isOpen)} className="max-lg:hidden pointer-coarse:hidden" />}
      <div id={id} className={`flex flex-wrap items-center gap-x-2 ${isOpen ? 'animate-arrive' : onWaves ? 'lg:pointer-fine:hidden' : ''}`}>
        <TextButton onClick={onFile}>
          <FolderOpen aria-hidden className="size-5" /> {words.file.choose}
        </TextButton>
        {onWaves && isOpen && (
          <TextButton onClick={onWaves} className="max-lg:hidden pointer-coarse:hidden">
            <Hand aria-hidden className="size-5" /> {words.wave.start}
          </TextButton>
        )}
      </div>
    </>
  )
}

export const isBusy = isRunning

const Space = ({ words }: { words: SigningWords }) => (
  <kbd className="rounded-md border border-current/40 px-2 py-0.5 font-sans text-small font-medium max-sm:hidden pointer-coarse:hidden">{words.key}</kbd>
)
