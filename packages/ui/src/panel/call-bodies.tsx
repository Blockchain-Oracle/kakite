'use client'

import type { CallNow } from '@app/core/calls/desk'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import { macCallPanel } from '@app/core/i18n/mac-calls'
import { watchingWords } from '@app/core/i18n/watching'
import type { News } from '@app/core/mac/contract'
import { useClock } from '../calls/call-parts'
import { CallTroubleNote } from '../calls/call-start'
import { Button, TextButton } from '../components/button'

const KEY = 'min-h-11 px-5'

type OfferProps = { offer: NonNullable<News['call']>; language: Language; onYes: () => void; onNo: () => void; onNever: () => void }

/** A call has just started in one of their apps, or something is playing in the one in front. */
export function OfferBody({ offer: { icon, what }, language, onYes, onNo, onNever }: OfferProps) {
  const words = macCallPanel(language)
  const { offer, offerBody, yes } = what === 'playing' ? watchingWords(language) : words
  return (
    <div role="alertdialog" aria-labelledby="offer-title" className="flex items-center gap-5 p-6">
      {icon && <img src={`data:image/png;base64,${icon}`} alt="" className="size-16 flex-none self-start" />}
      <div className="min-w-0 grow">
        <h2 id="offer-title" className="text-title font-semibold text-balance">
          {offer}
        </h2>
        <p className="mt-1 text-lead text-pretty text-ink-quiet">{offerBody}</p>
        <div className="mt-4 -mr-2 flex flex-wrap items-center gap-x-1 gap-y-2">
          <Button look="primary" onClick={onYes} className={`${KEY} mr-2`}>
            {yes}
          </Button>
          <TextButton onClick={onNo}>{words.no}</TextButton>
          <TextButton onClick={onNever} className="text-ink-quiet!">
            {words.never}
          </TextButton>
        </div>
      </div>
    </div>
  )
}

type TroubleProps = { now: Pick<CallNow, 'trouble' | 'from'>; language: Language; words: CallWords; onAgain: () => void; onOpenSettings: () => void }

/** It couldn't start. Where macOS said no, its own settings are one press away. */
export function CallTroubleBody({ now: { trouble }, language, words, onAgain, onOpenSettings }: TroubleProps) {
  const says = macCallPanel(language)
  if (!trouble) return null
  return (
    <div className="p-5 [&>div:first-child]:mb-4">
      <CallTroubleNote trouble={trouble} language={language} words={words} />
      <div className="flex flex-wrap items-center gap-2">
        {trouble === 'refused' && (
          <Button look="primary" onClick={onOpenSettings} className={KEY}>
            {says.openSettings}
          </Button>
        )}
        <Button look={trouble === 'refused' ? 'quiet' : 'primary'} onClick={onAgain} className={KEY}>
          {says.again}
        </Button>
      </div>
    </div>
  )
}

/** On the strip, beside the camera: it's always plain that it's listening. */
export function ListeningNow({ now: { step, startedAt }, words }: { now: Pick<CallNow, 'step' | 'startedAt'>; words: CallWords }) {
  const time = useClock(startedAt)
  const isBack = step === 'back'
  return (
    <>
      <i aria-hidden className={`size-2 flex-none rounded-full bg-white ${isBack ? 'opacity-40' : 'animate-pulse motion-reduce:animate-none'}`} />
      <output>{isBack ? words.back : words.listening}</output>
      {!isBack && <time className="font-normal opacity-75 tabular-nums">{time}</time>}
    </>
  )
}
