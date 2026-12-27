'use client'

import { Hand } from 'lucide-react'
import type { CallNow } from '@app/core/calls/desk'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import type { SigningWords } from '@app/core/i18n/signing'
import { TextButton } from '../components/button'
import type { Line } from '@app/core/memory/contract'
import { Switch } from '../components/switch'
import { KnownInRow } from '../front/known'
import { Signing } from '../reading/signing'
import { isBusy } from '../signing/controls'
import { You } from '../signing/you'
import { type AnswerProps, CallAnswer, hasAnswer, isAtIt } from './call-answer'
import { AnswerKey, CallHead, LiveFilm, NoWordsYet, type Quick, QuickKeys, Voice } from './call-parts'
import { Captions } from './captions'

type CallStripProps = {
  now: CallNow
  answer: AnswerProps
  quick: Quick
  level: () => number | undefined
  /** What they have on the day somebody just named, and what's open between them. */
  known: readonly Line[]
  language: Language
  words: CallWords
  signing: SigningWords
  /** Under a Mac's camera, where the strip above already says that it's listening, and there's room to spell things out. */
  isInPanel?: boolean
  onSign: (isOn: boolean) => void
  /** In our example, for anyone who doesn't sign. */
  letHerAnswer?: () => void
  onEnd: () => void
}

const nothing = () => {}

/** The whole call in a small space: what they say, and your answer. For the window on top of a call, and under a Mac's camera. */
export function CallStrip({ now, answer, quick, level, known, language, words, signing, isInPanel = false, onSign, letHerAnswer, onEnd }: CallStripProps) {
  const { view } = answer
  const { isSigned, film, isSigningUsed } = now
  const isAnswering = isBusy(view)
  const isDocked = hasAnswer(answer)
  return (
    <div className="call-strip" data-answering={isAnswering} data-panel={isInPanel} data-picture={isAnswering || isSigned}>
      {!isInPanel && (
        <CallHead now={now} words={words} onEnd={onEnd}>
          {!isSigningUsed && (
            <button type="button" aria-pressed={isSigned} aria-label={words.signIt} title={words.signIt} onClick={() => onSign(!isSigned)} className="grid size-11 flex-none cursor-pointer place-items-center rounded-full hover:bg-blush aria-pressed:bg-studio">
              <Hand aria-hidden className="size-5.5" />
            </button>
          )}
        </CallHead>
      )}
      <div className="call-strip-talk">
        {isAnswering ? (
          <div className="call-strip-picture">
            <You view={view} words={signing} size="room" />
          </div>
        ) : (
          isSigned && (
            <div className="call-strip-picture">
              <Signing take={0} isPlaying={false} label={words.signIt} onEnded={nothing} className="size-full">
                <LiveFilm film={film} />
              </Signing>
            </div>
          )
        )}
        {now.said.length === 0 ? <NoWordsYet now={now} words={words} /> : <Captions said={now.said} words={words} className="min-w-0 flex-1" />}
      </div>
      {isDocked && !isAnswering ? (
        <CallAnswer {...answer} />
      ) : (
        <>
          {known.length > 0 && !isInPanel && <KnownInRow lines={known} language={language} isNarrow />}
          <Voice now={now} level={level} words={words}>
            {known.length > 0 && isInPanel && <KnownInRow lines={known} language={language} />}
          </Voice>
        </>
      )}
      {(!isAtIt(answer) || isAnswering) && (
        <div className="flex flex-none flex-wrap items-center gap-2">
          <AnswerKey view={view} isRead={false} words={words} signing={signing} act={answer.act} className={`min-h-12 ${isInPanel ? 'px-4' : 'px-5'} ${isInPanel && !isAnswering ? '' : 'grow'}`} />
          {!isAnswering && <QuickKeys {...quick} words={words} />}
          {!isAnswering && isInPanel && !isSigningUsed && (
            <Switch isOn={isSigned} onChange={onSign} className="ml-auto font-semibold!">
              {words.signIt}
            </Switch>
          )}
          {!isAnswering && letHerAnswer && (
            <TextButton onClick={letHerAnswer} className="text-small">
              {words.yours.signer}
            </TextButton>
          )}
        </div>
      )}
    </div>
  )
}
