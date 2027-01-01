// What was begun from something in front of them, and stands in there until it's dealt with: its job, the cards that came of it, and the way out of it.
import { isGoing, isOver, isWaiting } from '@kakite/core/cards/card'
import { asFault } from '@kakite/core/faults'
import { isWorking, type Job } from '@kakite/core/kept/job'
import type { MyCard } from '@kakite/core/kept/kept'
import { useEffect, useRef, useState } from 'react'
import { toJobs } from '../engine/jobs.ts'
import { revision } from '../engine/leaves.ts'
import { useShape } from '../frame/shape-context.ts'
import { useEngine } from '../use/provider.tsx'
import { useThings, useToCards } from '../use/things.ts'

/** They stand here, so they don't lie anywhere else too. `jobs`: with a space between them. */
export function useStandHere(jobs: string) {
  const { inView } = useShape()
  useEffect(() => {
    const leaves = jobs.split(' ').flatMap((job) => (job ? [inView(job, true)] : []))
    return () => {
      for (const leave of leaves) leave()
    }
  }, [jobs, inView])
}

/** Nothing of that job goes out any more, and nothing of it lies there for a yes. Says if it was too late for that. */
export function useTakesAway() {
  const engine = useEngine(),
    toCards = useToCards()
  return async (job: string): Promise<boolean> => {
    const its = await toJobs(engine, { do: 'stop', id: job }).catch(() => engine.things.jobNow(job))
    let isLate = false
    for (const { card: id } of its?.steps ?? []) {
      const card = id === undefined ? undefined : engine.things.cardNow(id),
        [now = card] =
          card && isGoing(card) ? ((await toCards({ do: 'stop', cards: [revision(card)] }).catch(() => [])) ?? []) : []
      if (now && !isWaiting(now)) isLate = true
      else if (id !== undefined) await toCards({ do: 'drop', id }).catch(() => {})
    }
    return isLate
  }
}

export type Begun = {
  its: Job | undefined
  cards: MyCard[]
  /** It's being written. */ isBusy: boolean
  /** It couldn't be begun. */ why: string | undefined
  /** They have it. */ isOver: boolean
}
/** One thing at a time: whatever is begun next takes the place of the one before. `begun`: if they put this away, it comes back by itself. */
export function useBegins(begun: ((job: string) => void) | undefined) {
  const { jobOf, cards } = useThings(),
    takesAway = useTakesAway(),
    nowRef = useRef<{ run: object; job?: string }>(undefined),
    [now, setNow] = useState<{ job?: string; why?: string }>()
  useStandHere(now?.job ?? '')
  const its = jobOf(now?.job),
    made = its ? cards.filter(({ group }) => group === its.id) : []
  /** What they chose before is off the table, also when its card isn't there yet. */
  const leave = () => {
    const job = nowRef.current?.job
    nowRef.current = undefined
    setNow(undefined)
    if (job) void takesAway(job)
  }
  return {
    now: now && {
      its,
      cards: made,
      isBusy: !now.why && (!its || isWorking(its)),
      why: now.why,
      isOver: made.length > 0 && made.every((card) => isOver(card) && !card.doubt),
    },
    leave,
    async start(begin: () => Promise<string>) {
      leave()
      const run = {}
      nowRef.current = { run }
      setNow({})
      try {
        const job = await begin()
        if (nowRef.current?.run !== run) return void takesAway(job)
        nowRef.current = { run, job }
        setNow({ job })
        begun?.(job)
      } catch (error) {
        if (nowRef.current?.run === run) setNow({ why: asFault(error).says })
      }
    },
  }
}
