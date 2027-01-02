// Somebody signs a call, or what plays in another app: where they stand, and the black part under them.
import { type OpenSigner } from '@kakite/core/signing/signer'
import { X } from 'lucide-react'
import { useRef, useState, type CSSProperties, type PointerEvent as Pressed, type ReactNode } from 'react'
import { dragThreshold } from '../use/edge.ts'
import { useEngine } from '../use/provider.tsx'
import { useShown } from '../use/shown.ts'
import { useStands } from '../use/signs.ts'

/** Where they stand, and the black part under them. They can be dragged to where nothing is behind them. */
export function Stand({
  says,
  signer,
  isThere = false,
  beside,
  close,
}: {
  says: ReactNode
  signer?: OpenSigner | undefined
  isThere?: boolean
  /** The free room next to the call, until they've put them somewhere themselves. */ beside?:
    | { right: number; bottom: number }
    | undefined
  close: () => void
}) {
  const engine = useEngine()
  const kept = useStands(),
    place = kept.inCall ?? beside,
    it = useRef<HTMLElement>(null),
    shown = useShown(signer?.seen),
    from = useRef<{ x: number; y: number; right: number; bottom: number; isMoving: boolean }>(undefined),
    [moved, setMoved] = useState<{ right: number; bottom: number }>()
  const down = (press: Pressed) => {
    const now = it.current?.getBoundingClientRect()
    if (!now || press.button || (press.target as Element).closest('button')) return
    press.currentTarget.setPointerCapture(press.pointerId)
    from.current = {
      x: press.clientX,
      y: press.clientY,
      right: innerWidth - now.right,
      bottom: innerHeight - now.bottom,
      isMoving: false,
    }
  }
  const move = (press: Pressed) => {
    const began = from.current,
      now = it.current
    if (!began || !now) return
    const x = press.clientX - began.x,
      y = press.clientY - began.y
    if (!began.isMoving && Math.hypot(x, y) < dragThreshold) return
    began.isMoving = true
    setMoved({
      right: Math.min(Math.max(0, began.right - x), innerWidth - now.offsetWidth),
      bottom: Math.min(Math.max(0, began.bottom - y), innerHeight - now.offsetHeight),
    })
  }
  const up = () => {
    if (from.current?.isMoving && moved) engine.signs.put({ inCall: moved })
    from.current = undefined
    setMoved(undefined)
  }
  const at = moved ?? place
  return (
    <section
      ref={it}
      className="signer"
      aria-label="The signer"
      data-size={kept.size}
      data-side={at ? undefined : kept.side}
      data-there={isThere ? '' : undefined}
      data-moves={moved ? '' : undefined}
      style={at ? ({ '--right': `${at.right}px`, '--bottom': `${at.bottom}px` } as CSSProperties) : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className="stands" aria-hidden>
        {signer && <canvas ref={shown} />}
      </div>
      <div className="under">
        <button type="button" className="away" aria-label="Stop signing" onClick={close}>
          <X size={19} aria-hidden />
        </button>
        {says}
      </div>
    </section>
  )
}
