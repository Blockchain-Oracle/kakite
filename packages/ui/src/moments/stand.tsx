// Where the signer stands, and the black part under them.
import { type OpenSigner } from '@kakite/core/signing/signer'
import { X } from 'lucide-react'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as Pressed,
  type ReactNode,
} from 'react'
import { dragThreshold } from '../use/edge.ts'
import { useEngine } from '../use/provider.tsx'
import { useShown } from '../use/shown.ts'
import { useStands } from '../use/signs.ts'

/** Where they stand, and the black part under them. They can be dragged to where nothing is behind them. */
export function Stand({
  says,
  signer,
  isComing,
  isThere = false,
  isAlone = false,
  isInCall = false,
  beside,
  close,
}: {
  says: ReactNode
  signer?: OpenSigner | undefined
  /** Or there already. Without them nothing makes way: what's written is all there is. */ isComing: boolean
  isThere?: boolean
  /** They want signs and not both. What's written waits until this is over. */ isAlone?: boolean
  /** Escape is for the call, and nothing else makes way for them. */ isInCall?: boolean
  /** The free room next to the call, until they've put them somewhere themselves. */ beside?:
    | { right: number; bottom: number }
    | undefined
  close: () => void
}) {
  const engine = useEngine()
  const kept = useStands(),
    place = isInCall ? { ...kept, right: undefined, bottom: undefined, ...(kept.inCall ?? beside) } : kept,
    it = useRef<HTMLElement>(null),
    shown = useShown(signer?.seen),
    from = useRef<{ x: number; y: number; right: number; bottom: number; isMoving: boolean }>(undefined),
    [moved, setMoved] = useState<{ right: number; bottom: number }>()
  const shut = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    press.preventDefault()
    close()
  })
  useEffect(() => {
    if (isInCall) return
    const pressed = (press: KeyboardEvent) => shut(press)
    document.addEventListener('keydown', pressed, true)
    return () => document.removeEventListener('keydown', pressed, true)
  }, [isInCall])
  // The shape makes room for them, unless they were put somewhere else.
  const isMoved = place.right !== undefined || place.side === 'left'
  useLayoutEffect(() => {
    if (isInCall) return
    const page = document.documentElement,
      look = new ResizeObserver(([seen]) =>
        page.style.setProperty('--signer-height', `${isMoved ? 0 : (seen?.borderBoxSize[0]?.blockSize ?? 0)}px`),
      )
    page.dataset.signer = isComing ? (isAlone ? 'alone' : '') : 'none'
    if (it.current) look.observe(it.current)
    return () => {
      look.disconnect()
      delete page.dataset.signer
      page.style.removeProperty('--signer-height')
    }
  }, [isMoved, isAlone, isComing, isInCall])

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
    if (from.current?.isMoving && moved) engine.signs.put(isInCall ? { inCall: moved } : moved)
    from.current = undefined
    setMoved(undefined)
  }
  const { right, bottom } = moved ?? place
  return (
    <section
      ref={it}
      className="signer"
      aria-label="The signer"
      data-call={isInCall ? '' : undefined}
      data-size={place.size}
      data-side={right === undefined ? place.side : undefined}
      data-there={isThere ? '' : undefined}
      data-moves={moved ? '' : undefined}
      style={
        right === undefined
          ? undefined
          : ({ '--right': `${right}px`, '--bottom': `${bottom}px` } as React.CSSProperties)
      }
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
