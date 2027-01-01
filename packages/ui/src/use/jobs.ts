// What they asked Kakite to do. It's done on our server, so it goes on with this page closed. Only what has to happen on this very device is done here.
import { type ToJobs } from '@kakite/core/kept/job'
import { useEffect, useEffectEvent, useState } from 'react'
import { device } from '../engine/device.ts'
import { doHere, LOOKS_EVERY_MS, pressHere, seeHere, stopped, thisDevice, toJobs } from '../engine/jobs.ts'
import { useEngine } from './provider.tsx'
import { useThings } from './things.ts'

export function useToJobs() {
  const engine = useEngine()
  return (asked: ToJobs) => toJobs(engine, asked)
}

/** Its last press is on another computer of theirs. */
export function useIsElsewhere(there: string | undefined) {
  const [mine, setMine] = useState<string>()
  useEffect(() => {
    let isOn = true
    if (there)
      void thisDevice().then((its) => {
        if (isOn) setMine(its)
      })
    return () => {
      isOn = false
    }
  }, [there])
  return there !== undefined && mine !== undefined && there !== mine
}

/** For as long as Kakite is open here. */
export function useDoesHere() {
  const engine = useEngine(),
    { jobs, cards } = useThings(),
    wanted = jobs.filter(({ wants }) => wants),
    here = cards.filter((card) => card.here && !card.here.begun),
    going = here.filter(({ stands }) => stands === 'sending'),
    isWaiting = here.some(({ stands }) => stands === 'waiting')
  useEffect(() => {
    for (const { id, stands } of jobs)
      if (stands === 'stopped') stopped.add(id)
      else stopped.delete(id)
    for (const job of wanted) void doHere(engine, job)
    for (const card of going) void pressHere(engine, card)
  })
  const look = useEffectEvent(() => {
    for (const card of here) if (card.stands === 'waiting') void seeHere(engine, card)
  })
  useEffect(() => {
    if (!isWaiting || !device().presses) return
    const timer = setInterval(look, LOOKS_EVERY_MS)
    return () => clearInterval(timer)
  }, [isWaiting])
}
