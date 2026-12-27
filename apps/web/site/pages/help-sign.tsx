'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { signingWords } from '@app/core/i18n/signing'
import { TextButton } from '@app/ui/components/button'
import { FACTS_READ, useKept } from '@app/ui/hooks/use-kept'
import { useStage } from '@app/ui/hooks/use-stage'
import { isBusy, SignKey } from '@app/ui/signing/controls'
import { Facts, TroubleNote } from '@app/ui/signing/notices'
import { You } from '@app/ui/signing/you'

type HelpSignProps = { language: Language; /** What they signed, in English. */ onAsked: (question: string) => void; onClose: () => void }

const nothing = () => {}

/** Their question in signs. It's only a question for this page, so nothing of it is kept or sent on. */
export default function HelpSign({ language, onAsked, onClose }: HelpSignProps) {
  const words = signingWords(language)
  const [factsRead, setFactsRead] = useKept('device', FACTS_READ)
  const [isAskingFirst, setIsAskingFirst] = useState(factsRead === '')
  const { view, act, sights: _, ...stage } = useStage({
    level: 'tidy',
    onLevel: nothing,
    onPut: nothing,
    mayFilm: factsRead !== '',
    onAskFirst: () => setIsAskingFirst(true),
    isPaused: isAskingFirst,
    onAsked: ({ words: { text } }) => {
      onAsked(text)
      return true
    },
  })
  const onArrive = useEffectEvent(() => {
    if (!isAskingFirst) stage.signNow()
  })
  useEffect(() => {
    const first = setTimeout(() => onArrive())
    return () => clearTimeout(first)
  }, [])

  if (isAskingFirst)
    return (
      <div className="help-sign">
        <Facts
          words={words}
          onNo={onClose}
          onYes={() => {
            setFactsRead('yes')
            setIsAskingFirst(false)
            stage.signNow()
          }}
        />
      </div>
    )
  const { phase, trouble } = view
  const says = phase === 'reading' ? words.reading : phase === 'recording' ? words.recording : ''
  return (
    <div className="help-sign">
      <You view={view} words={words} />
      <output className="mt-4 block text-center text-reading font-medium empty:hidden">{says}</output>
      {trouble && (
        <div className="mt-6">
          <TroubleNote key={trouble} trouble={trouble} canRetry={view.canRetry} language={language} words={words} onRetry={act.retry} onTakeOver={act.signHere} />
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <SignKey view={view} words={words} act={act} isQuiet={view.canRetry && trouble !== undefined} />
        {!isBusy(view) && <TextButton onClick={onClose}>{words.close}</TextButton>}
      </div>
    </div>
  )
}
