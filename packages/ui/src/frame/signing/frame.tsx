// The camera in its black shape: your picture, the line that moves with your hands, and what it has to say. It has a size from the
// first moment, with or without a picture. So there's one look for all of it: opening, watching, reading, and everything that goes wrong.
import type { Seen } from '@kakite/core/signing/seen'
import type { Side } from '@kakite/core/signing/watching'
import type { Turn } from '@kakite/core/signing/turn'
import { VideoOff, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAudience } from '../../look/audience.ts'
import { Movement } from '../../parts/moving-line.tsx'
import { useShown } from '../../use/shown.ts'
import type { CameraSize } from '../../use/size.ts'

/** The very picture that's sent, turned round like a mirror. */
export function Shown({ picture }: { picture: Seen }) {
  const place = useShown(picture)
  return (
    <div className="mirror" aria-hidden>
      <canvas ref={place} data-turned={picture.isTurned ? '' : undefined} />
    </div>
  )
}

type Props = {
  picture?: Seen | undefined
  /** Without it there's no line: it can't see you. */
  moves?: Pick<Turn, 'moves'> | undefined
  reads?: boolean
  size?: CameraSize | undefined
  /** What it says needs you, so it's big until it's gone. */
  isTrouble?: boolean
  /** There's no camera to be had. */
  hasNone?: boolean
  /** It can be pushed along the top edge. */
  canMove?: boolean
  /** Two people are in the picture. You press yourself. */
  pick?: ((side: Side) => void) | undefined
  /** Said, but not shown: what everybody who sees the screen can see already. */
  quietly?: string | undefined
  says?: ReactNode
  /** What can be pressed under it. */
  acts?: ReactNode
  closes?: string
  close: () => void
}
export function CameraFrame({
  picture,
  moves,
  reads = false,
  size,
  isTrouble = false,
  hasNone = false,
  canMove = false,
  pick,
  quietly,
  says,
  acts,
  closes = 'Close the camera',
  close,
}: Props) {
  // The others on a shared screen don't need to see you twice.
  const { sharing } = useAudience(),
    small = !isTrouble && Boolean(sharing || size?.small)
  return (
    <div
      ref={size?.panel}
      className="watch-panel"
      data-size={small ? 'small' : 'big'}
      data-unseen={moves ? undefined : ''}
      data-portrait={picture?.isTall ? '' : undefined}
      onPointerEnter={size?.enter}
      onPointerLeave={size?.leave}
    >
      <div className="you-here">
        {picture && !sharing && (
          <>
            <Shown picture={picture} />
            <span className="watch-me">You</span>
          </>
        )}
        {hasNone && (
          <span className="no-camera">
            <VideoOff size={40} strokeWidth={1.8} aria-hidden />
          </span>
        )}
        {moves && <Movement turn={moves} reads={reads} />}
        {canMove && (
          <span className="sr" id="move-desk-camera">
            On a wide screen, drag along the top or use the arrow keys. Home centers the camera.
          </span>
        )}
        {size && !isTrouble && (
          <button
            type="button"
            className="fold-camera"
            aria-expanded={!small}
            aria-describedby={canMove ? 'move-desk-camera' : undefined}
            aria-label={small ? 'Expand camera' : 'Shrink camera'}
            onClick={size.toggle}
          />
        )}
        {pick && (
          <div className="pick-you">
            <button type="button" aria-label="The left one" onClick={() => pick('left')} />
            <button type="button" aria-label="The right one" onClick={() => pick('right')} />
          </div>
        )}
        <button type="button" className="shut" aria-label={closes} onClick={close}>
          <X size={15} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      {quietly && (
        <span className="sr" role="status">
          {quietly}
        </span>
      )}
      {(says || acts) && (
        <div className="watch">
          {says && <div role="status">{says}</div>}
          {acts && <div className="pills">{acts}</div>}
        </div>
      )}
    </div>
  )
}

export const TypeToAsk = ({ type }: { type: () => void }) => (
  <button type="button" onClick={type}>
    Type to ask
  </button>
)
