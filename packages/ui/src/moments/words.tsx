// Your own words in the black shape: while they're being read, and when there was no box and they're copied.
import { gapsIn } from '@kakite/core/cards/card'
import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { usePasses } from '../use/passes.ts'
import { WithGaps } from './gaps.tsx'
import { Tells } from './line.tsx'

/** `isRead`: the line runs along under them. Nobody can know how long it takes, so it gets slower, and never begins again. */
export const YourWords = ({
  words,
  isRead,
  more,
  children,
}: {
  words: string
  isRead?: boolean
  /** What Kakite says under them. */ children?: ReactNode
  /** And what can be done with them, beside that. */ more?: ReactNode
}) => (
  <div className="signed" data-reads={isRead ? '' : undefined} role="status">
    <p dir="auto">
      <span>
        <WithGaps words={words} gaps={gapsIn({ words })} />
      </span>
    </p>
    {children && <Tells>{children}</Tells>}
    {more}
  </div>
)

/** Long enough to see what was kept, and then it lies in the tray. */
const KEPT_MS = 1_500
/** "Note to self: the blue one." */
export function NotedDown({ words, done }: { words: string; done: () => void }) {
  usePasses(KEPT_MS, done)
  return (
    <div data-only>
      <YourWords words={words} />
    </div>
  )
}

export const Copied = ({ children = 'Copied' }: { children?: string }) => (
  <>
    <Copy size={17} aria-hidden />
    {children}
  </>
)
