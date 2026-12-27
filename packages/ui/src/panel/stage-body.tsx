'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { doingWords } from '@app/core/i18n/doing'
import type { MacWords } from '@app/core/i18n/mac'
import { sendingWords } from '@app/core/i18n/sending'
import type { SigningWords } from '@app/core/i18n/signing'
import type { Target } from '@app/core/mac/contract'
import type { Sights } from '@app/core/signing/sights'
import { Button, TextButton } from '../components/button'
import { TaskCard } from '../doing/task-card'
import type { Act } from '../signing/controls'
import { canTryAgain, TroubleNote } from '../signing/notices'
import { type SentenceAct, SentenceText } from '../signing/sentence'
import { NotDone, SentenceChoices, SentenceNotes } from '../signing/sentence-notes'
import type { SentenceView, Shot, StageView } from '../signing/view'
import { type Beat, Writing } from '../signing/writing'
import { You } from '../signing/you'

/** Why the words stayed here when they pressed the key. */
export type Nudge = 'pick' | 'act' | 'password' | 'moved' | 'elsewhere' | 'answer'

export type StageBodyProps = {
  view: StageView
  read?: { id: string; view: SentenceView; shot?: Shot }
  sights: Sights
  words: SigningWords
  mac: MacWords
  language: Language
  target?: Target
  /** The two keys, as they're printed on the keyboard. */
  signCaps: string
  actCaps: string
  nudge?: Nudge
  isCopied?: boolean
  act: Act
  review: SentenceAct
  onPut: () => void
  /** What they signed, as a film to send. */
  onSend: () => void
  onCopy: () => void
  onClose: () => void
  onTyping: () => void
  /** They pressed the key that asks and does, so it isn't words for anyone. */
  isAsking?: boolean
  /** Her, over your clip, signing your words back to you. */
  teller?: ReactNode | false
}

export const Cap = ({ children }: { children: ReactNode }) => <kbd className="rounded-md border border-current/40 px-2 py-0.5 font-sans text-small font-medium">{children}</kbd>
const KEY = 'min-h-11 px-5'

export function TargetIcon({ target }: { target?: Target }) {
  return target?.icon ? <img src={`data:image/png;base64,${target.icon}`} alt="" /> : null
}

const beatOf = ({ phase }: StageView, isRead: boolean): Beat =>
  phase === 'signing' ? 'signing' : phase === 'reading' || phase === 'recording' ? 'reading' : isRead ? 'writing' : 'idle'

/** You, signing. Then your clip beside what it says, and one key that puts it where you were writing. */
export function StageBody(props: StageBodyProps) {
  const { view, read, sights, words, mac, act, teller, isAsking } = props
  const { phase, trouble } = view
  const isChecking = phase === 'rest' && read !== undefined
  const at = isChecking ? 'check' : trouble && !view.shot ? 'words' : 'sign'
  const why: Partial<Record<string, string>> = words.why
  const says = phase === 'reading' ? words.reading : phase === 'recording' ? `${(view.why && view.why !== 'unknown' && why[view.why]) || ''} ${words.recording}`.trim() : undefined

  return (
    <div className="cam-stage" data-at={at} data-tells={Boolean(teller)}>
      <div className="cam-stage-picture">
        <You view={view} read={read} words={words} size="fill" />
        {teller && <div className="absolute inset-0 animate-arrive">{teller}</div>}
      </div>
      {isChecking ? (
        <Check {...props} read={read} />
      ) : (
        <div className="cam-stage-sheet">
          {phase === 'failed' && trouble ? (
            <>
              <TroubleNote trouble={trouble} canRetry={view.canRetry} language={props.language} words={words} onRetry={act.retry} onTakeOver={act.signHere} />
              {!canTryAgain(trouble, view.canRetry) && (
                <Button look="primary" onClick={act.sign} className={`${KEY} mt-4`}>
                  {words.sign} <Cap>{words.key}</Cap>
                </Button>
              )}
            </>
          ) : phase === 'cancelled' ? (
            <div className="grid justify-items-start gap-3">
              {!teller && <output className="text-body">{words.cancelled}</output>}
              <div className="flex items-center gap-2">
                <Button look="primary" onClick={act.sign} className={KEY}>
                  {words.sign} <Cap>{words.key}</Cap>
                </Button>
                {view.canRetry && <TextButton onClick={act.undo}>{words.undo}</TextButton>}
              </div>
            </div>
          ) : (
            <>
              <Writing beat={beatOf(view, false)} sights={sights} />
              {isAsking && <p className="mt-3 text-body text-ink-quiet">{mac.panel.ask}</p>}
              <div className="mt-3 flex min-h-11 items-center gap-2">
                {says && <output className="text-body text-ink-quiet">{says}</output>}
                {phase === 'signing' && (
                  <Button look="primary" onClick={act.stop} className={KEY}>
                    {words.stop} <Cap>{words.key}</Cap>
                  </Button>
                )}
                <TextButton onClick={act.cancel} className="ml-auto">
                  {words.cancel}
                </TextButton>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** What it says, how sure it is, and where it goes. */
function Check({ read, sights, words, mac, language, target, signCaps, actCaps, nudge, isCopied, act, review, onPut, onSend, onCopy, onClose, onTyping }: StageBodyProps & { read: NonNullable<StageBodyProps['read']> }) {
  const [editing, setEditing] = useState<string>()
  const text = useRef<HTMLDivElement>(null)
  const { view, id } = read
  const { panel } = mac
  const doing = doingWords(language)
  const isEditing = editing === id
  const isChoosing = view.readings !== undefined && !view.isEdited
  const task = isChoosing && !view.task?.isUsed ? undefined : view.task
  const notes = <SentenceNotes key={id} view={view} isEditing={isEditing} language={language} words={words} act={review} />
  const says: Record<Nudge, string> = {
    pick: panel.pickFirst,
    act: `${panel.actInstead} ${actCaps.replaceAll(' ', '\u00a0')}.`,
    password: panel.password,
    moved: panel.moved(target?.name ?? ''),
    elsewhere: panel.elsewhere,
    answer: panel.answerFirst,
  }

  // It landed by itself, so someone using a screen reader has to be told where.
  useEffect(() => {
    if (id) text.current?.focus({ preventScroll: true })
  }, [id])

  return (
    <>
      <div className="cam-stage-under -ml-2 grid">
        <TextButton onClick={act.signAgain}>{words.signAgain}</TextButton>
        {!task && <TextButton onClick={onSend}>{sendingWords(language).send}</TextButton>}
      </div>
      <div className="cam-stage-sheet flex max-h-[34rem] flex-col">
        <div className="min-h-0 grow overflow-y-auto pt-0.5 [scrollbar-width:thin]">
          <NotDone view={view} language={language} />
          <Writing beat="writing" sights={sights}>
            <div ref={text} tabIndex={-1} className="outline-none">
              {task?.plan ? (
                <TaskCard key={id} id={id} task={task} language={language} act={review} onClear={onClose} clear={words.close} checked={notes} />
              ) : (
                <SentenceText
                  key={id}
                  view={view}
                  words={words}
                  isEditing={isEditing}
                  onDone={() => setEditing(undefined)}
                  act={review}
                />
              )}
            </div>
          </Writing>
          {task && !task.plan && <output className="mt-4 block animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{doing.working}</output>}
          {!task?.plan && notes}
          {!task && !isChoosing && !view.asks && <SentenceChoices key={`choices-${id}`} hasLevels view={view} isEditing={isEditing} language={language} words={words} act={review} />}
        </div>
        {nudge && (
          <p role="alert" key={nudge} className="mt-3 animate-arrive rounded-card bg-blush px-4 py-2.5 text-body font-medium">
            {says[nudge]}
          </p>
        )}
        {!isChoosing && !view.asks && !task?.plan && (
          <div className="mt-4 flex flex-wrap items-center gap-2 pb-1">
            <Button look="primary" onClick={onPut} disabled={view.written?.step === 'waiting'} className={KEY}>
              {target?.icon && <img src={`data:image/png;base64,${target.icon}`} alt="" className="-ml-1.5 size-6" />}
              {!target ? panel.copy : target.isOurs ? panel.putHere : panel.put(target.name)} <Cap>{signCaps}</Cap>
            </Button>
            {target && <TextButton onClick={onCopy}>{isCopied ? words.page.copied : panel.copy}</TextButton>}
            <TextButton
              onClick={() => {
                if (!isEditing) onTyping()
                setEditing(isEditing ? undefined : id)
              }}
            >
              {isEditing ? words.sentence.done : words.sentence.edit}
            </TextButton>
          </div>
        )}
      </div>
    </>
  )
}
