// A few people beside each other, one a little over the other, and no two of them in the same colour. `has`: who of them has answered. The others stand there in grey until they have.
import type { ComponentProps } from 'react'
import { apart, Face } from './face.tsx'
import { Go } from './which-window.tsx'

const MOST = 5

export function Faces({
  names,
  has,
  opens,
}: {
  names: readonly string[]
  has?: readonly boolean[]
  /** Pressing one of them opens this. */ opens?: readonly { to: ComponentProps<typeof Go>['to']; says: string }[]
}) {
  const colours = apart(names),
    shown = names.length > MOST ? names.slice(0, MOST - 1) : names,
    more = names.length - shown.length
  return (
    <span className="faces">
      {shown.map((name, i) => (
        <span key={i} data-waits={has && !has[i] ? '' : undefined}>
          {opens?.[i] ? (
            <Go to={opens[i].to} aria-label={opens[i].says} title={name}>
              <Face name={name} colour={colours[i]} />
            </Go>
          ) : (
            <Face name={name} colour={colours[i]} />
          )}
        </span>
      ))}
      {more > 0 && (
        <span>
          <span className="face faces-more">+{more}</span>
        </span>
      )}
    </span>
  )
}
