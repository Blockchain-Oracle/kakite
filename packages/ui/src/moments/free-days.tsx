// The days they could ask somebody for, as leaves of a calendar. Press one, or sign which.
import { use, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useInFront } from '../frame/shape-context.ts'
import { PersonMark } from '../parts/app-mark.tsx'
import { DayLeaf } from '../parts/day-leaf.tsx'
import { usePasses } from '../use/passes.ts'
import { useSlots } from '../use/slots.ts'
import { OwnSays } from './sign-it.tsx'

/** Three days want comparing, and maybe a look somewhere else. */
const COMPARE_MS = 24_000

type Press = { says: string; does: () => void }
export function FreeDays({
  name,
  logo,
  small,
  told,
  days,
  choose,
  heard,
  done,
  children,
}: {
  name: string
  logo: string | undefined
  small: string
  /** All of them in one sentence. */ told: string
  days: readonly (Press & { /** "2027-01-05" */ day: string; /** "13:00" */ hour: string })[]
  /** Whoever is asked picks one. */ choose: Press | undefined
  heard: (said: string) => '' | undefined
  done: () => void
  children?: ReactNode
}) {
  const onPaper = use(AnswerOnPaper),
    { starts } = useSlots(),
    lets = choose && (
      <span className="waits-answers">
        <button type="button" onClick={choose.does}>
          {choose.says}
        </button>
      </span>
    )
  useInFront({ said: () => undefined, heard })
  usePasses(onPaper ? undefined : COMPARE_MS, done)
  return (
    <div className="reply hangs waits-person free-days">
      <article className="letter approval">
        <div className="who">
          <PersonMark name={name} logo={logo} />
          <span>
            <b dir="auto">{name}</b>
            <small>{small}</small>
          </span>
        </div>
        <OwnSays words={told} />
        <div className="leaves" role="group" aria-label={told}>
          {days.map(({ day, says, hour, does }, i) => (
            <button
              key={day}
              type="button"
              style={{ '--i': i } as CSSProperties}
              aria-label={says}
              title={says}
              onClick={does}
            >
              <DayLeaf when={day} />
              <b>{hour}</b>
            </button>
          ))}
        </div>
        {children}
        {lets && (
          <div className="inbox-foot" data-away={starts ? '' : undefined}>
            {starts ? createPortal(lets, starts) : lets}
          </div>
        )}
      </article>
    </div>
  )
}
