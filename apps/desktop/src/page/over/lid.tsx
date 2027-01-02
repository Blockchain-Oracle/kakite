// The black shape at the top of the screen. Resting, it's the camera housing. It grows out of it for what's in it, and back into it.
import { useAudience } from '@kakite/ui/look/audience'
import { WindowProvider } from '@kakite/ui/parts/which-window'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { NO_SLOTS, SlotsContext } from '@kakite/ui/use/slots'
import { useStore } from '@kakite/ui/use/store'
import { useIsSigned } from '@kakite/ui/use/signer'
import type { Top } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { useEngine } from '@kakite/ui/use/provider'

/** Without a housing it comes from nowhere, and this much stays free at the top. */
const pointDelayMs = 90,
  pinnedMessageMs = 3000
const FREE = 12
const NARROWEST = 196,
  BASE_HEIGHT = 34,
  LOOK_MS = 250,
  LEAVE_MS = 400,
  DRAG_PX = 5

export function Lid({
  top,
  setTop,
  isAway,
  isBeside,
  camera,
  stay,
  close,
  behind,
  children,
}: {
  stay: () => void
  camera: { peek: boolean } | undefined
  close: () => void
  top: Top
  setTop: (top: Top) => void
  isAway: boolean
  /** Their picture and a question at the same time. */ isBeside: boolean
  /** What lies behind what hangs there. */ behind?: ReactNode
  children: ReactNode
}) {
  const engine = useEngine()
  const inside = useRef<HTMLDivElement>(null),
    [size, setSize] = useState({ width: 0, height: 0 }),
    /** Under it, for whoever waits after who's in front. */ [rows, setRows] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (!inside.current) return
    const look = new ResizeObserver(([seen]) => {
      const box = seen?.borderBoxSize[0]
      if (box) setSize({ width: box.inlineSize, height: box.blockSize })
    })
    look.observe(inside.current)
    return () => look.disconnect()
  }, [])
  useTouch((pointed) => engine.first.put({ pointed }))
  const lid = useRef<HTMLElement>(null)
  const { quiet } = useAudience()
  const lesson = useStore(engine.lesson),
    /** Somebody signs to them, so what hung there steps aside and comes back afterwards. A question that comes up meanwhile doesn't. */
    isSigned = Boolean(useIsSigned()) && !isBeside
  useEffect(() => {
    if (lesson !== 'learned') return
    const id = setTimeout(() => engine.lesson.set(undefined), pinnedMessageMs)
    return () => clearTimeout(id)
  }, [engine, lesson])
  const pin = () => {
    if (lesson === 'point' && !quiet) engine.lesson.set('learned')
  }
  const tip =
    !lesson || quiet
      ? ''
      : lesson === 'learned' && camera
        ? 'I stay, in every app.'
        : camera?.peek
          ? 'Click, and I stay open.'
          : isAway && lesson === 'point'
            ? 'Point here'
            : ''
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancel = () => clearTimeout(timer.current)
  const finish = useEffectEvent(() => {
    if (camera?.peek) close()
  })
  const leave = () => {
    cancel()
    if (camera?.peek) timer.current = setTimeout(() => finish(), LEAVE_MS)
  }
  useLayoutEffect(() => {
    if (!isAway && camera?.peek && !lid.current?.matches(':hover')) timer.current = setTimeout(() => finish(), LEAVE_MS)
    return () => clearTimeout(timer.current)
  }, [camera, isAway])
  const enter = () => {
    cancel()
    if (isAway && engine.camera.now().yes)
      timer.current = setTimeout(() => void mac.ask('fromLine', true), lesson === 'point' ? pointDelayMs : LOOK_MS)
  }
  // For what goes on beside it, too.
  useLayoutEffect(() => document.documentElement.style.setProperty('--aside', `${top.aside ?? 0}px`), [top.aside])
  const rest = top.width || NARROWEST
  return (
    <aside
      ref={lid}
      className="lid"
      aria-label="Kakite"
      onPointerEnter={enter}
      onPointerLeave={leave}
      onClickCapture={(event) => {
        if (!camera?.peek) return
        pin()
        stay()
        if ((event.target as Element).closest('.fold-camera')) event.stopPropagation()
      }}
      data-away={isAway ? '' : undefined}
      onPointerDown={(down) => push(down, setTop)}
      style={
        {
          '--top': `${Math.max(top.height, FREE)}px`,
          '--housing': `${top.width}px`,
          width: isAway ? rest : Math.max(size.width, rest),
          height: isAway ? Math.max(top.height, BASE_HEIGHT) : size.height,
        } as CSSProperties
      }
    >
      {behind}
      <div ref={setRows} className="lid-rows" />
      {isAway && (
        <button
          type="button"
          className="resting-line"
          aria-label="Open camera"
          onClick={() => {
            cancel()
            void mac.ask('fromLine', false)
          }}
        />
      )}
      {tip && (
        <span role="status" className="lesson-tip">
          {tip}
        </span>
      )}
      {/* What opens stands inside the shape, or a press on it would go to the app underneath. And outside of what's cut off at its edge. */}
      <WindowProvider>
        <div className="lid-clip">
          <div
            className="lid-in"
            data-beside={isBeside ? '' : undefined}
            data-signed={isSigned || undefined}
            ref={inside}
          >
            <SlotsContext value={{ ...NO_SLOTS, rows }}>{children}</SlotsContext>
          </div>
        </div>
      </WindowProvider>
    </aside>
  )
}

const prevent = (event: MouseEvent) => event.stopPropagation()

/** Taken anywhere that isn't a button, it goes along the edge with the mouse. */
function push(
  { target, currentTarget: lid, pointerId, screenX: from, button }: PointerEvent<HTMLElement>,
  setTop: (top: Top) => void,
) {
  if (button || (target as Element).closest('button:not(.fold-camera,.resting-line), input, textarea, a, .floats'))
    return
  const handle = target as Element
  handle.setPointerCapture(pointerId)
  let by = 0
  const go = async (letGo: boolean) => setTop(await mac.ask('aside', by, letGo))
  const moved = ({ screenX }: globalThis.PointerEvent) => {
    if (screenX - from === by || (!by && Math.abs(screenX - from) < DRAG_PX)) return
    by = screenX - from
    void go(false)
  }
  const over = () => {
    lid.removeEventListener('pointermove', moved)
    if (!by) return
    lid.addEventListener('click', prevent, true)
    setTimeout(() => lid.removeEventListener('click', prevent, true))
    void go(true)
  }
  lid.addEventListener('pointermove', moved)
  lid.addEventListener('lostpointercapture', over, { once: true })
}

/** Our window is much bigger than the shape. Beside the shape, the mouse belongs to the app underneath. */
function useTouch(tells: (is: boolean) => void) {
  const told = useEffectEvent(tells)
  useEffect(() => {
    let on = false,
      at: [number, number] = [-1, -1]
    const look = () => {
      // While a list is open the whole window is ours: a press beside it closes it, as with the Mac's own menus.
      const isListed = document.querySelector(':is(.lid, .plate-there) .pop[data-open]') !== null,
        now =
          isListed ||
          Boolean(document.elementFromPoint(...at)?.closest('.lid, .ear, .lamp, .rings, .plate-there, .who-signs'))
      if (now !== on) {
        on = now
        void mac.ask('touch', now)
        told(now)
      }
    }
    const moved = ({ clientX, clientY }: MouseEvent) => {
      at = [clientX, clientY]
      look()
    }
    const left = () => {
      at = [-1, -1]
      look()
    }
    document.addEventListener('mousemove', moved)
    document.documentElement.addEventListener('mouseleave', left)
    // It can shrink away from under a mouse that isn't moving.
    document.addEventListener('transitionend', look)
    // A list that opened or went doesn't move the mouse either.
    const lists = new MutationObserver(look)
    lists.observe(document.body, { subtree: true, attributeFilter: ['data-open'] })
    return () => {
      lists.disconnect()
      document.removeEventListener('mousemove', moved)
      document.documentElement.removeEventListener('mouseleave', left)
      document.removeEventListener('transitionend', look)
    }
  }, [])
}
