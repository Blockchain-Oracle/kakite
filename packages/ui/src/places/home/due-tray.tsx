// A timer that runs lies in the tray with its time, and so does what rang while nobody was there. Pressed, all that run can be stopped, and what rang comes back.
import { dueAt, leftOf } from '@kakite/core/kept/due'
import { AlsoOn } from '../../moments/also-on.tsx'
import { clockOf, shareLeft, sinceOf } from '../../moments/due-runs.tsx'
import { nameOf } from '../../moments/due.tsx'
import { useShape } from '../../frame/shape-context.ts'
import { useLyingDue } from '../../use/due.ts'
import { useEngine } from '../../use/provider.tsx'

/** With hours in front of the minutes: "1:02:05". */
const LONG = 5

/** `room`: so many fit beside the sheet. The last one says how many more there are. */
export function useDueTray(room: number) {
  const { runs, lies, now } = useLyingDue(),
    { due } = useEngine(),
    { say } = useShape(),
    all = [...lies, ...runs],
    shown = all.slice(0, room),
    more = all.length - shown.length
  return shown.map((one, i) => {
    const name = nameOf(one),
      isOver = lies.includes(one),
      isHeld = dueAt(one) === undefined,
      left = clockOf(leftOf(one, now)),
      // The last one that fits also stands for those behind it.
      isLast = more > 0 && i === shown.length - 1,
      behind = `and ${more} more`,
      says = isOver ? sinceOf(one) : isHeld ? 'Held' : one.words ? `${name}, until it’s done` : 'Until it’s over'
    return (
      <button
        key={one.id}
        type="button"
        className="tray-item due-paper"
        data-stays=""
        data-runs={isOver ? undefined : ''}
        data-more={isLast ? '' : undefined}
        style={isOver ? undefined : { ['--left' as string]: shareLeft(one, now) }}
        onClick={() => (isOver && !isLast ? due.open(one.id) : say(<AlsoOn isStill done={() => say(null)} />))}
      >
        <b>{isLast ? `${isOver ? says : name}, ${behind}` : says}</b>
        <span className="tray-paper">
          {isOver ? (
            <>
              <span className="due-words">{name}</span>
              <small className="tray-beside">{isLast ? `${says}, ${behind}` : says}</small>
            </>
          ) : (
            <>
              <span className="due-name">{name}</span>
              {isLast && <small className="tray-beside">{behind}</small>}
              <span className="due-digits" data-long={left.length > LONG || undefined}>
                {left}
              </span>
            </>
          )}
        </span>
      </button>
    )
  })
}
