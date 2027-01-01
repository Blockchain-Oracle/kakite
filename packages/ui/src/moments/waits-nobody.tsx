// Nobody waits, or everybody answered. It says where it looked, so that it's true.
import { isCalendar } from '@kakite/core/day/event'
import { saysNobody } from '@kakite/core/inbox/says'
import type { InboxLooks } from '../engine/inbox.ts'
import type { Place } from '../engine/looks.ts'
import { Line } from './line.tsx'
import { Wrong } from './inbox-wrong.tsx'

const NOBODY_MS = 6_000

export function Nobody({
  its: { asks, cannot, again },
  places,
  isHeld,
  done,
}: {
  its: InboxLooks
  places: readonly Place[]
  /** Somebody's answer still goes out under it. */ isHeld: boolean
  done: () => void
}) {
  const wrong = places.filter(({ is }) => is === 'silent' || is === 'out'),
    fine = places.filter((one) => !wrong.includes(one)),
    says = saysNobody({
      asks,
      fine: fine.map(({ label }) => label),
      isMissing: wrong.length > 0,
      isPart: fine.some(({ is }) => is === 'partly'),
      cannot,
      isInvites: places.every(({ app }) => isCalendar(app)),
    })
  return (
    <div className="inbox-nothing">
      {fine.length > 0 && (
        <Line
          key={String(isHeld)}
          says={says.says}
          small={says.small || undefined}
          {...(wrong.length || isHeld ? { stays: 'waits' as const } : { lasts: NOBODY_MS })}
          gone={done}
        />
      )}
      {wrong.map((place, i) => (
        <Wrong key={place.at} place={place} again={again} isBeside={i > 0 || fine.length > 0} gone={done} />
      ))}
    </div>
  )
}
