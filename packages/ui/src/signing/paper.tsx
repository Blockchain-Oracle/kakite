'use client'

import { ChevronDown, MessageSquareText } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import type { SampleId } from '@app/core/constants/samples'
import type { AppShown } from '@app/core/mind/contract'
import type { Language } from '@app/core/i18n'
import { mineWords } from '@app/core/i18n/mine'
import { rewritingWords } from '@app/core/i18n/rewriting'
import type { SigningWords } from '@app/core/i18n/signing'
import { joinText } from '@app/core/mine/commands'
import type { Correction } from '@app/core/mine/words'
import type { Sights } from '@app/core/signing/sights'
import { Button, TextButton, textButtonLook } from '../components/button'
import { AppLogo } from '../connected/app-logo'
import { Working } from '../connected/doing-line'
import { TaskCard } from '../doing/task-card'
import { noticeFix } from '../hooks/use-mine'
import { useDevice } from '../frame/device'
import { insteadOf } from './ask-first'
import { Later, type SentenceAct, SentenceText } from './sentence'
import { NotDone, SentenceChoices, SentenceNotes, Teach } from './sentence-notes'
import { isHeldUp, type SentenceView, type StageView } from './view'
import { MoreBox, MoreKey } from './more'
import { type Beat, Writing } from './writing'

type Sample = { id: SampleId; asked: string }

type PaperProps = {
  view: StageView
  /** Everything before the sentence being worked on. */
  text: string
  onText: (text: string) => void
  /** The sentence signed last, until the next one starts. */
  read?: { id: string; view: SentenceView }
  act: SentenceAct
  /** The one before it, whose second reading came back different. */
  later?: { second: string; use: () => void; keep: () => void }
  language: Language
  words: SigningWords
  sights: Sights
  onSample: (id: SampleId) => void
  onNear: () => void
  onClear: () => void
  /** They mean it as something to do. */
  onDoIt: () => void
  /** One of their apps can send it, so that's what the key does. */
  send?: { name: string; /** When only one can, its logo is on the key, and this says it in full. */ app?: AppShown; with?: string; go: (all: string) => void }
  /** Once they've copied it: how it could go out from here next time. */
  offer?: ReactNode
  /** Changes all of it, with what it was still in sight. */
  onRewrite: (all: string) => void
  did?: Did
  /** What they're answering, with answers to press while they haven't said anything yet. */
  about?: { strip: ReactNode; replies?: ReactNode; empty: string; /** It's our example, so her answer to it is one press away. */ isOurs?: boolean }
  /** The way to show what they're answering. */
  addAbout?: { name: string; open: () => void }
  /** What to try without a camera, while the sheet is empty. */
  samples: readonly Sample[]
  /** What went wrong, above the writing. Typing and copying still work. */
  trouble?: ReactNode
  /** Something to read or decide first. It takes the place of the writing. */
  children?: ReactNode
}

const LONG = 140
const FIRST_ANSWER: SampleId = 'thursday'
const copiedFor = 2_000
const join = (...parts: string[]) => parts.filter((part) => part.trim()).join(' ')

/** What was just done to the text, with the ways back. */
export type Did = { says: string; undo?: () => void; /** It wasn't meant as a command. */ write?: { text: string; now: () => void } }

const beatOf = ({ phase }: StageView, isRead: boolean): Beat | undefined => {
  if (phase === 'signing') return 'signing'
  if (phase === 'reading' || phase === 'recording') return 'reading'
  if (phase === 'asking' || phase === 'opening') return 'idle'
  return isRead ? 'writing' : undefined
}

const saysWhileReading = ({ phase, by, why }: StageView, words: SigningWords) => {
  if (phase === 'reading') return by === 'sample' ? words.readingHer : words.reading
  if (phase !== 'recording') return undefined
  if (by === 'file') return words.readingFile
  const reasons: Partial<Record<string, string>> = words.why
  return join((why && why !== 'unknown' && reasons[why]) || '', words.recording)
}

/** The sheet the words land on. First the line your hands draw, then the English in its place. */
export function Paper({ view, text, onText, read, act, later, language, words, sights, onSample, onNear, onClear, onDoIt, send, offer, onRewrite, did, about, addAbout, samples, trouble, children }: PaperProps) {
  const title = useId()
  const device = useDevice()
  const [editing, setEditing] = useState<string>()
  const [isCopied, setIsCopied] = useState(false)
  const [hasCopied, setHasCopied] = useState(false)
  /** Left the way they had it from one sentence to the next. */
  const [isMore, setIsMore] = useState(false)
  const more = useId()
  const [corrected, setCorrected] = useState<Correction>()
  const typedOver = useRef(text)
  const sentence = useRef<HTMLDivElement>(null)
  const sentenceNow = view.phase === 'rest' ? read : undefined
  const isEditing = editing !== undefined && editing === sentenceNow?.id
  const beat = beatOf(view, sentenceNow !== undefined)
  const says = saysWhileReading(view, words)
  const isEmpty = !text.trim()
  const isFirst = about?.isOurs === true
  const isWaitingForThem = sentenceNow !== undefined && isHeldUp(sentenceNow.view)
  const isChoosing = Boolean(sentenceNow?.view.readings && !sentenceNow.view.isEdited)
  const all = joinText(text, sentenceNow?.view.out ?? '')
  // While the two readings differ, that comes first, unless the task was already done or changed.
  const task = isChoosing && !sentenceNow?.view.task?.isUsed ? undefined : sentenceNow?.view.task
  const isWords = !task?.plan
  /** It's looking something up for them. What to do with the words comes after that. */
  const isLooking = task ? !task.plan : sentenceNow?.view.doing !== undefined
  /** Trying again leads, so copying the rough words doesn't. */
  const isUnfinished = sentenceNow?.view.notDone === 'unfinished'
  const notes = sentenceNow && <SentenceNotes key={sentenceNow.id} view={sentenceNow.view} isEditing={isEditing} language={language} words={words} act={act} />
  const isFree = view.phase === 'rest' || view.phase === 'cancelled'
  const hasChoices = sentenceNow !== undefined && isWords && !task && !isChoosing && !isWaitingForThem
  const clear = (
    <TextButton onClick={onClear} className="ml-auto">
      {words.page.clear}
    </TextButton>
  )
  const rewrite = <TextButton onClick={() => onRewrite(all)}>{rewritingWords(language).open}</TextButton>
  const email = <Email text={all} name={words.page.email} />

  // The key that was pressed is gone by now, so the keyboard would be lost. Someone typing elsewhere is left alone.
  const readId = sentenceNow?.id
  useEffect(() => {
    if (readId && document.activeElement === document.body) sentence.current?.focus({ preventScroll: true })
  }, [readId])

  const copy = () =>
    void device.copy(all).then(() => {
      act.copied?.()
      setIsCopied(true)
      setHasCopied(true)
      setTimeout(() => setIsCopied(false), copiedFor)
    })

  const copyName = isCopied ? words.page.copied : words.page.copy
  // An example was never theirs to send.
  const sends = send !== undefined && sentenceNow?.view.by !== 'sample'
  const takeCopy = sends && <TextButton onClick={copy}>{copyName}</TextButton>

  return (
    <section aria-labelledby={title} className="flex min-h-80 flex-col rounded-panel bg-white p-6 shadow-float sm:p-8 lg:min-h-0">
      <h1 id={title} className="sr-only">
        {words.title}
      </h1>
      {children ?? (
        <>
          {about?.strip}
          {trouble}
          {(beat === undefined || !isEmpty) && !task?.isSending && (
            <textarea
              aria-label={words.page.title}
              lang={isEmpty ? undefined : 'en'}
              value={text}
              placeholder={about?.empty ?? words.page.empty}
              onChange={(event) => onText(event.target.value)}
              onFocus={() => {
                typedOver.current = text
                setCorrected(undefined)
              }}
              onBlur={() => setCorrected(noticeFix(typedOver.current, text))}
              className={`-mx-3 field-sizing-content resize-none rounded-card p-3 outline-offset-0 placeholder:text-ink-quiet placeholder:opacity-100 focus-visible:outline-2 ${trouble ? 'mt-6 min-h-24 bg-blush text-reading' : beat === undefined ? `-mt-3 ${about ? 'min-h-20' : 'min-h-24 lg:min-h-32'} grow font-medium ${text.length > LONG ? 'text-card' : isEmpty ? (about ? 'text-card' : 'text-title max-sm:text-card') : 'text-title'}` : '-mt-3 mb-3 max-h-[40%] shrink-0 text-reading text-ink-quiet'}`}
            />
          )}
          {later && <Later second={later.second} words={words.sentence} onUse={later.use} onKeep={later.keep} />}
          {beat && (
            <div>
              {sentenceNow && <NotDone view={sentenceNow.view} language={language} act={act} />}
              <Writing beat={beat} sights={sights}>
                {sentenceNow && (
                  <div ref={sentence} tabIndex={-1} className="outline-none">
                    {task?.plan ? (
                      <TaskCard key={sentenceNow.id} id={sentenceNow.id} task={task} language={language} act={act} instead={insteadOf(sentenceNow.view.by, language)} onClear={onClear} clear={words.page.clear} checked={notes} />
                    ) : (
                      <SentenceText key={sentenceNow.id} view={sentenceNow.view} words={words} isEditing={isEditing} onDone={() => setEditing(undefined)} act={act} />
                    )}
                  </div>
                )}
              </Writing>
              {says && <output className="mt-5 block text-body text-balance text-ink-quiet">{says}</output>}
              {task && !task.plan && <Working doing={sentenceNow?.view.doing} language={language} className="mt-5" />}
              {isWords && notes}
            </div>
          )}
          {did && beat === undefined && (
            <p className="words-and-links text-body">
              <output>{did.says}</output>
              {did.undo && <TextButton onClick={did.undo}>{words.undo}</TextButton>}
              {did.write && <TextButton onClick={did.write.now}>{mineWords(language).did.write(did.write.text)}</TextButton>}
            </p>
          )}
          {beat === undefined && !isEmpty && <Teach correction={corrected} words={mineWords(language)} onTeach={act.teach} />}
          {beat === undefined && isEmpty && about?.replies}
          {beat === undefined && isEmpty && !about && addAbout && (
            <button type="button" onClick={addAbout.open} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card bg-reader-pale px-4 text-left text-body font-semibold transition-colors duration-touch hover:bg-reader">
              <MessageSquareText aria-hidden className="size-5 shrink-0" /> {addAbout.name}
            </button>
          )}
          {beat === undefined && isEmpty && !trouble && samples[0] && (isFirst ? <TextButton onClick={() => onSample(FIRST_ANSWER)} onPointerEnter={onNear} onFocus={onNear} disabled={!isFree} className="mt-3 -ml-2 self-start">{words.samples.watch}</TextButton> : <Samples samples={samples} name={about ? words.samples.watch : words.samples.title} onPick={onSample} onNear={onNear} disabled={!isFree} />)}
          {all && isWords && !isLooking && (beat === undefined || sentenceNow) && !isChoosing && !isWaitingForThem && (
            <>
              {/* On a phone the key stays over the bar, however long the words are. */}
              <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-3 max-lg:fades-above max-lg:sticky max-lg:bottom-[var(--bar,0px)] max-lg:mt-3 max-lg:bg-white max-lg:pt-3 max-lg:pb-1.5 sm:gap-x-4">
                {sends ? (
                  <Button look={isUnfinished ? 'quiet' : 'primary'} onClick={() => send.go(all)} aria-label={send.app && send.with} className="mr-1 px-5 sm:min-w-32 sm:px-6">
                    {send.app && <AppLogo {...send.app} className="-ml-2 size-7 rounded-lg" />} {send.name}
                  </Button>
                ) : (
                  <Button look={isUnfinished ? 'quiet' : 'primary'} onClick={copy} className="mr-1 px-5 sm:min-w-32 sm:px-6">
                    {copyName}
                  </Button>
                )}
                <output className="sr-only">{isCopied && words.page.copied}</output>
                {sentenceNow ? (
                  <TextButton onClick={() => setEditing(isEditing ? undefined : sentenceNow.id)} className="-ml-2">
                    {isEditing ? words.sentence.done : words.sentence.edit}
                  </TextButton>
                ) : (
                  <TextButton onClick={onDoIt} className="-ml-2">
                    {words.doIt}
                  </TextButton>
                )}
                <MoreKey name={words.page.more} isOpen={isMore} opens={more} onPress={() => setIsMore(!isMore)} className="-ml-2" />
              </div>
              {hasCopied && offer && !sends && <p className="words-and-links mt-2 text-body text-ink-quiet">{offer}</p>}
              {hasChoices ? (
                <SentenceChoices key={`choices-${sentenceNow.id}`} id={more} isOpen={isMore} view={sentenceNow.view} isEditing={isEditing} language={language} words={words} act={act} first={<>{takeCopy}{rewrite}</>} last={<>{email}{sentenceNow.view.notDone ? null : <TextButton onClick={onDoIt}>{words.doIt}</TextButton>}{clear}</>} />
              ) : (
                isMore && <MoreBox id={more}>{takeCopy}{rewrite}{email}{clear}</MoreBox>
              )}
            </>
          )}
          {isLooking && !isWaitingForThem && !isChoosing && (
            <TextButton onClick={act.writeInstead} className="mt-3 -ml-2 self-start">
              {words.cancel}
            </TextButton>
          )}
        </>
      )}
    </section>
  )
}

const Email = ({ text, name }: { text: string; name: string }) => (
  <a href={`mailto:?body=${encodeURIComponent(text)}`} className={textButtonLook}>
    {name}
  </a>
)

type SamplesProps = { samples: readonly Sample[]; name: string; onPick: (id: SampleId) => void; onNear: () => void; disabled: boolean }

/** For anyone who doesn't sign: one press, no camera, and nothing to agree to. Folded, because it isn't what most people came for. */
const Samples = ({ name, ...rest }: SamplesProps) => (
  <details className="group mt-3">
    <summary className={`${textButtonLook} -ml-2 list-none [&::-webkit-details-marker]:hidden`}>
      {name} <ChevronDown aria-hidden className="size-4.5 transition-[rotate] duration-touch group-open:rotate-180 motion-reduce:transition-none" />
    </summary>
    <SampleRows {...rest} />
  </details>
)

const SampleRows = ({ samples: list, onPick, onNear, disabled }: Omit<SamplesProps, 'name'>) => (
    <ul className="mt-3 grid gap-2">
      {list.map(({ id, asked }) => (
        <li key={id}>
          <button
            type="button"
            lang="en"
            disabled={disabled}
            onPointerEnter={onNear}
            onFocus={onNear}
            onClick={() => onPick(id)}
            className="min-h-12 w-full cursor-pointer rounded-card bg-blush px-4 py-2.5 text-left text-body font-medium transition-colors duration-touch hover:bg-studio disabled:cursor-default"
          >
            {asked}
          </button>
        </li>
      ))}
    </ul>
)
