// Everybody at the table, along its far edge, in the order they sit. Whoever talks grows. Press a face to say who it is.
import type { Seat } from '@kakite/core/talk/round'
import type { Talk, TalkNow, Theirs } from '@kakite/core/talk/talk'
import { Menu } from '@base-ui/react/menu'
import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { isNow, isSeated, sitsFurther } from '../data/who-sits.ts'
import { HOW } from '../frame/talk-people.tsx'
import { Face } from '../parts/face.tsx'
import { slotsFor } from './beside.ts'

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
          pushed={(far) => sitsFurther(talk, seat, Math.round(far / STEP))}
          say={(name) => isNow(talk, seat, name)}
          further={{
            left: i > 0 ? () => sitsFurther(talk, seat, -1) : undefined,
            right: i < seats.length - 1 ? () => sitsFurther(talk, seat, 1) : undefined,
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
  const [isOpen, setIsOpen] = useState(false),
    from = useRef<number>(undefined),
    [far, setFar] = useState(0),
    [name, setName] = useState('')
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
  const types = () => {
    if (name.trim()) say(name.trim())
    setName('')
    setIsOpen(false)
  }
  return (
    <Menu.Root modal={false} open={isOpen} onOpenChange={(open) => setIsOpen(open && !far)}>
      <Menu.Trigger
        render={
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
      />
      <Menu.Portal>
        <Menu.Positioner className="drop-floats" side="bottom" sideOffset={10} collisionPadding={12}>
          <Menu.Popup className="drop">
            {offers.slice(0, 4).map((one) => (
              <Menu.Item key={one} className="drop-item" onClick={() => say(one)}>
                <Face name={one} />
                {one}
              </Menu.Item>
            ))}
            <form
              onSubmit={(sent) => {
                sent.preventDefault()
                types()
              }}
            >
              <input
                aria-label={seat.name ? 'Another name' : 'Their name'}
                placeholder={seat.name ? 'Another name' : 'Their name'}
                autoComplete="off"
                autoCapitalize="words"
                value={name}
                // The menu looks for an item with that letter otherwise.
                onKeyDown={(press) => press.key !== 'Escape' && press.stopPropagation()}
                onChange={(typed) => setName(typed.target.value)}
              />
            </form>
            {(further.left || further.right || isMe) && <Menu.Separator className="drop-line" />}
            {further.left && (
              <Menu.Item className="drop-item" onClick={further.left}>
                Sits further left
              </Menu.Item>
            )}
            {further.right && (
              <Menu.Item className="drop-item" onClick={further.right}>
                Sits further right
              </Menu.Item>
            )}
            {isMe && !seat.name && (
              <Menu.Item className="drop-item" onClick={isMe}>
                That’s me
              </Menu.Item>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
