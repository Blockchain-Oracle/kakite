// Under what somebody wrote: that day of theirs, and whether they're free then. It's there without being asked for, so it says nothing it doesn't know. What they had put into their calendar along with their answer stands in there, with the way back.
import { titleOf, underOf } from '@kakite/core/kept/step-says'
import type { Thread } from '@kakite/core/inbox/thread'
import type { Step } from '@kakite/core/kept/job'
import { capital } from '@kakite/core/memory/until'
import { RotateCw, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { AppMark } from '../parts/app-mark.tsx'
import { DayLeaf } from '../parts/day-leaf.tsx'
import { DayStrip } from '../parts/day-strip.tsx'
import { Thing } from '../parts/thing.tsx'
import { useDayOf } from '../use/day-of.ts'
import { useEntered } from '../use/entered.ts'
import { useThings } from '../use/things.ts'

type Its = {
  /** What they wrote. */ thread?: Thread | undefined
  /** Without that: the thing they asked for, which put it in there. */ job?: string | undefined
  /** It was under the letter already, and now the answer stands there. */ isStill?: boolean
  /** What they answer. */ said?: string | undefined
}
export function DayBeside({ thread, job, isStill, said }: Its) {
  const { step, undo, again } = useEntered(thread ? { thread } : job ? { job } : undefined) ?? {},
    writes = useThings().jobOf(job)?.writes,
    // Other words may ask for another time.
    asks = writes?.words === said ? writes?.time : undefined,
    its = useDayOf(thread, step, said, asks && { from: Date.parse(asks.from), until: Date.parse(asks.until) }),
    isIn = step?.stands === 'done',
    missed = step && MISSED[step.stands]
  if (!its && !isIn && !missed) return null
  const end =
    undo && its ? (
      <Back says={`Undo: ${its.about}`} title="Undo" does={undo}>
        <Undo2 size={22} aria-hidden />
      </Back>
    ) : (
      step?.stands === 'no' && (
        <Back says={`Try again: ${step.says}`} title="Try again" does={again!}>
          <RotateCw size={21} aria-hidden />
        </Back>
      )
    )
  return (
    <div className="day-beside" aria-busy={its?.isLooking} data-still={isStill ? '' : undefined}>
      {its ? (
        <DayStrip
          strip={its.strip}
          says={missed ? `${step!.says} ${missed}` : its.about}
          told={its.told}
          app={its.app}
          isFree={its.isFree}
          put={its.put}
          end={end}
        />
      ) : (
        // Nobody may read that calendar, so there's no day around it.
        <Thing
          picture={<Picture step={step!} isIn={isIn} />}
          says={titleOf(step!)}
          small={missed ? capital(missed) : underOf(step!)}
          is={missed ? 'missed' : undefined}
          undo={undo}
        >
          {end}
        </Thing>
      )}
    </div>
  )
}
const MISSED: Partial<Record<Step['stands'], string>> = {
  no: 'didn’t get in there',
  unsure: 'may not be in there',
}
export const Back = ({
  says,
  title,
  does,
  children,
}: {
  says: string
  title: string
  does: () => void
  children: ReactNode
}) => (
  <button type="button" className="thing-back" aria-label={says} title={title} onClick={does}>
    {children}
  </button>
)
/** What isn't there has no day yet. */
const Picture = ({ step: { when, app = '', logo }, isIn }: { step: Step; isIn: boolean }) =>
  isIn && when ? (
    <>
      <DayLeaf when={when} />
      <AppMark small app={logo} name={app} />
    </>
  ) : (
    <AppMark app={logo} name={app} />
  )
