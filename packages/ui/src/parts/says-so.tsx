import type { ReactNode } from 'react'

/** Kakite itself speaks in black on a page, under the words that are theirs. */
export const SaysSo = ({ mark, more, children }: { mark?: ReactNode; more?: ReactNode; children: ReactNode }) => (
  <div className="says-so" role="status">
    {mark}
    <p>{children}</p>
    {more && <div className="gap">{more}</div>}
  </div>
)
