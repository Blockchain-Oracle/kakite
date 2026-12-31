// Somebody opened the link and stands at the door. Nobody comes in without a press here.
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { letsIn, useKnocks } from '../data/link-talk.ts'
import { useAudience } from '../data/audience.ts'
import { Button } from '../parts/button.tsx'
import { buzz } from './needs-you.tsx'
import { addressOf } from '@kakite/core/places'
import { useWhere } from '../parts/which-window.tsx'

/** More than this many, and the others wait behind a number. */
const SHOWN = 3
type Knocks = readonly { id: string; name: string }[]

export function Door({ knocks, comes }: { knocks: Knocks; /** Somebody was let in. */ comes?: () => void }) {
  const client = useQueryClient(),
    shown = knocks.slice(0, SHOWN),
    more = knocks.length - shown.length
  if (!knocks.length) return null
  return (
    <ul className="at-door" aria-label="At the door" aria-live="polite">
      {shown.map(({ id, name }) => (
        <li key={id}>
          <i className="who-face none" aria-hidden>
            {[...name][0]?.toUpperCase()}
          </i>
          <span>
            <b dir="auto">{name}</b>
            <small>is at the door</small>
          </span>
          <div className="gap">
            <Button
              onClick={() => {
                void letsIn(client, id, 'in')
                comes?.()
              }}
            >
              Let in
            </Button>
            <Button look="plain" onClick={() => void letsIn(client, id, 'no')}>
              Not now
            </Button>
          </div>
        </li>
      ))}
      {more > 0 && (
        <li className="more-at-door">
          {more} more {more === 1 ? 'is' : 'are'} waiting
        </li>
      )}
    </ul>
  )
}

/** On every other page of Kakite. */
export function AtTheDoor() {
  const { quiet } = useAudience()
  const { place, go } = useWhere(),
    knocks = useKnocks(),
    isThere = place === 'meetings',
    first = knocks[0]?.id
  useEffect(() => {
    if (first) buzz()
  }, [first])
  return isThere || !knocks.length ? null : (
    <div className="door-over">
      {quiet ? (
        <Button onClick={() => go(addressOf('meetings'))}>See who’s waiting</Button>
      ) : (
        <Door knocks={knocks} comes={() => go(addressOf('meetings'))} />
      )}
    </div>
  )
}
