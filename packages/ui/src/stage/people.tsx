// Everybody who's there, in a row under the black, in the order they sit. Whoever talks grows. Press a face to say who it is, or push it to where they sit.
import { HOW, nameOf } from '@kakite/core/talk/people'
import type { Seat } from '@kakite/core/talk/round'
import type { Theirs } from '@kakite/core/talk/talk'
import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { isSeated } from '../engine/table.ts'
import { Face } from '../parts/face.tsx'
import { Menu } from '../parts/menu.tsx'
import { useEngine } from '../use/provider.tsx'
import type { OnStage } from './on-stage.ts'

/** As far apart as there's room, and no further than this. */
const STEP = 116,
  /** Less than this was a press, not a push. */ PUSHED = 6,
  /** More names than this can't be looked through. */ OFFERED = 4
export function People({ on: { talk, now, stands, seats, isNaming } }: { on: OnStage }) {
  const engine = useEngine(),
    row = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(0),
    many = seats.length + (isNaming ? 1 : 0)
  useLayoutEffect(() => {
    const its = row.current
    if (!its) return
    const sees = new ResizeObserver(() => setWidth(its.clientWidth))
    sees.observe(its)
    return () => sees.disconnect()
  }, [])
  const last = now.lines.findLast((one): one is Theirs => one.by === 'them'),
    // Who talks now. And as long as their words stand in the black, whoever it was that said them.
    talking = last?.isDraft ? last.voice : stands.is === 'theirs' ? stands.lines[0]?.voice : undefined,
    // One of them is new: "Who's this?" says it. Several are, and then it says which of them said what.
    unknown = seats.filter(({ name }) => !name).length,
    step = Math.min(STEP, width / Math.max(1, many)),
    at = (i: number) => ({ '--x': `${(i - (many - 1) / 2) * step}px`, '--step': `${step}px` }) as CSSProperties,
    nameHere = ({ id }: Seat) => {
      const its = now.people.find((one) => one.id === id)
      return its ? nameOf(its) : 'Who’s this?'
    },
    names = engine.things.namesNow().filter((name) => !seats.some((one) => one.name === name))
  return (
    <div className="talk-there" ref={row} role="group" aria-label="Who’s there" data-many={many > 1 ? '' : undefined}>
      {seats.map((seat, i) => (
        <OneSeat
          key={isSeated(seat)}
          seat={seat}
          n={unknown > 1 ? now.people.find(({ id }) => id === seat.id)?.n : undefined}
          called={seat.name ?? (unknown > 1 ? nameHere(seat) : 'Who’s this?')}
          style={at(i)}
          isOn={seat.id !== undefined && seat.id === talking}
          how={seat.id !== undefined && last?.voice === seat.id ? last.how : undefined}
          offers={names}
          pushed={(far) => engine.table.sitsFurther(talk, seat, Math.round(far / step))}
          say={(name) => engine.table.isNow(talk, seat, name)}
          further={{
            left: i > 0 ? () => engine.table.sitsFurther(talk, seat, -1) : undefined,
            right: i < seats.length - 1 ? () => engine.table.sitsFurther(talk, seat, 1) : undefined,
          }}
          leaves={() => engine.table.leaves(talk, seat, !seat.isGone)}
          isMe={seat.id === undefined ? undefined : () => talk.name(seat.id!, { isMe: true })}
        />
      ))}
      {isNaming && (
        <span className="talk-person" data-free="" style={at(seats.length)} aria-hidden>
          <span className="face" />
        </span>
      )}
    </div>
  )
}

function OneSeat({
  seat,
  n,
  called,
  style,
  isOn,
  how,
  offers,
  pushed,
  say,
  further,
  leaves,
  isMe,
}: {
  seat: Seat
  /** Nobody has said who it is, and there are several like that. */ n: number | undefined
  called: string
  style: CSSProperties
  isOn: boolean
  how: Theirs['how']
  offers: readonly string[]
  pushed: (far: number) => void
  say: (name: string) => void
  further: Record<'left' | 'right', (() => void) | undefined>
  leaves: () => void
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
      opens={() => !far}
      button={
        <button
          type="button"
          className="talk-person"
          data-on={isOn ? '' : undefined}
          data-how={how}
          data-held={far ? '' : undefined}
          data-gone={seat.isGone ? '' : undefined}
          style={{ ...style, ...(far && { '--pushed': `${far}px` }) }}
          {...moves}
        >
          {seat.name ? (
            <Face name={seat.name} />
          ) : (
            <span className="face" data-unknown={n ? 'n' : ''} aria-hidden>
              {n ?? '?'}
            </span>
          )}
          <b dir="auto">{called}</b>
          {(seat.isGone || how) && <small>{seat.isGone ? 'Gone' : HOW[how!]}</small>}
        </button>
      }
      items={offers.slice(0, OFFERED).map((one) => ({ says: one, picture: <Face name={one} />, does: () => say(one) }))}
      types={{ says: seat.name ? 'Another name' : 'Their name', got: say }}
      more={[
        further.left && { says: 'Sits further left', does: further.left },
        further.right && { says: 'Sits further right', does: further.right },
        { says: seat.isGone ? 'They’re back' : 'They left', does: leaves },
        isMe && !seat.name ? { says: 'That’s me', does: isMe } : undefined,
      ]}
    />
  )
}
