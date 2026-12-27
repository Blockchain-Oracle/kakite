'use client'

import { type ReactNode, useEffect, useState } from 'react'
import type { CallNow } from '@app/core/calls/desk'
import type { CallWords } from '@app/core/i18n/calls'
import type { SigningWords } from '@app/core/i18n/signing'
import { Button, TextButton } from '../components/button'
import { type Act, isBusy, KEY } from '../signing/controls'
import type { StageView } from '../signing/view'
import { VoiceLine } from './voice-line'

/** How long it's been listening. It's always plain that it is. */
export function useClock(startedAt: number) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.timeOrigin + performance.now()), 1_000)
    return () => clearInterval(timer)
  }, [])
  const all = Math.max(0, Math.floor((now - startedAt) / 1_000))
  return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`
}

type HeadProps = { now: Pick<CallNow, 'step' | 'startedAt'>; words: CallWords; onEnd: () => void; children?: ReactNode }

export function CallHead({ now: { step, startedAt }, words, onEnd, children }: HeadProps) {
  const time = useClock(startedAt)
  const isBack = step === 'back'
  return (
    <div className="flex min-h-12 flex-none items-center gap-2 text-body max-[26rem]:gap-1">
      <h1 className="flex min-w-0 grow items-center gap-2 font-semibold max-[26rem]:gap-1.5 max-[26rem]:text-small">
        <span aria-hidden className={`size-2.5 flex-none rounded-full ${isBack ? 'bg-field' : 'animate-pulse bg-ink motion-reduce:animate-none'}`} />
        {/* One line high, so where there's no room for the time it drops out of sight and the word stays whole. */}
        <span className="flex h-[1.5em] min-w-0 flex-wrap gap-x-2 overflow-hidden leading-[1.5]">
          <output>{isBack ? words.back : words.listening}</output>
          {!isBack && <time className="font-normal text-ink-quiet tabular-nums">{time}</time>}
        </span>
      </h1>
      {children}
      <Button look="quiet" onClick={onEnd} className="min-h-11 flex-none px-5 max-[26rem]:px-4 max-[22rem]:px-3 max-[22rem]:text-small">
        {words.end}
      </Button>
    </div>
  )
}

type VoiceProps = { now: Pick<CallNow, 'quiet' | 'saying'>; level: () => number | undefined; words: CallWords; /** Something worth knowing for what they're saying. */ children?: ReactNode; className?: string }

/** The line their voices draw, and what a flat one means. */
export function Voice({ now: { quiet, saying }, level, words, children, className = '' }: VoiceProps) {
  return (
    <div className={`flex min-h-9 flex-none items-center gap-4 ${className}`}>
      <VoiceLine level={level} isYou={saying !== undefined} className={`h-9 min-w-16 ${children ? 'w-24 flex-none' : 'flex-1'}`} />
      {children}
      <output className={quiet === 'nobody' ? 'text-small text-ink-quiet' : 'sr-only'}>{quiet === 'nobody' && words.quiet.nobody}</output>
    </div>
  )
}

/** Before the first word: where it will come, or why it can't. */
export const NoWordsYet = ({ now: { quiet, from = 'mic' }, words }: { now: Pick<CallNow, 'quiet' | 'from'>; words: CallWords }) =>
  quiet === 'no-sound' ? (
    <div role="alert" className="mt-auto">
      <p className="text-card font-semibold text-balance">{words.quiet['no-sound']}</p>
      <p className="mt-1 text-reading text-pretty text-ink-quiet">{words.quiet.check[from]}</p>
    </div>
  ) : (
    <p className="mt-auto text-card font-medium text-ink-quiet">{words.first}</p>
  )

/** Her, straight off the line, over the room she stands in. */
export function LiveFilm({ film }: Pick<CallNow, 'film'>) {
  const show = (video: HTMLVideoElement | null) => {
    if (!video || video.srcObject === (film ?? null)) return
    video.srcObject = film ?? null
    void video.play().catch(() => {}) // It plays when its first picture arrives.
  }
  return <video ref={show} data-on={film !== undefined} muted playsInline aria-hidden className="call-live" />
}

/** The key for a call: Answer, then Stop. */
export function AnswerKey({ view, isRead, words, signing, act, className = KEY }: { view: StageView; isRead: boolean; words: CallWords; signing: SigningWords; act: Act; className?: string }) {
  const cap = <kbd className="rounded-md border border-current/40 px-2 py-0.5 font-sans text-small font-medium max-sm:hidden pointer-coarse:hidden">{signing.key}</kbd>
  if (view.phase === 'signing' && view.by === 'camera')
    return (
      <Button look="primary" onClick={act.stop} className={className}>
        {signing.stop} {cap}
      </Button>
    )
  if (isBusy(view))
    return (
      <Button look="quiet" onClick={act.cancel} className={className}>
        {signing.cancel}
      </Button>
    )
  return (
    <Button look={isRead ? 'quiet' : 'primary'} onClick={isRead ? act.signAgain : act.sign} className={className}>
      {isRead ? words.yours.again : words.answer} {!isRead && cap}
    </Button>
  )
}

export type Quick = { onOneMoment?: () => void; onType?: () => void }

/** What helps while they're waiting for you. */
export const QuickKeys = ({ onOneMoment, onType, words }: Quick & { words: CallWords }) => (
  <>
    {onOneMoment && (
      <Button look="quiet" onClick={onOneMoment} title={words.oneMomentText} className="min-h-12 px-5">
        {words.askToWait}
      </Button>
    )}
    {onType && <TextButton onClick={onType}>{words.yours.type}</TextButton>}
  </>
)
