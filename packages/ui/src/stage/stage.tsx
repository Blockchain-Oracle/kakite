// Where a talk is drawn: whoever signs, you, and the words, in one black shape. On its own page it's large, over your other apps it's small, and while nobody says anything it's one line. Who stands where, core decides.
import { whoStandsWhere, type Size, type Space } from '@kakite/core/talk/who-stands-where'
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { Movement, RoomLine } from '../parts/moving-line.tsx'
import { useEngine } from '../use/provider.tsx'
import { SmallFoot } from './foot.tsx'
import type { OnStage } from './on-stage.ts'
import { OneLine } from './one-line.tsx'
import { SignerSpot } from './signer-spot.tsx'
import { Words } from './words.tsx'
import { You } from './you.tsx'

/** While it's said, the line isn't your hands any more, it's the voice. */
const THE_VOICE = { moves: [] }

export function Stage({
  on,
  size,
  space,
  larger,
  opens,
  card,
}: {
  on: OnStage
  size: Size
  space: Space
  /** To the talk's own page. */ larger: () => void
  /** The one line was pressed. */ opens: () => void
  card?: ReactNode
}) {
  const engine = useEngine(),
    { talk, now, hands, signer, stands, seats, isTheirSign, isReading } = on,
    { lines, people } = now,
    isTyping = stands.is === 'types'
  // Whoever says their name is known by it from then on, wherever the talk is drawn.
  useEffect(() => engine.table.takesNames(talk, { lines, people }), [engine, talk, lines, people])

  const at = whoStandsWhere(size, space, {
    hasSigner: Boolean(signer) && !isTyping && !isTheirSign,
    // A camera that doesn't come has no picture, and under the words it says why.
    camera: Boolean(hands) && on.turn?.phase !== 'failed',
    isYours: on.isYours,
    hasAnswer: !hands || seats.length > 0,
  })
  const shape = {
    '--wide': `${at.width}px`,
    '--high': `${at.height}px`,
    '--housing-high': `${space.housing}px`,
    '--from': `${at.words.from}px`,
    '--to': `${at.words.to}px`,
    ...(at.picture && { '--picture': `${at.picture.width}px`, '--picture-high': `${at.picture.height}px` }),
    ...(at.you && { '--you': at.you }),
  } as CSSProperties
  const isHeld = stands.is === 'yours'
  return (
    <section
      className="on-stage"
      aria-label="Your conversation"
      style={shape}
      data-size={size}
      data-is={stands.is}
      data-tall={at.isTall ? '' : undefined}
      data-alone={at.picture ? undefined : ''}
      data-still={on.stopped || now.deaf ? '' : undefined}
      data-voice={isHeld && stands.line.is === 'saying' ? '' : undefined}
    >
      {size === 'line' ? (
        <OneLine on={on} opens={opens} />
      ) : (
        <>
          {at.picture && (
            <div className="stage-picture" data-who={at.picture.who}>
              {at.picture.who === 'signer' && signer && <SignerSpot signer={signer} />}
              {hands && on.turn?.phase !== 'failed' && <You on={on} isCorner={at.picture.who === 'signer'} />}
              {isTheirSign && (
                <button
                  type="button"
                  className="stage-their-sign"
                  data-back=""
                  onClick={() => engine.stage.theySign(false)}
                >
                  It’s me again
                </button>
              )}
              {size === 'page' && at.picture.who === 'signer' && hands && now.people.length < 2 && (
                <button type="button" className="stage-their-sign" onClick={() => engine.stage.theySign()}>
                  They want to sign
                </button>
              )}
            </div>
          )}
          <div className="stage-words" data-is={stands.is}>
            <Words on={on} isLarge={size === 'page'} card={card} />
          </div>
          {!isTyping &&
            (isHeld ? (
              // Until it's said, the line that runs out stands there, and a second one would lie on top of it.
              stands.line.is === 'saying' && <Movement turn={THE_VOICE} reads />
            ) : hands && on.isYours ? (
              <Movement turn={hands} reads={isReading} />
            ) : (
              <RoomLine talk={talk} className="" />
            ))}
          {size === 'small' && !isHeld && !isTyping && <SmallFoot on={on} larger={larger} />}
        </>
      )}
    </section>
  )
}
