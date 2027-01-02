// They've seen what it is and when, and pressed that it goes into their calendar. So it stands there from that press on, and gets its arrow as soon as it's really in.
import { asFault } from '@kakite/core/faults'
import { isWorking } from '@kakite/core/kept/job'
import { asksToPut, noTimeYet, type Puts } from '@kakite/core/kept/puts'
import { newStore } from '@kakite/core/store'
import { dayAndTime } from '@kakite/core/when'
import { useEffect, useEffectEvent } from 'react'
import type { Engine } from '../engine/engine.ts'
import { begin } from '../engine/jobs.ts'
import { DayLeaf } from '../parts/day-leaf.tsx'
import { Thing } from '../parts/thing.tsx'
import { useStore } from '../use/store.ts'
import { useThings } from '../use/things.ts'
import { JobIn } from './job.tsx'
import { Line } from './line.tsx'

/** It's begun by the press itself, and never because something came on the screen. */
export function putsIntoCalendar(engine: Engine, puts: Puts, begun?: (job: string) => void) {
  const now = newStore<{ job?: string; why?: string }>({}),
    go = () => {
      now.set({})
      void begin(engine, asksToPut(puts), { puts }).then(
        (job) => {
          now.set({ job })
          begun?.(job)
        },
        (error: unknown) => now.set({ why: asFault(error).says }),
      )
    }
  go()
  return { puts, now, again: go }
}
export type IntoIt = ReturnType<typeof putsIntoCalendar>

export function IntoCalendar({
  its: { puts, now, again },
  isIn,
  done,
}: {
  its: IntoIt
  isIn?: () => void
  done: () => void
}) {
  const { job: id, why } = useStore(now),
    job = useThings().jobOf(id),
    isThere = Boolean(job?.steps.some(({ stands }) => stands === 'done')),
    tells = useEffectEvent(() => isIn?.())
  useEffect(() => {
    if (isThere) tells()
  }, [isThere])
  if (why) return <Line says={why} stays="waits" again={again} gone={done} />
  if (id && job && (isThere || !isWorking(job))) return <JobIn id={id} done={done} />
  const when = 'day' in puts ? puts.day : puts.start
  return (
    <article className="reply job does">
      <div className="job-parts">
        <div className="job-part" data-goes role="status">
          <Thing
            picture={<DayLeaf when={when} />}
            says={puts.title}
            small={'day' in puts ? noTimeYet(puts) : dayAndTime(when)}
          />
        </div>
      </div>
    </article>
  )
}
