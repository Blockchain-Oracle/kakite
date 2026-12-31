// The black box is you. Lift your hands and it comes down on the same place where somebody signs to you: your picture, your words, and whether they've been said.
import { TALK } from '@kakite/core/talk/numbers'
import type { Talk, TalkNow, Yours as Line } from '@kakite/core/talk/talk'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useAudience } from '../look/audience.ts'
import type { Hands } from '../engine/hands.ts'
import { useHandsNow } from '../use/hands.ts'
import { Shown } from '../frame/signing/frame.tsx'
import { seesNothing, troubleIn } from '../frame/signing/trouble.tsx'
import { Movement } from '../parts/moving-line.tsx'
import { Lingers } from '../parts/lingers.tsx'
import { useStays } from '../parts/stays.ts'
import { onItsWay } from './beside.ts'
import { useFits } from './fits.ts'
import { TypeToThem } from './type-to-them.tsx'

const MOST = 44,
  LEAST = 18,
  /** The last word is read before it goes up again. */ STAYS_MS = 900,
  READS_THIS_MS = 5_000

/** While it's said, the line isn't your hands any more, it's the voice. And it lies still while nobody can see you. */
const NO_HANDS = { moves: [] }

export type YoursNow = ReturnType<typeof useYours>
/** What stands in the black, and whether it's down. The stage asks, because nothing else may stand in that place then. */
export function useYours({
  talk,
  now,
  hands,
  isTyping = false,
  stopsTyping = () => {},
  isTheirTurn = false,
  types,
}: {
  talk: Talk
  now: TalkNow
  hands: Hands | undefined
  isTyping?: boolean
  stopsTyping?: () => void
  /** Somebody who doesn't sign shows a sign to the camera. */ isTheirTurn?: boolean
  /** What's typed is something else than words for them. */ types?:
    | { says: string; takes: (what: string) => void }
    | undefined
}) {
  const its = useHandsNow(hands),
    turn = its?.turn,
    line = onItsWay(now.lines),
    missed = useMissed(its?.missed),
    isSigning = Boolean(turn?.begun),
    reads = Boolean(its?.isReading) && !isSigning,
    trouble = turn && turn.phase !== 'opening' ? troubleIn(turn, true) : undefined
  const inside = whatIsIn(),
    isDown = useStays(Boolean(inside), STAYS_MS)
  return { inside, isDown, hands, turn, line, reads, isTyping, isTheirTurn }
  function whatIsIn(): ReactNode {
    if (isTyping) return <TypeToThem talk={talk} close={stopsTyping} instead={types} />
    if (now.taken)
      return (
        <Mine key="taken" note={now.taken.isBegun ? 'Stopped. They heard the beginning.' : 'Not said. Sign it again.'}>
          <s>{now.taken.words}</s>
        </Mine>
      )
    if (isSigning) return <Mine key="signs">{turn?.words && <span data-coming="">{turn.words}</span>}</Mine>
    if (line) return <OnItsWay key={line.id} talk={talk} line={line} isSeen={Boolean(hands)} />
    if (reads) return <Mine key="reads">{turn?.words && <span data-coming="">{turn.words}</span>}</Mine>
    if (trouble)
      return (
        <Mine key="trouble" isKakite>
          {trouble}
          {turn?.blind && (
            <button type="button" onClick={hands?.done}>
              I’m done
            </button>
          )}
        </Mine>
      )
    if (missed)
      return (
        <Mine key="missed" isKakite note="Sign it once more, or type it.">
          {missed === 'nothing' ? 'I couldn’t read that.' : missed.says}
        </Mine>
      )
    if (isTheirTurn)
      return (
        <Mine key="theirs" isKakite note="Turn the computer a little, so it sees them.">
          Show the sign to the camera.
        </Mine>
      )
    if (now.wants)
      return (
        <Mine key="wants" isKakite note="I wait for your hands.">
          Your turn.
        </Mine>
      )
    return undefined
  }
}

export function Yours({ its: { inside, isDown, hands, turn, line, reads, isTyping, isTheirTurn } }: { its: YoursNow }) {
  const { sharing } = useAudience()
  return (
    <div
      className="yours"
      data-unseen={hands ? undefined : ''}
      data-down={isDown ? '' : undefined}
      data-typing={isTyping ? '' : undefined}
    >
      {turn?.picture && !sharing && (
        <div className="yours-picture">
          <Shown picture={turn.picture} />
          <span className="yours-who">{isTheirTurn ? 'Them' : 'You'}</span>
          {turn.help === 'two' && hands && (
            <div className="yours-which">
              {(['left', 'right'] as const).map((side) => (
                <button key={side} type="button" aria-label={`I’m on the ${side}`} onClick={() => hands.pick(side)} />
              ))}
            </div>
          )}
        </div>
      )}
      {hands && turn && !seesNothing(turn) && !line && <Movement turn={hands} reads={reads} />}
      {line?.is === 'saying' ? <Movement turn={NO_HANDS} reads /> : !hands && !isDown && <Movement turn={NO_HANDS} />}
      {isDown && (
        <div className="yours-in" role="status">
          <Lingers>{inside}</Lingers>
        </div>
      )}
    </div>
  )
}

/** It says so for a moment, and then it's out of the way: nothing has to be pressed. */
function useMissed<T>(missed: T | undefined) {
  const [seen, setSeen] = useState<T>()
  useEffect(() => {
    if (missed === undefined) return
    const goes = setTimeout(() => setSeen(() => missed), READS_THIS_MS)
    return () => clearTimeout(goes)
  }, [missed])
  return missed === seen ? undefined : missed
}

function Mine({
  children,
  note,
  isKakite = false,
}: {
  children: ReactNode
  note?: string
  /** It says this itself. */ isKakite?: boolean
}) {
  const box = useFits<HTMLDivElement>(MOST, LEAST)
  return (
    <>
      <div className="yours-words" ref={box} data-kakite={isKakite ? '' : undefined}>
        <p dir="auto">{children}</p>
      </div>
      {note && <small>{note}</small>}
    </>
  )
}

/** It stands there for a moment before anybody hears it. The line shows how long. Then each word turns white as it's said. */
function OnItsWay({
  talk,
  line,
  isSeen,
}: {
  talk: Talk
  line: Line
  /** Without a camera hands can't take it back, and Stop still does. */ isSeen: boolean
}) {
  const { is, words, theirs, upTo, holdsMs = TALK.holdsMs.signed } = line,
    heard = theirs ? Math.round((upTo / theirs.length) * words.length) : upTo
  return (
    <>
      <Mine>
        <b>{words.slice(0, heard)}</b>
        {words.slice(heard)}
      </Mine>
      <div className="yours-stop" data-is={is} style={{ '--for': `${holdsMs}ms` } as CSSProperties}>
        <span>
          {is === 'held' && isSeen
            ? 'Wrong? Lift your hands again.'
            : is === 'waits'
              ? 'I say it when they’ve finished.'
              : ''}
        </span>
        <button type="button" onClick={talk.takeBack}>
          Stop
        </button>
      </div>
    </>
  )
}
