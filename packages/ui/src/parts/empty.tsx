import type { ReactNode } from 'react'

/** A quiet page: what goes here, and how to start. */
export const Empty = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="empty">
    <p>{title}</p>
    {children && <div className="soft">{children}</div>}
  </div>
)

export const Loading = () => (
  <div className="empty" role="status">
    <span className="spinner" aria-hidden />
    <span className="sr">Opening</span>
  </div>
)
