'use client'

import { ChevronDown, MessageSquareText } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import type { SampleId } from '@app/core/constants/samples'
import type { Language } from '@app/core/i18n'
import { doingWords } from '@app/core/i18n/doing'
import { mineWords } from '@app/core/i18n/mine'
import { rewritingWords } from '@app/core/i18n/rewriting'
import type { SigningWords } from '@app/core/i18n/signing'
import { joinText } from '@app/core/mine/commands'
import type { Correction } from '@app/core/mine/words'
import type { Sights } from '@app/core/signing/sights'
import { Button, TextButton, textButtonLook } from '../components/button'
import { TaskCard } from '../doing/task-card'
import { noticeFix } from '../hooks/use-mine'
import { useDevice } from '../frame/device'
import { Later, type SentenceAct, SentenceText } from './sentence'
import { NotDone, SentenceChoices, SentenceNotes, Teach } from './sentence-notes'
import type { SentenceView, StageView } from './view'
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
  /** Changes all of it, with what it was still in sight. */
  onRewrite: (all: string) => void
  did?: Did
  /** What they're answering, with answers to press while they haven't said anything yet. */
  about?: { strip: ReactNode; replies?: ReactNode; empty: string }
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
export function Paper({ view, text, onText, read, act, later, language, words, sights, onSample, onNear, onClear, onRewrite, did, about, addAbout, samples, trouble, children }: PaperProps) {
  const title = useId()
  const device = useDevice()
  const [editing, setEditing] = useState<string>()
  const [isCopied, setIsCopied] = useState(false)
  const [corrected, setCorrected] = useState<Correction>()
  const typedOver = useRef(text)
  const sentence = useRef<HTMLDivElement>(null)
  const sentenceNow = view.phase === 'rest' ? read : undefined
  const isEditing = editing !== undefined && editing === sentenceNow?.id
  const beat = beatOf(view, sentenceNow !== undefined)
  const says = saysWhileReading(view, words)
  const isEmpty = !text.trim()
  const isAsking = sentenceNow?.view.asks !== undefined
  const isChoosing = Boolean(sentenceNow?.view.readings && !sentenceNow.view.isEdited)
  const all = joinText(text, sentenceNow?.view.out ?? '')
  const doing = doingWords(language)
  // While the two readings differ, that comes first, unless the task was already done or changed.
  const task = isChoosing && !sentenceNow?.view.task?.isUsed ? undefined : sentenceNow?.view.task
  const isWords = !task?.plan
  const notes = sentenceNow && <SentenceNotes key={sentenceNow.id} view={sentenceNow.view} isEditing={isEditing} language={language} words={words} act={act} />
  const isFree = view.phase === 'rest' || view.phase === 'cancelled'
  const hasChoices = sentenceNow !== undefined && isWords && !task && !isChoosing && !isAsking
  const clear = (
    <TextButton onClick={onClear} className="ml-auto">
      {words.page.clear}
    </TextButton>
  )

  // The key that was pressed is gone by now, so the keyboard would be lost. Someone typing elsewhere is left alone.
  const readId = sentenceNow?.id
  useEffect(() => {
    if (readId && document.activeElement === document.body) sentence.current?.focus({ preventScroll: true })
  }, [readId])

  const copy = () =>
    void device.copy(all).then(() => {
      act.copied?.()
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), copiedFor)
    })

  return (
    <section aria-labelledby={title} className="flex min-h-80 flex-col rounded-panel bg-white p-6 shadow-float sm:p-8 lg:min-h-0">
      <h1 id={title} className="sr-only">
        {words.title}
      </h1>
      {children ?? (
        <>
          {about?.strip}
          {trouble}
          {(beat === undefined || !isEmpty) && (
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
              {sentenceNow && <NotDone view={sentenceNow.view} language={language} />}
              <Writing beat={beat} sights={sights}>
                {sentenceNow && (
                  <div ref={sentence} tabIndex={-1} className="outline-none">
                    {task?.plan ? (
                      <TaskCard key={sentenceNow.id} id={sentenceNow.id} task={task} language={language} act={act} onClear={onClear} clear={words.page.clear} checked={notes} />
                    ) : (
                      <SentenceText key={sentenceNow.id} view={sentenceNow.view} words={words} isEditing={isEditing} onDone={() => setEditing(undefined)} act={act} />
                    )}
                  </div>
                )}
              </Writing>
              {says && <output className="mt-5 block text-body text-balance text-ink-quiet">{says}</output>}
              {task && !task.plan && <output className="mt-5 block animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{doing.working}</output>}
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
          {beat === undefined && isEmpty && !trouble && samples.length > 0 && <Samples samples={samples} words={words} onPick={onSample} onNear={onNear} disabled={!isFree} isFolded={about !== undefined} />}
          {all && isWords && (beat === undefined || sentenceNow) && !isChoosing && !isAsking && (
            <>
              {/* On a phone Copy stays over the bar, however long the words are. */}
              <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-3 max-lg:fades-above max-lg:sticky max-lg:bottom-[var(--bar,0px)] max-lg:mt-3 max-lg:bg-white max-lg:pt-3 max-lg:pb-1.5 sm:gap-x-4">
                <Button look="primary" onClick={copy} className="mr-1 px-5 sm:min-w-32 sm:px-6">
                  {isCopied ? words.page.copied : words.page.copy}
                </Button>
                <output className="sr-only">{isCopied && words.page.copied}</output>
                {sentenceNow && <TextButton onClick={() => setEditing(isEditing ? undefined : sentenceNow.id)} className="-ml-2">{isEditing ? words.sentence.done : words.sentence.edit}</TextButton>}
                <TextButton onClick={() => onRewrite(all)} className="-ml-2">
                  {rewritingWords(language).open}
                </TextButton>
                <Email text={all} name={words.page.email} className="max-sm:hidden" />
                {!hasChoices && clear}
              </div>
              <Email text={all} name={words.page.email} className="self-start sm:hidden" />
            </>
          )}
          {hasChoices && <SentenceChoices key={`choices-${sentenceNow.id}`} view={sentenceNow.view} isEditing={isEditing} language={language} words={words} act={act} last={clear} />}
        </>
      )}
    </section>
  )
}

const Email = ({ text, name, className }: { text: string; name: string; className: string }) => (
  <a href={`mailto:?body=${encodeURIComponent(text)}`} className={`-ml-2 inline-flex min-h-11 items-center px-2 text-body font-semibold underline decoration-1 underline-offset-4 hover:text-accent ${className}`}>
    {name}
  </a>
)

type SamplesProps = { samples: readonly Sample[]; words: SigningWords; onPick: (id: SampleId) => void; onNear: () => void; disabled: boolean; /** There are answers to press already, and these do something else. */ isFolded: boolean }

/** Something to sign, for whoever faces an empty camera. For anyone who doesn't sign: one press, no camera, and nothing to agree to. */
const Samples = ({ isFolded, ...rest }: SamplesProps) =>
  isFolded ? (
    <details className="group mt-3">
      <summary className={`${textButtonLook} -ml-2 list-none [&::-webkit-details-marker]:hidden`}>
        {rest.words.samples.watch} <ChevronDown aria-hidden className="size-4.5 transition-[rotate] duration-touch group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <SampleRows {...rest} />
    </details>
  ) : (
  <section aria-labelledby="samples" className="mt-6 max-sm:mt-5">
    <h2 id="samples" className="text-reading font-semibold">
      {rest.words.samples.title}
    </h2>
    <p className="text-body text-pretty text-ink-quiet">{rest.words.samples.body}</p>
    <SampleRows {...rest} />
  </section>
  )

const SampleRows = ({ samples: list, onPick, onNear, disabled }: Omit<SamplesProps, 'isFolded'>) => (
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
