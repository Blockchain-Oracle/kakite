// The camera in its black shape: your picture, the line that moves with your hands, and what it has to say. It has a size from the
// first moment, with or without a picture. So there's one look for all of it: opening, watching, reading, and everything that goes wrong.
import type { Side } from '@kakite/core/signing/watching'
import type { Turn } from '@kakite/core/signing/turn'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useAudience } from '../../data/audience.ts'
import { Movement } from '../../parts/moving-line.tsx'
import type { CameraSize } from '../camera-size.ts'

/** The very picture that's sent, turned round like a mirror. */
export function Shown({ picture }: { picture: HTMLElement }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.replaceChildren(picture)
  }, [picture])
  return <div className="mirror" ref={box} aria-hidden />
}

type Props = {
  picture?: HTMLCanvasElement | HTMLVideoElement | undefined
  /** Without it there's no line: it can't see you. */
  moves?: Pick<Turn, 'moves'> | undefined
  reads?: boolean
  size?: CameraSize | undefined
  /** What it says needs you, so it's big until it's gone. */
  isTrouble?: boolean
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
      data-portrait={picture instanceof HTMLCanvasElement && picture.height > picture.width ? '' : undefined}
      onPointerEnter={size?.enter}
      onPointerLeave={size?.leave}
    >
      <div className="you-here">
        {picture && !sharing && (
          <>
            <Shown key={picture.tagName} picture={picture} />
            <span className="watch-me">You</span>
          </>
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
            <button type="button" aria-label="The left one is me" onClick={() => pick('left')} />
            <button type="button" aria-label="The right one is me" onClick={() => pick('right')} />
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
