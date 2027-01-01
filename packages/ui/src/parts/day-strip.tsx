// A day as a strip, from morning to night: what's in it, and the time it's about. It's read at one glance, so nobody has to go through a calendar.
import type { Strip } from '@kakite/core/day/strip'
import type { CSSProperties, ReactNode } from 'react'
import { AppMark } from './app-mark.tsx'
import { DayLeaf } from './day-leaf.tsx'
import { Face } from './face.tsx'

const at = ({ left, width = 0, was }: { left: number; width?: number; was?: { left: number } }) =>
  ({
    '--left': `${left * 100}%`,
    '--wide': `${width * 100}%`,
    ...(was && { '--was': `${was.left * 100}%` }),
  }) as CSSProperties

export function DayStrip({
  strip: { day, bars, hours, mark },
  says,
  told,
  app,
  isFree,
  put,
  link,
  end,
}: {
  strip: Strip
  /** What the strip is about. */ says: string
  /** All of it, for somebody who hears the page. */ told: string
  app?: string | undefined
  /** The time it's about is theirs. */ isFree?: boolean | undefined
  /** Something was just put there. Its name, when there's room for it. */ put?: string | undefined
  /** Where the thing itself is. The leaf leads there. */ link?: string | undefined
  /** At the end of its line, like the arrow back. */ end?: ReactNode
}) {
  const leaf = (
    <>
      <DayLeaf when={day} />
      {app && <AppMark small app={app} name="" />}
    </>
  )
  return (
    <div className="day-strip">
      {link ? (
        <a
          className="day-strip-leaf"
          href={link}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open “${says}” in your calendar`}
          title="Open it in your calendar"
        >
          {leaf}
        </a>
      ) : (
        <span className="day-strip-leaf">{leaf}</span>
      )}
      <div>
        <p className="day-strip-says">
          <b>{says}</b>
          {end}
        </p>
        <div className="day-track" role="img" aria-label={told}>
          {bars.map(({ key, name, face, isShort, isLight, isIt, lane, ...place }) => (
            <span
              key={key}
              className="day-bar"
              style={at(place)}
              data-lane={lane}
              data-light={isLight ? '' : undefined}
              data-face={face ? '' : undefined}
              data-it={isIt ? '' : undefined}
              data-goes={place.was ? '' : undefined}
            >
              {face ? <Face name={face} /> : !isShort && <span dir="auto">{name}</span>}
            </span>
          ))}
          {mark && (isFree || put !== undefined) && (
            <span className="day-slot" data-in={put === undefined ? undefined : ''} style={at(mark)}>
              <span dir="auto">{put ?? 'Free'}</span>
            </span>
          )}
          {mark && <i className="day-reach" style={at({ left: 0, width: mark.left })} />}
        </div>
        <div className="day-hours" aria-hidden>
          {hours.map(({ says: hour, left, isIt }) => (
            <i key={left} data-it={isIt ? '' : undefined} data-first={left === 0 ? '' : undefined} style={at({ left })}>
              {hour}
            </i>
          ))}
        </div>
      </div>
    </div>
  )
}
