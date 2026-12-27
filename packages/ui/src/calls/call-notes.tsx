'use client'

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { CallNow } from '@app/core/calls/desk'
import { type Said, asText, inBlocks } from '@app/core/calls/said'
import { planFor } from '@app/core/doing/api'
import type { Plan } from '@app/core/doing/contract'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import { watchingWords } from '@app/core/i18n/watching'
import { TextButton } from '../components/button'
import { type TaskAct, TaskCard } from '../doing/task-card'
import { useDevice } from '../frame/device'
import { CallRemembers } from './call-remembers'
import { CallTroubleNote } from './call-start'
import { Facts, Gap, Yours } from './captions'
import { KeepWords } from './watch-keys'

const COPIED_FOR_MS = 2_000
const clock = (ms: number) => {
  const all = Math.floor(ms / 1_000)
  return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`
}

type NotesProps = {
  now: Pick<CallNow, 'id' | 'startedAt' | 'seconds' | 'said' | 'notes' | 'writing' | 'trouble' | 'isKept' | 'from' | 'isWatching'>
  language: Language
  words: CallWords
  onWriteAgain: () => void
  onRemove?: () => void
  /** The words of a video are kept only when they say so. */
  onKeep?: () => void
}

/** What's left of a call: what it was about, what they asked of you, and every word to check it against. */
export function CallNotes({ now: { id, startedAt, seconds, said, notes, writing, trouble, isKept, from, isWatching }, language, words, onWriteAgain, onRemove, onKeep }: NotesProps) {
  const { notes: says } = words
  const { copy, saveFile } = useDevice()
  const [isCopied, setIsCopied] = useState(false)
  const when = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(startedAt)
  const title = notes?.title ?? (writing === 'short' ? says.short : says.ended)

  const whole = () => {
    const asked = notes?.asked.length ? `${says.asked}\n${notes.asked.map((one) => `- ${one}`).join('\n')}` : ''
    return [title, when, notes?.about, asked, asText(said, { them: says.them, you: says.you, gap: says.missing })].filter(Boolean).join('\n\n')
  }
  const copyAll = async () => {
    await copy(whole())
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
  }
  const save = () => saveFile(new File([whole()], `${says.fileName} ${new Date(startedAt).toISOString().slice(0, 10)}.txt`, { type: 'text/plain;charset=utf-8' }))

  return (
    <>
      {trouble && <CallTroubleNote trouble={trouble} language={language} words={words} />}
      <p className="text-body text-ink-quiet">
        {when} · {says.minutes(seconds)}
      </p>
      <h1 lang={notes ? undefined : language} className="mt-1 text-title font-semibold text-balance">
        {title}
      </h1>
      {writing === 'waiting' && <output className="mt-3 block animate-pulse text-reading text-ink-quiet motion-reduce:animate-none">{says.writing}</output>}
      {writing === 'failed' && (
        <p className="words-and-links mt-3 text-reading">
          {says.failed}
          <TextButton onClick={onWriteAgain}>{says.again}</TextButton>
        </p>
      )}
      {notes && (
        <>
          {/* What needs them comes first. */}
          {notes.asked.length > 0 && (
            <section aria-label={says.asked} className="mt-5">
              <h2 className="text-reading font-semibold">{says.asked}</h2>
              <ul className="mt-2 grid gap-2">
                {notes.asked.map((one, i) => (
                  <Asked key={one} id={`${id}-${i}`} text={one} language={language} words={words} />
                ))}
              </ul>
            </section>
          )}
          <p className="mt-5 text-reading text-pretty">
            <Facts text={notes.about} />
          </p>
          <p className="mt-3 text-small text-ink-quiet">{says.byAi}</p>
        </>
      )}
      {isWatching && (
        <div className="-mx-2 mt-3 flex flex-wrap items-center gap-x-3">
          {onKeep && !isKept && <KeepWords now={{ isKept, said }} words={watchingWords(language)} onKeep={onKeep} />}
          {!notes && !writing && <TextButton onClick={onWriteAgain}>{watchingWords(language).sum}</TextButton>}
        </div>
      )}
      {isKept && !isWatching && <CallRemembers id={id} language={language} words={words} />}
      <Every said={said} words={words} isOpen={writing === 'short' || (isWatching === true && !notes)} />
      <p className="mt-6 text-small text-ink-quiet">{isKept ? says.where : from !== 'example' && says.notKept}</p>
      <div className="-mx-2 flex flex-wrap gap-x-3">
        <TextButton onClick={() => void copyAll()}>
          <span aria-live="polite">{isCopied ? says.copied : says.copy}</span>
        </TextButton>
        <TextButton onClick={() => void save()}>{says.save}</TextButton>
        {isKept && onRemove && <TextButton onClick={onRemove}>{says.remove}</TextButton>}
      </div>
    </>
  )
}

const nothing = () => {}
/** Something they asked of you, one press away from being a reminder you won't forget. */
function Asked({ id, text, language, words }: { id: string; text: string; language: Language; words: CallWords }) {
  const { notes } = words
  const { base } = useDevice()
  const [plan, setPlan] = useState<Plan | 'waiting' | 'failed'>()
  const [did, setDid] = useState(false)
  const remind = async () => {
    setPlan('waiting')
    const next = await planFor({ text: `Remind me: ${text}`, base }).catch(() => 'failed' as const)
    setPlan(next === 'failed' || next.kind === 'none' ? 'failed' : next)
  }
  const act: TaskAct = {
    changePlan: setPlan,
    done: () => setDid(true),
    writeInstead: nothing,
    lookAgain: nothing,
    lookOnTheWeb: nothing,
    askAgain: nothing,
    signIt: nothing,
  }
  return (
    <li className="rounded-card bg-reader-pale px-4 py-3">
      {typeof plan === 'object' && plan.kind !== 'none' ? (
        <TaskCard id={id} task={{ plan, isUsed: true, isDone: did }} language={language} act={act} isOnlyTask onClear={() => setPlan(undefined)} clear={did ? notes.closed : words.cancel} checked={null} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <p className="min-w-0 grow basis-48 py-1.5 text-body font-medium text-pretty">
            <Facts text={text} />
          </p>
          <TextButton onClick={() => void remind()} disabled={plan === 'waiting'} className={plan === 'waiting' ? 'animate-pulse motion-reduce:animate-none' : ''}>
            {notes.remind}
          </TextButton>
          {plan === 'failed' && (
            <p role="alert" className="basis-full text-small text-ink-quiet">
              {notes.notReminder}
            </p>
          )}
        </div>
      )}
    </li>
  )
}

/** Folded under the notes, because the notes are what most people came back for. */
const Every = ({ said, words, isOpen }: { said: readonly Said[]; words: CallWords; isOpen: boolean }) => (
  <details open={isOpen} className="group mt-7 border-t border-line pt-3">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-reading font-semibold">
      {words.notes.every}
      <ChevronDown aria-hidden className="size-5 transition-transform duration-200 group-open:rotate-180" />
    </summary>
    <div lang="en" className="mt-2 grid gap-4 text-body text-pretty [overflow-wrap:anywhere]">
      {inBlocks(said).map((block) => (
        <div key={block.id} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-2">
          <time className="text-small text-ink-quiet tabular-nums">{clock(block.at)}</time>
          {block.by === 'gap' ? (
            <Gap>{words.gap(block.to === undefined ? undefined : Math.max(1, Math.round((block.to - block.at) / 1_000)))}</Gap>
          ) : block.by === 'you' ? (
            <Yours how={words.yours.how[block.line.how === 'said' ? 'said' : 'copied']} text={block.line.text} />
          ) : (
            <p>
              <Facts text={block.lines.map(({ text }) => text).join(' ')} />
            </p>
          )}
        </div>
      ))}
    </div>
  </details>
)
