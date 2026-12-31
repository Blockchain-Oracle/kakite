// What was shown last stays there for while it's on its way out, so nothing goes empty before it's gone.
import { memo, type ReactNode } from 'react'

export const Lingers = memo(
  ({ children }: { children: ReactNode }) => children,
  (_, next) => next.children === undefined,
)
