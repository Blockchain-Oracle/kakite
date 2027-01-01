// Something in their calendar gets another time: that day of theirs, and in it it goes from where it stood to where it is now. The same once it's done, and on the card that waits for a yes.
import { shortName, type Moved } from '@kakite/core/day/moved'
import { dayAndTime } from '@kakite/core/when'
import { Undo2 } from 'lucide-react'
import { AppMark } from '../parts/app-mark.tsx'
import { DayLeaf } from '../parts/day-leaf.tsx'
import { DayStrip } from '../parts/day-strip.tsx'
import { Thing } from '../parts/thing.tsx'
import { useDayMoved } from '../use/day-of.ts'
import { Back } from './day-beside.tsx'

type Its = {
  moved: Moved
  /** They took it back, so it goes the other way. */ isBack?: boolean
  app: string | undefined
  /** Where it is in their calendar. */ link?: string | undefined
  undo?: (() => void) | undefined
}
export function DayMoved({ moved, isBack = false, app = '', link, undo }: Its) {
  const { about, strip, told } = useDayMoved(moved, isBack),
    at = (isBack ? moved.from : moved.to).at
  // Nobody may read that calendar, so there's no day around it.
  if (!strip)
    return (
      <Thing
        picture={
          <>
            <DayLeaf when={at} />
            <AppMark small app={app} name="" />
          </>
        }
        says={shortName(moved)}
        small={dayAndTime(at)}
        link={link}
        undo={undo}
      />
    )
  return (
    <div className="day-beside">
      <DayStrip
        key={String(isBack)}
        strip={strip}
        says={about}
        told={told}
        app={app}
        link={link}
        end={
          undo && (
            <Back says={`Undo: ${about}`} title="Undo" does={undo}>
              <Undo2 size={22} aria-hidden />
            </Back>
          )
        }
      />
    </div>
  )
}
