import { X } from 'lucide-react'
import type { ReactNode } from 'react'

/** Kakite says something in its black shape: a line, what came before it, and what can be pressed. `done` puts it away. */
export function Reply({
  small,
  children,
  more,
  done,
}: {
  small?: ReactNode
  children?: ReactNode
  more?: ReactNode
  done?: (() => void) | undefined
}) {
  return (
    <div className="reply">
      {done && (
        <button type="button" className="away" aria-label="Close" onClick={done}>
          <X size={19} aria-hidden />
        </button>
      )}
      <p>
        {small && <small>{small}</small>}
        {children}
      </p>
      {more}
    </div>
  )
}
