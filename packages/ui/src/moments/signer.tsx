// Somebody signs to you. They stand there cut out, with nothing round them: on the upper edge of Home's paper, or else on the lower edge of the screen, beside the words it's about. What they sign is marked where it stands. Only when it stands nowhere, it's under them.
import { highOnPaper, standsAt, wideFor, WORDS_HIGH } from '@kakite/core/signing/stands-at'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as Pressed,
} from 'react'
import { createPortal } from 'react-dom'
import type { Shown } from '../engine/signer.ts'
import { Marked } from '../parts/marked.tsx'
import { dragThreshold } from '../use/edge.ts'
import { useEngine } from '../use/provider.tsx'
import { useShown } from '../use/shown.ts'
import { useStands } from '../use/signs.ts'
import type { TheirSigning } from '../use/the-signer.ts'

/** They go down behind the edge, and that's seen, also when it's over. */
const LEAVES_MS = 550

const resized = (hear: () => void) => {
  addEventListener('resize', hear)
  return () => removeEventListener('resize', hear)
}
const useRoom = () =>
  [
    useSyncExternalStore(
      resized,
      () => innerWidth,
      () => 0,
    ),
    useSyncExternalStore(
      resized,
      () => innerHeight,
      () => 0,
    ),
  ] as const

export function TheSigner({
  its,
  close,
  stage,
}: {
  its: TheirSigning
  close: () => void
  /** The paper they stand on. */ stage?: HTMLElement | undefined
}) {
  const { shown } = its,
    isOver = !shown,
    [last, setLast] = useState<Shown>()
  if (shown?.signer && shown !== last) setLast(shown)
  useEffect(() => {
    if (!isOver) return
    const timer = setTimeout(() => setLast(undefined), LEAVES_MS)
    return () => clearTimeout(timer)
  }, [isOver])

  const shut = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    press.preventDefault()
    close()
  })
  useEffect(() => {
    if (isOver) return
    const pressed = (press: KeyboardEvent) => shut(press)
    document.addEventListener('keydown', pressed, true)
    return () => document.removeEventListener('keydown', pressed, true)
  }, [isOver])

  const there = shown?.signer ? shown : isOver ? last : undefined
  if (!there?.signer) return null
  const person = <Person key={there.id} its={its} seen={there.signer.seen} isOnPaper={Boolean(stage)} />
  return stage ? createPortal(person, stage) : person
}

function Person({
  its: { isUp, isBig, words, box },
  seen,
  isOnPaper,
}: {
  its: TheirSigning
  seen: NonNullable<Shown['signer']>['seen']
  isOnPaper: boolean
}) {
  const engine = useEngine(),
    place = useStands(),
    room = useRoom(),
    shown = useShown(seen),
    it = useRef<HTMLElement>(null),
    from = useRef<{ x: number; left: number; isMoving: boolean }>(undefined),
    [moved, setMoved] = useState<number>(),
    /** They go down together with whoever signed them. */ [lastWords, setLastWords] = useState(words),
    /** And they go down where they stood, also when the words they stood beside aren't marked any more. */
    [last, setLast] = useState<{ left: number; width: number }>()
  if (words && words !== lastWords) setLastWords(words)
  const under = words ?? (isUp ? undefined : lastWords),
    base = under ? WORDS_HIGH : 0,
    high = highOnPaper(room, isBig),
    /** Where the words are is known only once they've been found. Until then nobody is there, so nobody jumps. */
    stands = isOnPaper
      ? { left: 0, width: wideFor(high) }
      : standsAt({
          room,
          words: box,
          isBig,
          hasWords: Boolean(under),
          put: place.right === undefined ? undefined : room[0] - place.right,
          side: place.side,
        }),
    stood = (!isUp && last) || stands
  if (isUp && (last?.left !== stands.left || last.width !== stands.width)) setLast(stands)
  // The paper goes down, so they have room over it.
  useLayoutEffect(() => {
    if (!isOnPaper || !isUp) return
    const { style, dataset } = document.documentElement
    dataset.signedOn = 'paper'
    style.setProperty('--signer-tall', `${high + base}px`)
    return () => {
      delete dataset.signedOn
      style.removeProperty('--signer-tall')
    }
  }, [isOnPaper, isUp, high, base])

  const down = (press: Pressed) => {
    const now = it.current?.getBoundingClientRect()
    if (!now || press.button || isOnPaper) return
    press.currentTarget.setPointerCapture(press.pointerId)
    from.current = { x: press.clientX, left: now.left, isMoving: false }
  }
  const move = (press: Pressed) => {
    const began = from.current
    if (!began) return
    const by = press.clientX - began.x
    if (!began.isMoving && Math.abs(by) < dragThreshold) return
    began.isMoving = true
    setMoved(Math.min(Math.max(0, began.left + by), room[0] - stood.width))
  }
  const up = () => {
    if (from.current?.isMoving && moved !== undefined) engine.signs.put({ right: room[0] - moved })
    from.current = undefined
    setMoved(undefined)
  }
  return (
    <section
      ref={it}
      className="who-signs"
      aria-label="The signer"
      data-up={isUp || undefined}
      data-on={isOnPaper ? 'paper' : 'edge'}
      data-moves={moved === undefined ? undefined : ''}
      style={
        {
          '--left': `${moved ?? stood.left}px`,
          '--wide': `${stood.width}px`,
          '--tall': `${high}px`,
          '--base': `${base}px`,
        } as CSSProperties
      }
    >
      <div className="signer-person" aria-hidden>
        <canvas ref={shown} />
        <span
          className="hold"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
        />
      </div>
      {lastWords && (
        <div className="their-words" role="status" data-gone={!words || undefined} aria-hidden={!words}>
          {lastWords.from && <small>From {lastWords.from}</small>}
          <p key={lastWords.at} dir="auto" style={{ '--for': `${lastWords.seconds}s` } as CSSProperties}>
            <span>
              <Marked words={lastWords.says} />
            </span>
          </p>
        </div>
      )}
    </section>
  )
}
