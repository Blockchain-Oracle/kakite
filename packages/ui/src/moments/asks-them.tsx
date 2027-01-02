// What they picked for somebody: it stands there at once, with the line running under it, and a moment later it's the card that waits for their yes. In the bin it lies a moment longer.
import { isWaiting } from '@kakite/core/cards/card'
import type { Span } from '@kakite/core/day/asked'
import { besideTime } from '@kakite/core/day/beside-time'
import type { Event } from '@kakite/core/day/event'
import type { At } from '@kakite/core/deeds/deed'
import { leavesLetter } from '@kakite/core/inbox/which-letter'
import type { MyCard } from '@kakite/core/kept/kept'
import { saidToJob } from '@kakite/core/kept/job'
import type { Writes } from '@kakite/core/kept/writes'
import { useState } from 'react'
import { PartOf } from '../frame/shape-context.ts'
import { PersonMark } from '../parts/app-mark.tsx'
import { DayStrip } from '../parts/day-strip.tsx'
import { usePasses } from '../use/passes.ts'
import { useToCards } from '../use/things.ts'
import type { Begun } from './begins.ts'
import { CardOpen } from './card.tsx'
import { JobIn } from './job.tsx'
import { joined, useJoined } from './joined.ts'
import { Line } from './line.tsx'
import { ThrownAway } from './thrown-away.tsx'

const CARD = 'card',
  /** "Sent" can be read in that. */ SENT_MS = 3_200

type Its = {
  writes: Pick<Writes, 'words' | 'about' | 'time'>
  name: string
  logo: string | undefined
  now: Begun | undefined
  /** What's on those days, as it was read a moment ago. */ day?: {
    events: readonly Event[]
    here: At & { isSure: boolean }
  }
  again: () => void
  /** Before it's a card, back to where they picked it. */ stop: () => void
  /** They mean another one after all. Nothing, when it's about something else. */ other?: (
    said: string,
  ) => '' | undefined
  done: () => void
}
export function AsksThem({ now, other, stop, done, ...its }: Its) {
  const toCards = useToCards(),
    card = now?.cards[0],
    [last, setLast] = useState<MyCard>()
  if (card && card !== last) setLast(card)
  const isThrown = !card && last !== undefined && isWaiting(last),
    { putOf } = useJoined((of) =>
      joined(of(CARD), [], (said) => {
        if (card && !isWaiting(card)) return undefined
        if (!card && !isThrown && saidToJob(said) === 'stop') return (stop(), '')
        if (leavesLetter(said) === 'close') return (done(), '')
        return other?.(said)
      }),
    )
  usePasses(now?.isOver ? SENT_MS : undefined, done)
  return (
    <PartOf value={putOf(CARD)}>
      <div className="reply hangs waits-person" data-goes={now?.isBusy && !card ? '' : undefined}>
        {card ? (
          <CardOpen card={card} from="home" isStill />
        ) : isThrown ? (
          <ThrownAway
            cards={[last]}
            back={() => void toCards({ do: 'undrop', id: last.id }).catch(() => {})}
            over={done}
          />
        ) : now?.its && !now.isBusy && !last ? (
          // It has a question, or something went wrong.
          <JobIn id={now.its.id} done={done} />
        ) : (
          <Written {...its} why={now?.why} />
        )}
      </div>
    </PartOf>
  )
}

function Written({
  writes: { words, about, time },
  name,
  logo,
  day,
  why,
  again,
}: Pick<Its, 'writes' | 'name' | 'logo' | 'day' | 'again'> & { why: string | undefined }) {
  const span: Span | undefined = time && { from: Date.parse(time.from), until: Date.parse(time.until) },
    beside = span && day && besideTime(span, day.events, day.here)
  return (
    <article className="letter approval" data-single>
      <div className="who">
        <PersonMark name={name} logo={logo} />
        <span>
          <b dir="auto">{name}</b>
          <small>{about}</small>
        </span>
      </div>
      {beside && (
        <div className="day-beside">
          <DayStrip
            strip={beside.strip}
            says={beside.about}
            told={beside.told}
            app={day?.events[0]?.app}
            isFree={beside.isFree}
          />
        </div>
      )}
      <div className="approval-copy">
        <p className="exact" dir="auto" data-reads={why ? undefined : ''}>
          <span>{words}</span>
        </p>
      </div>
      {why && <Line isBeside says={why} again={again} />}
    </article>
  )
}
