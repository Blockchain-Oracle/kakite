// Who a whole heap of emails is from: their first letters in a row, one a little over the other. `isSome`: there are others that nobody looked at.
import { apart, Face } from './face.tsx'

const MOST = 12
export function Senders({ names, isSome }: { names: readonly string[]; isSome: boolean }) {
  const colours = apart(names),
    shown = names.length > MOST ? names.slice(0, MOST - 1) : names,
    more = names.length - shown.length
  return (
    <span className="senders">
      {shown.map((name, i) => (
        <span key={name} title={name}>
          <Face name={name} colour={colours[i]} />
        </span>
      ))}
      {more > 0 && !isSome && (
        <span>
          <span className="face faces-more">+{more}</span>
        </span>
      )}
    </span>
  )
}
