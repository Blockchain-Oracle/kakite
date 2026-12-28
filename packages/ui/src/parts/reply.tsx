import type { ReactNode } from 'react'

/** Kakite says something in its black shape: a line, what came before it, and what can be pressed. */
export function Reply({ small, children, more }: { small?: ReactNode; children: ReactNode; more?: ReactNode }) {
  return (
    <div className="reply">
      <p>{small && <small>{small}</small>}{children}</p>
      {more}
    </div>
  )
}
