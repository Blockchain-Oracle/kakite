// How I write: how much I change of what you sign, how it sounds to whoever reads it, and the ways you gave a name.
import { asFault } from '@kakite/core/faults'
import type { For, SomeWays, Tidy, Tone } from '@kakite/core/ways'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { VOICES } from '../data/answering.ts'
import { setWays, useWays } from '../data/me.ts'
import { useNote } from '../frame/note.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { TONES } from '../parts/tones.ts'
import { NamedThings } from './named.tsx'

const HOW_MUCH = [
  ['nothing', 'Nothing'],
  ['little', 'A little'],
  ['lot', 'A lot'],
] as const
/** By who reads it, and never by the name of an app. */
const READERS: Record<For, { name: string; why: string; to: string }> = {
  official: { name: 'Work, and official', why: 'Your boss, a landlord, a bank', to: ', to your boss' },
  friends: { name: 'Family and friends', why: 'Anyone you’re close to', to: ', to a friend' },
  else: { name: 'Everywhere else', why: 'When I can’t tell who it’s for', to: '' },
}
const ORDER = ['official', 'friends', 'else'] as const

const SIGNED = 'I late, traffic. Start, not wait me.'
/** What it really wrote, on 28 December 2026. */
const WROTE: Record<Exclude<Tidy, 'nothing'>, Record<Tone, string>> = {
  little: {
    warm: 'I’m late because of traffic. Go ahead and start. Don’t wait for me.',
    plain: 'I’m running late because of traffic. Start without waiting for me.',
    formal: 'I am running late because of traffic. Please start without waiting for me.',
  },
  lot: {
    warm: 'I’m running late because of traffic. Go ahead and start without me.',
    plain: 'I’m running late because of traffic. Go ahead and start without me.',
    formal: 'I am running late because of traffic. Please start without waiting for me.',
  },
}

export function Writing() {
  const client = useQueryClient()
  const note = useNote()
  const ways = useWays(),
    { tidy } = ways
  /** The example is to whoever they changed last. */
  const [reader, setReader] = useState<For>('else')
  const change = (to: SomeWays) => void setWays(client, to).catch((error) => note({ words: asFault(error).says }))
  return (
    <>
      <div className="was-is">
        <p>
          <small>You sign</small>
          {SIGNED}
        </p>
        <ArrowRight size={21} aria-hidden />
        <p aria-live="polite">
          <small>I write{tidy !== 'nothing' && READERS[reader].to}</small>
          <b>{tidy === 'nothing' ? SIGNED : WROTE[tidy][ways[reader]]}</b>
        </p>
      </div>
      <Setting name="How much I tidy">
        <Choice name="How much I tidy" of={HOW_MUCH} now={tidy} change={(to) => change({ tidy: to })} />
      </Setting>
      {ORDER.map((one) => (
        <Setting key={one} name={READERS[one].name} why={READERS[one].why}>
          <Choice
            name={READERS[one].name}
            of={TONES}
            now={ways[one]}
            change={(to) => {
              setReader(one)
              change({ [one]: to })
            }}
          />
        </Setting>
      ))}
      <SwitchSetting
        name="Learn from what I’ve written"
        why="What you sent, or had me put in a box. So an answer sounds like you, and most like how you write to that person"
        on={ways.learns}
        change={(to) => change({ learns: to })}
      />
      <Setting
        name="Voice messages"
        why="The voice somebody hears. It’s never yours. Sign-Speak says it, and may keep the words to learn from"
      >
        <Choice name="Voice messages" of={VOICES} now={ways.voice ?? ''} change={(to) => change({ voice: to })} />
      </Setting>
      <h2 className="part">Your own ways</h2>
      <NamedThings kind="voice" />
    </>
  )
}
