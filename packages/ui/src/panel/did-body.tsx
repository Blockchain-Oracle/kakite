import type { ReactNode } from 'react'
import type { Language } from '@app/core/i18n'
import type { MacWords } from '@app/core/i18n/mac'
import { mineWords } from '@app/core/i18n/mine'
import type { Command } from '@app/core/mine/commands'
import { Button, TextButton } from '../components/button'

export type Did = {
  command: Command
  /** What they signed, in case it was meant as words. */
  said: string
  app: string
  /** Sending was tried, and the app wouldn't take it. */
  isRefused?: boolean
}
type DidBodyProps = { did: Did; mac: MacWords; language: Language; signCap: ReactNode; onBack?: () => void; onWrite: () => void; onSend: () => void }

/** After a sign that changes what's there: what it did, and the way back. Sending is only ever asked about. */
export const DidBody = ({ did: { command, said, app, isRefused }, mac: { panel }, language, signCap, onBack, onWrite, onSend }: DidBodyProps) => {
  const { did: words, done } = panel
  const isAsking = command === 'send' && !isRefused
  return (
    <div className={`grid justify-items-start p-5 ${isAsking ? 'gap-4' : 'gap-1.5'}`}>
      <output className={isAsking ? 'text-title font-semibold' : 'text-lead font-medium'}>{command !== 'send' ? words[command] : isRefused ? words.notSent : words.send(app)}</output>
      <div className={`flex flex-wrap items-center gap-x-2 ${isAsking ? '' : '-ml-2'}`}>
        {isAsking && (
          <Button look="primary" onClick={onSend} className="mr-1 min-h-11 px-5">
            {words.sendNow} {signCap}
          </Button>
        )}
        {onBack && <TextButton onClick={onBack}>{command === 'new-line' ? done.undo : words.putBack}</TextButton>}
        <TextButton onClick={onWrite}>{mineWords(language).did.write(said)}</TextButton>
      </div>
    </div>
  )
}
