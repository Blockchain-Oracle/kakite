'use client'

import type { ReactNode } from 'react'
import type { Language } from '@app/core/i18n'
import type { MacWords } from '@app/core/i18n/mac'
import type { SigningWords } from '@app/core/i18n/signing'
import type { Target } from '@app/core/mac/contract'
import { Button, TextButton } from '../components/button'
import type { RewriteView } from '../hooks/use-rewrite'
import { type RewriteAct, RewriteText, RewriteWays } from '../rewriting/rewrite-sheet'
import { isBusy } from '../signing/controls'
import type { StageView } from '../signing/view'
import { You } from '../signing/you'
import { Cap } from './stage-body'

type RewriteBodyProps = {
  view: RewriteView
  stage: StageView
  language: Language
  words: SigningWords
  mac: MacWords
  target?: Target
  signCaps: string
  act: RewriteAct
  onStop: () => void
  onCancel: () => void
  /** Whoever signs to them. She waits there, and makes way for their camera. */
  signer: ReactNode
  trouble?: ReactNode
}

/** The words they selected, changed, and put back where they were. Her and the ways to change it on the left, the words on the right. */
export function RewriteBody({ view, stage, language, words, mac: { panel }, target, signCaps, act, onStop, onCancel, signer, trouble }: RewriteBodyProps) {
  const isSigning = isBusy(stage)
  return (
    <div className="grid grid-cols-[21rem_minmax(0,1fr)] gap-6 p-4">
      <div className="min-w-0">
        <div className="h-64 [--radius-panel:1.25rem]">{isSigning ? <You view={stage} words={words} size="fill" /> : signer}</div>
        <RewriteWays
          view={view}
          stage={stage}
          language={language}
          words={words}
          act={act}
          trouble={trouble}
          stop={
            isSigning && (
              <>
                {stage.phase === 'signing' && (
                  <Button look="primary" onClick={onStop} className="min-h-11 px-5">
                    {words.stop} <Cap>{signCaps}</Cap>
                  </Button>
                )}
                <TextButton onClick={onCancel}>{words.cancel}</TextButton>
              </>
            )
          }
        />
      </div>
      <div className="flex max-h-[26rem] min-w-0 flex-col pt-1">
        <RewriteText
          isInPanel
          view={view}
          language={language}
          act={act}
          isSigning={isSigning}
          use={
            <>
              {target?.icon && <img src={`data:image/png;base64,${target.icon}`} alt="" className="-ml-1.5 size-6" />}
              {!target || target.isOurs ? panel.copy : panel.put(target.name)} <Cap>{signCaps}</Cap>
            </>
          }
        />
      </div>
    </div>
  )
}
