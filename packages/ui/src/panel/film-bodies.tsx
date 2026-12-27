'use client'

import { type ReactNode, useState } from 'react'
import type { Language } from '@app/core/i18n'
import type { MacWords } from '@app/core/i18n/mac'
import { sendingWords } from '@app/core/i18n/sending'
import type { SigningWords } from '@app/core/i18n/signing'
import { videoWords } from '@app/core/i18n/videos'
import type { Target } from '@app/core/mac/contract'
import type { OutgoingNow } from '@app/core/videos/outgoing'
import { Button, TextButton } from '../components/button'
import type { FilmingNow } from '../hooks/use-filming'
import { SendPicture, SendWords } from '../sending/send-parts'
import { Facts } from '../signing/notices'
import { CameraRoom, TimeLeft } from '../videos/film-card'
import { createPlayer } from '../videos/player'
import { Cap } from './stage-body'

type FilmBodyProps = { filming: FilmingNow; language: Language; words: SigningWords; mac: MacWords; signCaps: string; onAgree: () => void }

/** A longer one. The same key starts it and ends it, and nothing ends it while their hands rest. */
export function FilmBody({ filming: { now, start, finish, cancel, open }, language, words, mac, signCaps, onAgree }: FilmBodyProps) {
  const videos = videoWords(language)
  const { filming } = videos
  const { step } = now
  if (step === 'facts')
    return (
      <div className="flex flex-col p-6">
        <Facts words={words} onNo={cancel} onYes={onAgree} />
      </div>
    )
  if (step === 'trouble') {
    const { what, fix } = words.trouble[now.trouble]
    return (
      <div role="alert" className="grid justify-items-start gap-3 p-6">
        <h2 className="text-title font-semibold text-balance">{what}</h2>
        {/* Where the camera is allowed is a Mac setting here, and a browser's anywhere else. */}
        <p className="text-lead text-pretty text-ink-quiet">{now.trouble === 'camera-refused' ? fix : filming.fix[now.trouble]}</p>
        <Button look="primary" onClick={open} className="mt-2 min-h-11 px-5">
          {words.tryAgain}
        </Button>
      </div>
    )
  }
  const isOn = step === 'ready' || step === 'filming'
  return (
    <div className="cam-film">
      <CameraRoom stream={isOn ? now.stream : undefined} label={filming.camera}>
        {isOn && now.endsAt !== undefined && <TimeLeft endsAt={now.endsAt} words={videos} />}
      </CameraRoom>
      <div className="grid gap-3 px-5 pt-4 pb-5">
        <output className="text-body text-ink-quiet">{step === 'opening' ? mac.panel.asking : step === 'ready' ? filming.ready : filming.going}</output>
        <div className="flex min-h-11 items-center gap-2">
          {step !== 'opening' && (
            <Button look="primary" onClick={step === 'ready' ? start : finish} disabled={step === 'finishing'} className="min-h-11 px-5">
              {step === 'ready' ? filming.start : filming.done} <Cap>{signCaps}</Cap>
            </Button>
          )}
          <TextButton onClick={cancel} className="ml-auto">
            {filming.cancel}
          </TextButton>
        </div>
      </div>
    </div>
  )
}

type SendBodyProps = {
  now: OutgoingNow
  /** What came of reading a longer one. */
  note?: string
  /** They pressed the key before the film was made, so it goes as soon as it is. */
  isPending: boolean
  /** Why it stayed here when they pressed the key. */
  nudge?: string
  isCopied: boolean
  language: Language
  mac: MacWords
  target?: Target
  signCaps: string
  /** Where it came from: the words, or the camera. */
  back: { name: string; go: () => void }
  onChange: (id: string, text: string) => void
  onTake?: (id: string) => void
  onWords: (isOn: boolean) => void
  onAgain: () => void
  onPut: () => void
  onCopy: () => void
  onShare?: () => void
}

/** The film on the left, to pick up. What it says on the right, and one key that puts it into the app they're in. */
export function SendBody({ now, note, isPending, nudge, isCopied, language, mac: { panel }, target, signCaps, back, onChange, onTake, onWords, onAgain, onPut, onCopy, onShare }: SendBodyProps) {
  const [player] = useState(createPlayer)
  const words = sendingWords(language)
  const isMade = now.made !== undefined
  const into = target && !target.isOurs ? target : undefined
  const key: ReactNode = isPending ? words.making(now.making ?? 0) : into ? panel.put(into.name) : isCopied ? words.copied : words.copy
  return (
    <div className="cam-send">
      <div className="min-w-0">
        <SendPicture now={now} player={player} language={language} />
        <TextButton onClick={back.go} className="mt-1 -ml-2">
          {back.name}
        </TextButton>
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="grow px-2 pt-1">
          <SendWords now={isPending ? { ...now, making: undefined } : now} player={player} language={language} note={note} onChange={onChange} onTake={onTake} onWords={onWords} onAgain={onAgain} />
        </div>
        {nudge && (
          <p role="alert" className="mt-3 animate-arrive rounded-card bg-blush px-4 py-2.5 text-body font-medium">
            {nudge}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2 px-2 pb-1">
          <Button look="primary" onClick={into ? onPut : onCopy} disabled={isPending || now.isBroken || (!into && !isMade)} className="min-h-11 px-5 tabular-nums">
            {into?.icon && <img src={`data:image/png;base64,${into.icon}`} alt="" className="-ml-1.5 size-6" />}
            {key} <Cap>{signCaps}</Cap>
          </Button>
          {into && (
            <TextButton onClick={onCopy} disabled={!isMade}>
              {isCopied ? panel.done.copied : panel.copy}
            </TextButton>
          )}
          {onShare && (
            <TextButton onClick={onShare} disabled={!isMade}>
              {words.share}
            </TextButton>
          )}
        </div>
      </div>
    </div>
  )
}
