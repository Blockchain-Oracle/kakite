import type { ReactNode } from 'react'

/** At the top of a sheet: something they have to know before going on. */
export const Notice = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="mb-5 rounded-card bg-blush px-4 py-3 text-body text-pretty">
    {children}
  </p>
)
