'use client'

import type { App } from '@app/core/connected/contract'
import type { Language } from '@app/core/i18n'
import { connectedWords } from '@app/core/i18n/connected'
import { Button, TextButton } from '../components/button'
import { ActKey, runs } from '../doing/keys'
import { useConnect } from './use-connect'

type ConnectAgainProps = { app: Pick<App, 'slug' | 'name'>; language: Language; onReady: () => void; /** Where it's the one thing to do. */ look?: 'primary' }

/** Right where it's missing: connects the one app, and goes on from there. */
export function ConnectAgain({ app, language, onReady, look }: ConnectAgainProps) {
  const { apps } = connectedWords(language)
  const { now, start } = useConnect(language, onReady)
  const says = now && (now.step === 'away' ? apps.connecting : now.step === 'not-opened' ? apps.notLinked(app.name) : now.step === 'opening' ? undefined : apps.ended[now.step])
  const name = now?.step === 'away' ? apps.again : apps.connectTo(app.name)
  const key = { onClick: () => void start(app), disabled: now?.step === 'opening' }
  return (
    <>
      {says && <span className="text-ink-quiet">{says}</span>}
      {look && now?.step !== 'away' ? (
        <Button look={look} {...key} {...runs(look)}>
          {name} <ActKey />
        </Button>
      ) : (
        <TextButton {...key} className={look && '-ml-2'}>{name}</TextButton>
      )}
    </>
  )
}
