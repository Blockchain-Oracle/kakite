'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { waitingWords } from '@app/core/i18n/waiting'
import type { TurnedOn } from '@app/core/mac/contract'
import type { Looked } from '@app/core/waiting/apps'
import type { App } from '@app/core/waiting/questions'
import { Button, TextButton } from '../components/button'
import { useDevice } from '../frame/device'

/** Turning one of their apps on. macOS may ask them first, so it takes as long as they take. */
export function useTurnOn(app: App) {
  const { apps } = useDevice()
  const [step, setStep] = useState<TurnedOn | 'asking'>()
  const turnOn = () => {
    setStep('asking')
    void apps?.turnOn(app).then(setStep, () => setStep('failed'))
  }
  return { step, turnOn }
}

/** Why it isn't on, and the one thing that would help. */
export function NotOn({ app, step, language, onAgain }: { app: App; step?: TurnedOn | 'asking'; language: Language; onAgain: () => void }) {
  const { apps, openPane } = useDevice()
  const { apps: words } = waitingWords(language)
  if (!step || step === 'on') return null
  if (step === 'asking') return <output className="block animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{words.asking}</output>
  const way = { refused: openPane && { name: words.openPane, go: () => openPane(app) }, empty: apps && { name: words.openMail, go: apps.openMail }, failed: { name: words.turnOn, go: onAgain } }[step]
  return (
    <p role="status" className="words-and-links text-body">
      <span>{{ refused: words.refused, empty: words.empty, failed: words.notOn }[step]}</span>
      {way && <TextButton onClick={way.go}>{way.name}</TextButton>}
    </p>
  )
}

type AppOfferProps = { missing: Looked['missing'][number]; language: Language; /** It can be looked up now. */ onReady: () => void; className?: string }

/** They asked about something that's in an app it doesn't look in. This is where that's worth turning on. */
export function AppOffer({ missing: { app, why }, language, onReady, className = '' }: AppOfferProps) {
  const { apps } = useDevice()
  const all = waitingWords(language)
  const words = all.apps[app]
  const { step, turnOn } = useTurnOn(app)
  const isOn = apps?.isOn[app] ?? false
  // Asked again by itself, the moment there's somewhere to look.
  const ready = useEffectEvent(() => step !== undefined && onReady())
  useEffect(() => {
    if (isOn) ready()
  }, [isOn])

  if (why === 'failed')
    return (
      <p className={`${className} words-and-links text-body`}>
        <span>{words.failed}</span>
        <TextButton onClick={onReady}>{all.again}</TextButton>
      </p>
    )
  return (
    <div className={className}>
      <p className="max-w-[34rem] text-body text-pretty text-ink-quiet">{words.body}</p>
      <div className="mt-3 min-h-12">
        {step ? (
          <NotOn app={app} step={step} language={language} onAgain={turnOn} />
        ) : (
          <Button look="primary" onClick={turnOn} className="min-h-11 px-5">
            {words.name}
          </Button>
        )}
      </div>
    </div>
  )
}
