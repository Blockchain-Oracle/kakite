'use client'

import { useState } from 'react'
import type { RanShortcut } from '@app/core/mac/contract'
import { Button, TextButton } from '../components/button'
import { useDevice } from '../frame/device'
import { WordsHole } from './hole'
import { Holes } from './holes'
import { ActKey, Keys, runs } from './keys'
import type { CardProps } from './task-card'

/** "Lights off." One they made themselves, so it's called what they called it. What it says when it's done stays here. */
export function RunCard({ plan, words, act, look, checked, ways }: CardProps<'run'>) {
  const { shortcuts } = useDevice()
  const { run: says } = words
  const [now, setNow] = useState<'none' | 'running' | RanShortcut>('none')
  const { name, input } = plan
  const ran = typeof now === 'object' ? now : undefined
  const hasRun = ran?.how === 'ran'
  const run = async () => {
    if (now === 'running') return
    setNow('running')
    const next = (await shortcuts?.run(name, input).catch(() => undefined)) ?? { how: 'failed' as const }
    setNow(next)
    if (next.how === 'ran') act.done(`${words.did.run}: ${name}`)
  }
  return (
    <>
      <Holes sentence={input === null ? says.plain : says.withWords} fill={{ name: <span className="text-ink">{name}</span>, input: <WordsHole name={says.input} value={input ?? ''} onChange={(next) => act.changePlan({ ...plan, input: next })} /> }} />
      {ran?.said && <p className="mt-4 max-h-60 overflow-y-auto text-reading font-medium whitespace-pre-line text-pretty [scrollbar-width:thin]">{ran.said}</p>}
      <Keys
        look={look}
        checked={!hasRun && checked}
        ways={ways}
        said={
          hasRun ? (
            // Its own answer says so already.
            !ran.said && says.ran
          ) : (
            ran && (
              <>
                {ran.how === 'slow' ? says.slow : says.failed} <TextButton onClick={() => shortcuts?.show(name)}>{says.show}</TextButton>
              </>
            )
          )
        }
      >
        {!hasRun && (
          <Button look={look} onClick={() => void run()} className="px-5 sm:px-6" {...runs(look)}>
            {now === 'running' ? says.running : says.key} {look === 'primary' && <ActKey />}
          </Button>
        )}
        {ran?.said && <TextButton onClick={() => act.signIt(ran.said ?? '')}>{words.toMe}</TextButton>}
      </Keys>
    </>
  )
}
