'use client'

import { X } from 'lucide-react'
import type { Language } from '@app/core/i18n'
import { doingWords } from '@app/core/i18n/doing'
import { frameWords } from '@app/core/i18n/frame'
import type { MemoryWords } from '@app/core/i18n/memory'
import { waitingWords } from '@app/core/i18n/waiting'
import { readingWords } from '@app/core/i18n/reading'
import type { Line } from '@app/core/memory/contract'
import { letterOf, titleOfPlanned } from '@app/core/waiting/apps'
import { TextButton } from '../components/button'
import type { Asked } from '../hooks/use-ask'
import type { Teller } from '../hooks/use-teller'
import { saysWhy } from '../reading/read-screen'
import { Signing } from '../reading/signing'
import { CornerButton } from '../signing/you'
import { useDevice } from '../frame/device'
import { DoingLine, LookedIn } from '../connected/doing-line'
import { AskFirst, ConnectFirst } from '../signing/ask-first'
import { AppOffer } from '../waiting/app-offer'
import { dayAhead, dayName } from './days'

type AskedCardProps = { asked: Asked; language: Language; words: MemoryWords; teller: Teller; onAgain: () => void; /** What they picked when it had to ask. */ onAnswer: (choice: string) => void; onWeb: () => void; onClose: () => void }

/** The answer, and what it rests on. She can sign it, where the words stand. */
export function AskedCard({ asked, language, words, teller, onAgain, onAnswer, onWeb, onClose }: AskedCardProps) {
  const { question, step, text, from, web, sources, missing, doing: now, looked, asks, connects } = asked
  const reading = readingWords(language)
  const doing = doingWords(language)
  return (
    <section aria-label={question} className="mt-4 animate-arrive rounded-panel bg-reader-pale p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <p className="pt-2 text-body text-pretty text-ink-quiet">{question}</p>
        <button type="button" onClick={onClose} aria-label={words.close} title={words.close} className="-mt-1 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-touch hover:bg-reader">
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <div className={teller.isOn ? 'mt-2 grid gap-5 sm:grid-cols-[14rem_minmax(0,1fr)]' : 'mt-1'}>
        {teller.isOn && (
          <Signing film={teller.view.film} take={teller.view.take} isPlaying={teller.view.phase === 'signing'} label={reading.signer} says={saysWhy(teller.view, language, reading)} onEnded={teller.ended} className="h-64 w-full rounded-card">
            <CornerButton onClick={teller.stop} name={reading.stop}>
              <X aria-hidden className="size-5" />
            </CornerButton>
          </Signing>
        )}
        <div className="min-w-0">
          <div aria-live="polite" aria-busy={step === 'waiting'}>
            {step === 'waiting' && !text && (now && !web ? <p className="text-reading text-ink-quiet"><DoingLine doing={now} language={language} /></p> : <p className="animate-pulse text-reading text-ink-quiet motion-reduce:animate-none">{web ? doing.finding : words.thinking}</p>)}
            {step === 'told' && (
              <p lang="en" className="text-title font-semibold text-pretty whitespace-pre-line">
                {text}
              </p>
            )}
            {step === 'unknown' && missing?.why !== 'failed' && <p className="text-card font-semibold text-pretty">{missing ? waitingWords(language).apps[missing.app].off : words.unknown}</p>}
            {step === 'failed' && <p className="text-reading text-pretty">{web ? doing.notFound : words.failed}</p>}
          </div>
          {step === 'unknown' && missing && <AppOffer key={missing.app} missing={missing} language={language} onReady={onAgain} className="mt-1" />}
          {step === 'asks' && asks && <AskFirst asks={asks} onAnswer={onAnswer} />}
          {step === 'connect' && connects && <ConnectFirst app={connects} language={language} onReady={onAgain} />}
          {step === 'told' && looked && <LookedIn apps={looked} language={language} />}
          {from.length > 0 && <Rests lines={from} language={language} words={words} />}
          {web === 'done' && sources.length > 0 && (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3 text-body text-ink-quiet">
              {doing.sources}
              {sources.map(
                ({ title, url }) =>
                  url && (
                    <a key={url} href={url} target="_blank" rel="noreferrer" lang="en" title={title} className="inline-flex min-h-8 items-center text-ink underline underline-offset-4 hover:text-accent">
                      {new URL(url).host.replace(/^www\./, '')}
                    </a>
                  ),
              )}
            </p>
          )}
          {step !== 'waiting' && (
            <div className="mt-3 -ml-2 flex flex-wrap gap-x-3">
              {step === 'told' && web !== 'waiting' && !teller.isOn && <TextButton onClick={() => teller.tell(text)}>{words.toMe}</TextButton>}
              {step === 'unknown' && <TextButton onClick={onWeb}>{words.web}</TextButton>}
              {step === 'failed' && <TextButton onClick={onAgain}>{words.again}</TextButton>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** The lines an answer comes from, with their day, so it can be believed or not. */
export const Rests = ({ lines, language, words }: { lines: readonly Line[]; language: Language; words: MemoryWords }) => {
  const { kept: days } = frameWords(language)
  const { apps } = useDevice()
  const waiting = waitingWords(language)
  return (
    <div className="mt-4 text-body">
      <p className="text-ink-quiet">{words.from}</p>
      <ul className="mt-1 grid gap-1.5">
        {lines.map((line) => {
          const { id, text, at, said, who, day, time } = line
          // Out of their calendar it's the day it's on. A message can be answered from here.
          if (line.in === 'calendar')
            return (
              <li key={id} className="text-pretty">
                {titleOfPlanned(line)} {day && <span className="text-ink-quiet">{dayAhead(day, language, time)}</span>}
              </li>
            )
          const letter = letterOf(line)
          return (
            <li key={id} className="text-pretty">
              {letter ? <span lang="en">{text}</span> : <q lang="en">{text}</q>} <span className="text-ink-quiet">{[dayName(at, language, days), said === 'them' && !letter ? words.theirWords(who[0]) : undefined].filter(Boolean).join(' · ')}</span>
              {letter && apps && (
                <TextButton onClick={() => void apps.answer(letter)} aria-label={waiting.answerTo(who[0] ?? '')} className="min-h-8!">
                  {waiting.answer}
                </TextButton>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
