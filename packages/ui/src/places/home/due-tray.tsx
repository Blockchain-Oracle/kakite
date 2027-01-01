// A timer that runs lies in the tray with its time, and so does what rang while nobody was there. Pressed, all that run can be stopped, and what rang comes back.
import { dueAt, leftOf } from '@kakite/core/kept/due'
import { clockOf, AlsoOn, shareLeft, sinceOf } from '../../moments/due-runs.tsx'
import { nameOf } from '../../moments/due.tsx'
import { useShape } from '../../frame/shape-context.ts'
import { useLyingDue } from '../../use/due.ts'
import { useEngine } from '../../use/provider.tsx'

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
      says = isOver ? sinceOf(one) : isHeld ? 'Held' : one.words ? `${name}, until it’s done` : 'Until it’s over'
    return (
      <button
        key={one.id}
        type="button"
        className="tray-item due-paper"
        data-runs={isOver ? undefined : ''}
        data-more={more && i === shown.length - 1 ? '' : undefined}
        style={isOver ? undefined : { ['--left' as string]: shareLeft(one, now) }}
        onClick={() => (isOver ? due.open(one.id) : say(<AlsoOn isStill done={() => say(null)} />))}
      >
        <b>{more && i === shown.length - 1 ? `${name}, and ${more} more` : says}</b>
        <span className="tray-paper">
          {isOver ? (
            <span className="due-words">{name}</span>
          ) : (
            <>
              <span className="due-name">{name}</span>
              <span className="due-digits">{clockOf(leftOf(one, now))}</span>
            </>
          )}
        </span>
      </button>
    )
  })
}
