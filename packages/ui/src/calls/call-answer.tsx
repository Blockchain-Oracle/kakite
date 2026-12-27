'use client'

import { type KeyboardEvent, type ReactNode, useState } from 'react'
import { VOICES, type Voice } from '@app/core/constants/calls'
import type { CallWords } from '@app/core/i18n/calls'
import type { Language } from '@app/core/i18n'
import type { SigningWords } from '@app/core/i18n/signing'
import type { Sights } from '@app/core/signing/sights'
import { Button, TextButton } from '../components/button'
import { PickOne } from '../components/pick-one'
import type { Act } from '../signing/controls'
import { canTryAgain, TroubleNote } from '../signing/notices'
import { Later, type SentenceAct, SentenceText } from '../signing/sentence'
import type { SentenceView, StageView } from '../signing/view'
import { Writing } from '../signing/writing'

export type Send = 'say' | 'copy'
/** What became of the last answer. */
export type Sent = { how: 'copied' } | { how: 'put'; into: string } | { how: 'not-said'; text: string }

export type AnswerProps = {
  view: StageView
  read?: { id: string; view: SentenceView }
  /** They're typing it instead. */
  typed?: string
  onTyped: (text?: string) => void
  sights: Sights
  /** The key that leads: in a call that's on this computer the chat is sure, and in a room it's the voice. */
  leads: Send
  /** Where it can go straight into the chat, the key says so. */
  chatName?: string
  onSend: (how: Send, text: string) => void
  /** Being said aloud now. */
  saying?: string
  onHush: () => void
  sent?: Sent
  /** The last one, whose second reading came back different after it was sent. */
  later?: { second: string; use: () => void; keep: () => void }
  voice: Voice
  onVoice: (voice: Voice) => void
  /** Where the voice comes out, if there's more than one place. */
  speakers: readonly { id: string; name: string }[]
  speaker: string
  onSpeaker: (id: string) => void
  /** One of their answers was said aloud, so they've heard the voice. */
  hasSpoken: boolean
  onDrop: () => void
  act: Act
  review: SentenceAct
  language: Language
  words: CallWords
  signing: SigningWords
}

const KEY = 'min-h-12 px-5'
const focusNow = (box: HTMLTextAreaElement | null) => box?.focus({ preventScroll: true })

/** Is there anything here to show? The sheet keeps the room for what they say otherwise. */
export const hasAnswer = ({ view, read, typed, saying, sent, later }: Pick<AnswerProps, 'view' | 'read' | 'typed' | 'saying' | 'sent' | 'later'>) =>
  view.phase !== 'rest' || read !== undefined || typed !== undefined || saying !== undefined || sent !== undefined || later !== undefined

/** They're in the middle of one, so nothing else is offered. A note about the last one is no reason to wait. */
export const isAtIt = ({ view, read, typed, saying, sent }: Pick<AnswerProps, 'view' | 'read' | 'typed' | 'saying' | 'sent'>) =>
  view.phase !== 'rest' || read !== undefined || typed !== undefined || saying !== undefined || sent?.how === 'not-said'

/** Your answer, under what they're saying: signed or typed, looked at, then said or copied. */
export function CallAnswer(props: AnswerProps) {
  const { view, read, typed, onTyped, sights, onSend, saying, onHush, sent, later, onDrop, act, review, language, words, signing } = props
  const { yours } = words
  const [editing, setEditing] = useState<string>()
  const { phase } = view

  if (saying !== undefined)
    return (
      <Dock name={yours.title}>
        <p lang="en" className="text-reading font-medium text-pretty whitespace-pre-line">
          {saying}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <output className="text-body text-ink-quiet">{yours.saying}</output>
          <TextButton onClick={onHush}>{yours.hush}</TextButton>
        </div>
      </Dock>
    )

  if (typed !== undefined) {
    const send = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onTyped(undefined)
      if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || !typed.trim()) return
      event.preventDefault()
      onSend(props.leads, typed.trim())
    }
    return (
      <Dock name={yours.title}>
        <textarea
          ref={focusNow}
          lang="en"
          aria-label={yours.title}
          value={typed}
          placeholder={yours.placeholder}
          onChange={(event) => onTyped(event.target.value)}
          onKeyDown={send}
          className="-mx-2 field-sizing-content max-h-40 min-h-11 w-[calc(100%+1rem)] resize-none rounded-field bg-white px-3 py-2 text-reading font-medium outline-offset-0 placeholder:text-ink-quiet placeholder:opacity-100"
        />
        <Keys {...props} text={typed.trim()}>
          <TextButton onClick={() => onTyped(undefined)}>{words.cancel}</TextButton>
        </Keys>
      </Dock>
    )
  }

  if (phase === 'failed' && view.trouble)
    return (
      <Dock name={yours.title}>
        <div className="[--text-lead:var(--text-body)] [--text-title:var(--text-reading)]">
          <TroubleNote trouble={view.trouble} canRetry={view.canRetry} language={language} words={signing} onRetry={act.retry} onTakeOver={act.signHere} />
        </div>
        <div className="-ml-2 flex flex-wrap">
          {!canTryAgain(view.trouble, view.canRetry) && <TextButton onClick={act.sign}>{yours.again}</TextButton>}
          <TextButton onClick={() => onTyped('')}>{yours.type}</TextButton>
          <TextButton onClick={onDrop}>{signing.close}</TextButton>
        </div>
      </Dock>
    )

  if (phase === 'cancelled')
    return (
      <Dock name={yours.title}>
        <span className="words-and-links text-body">
          <output>{signing.cancelled}</output>
          {view.canRetry && <TextButton onClick={act.undo}>{signing.undo}</TextButton>}
        </span>
      </Dock>
    )

  if (phase !== 'rest') {
    const isReading = phase === 'reading' || phase === 'recording'
    return (
      <Dock name={yours.title}>
        <Writing beat={phase === 'signing' ? 'signing' : isReading ? 'reading' : 'idle'} sights={sights} isLow />
        <output className={isReading ? 'text-body text-ink-quiet' : 'sr-only'}>{isReading && yours.reading}</output>
      </Dock>
    )
  }

  if (read) {
    const { readings, checking, tidying, isEdited, text } = read.view
    const isChoosing = readings !== undefined && !isEdited
    const isEditing = editing === read.id
    return (
      <Dock name={yours.title}>
        <div className={`${isChoosing ? 'max-h-[46dvh]' : 'max-h-[32dvh]'} overflow-y-auto pb-1 [--text-card:var(--text-reading)] [--text-title:1.5rem] [scrollbar-width:thin]`}>
          <SentenceText key={read.id} view={read.view} words={signing} isEditing={isEditing} onDone={() => setEditing(undefined)} act={review} />
        </div>
        <output className={isChoosing ? 'sr-only' : 'mt-1.5 block min-h-6 text-body text-ink-quiet'}>
          {tidying === 'waiting' ? signing.sentence.tidying : { waiting: yours.checking, agrees: signing.sentence.agrees, settled: signing.sentence.picked, failed: signing.sentence.notChecked, differs: '' }[checking]}
        </output>
        {!isChoosing && (
          <Keys {...props} text={text}>
            <TextButton onClick={() => setEditing(isEditing ? undefined : read.id)}>{isEditing ? yours.done : yours.edit}</TextButton>
            <TextButton onClick={onDrop}>{yours.drop}</TextButton>
          </Keys>
        )}
      </Dock>
    )
  }

  if (sent?.how === 'not-said')
    return (
      <Dock name={yours.title}>
        <p role="alert" className="text-body font-semibold">
          {yours.notSaid}
        </p>
        <p lang="en" className="mt-1 text-reading font-medium text-pretty whitespace-pre-line">
          {sent.text}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button look="primary" onClick={() => onSend('copy', sent.text)} className={KEY}>
            {yours.copy}
          </Button>
          <TextButton onClick={onDrop}>{yours.drop}</TextButton>
        </div>
      </Dock>
    )
  if (later) return <Later second={later.second} words={signing.sentence} onUse={later.use} onKeep={later.keep} />
  return sent ? <output className="block animate-arrive rounded-card bg-studio px-5 py-3 text-body font-semibold">{sent.how === 'put' ? sent.into : yours.copied}</output> : null
}

const Dock = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="animate-arrive rounded-card bg-studio px-5 py-4">
    {children}
  </section>
)

/** Say it, or copy it. The one that's sure to reach them comes first. */
function Keys({ text, leads, chatName, onSend, hasSpoken, voice, onVoice, speakers, speaker, onSpeaker, words, children }: AnswerProps & { text: string; children: ReactNode }) {
  const { yours } = words
  const [isChoosing, setIsChoosing] = useState(false)
  const key = (how: Send) => (
    <Button key={how} look={how === leads ? 'primary' : 'quiet'} disabled={!text} onClick={() => onSend(how, text)} className={KEY}>
      {how === 'copy' ? (chatName ?? yours.copy) : yours.say}
    </Button>
  )
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-3">
        {leads === 'say' ? [key('say'), key('copy')] : [key('copy'), key('say')]}
        <span className="flex flex-wrap">
          {children}
          {(hasSpoken || speakers.length > 1) && (
            <TextButton aria-expanded={isChoosing} onClick={() => setIsChoosing(!isChoosing)}>
              {yours.voice}
            </TextButton>
          )}
        </span>
      </div>
      {leads === 'copy' && <p className="mt-2.5 text-small text-pretty text-ink-quiet">{yours.filtered}</p>}
      {isChoosing && (
        <div className="mt-3 flex animate-arrive flex-wrap items-center gap-3">
          <PickOne label={yours.voice} options={VOICES.map((id) => ({ id, name: yours.voices[id] }))} value={voice} onPick={onVoice} />
          {speakers.length > 1 && (
            <select value={speaker} aria-label={yours.speaker} onChange={(event) => onSpeaker(event.target.value)} className="min-h-12 max-w-full rounded-full bg-white px-4 text-body font-medium">
              {speakers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </>
  )
}
