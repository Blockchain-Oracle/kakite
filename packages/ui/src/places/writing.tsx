// How I write: how much I change of what you sign.
import { asFault } from '@kakite/core/faults'
import type { Tidy } from '@kakite/core/ways'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { setWays, useWays } from '../data/me.ts'
import { useNote } from '../frame/note.tsx'
import { Choice, Setting } from '../parts/settings.tsx'

const HOW_MUCH = [['nothing', 'Nothing'], ['little', 'A little'], ['lot', 'A lot']] as const
const SIGNED = 'Late traffic, sorry. Start without me. I join you when I arrive.'
/** What it really wrote, on 28 December 2026. */
const WROTE: Record<Tidy, string> = {
  nothing: SIGNED,
  little: 'I’m running late because of traffic, sorry. Start without me. I’ll join you when I arrive.',
  lot: 'Sorry, I’m running late because of traffic. Start without me. I’ll join you when I get there.',
}

export function Writing() {
  const client = useQueryClient()
  const note = useNote()
  const { tidy } = useWays()
  const change = (to: Tidy) => void setWays(client, { tidy: to }).catch((error) => note({ words: asFault(error).says }))
  return (
    <>
      <div className="was-is">
        <p><small>You sign</small>{SIGNED}</p>
        <ArrowRight size={21} aria-hidden />
        <p aria-live="polite"><small>I write</small><b>{WROTE[tidy]}</b></p>
      </div>
      <Setting name="How much I tidy" why="What you first signed is always kept beside it." first><Choice name="How much I tidy" of={HOW_MUCH} now={tidy} change={change} /></Setting>
      <p className="soft foot">How you sound to different people comes here too. That isn’t built yet.</p>
    </>
  )
}
