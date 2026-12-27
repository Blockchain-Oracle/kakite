'use client'

import { PictureInPicture2, Volume2, VolumeX } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CallNow } from '@app/core/calls/desk'
import type { KeptCall } from '@app/core/calls/store'
import type { Way } from '@app/core/constants/calls'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import { signingWords } from '@app/core/i18n/signing'
import { watchingWords } from '@app/core/i18n/watching'
import type { Line } from '@app/core/memory/contract'
import { Button, TextButton } from '../components/button'
import { Sheet } from '../components/sheet'
import { JobBar } from '../frame/job-bar'
import { Known } from '../front/known'
import { isListening } from '../hooks/use-call-answer'
import type { Teller } from '../hooks/use-teller'
import type { Watching } from '../hooks/use-watching'
import { isBusy, KEY } from '../signing/controls'
import { DeskLayout } from '../signing/desk-layout'
import { AT_REST } from '../signing/view'
import { type AnswerProps, CallAnswer, hasAnswer, isAtIt } from './call-answer'
import { CallNotes } from './call-notes'
import { AnswerKey, CallHead, NoWordsYet, type Quick, QuickKeys, Voice as VoiceNow } from './call-parts'
import { CallRoom } from './call-room'
import { CallOpening, CallStart } from './call-start'
import { Captions } from './captions'
import { MyCalls } from './my-calls'
import { KeepWords, PartKey } from './watch-keys'

export type CallsAct = {
  listen: (way: Way) => void
  facts: () => void
  end: () => void
  sign: (isOn: boolean) => void
  bigger: (isOn: boolean) => void
  hear: (isOn: boolean) => void
  /** In our example, for anyone who doesn't sign. */
  letHerAnswer?: () => void
  writeAgain: () => void
  /** The words of a video, which aren't kept by themselves. */
  keep: () => void
  /** Only in English, because that's what she can sign. */
  signNotes?: () => void
  another: () => void
  open: (call: KeptCall) => void
  onRemoved: (call?: KeptCall) => void
  remove: () => void
}

export type CallsViewProps = {
  now: CallNow
  /** Your answers. Unset where they're given somewhere else, and then `elsewhere` says where. */
  answering?: { answer: AnswerProps; quick: Quick }
  elsewhere?: string
  /** Something that's playing, where any part can be signed. */
  watching?: Watching
  /** What they have on the day somebody just named, and what's open between them. */
  known?: readonly Line[]
  /** What can be listened to. The first is what the one key under the thumb does, where there's no room for all of them. */
  ways: readonly Way[]
  /** Something to read first. It takes the whole sheet. */
  facts?: ReactNode
  /** What can be done about what went wrong, where we can do it for them. */
  fix?: ReactNode
  kept?: KeptCall[]
  removed?: KeptCall
  isBig: boolean
  isHeard: boolean
  /** A small window on top of the call. */
  float?: { isOn: boolean; open: () => void; close: () => void }
  /** She signs the notes. */
  teller?: Teller
  language: Language
  words: CallWords
  act: CallsAct
  level: () => number | undefined
}

const SHEET = 'flex w-full min-w-0 flex-col rounded-panel bg-white shadow-float lg:absolute lg:inset-0'

const ROUND = 'grid size-11 flex-none cursor-pointer place-items-center rounded-full font-semibold hover:bg-blush aria-pressed:bg-studio'

/** Every state of a call, from plain facts. */
export function CallsView({ now, answering, elsewhere, watching, known = [], ways, facts, fix, kept, removed, isBig, isHeard, float, teller, language, words, act, level }: CallsViewProps) {
  const signing = signingWords(language)
  const { step } = now
  const isOn = isListening(now)
  const view = answering?.answer.view ?? AT_REST
  const isAnswering = isBusy(view)
  // Nobody in a video is waiting for an answer.
  const here = elsewhere === undefined && !now.isWatching ? answering : undefined
  const [first = 'mic'] = ways
  const parts = now.isWatching ? watching : undefined
  const says = watchingWords(language)
  const canAnswer = here !== undefined && !facts && !isAnswering && !isAtIt(here.answer)

  return (
    <DeskLayout
      isFixed
      picture={<CallRoom teller={teller} now={now} view={view} isAnswering={isAnswering && here !== undefined} hasFacts={facts !== undefined} words={words} signing={signing} onSign={act.sign} />}
      bar={
        <JobBar at="calls" isBusy={isAnswering}>
          {isOn && parts && !facts ? (
            <PartKey watching={parts} words={says} className={KEY} />
          ) : isOn && here && !facts ? (
            <AnswerKey view={view} isRead={here.answer.read !== undefined && view.phase === 'rest'} words={words} signing={signing} act={here.answer.act} />
          ) : step === 'over' && !facts ? (
            <Button look="primary" onClick={act.another} className={KEY}>
              {words.notes.another}
            </Button>
          ) : step === 'rest' && !facts ? (
            // Where there's room, the sheet has every way in sight.
            <Button look="primary" onClick={() => act.listen(first)} className={`${KEY} lg:hidden`}>
              {words.listen}
            </Button>
          ) : undefined}
        </JobBar>
      }
      extras={
        !facts &&
        (step === 'over' && act.signNotes ? (
          <Button look="quiet" onClick={act.signNotes} className="min-h-14 max-lg:min-h-12">
            {teller?.isOn ? signing.close : words.notes.sign}
          </Button>
        ) : isOn ? (
          <>
            {parts && <KeepWords now={now} words={says} onKeep={act.keep} />}
            {canAnswer && <QuickKeys {...here.quick} words={words} />}
            {float && !isAnswering && (
              <TextButton onClick={float.isOn ? float.close : float.open}>
                <PictureInPicture2 aria-hidden className="size-5" /> {float.isOn ? words.offTop : words.onTop}
              </TextButton>
            )}
          </>
        ) : undefined)
      }
      notes={
        isOn && (
          <>
            {/* What the others will hear or read, before it's pressed. */}
            {canAnswer && here.quick.onOneMoment && <p className="max-lg:text-center max-lg:[@media(height<44rem)]:hidden"><span lang="en">“{words.oneMomentText}”</span></p>}
            {(now.isSigned || parts?.part) && <p className="max-lg:hidden">{words.mayBeWrong}</p>}
            {parts?.isNew && parts.canSign && <p className="max-lg:text-center">{says.anyLine}</p>}
            {act.letHerAnswer && !(here && hasAnswer(here.answer)) && (
              <TextButton onClick={act.letHerAnswer} className="-ml-2 text-small">
                {words.yours.signer}
              </TextButton>
            )}
          </>
        )
      }
      paper={
        isOn && !facts ? (
          <section aria-label={words.title} data-live data-size={isBig ? 'big' : undefined} className={`${SHEET} gap-2 p-5 sm:px-8`}>
            <CallHead now={now} words={words} onEnd={act.end}>
              {now.from === 'example' && (
                <button type="button" aria-pressed={isHeard} aria-label={words.hearExample} title={isHeard ? words.muteExample : words.hearExample} onClick={() => act.hear(!isHeard)} className={ROUND}>
                  {isHeard ? <Volume2 aria-hidden className="size-5.5" /> : <VolumeX aria-hidden className="size-5.5" />}
                </button>
              )}
              <button type="button" aria-pressed={isBig} aria-label={words.bigger} title={words.bigger} onClick={() => act.bigger(!isBig)} className={`${ROUND} ${now.from === 'example' ? 'max-[22rem]:hidden' : ''}`}>
                <span aria-hidden className="text-[1.375rem] leading-none tracking-tight">
                  A<span className="text-[0.875rem]">A</span>
                </span>
              </button>
            </CallHead>
            {now.said.length === 0 ? <NoWordsYet now={now} words={words} /> : <Captions said={now.said} words={words} part={parts?.part} onPress={parts?.signPart} className="min-h-18 flex-[1_1_0px]" />}
            <Known lines={known} language={language} />
            <VoiceNow now={now} level={level} words={words} />
            {elsewhere ? <p className="text-body text-ink-quiet">{elsewhere}</p> : here && hasAnswer(here.answer) && <CallAnswer {...here.answer} />}
          </section>
        ) : (
          <Sheet name={words.title}>
            {facts ??
              (step === 'rest' ? (
                <>
                  <CallStart ways={ways} isShort={now.trouble !== undefined || (kept?.length ?? 0) > 0} trouble={now.trouble} fix={fix} language={language} words={words} onListen={act.listen} onFacts={act.facts} />
                  {kept && <MyCalls calls={kept} removed={removed} onRemoved={act.onRemoved} language={language} words={words} onOpen={act.open} />}
                </>
              ) : step === 'over' ? (
                <CallNotes key={now.id} now={now} language={language} words={words} onWriteAgain={act.writeAgain} onRemove={act.remove} onKeep={act.keep} />
              ) : (
                <CallOpening now={now} words={words} onCancel={act.another} />
              ))}
          </Sheet>
        )
      }
    />
  )
}
