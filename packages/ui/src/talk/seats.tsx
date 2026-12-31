// Everybody at the table, along its far edge, in the order they sit. Whoever talks grows. Press a face to say who it is.
import type { Seat } from '@kakite/core/talk/round'
import type { Talk, TalkNow, Theirs } from '@kakite/core/talk/talk'
import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { isSeated } from '../engine/table.ts'
import { HOW } from '../frame/talk-people.tsx'
import { Face } from '../parts/face.tsx'
import { Menu } from '../parts/menu.tsx'
import { slotsFor } from './beside.ts'
import { useEngine } from '../use/provider.tsx'

const STEP = 108,
  /** Whoever signs stands in the middle, and nobody sits in front of them. */ SIGNER = 180,
  /** Less than this was a press, not a push. */ PUSHED = 6
/** So many places to the left or to the right of whoever signs. */
const placeOf = (slot: number) => ({ '--way': Math.sign(slot), '--far': Math.abs(slot) - 1 }) as CSSProperties
export function Seats({
  talk,
  now,
  seats,
  isNaming,
  names,
}: {
  talk: Talk
  now: TalkNow
  seats: readonly Seat[]
  isNaming: boolean
  /** People you've told Kakite about. */ names: readonly string[]
}) {
  const engine = useEngine()
  const row = useRef<HTMLDivElement>(null),
    [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const its = row.current
    if (!its) return
    // They stand in the middle of the window, right under the camera, and not in the middle of the page.
    const looks = () => setRoom(innerWidth / 2 - its.getBoundingClientRect().left - SIGNER)
    looks()
    const sees = new ResizeObserver(looks)
    sees.observe(its)
    return () => sees.disconnect()
  }, [])
  const last = now.lines.findLast((one): one is Theirs => one.by === 'them'),
    talking = last?.isDraft || now.turn === 'signing' ? last?.voice : undefined,
    many = seats.length + (isNaming ? 1 : 0),
    at = slotsFor(many, Math.floor(room / STEP))
  return (
    <div className="seats" ref={row} data-many={many > 1 ? '' : undefined} role="group" aria-label="Who’s at the table">
      {seats.map((seat, i) => (
        <OneSeat
          key={isSeated(seat)}
          seat={seat}
          style={placeOf(at[i]!)}
          isOn={seat.id !== undefined && seat.id === talking}
          how={seat.id !== undefined && last?.voice === seat.id ? last.how : undefined}
          offers={names.filter((name) => !seats.some((one) => one.name === name))}
          pushed={(far) => engine.table.sitsFurther(talk, seat, Math.round(far / STEP))}
          say={(name) => engine.table.isNow(talk, seat, name)}
          further={{
            left: i > 0 ? () => engine.table.sitsFurther(talk, seat, -1) : undefined,
            right: i < seats.length - 1 ? () => engine.table.sitsFurther(talk, seat, 1) : undefined,
          }}
          isMe={seat.id === undefined ? undefined : () => talk.name(seat.id!, { isMe: true })}
        />
      ))}
      {isNaming && (
        <span className="seat free" style={placeOf(at[seats.length]!)} aria-hidden>
          <span className="face" />
        </span>
      )}
    </div>
  )
}

function OneSeat({
  seat,
  style,
  isOn,
  how,
  offers,
  pushed,
  say,
  further,
  isMe,
}: {
  seat: Seat
  style: CSSProperties
  isOn: boolean
  how: Theirs['how']
  offers: readonly string[]
  pushed: (far: number) => void
  say: (name: string) => void
  further: Record<'left' | 'right', (() => void) | undefined>
  isMe: (() => void) | undefined
}) {
  const from = useRef<number>(undefined),
    [far, setFar] = useState(0)
  const moves = {
    onPointerDown: (press: PointerEvent<HTMLButtonElement>) => {
      if (press.button) return
      from.current = press.clientX
      press.currentTarget.setPointerCapture(press.pointerId)
    },
    onPointerMove: (push: PointerEvent<HTMLButtonElement>) => {
      if (from.current === undefined) return
      const to = push.clientX - from.current
      if (far || Math.abs(to) > PUSHED) setFar(to)
    },
    onPointerUp: () => {
      if (far) pushed(far)
      from.current = undefined
      // The press that comes after a push opens nothing.
      setTimeout(() => setFar(0))
    },
    onPointerCancel: () => {
      from.current = undefined
      setFar(0)
    },
  }
  return (
    <Menu
      align="center"
      // The press at the end of a push opens nothing.
      opens={() => !far}
      button={
        <button
          type="button"
          className="seat"
          data-on={isOn ? '' : undefined}
          data-how={how}
          data-held={far ? '' : undefined}
          style={{ ...style, ...(far && { transform: `translateX(${far}px)` }) }}
          {...moves}
        >
          {seat.name ? (
            <Face name={seat.name} />
          ) : (
            <span className="face" data-unknown="">
              ?
            </span>
          )}
          <b dir="auto">{seat.name ?? 'Who’s this?'}</b>
          {how && <small>{HOW[how]}</small>}
        </button>
      }
      items={offers.slice(0, 4).map((one) => ({ says: one, picture: <Face name={one} />, does: () => say(one) }))}
      types={{ says: seat.name ? 'Another name' : 'Their name', got: say }}
      more={[
        further.left && { says: 'Sits further left', does: further.left },
        further.right && { says: 'Sits further right', does: further.right },
        isMe && !seat.name ? { says: 'That’s me', does: isMe } : undefined,
      ]}
    />
  )
}
