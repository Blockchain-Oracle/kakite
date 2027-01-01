// What you signed went into the box you're in, and this can still be done with it: take it out, put it here too, see it signed. Or you never meant it as words, and it's done instead.
import { Pills, undoes, type Act } from './line.tsx'

/** Long enough to see it, and to reach for it. */
export const PUT_IN_MS = 6_000

/** What can be done with it from here. What isn't in there can't. */
export type PutInDoes = {
  undo: () => void
  /** It could have been for Kakite. Then only this is asked. */ instead?: (() => void) | undefined
  /** They clicked into another box since. */ here?: (() => void) | undefined
  sign: () => void
  /** Kakite wrote it a little differently, and their own words can stand there too. */
  asSigned?: { does: () => void; isOn: boolean } | undefined
}
function actsOf({ undo, instead, here, sign, asSigned }: PutInDoes): Act[] {
  if (instead) return [{ says: 'Do it instead', does: instead, isMain: true }, undoes(undo)]
  return [
    undoes(undo),
    ...(here ? [{ says: 'Here too', does: here }] : []),
    { says: 'Sign it to me', does: sign },
    ...(asSigned ? [{ says: 'As I signed it', ...asSigned }] : []),
  ]
}

/** `point`: they're on it, so it stays. */
export const PutIn = ({ does, point }: { does: PutInDoes; point: (isThere: boolean) => void }) => (
  <div className="put-in" onPointerEnter={() => point(true)} onPointerLeave={() => point(false)}>
    <Pills acts={actsOf(does)} />
  </div>
)
