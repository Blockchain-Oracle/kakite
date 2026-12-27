'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import type { Sights } from '@app/core/signing/sights'
import type { Point } from '@app/core/signing/watch'
import { LINE, linePath } from './hand-line'

/** A turn this long fills the line. A longer one squeezes up, so the whole sentence is always in sight. */
const FILLS_IN_MS = 7_000
const EVERY_MS = 33
const MOST_POINTS = 360
const FOLLOW = 0.3
const [WRIST, KNUCKLE] = [0, 9]

type Hand = { x: number; height: number; aim: number; drawn: number[] }
const lowered = (x: number): Hand => ({ x, height: 0, aim: 0, drawn: [] })

const placeOf = (hand: Point[]) => {
  const at = (axis: 'x' | 'y') => ((hand[WRIST]?.[axis] ?? 1) + (hand[KNUCKLE]?.[axis] ?? 1)) / 2
  return { x: at('x'), height: Math.min(1, Math.max(0, 1 - at('y'))) }
}

/** Each hand found goes to the line it's nearest to. A line without a hand sinks. */
function follow(hands: readonly [Hand, Hand], found: Point[][]) {
  const places = found.map(placeOf).toSorted((a, b) => a.x - b.x)
  const [left, right] = hands
  const [one, two] = places
  for (const hand of hands) hand.aim = 0
  const give = (hand: Hand, place: { x: number; height: number }) => Object.assign(hand, { x: place.x, aim: place.height })
  if (one && two) {
    give(left, one)
    give(right, two)
  } else if (one) give(Math.abs(one.x - left.x) < Math.abs(one.x - right.x) ? left : right, one)
}

export type Beat = 'idle' | 'signing' | 'reading' | 'writing'

/** While hands are up they draw a line here. It says "I can see you" without guessing a word. Then the words take its place. */
export function Writing({ beat, sights, isLow = false, children }: { beat: Beat; sights: Sights; /** There's little room, and something else to read. */ isLow?: boolean; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const lines = useRef<[SVGPathElement | null, SVGPathElement | null]>([null, null])

  useEffect(() => {
    // It may stand in the small window on top of a call, and only the window that's seen draws anything.
    const view = box.current?.ownerDocument.defaultView
    if (beat !== 'signing' || !view) return
    const hands = [lowered(0.35), lowered(0.65)] as const
    let every = EVERY_MS
    let last = 0
    let startedAt = 0
    let frame = 0
    const draw = (now: number) => {
      frame = view.requestAnimationFrame(draw)
      startedAt ||= now
      for (const hand of hands) hand.height += (hand.aim - hand.height) * FOLLOW
      if (now - last < every) return
      last = now
      const part = Math.min(1, (now - startedAt) / FILLS_IN_MS)
      for (const [i, hand] of hands.entries()) {
        hand.drawn.push(hand.height)
        lines.current[i]?.setAttribute('d', linePath(hand.drawn, { width: LINE.width * part, height: LINE.height }))
      }
      if (hands[0].drawn.length > MOST_POINTS) {
        for (const hand of hands) hand.drawn = hand.drawn.filter((_, at) => at % 2 === 0)
        every *= 2
      }
      box.current?.style.setProperty('--drawn', part.toFixed(4))
    }
    frame = view.requestAnimationFrame(draw)
    const at = box.current
    const stopListening = sights.listen(({ hands: found }) => {
      if (found.length > 0) at?.setAttribute('data-seen', '')
      follow(hands, found)
    })
    return () => {
      at?.removeAttribute('data-seen')
      view.cancelAnimationFrame(frame)
      stopListening()
      sights.drew(hands.map(({ drawn }) => drawn))
    }
  }, [beat, sights])

  return (
    <div ref={box} data-beat={beat} className={`written ${beat === 'writing' ? '' : isLow ? 'min-h-14' : 'min-h-28 lg:min-h-44'}`}>
      <svg viewBox={`0 0 ${LINE.width} ${LINE.height}`} preserveAspectRatio="none" aria-hidden className="written-line">
        <path ref={(path) => void (lines.current[0] = path)} d={FLAT} className="stroke-stroke-quiet" />
        <path ref={(path) => void (lines.current[1] = path)} d={FLAT} className="stroke-stroke" />
      </svg>
      <span aria-hidden className="written-pen" />
      <div className="written-words">{children}</div>
    </div>
  )
}

const FLAT = linePath([0, 0])
