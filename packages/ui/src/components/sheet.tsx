import type { ReactNode } from 'react'

type SheetProps = {
  /** What a screen reader calls it. */
  name: string
  children: ReactNode
  /** Stays at the bottom, and what scrolls ends above it. */
  foot?: ReactNode
  className?: string
}

/** The white sheet with the words. It scrolls inside itself, so whoever is signing never leaves the screen, and what goes over its edge fades: a line cut in half looks broken. */
export const Sheet = ({ name, children, foot, className = '' }: SheetProps) => (
  <section aria-label={name} className={`flex min-h-0 w-full min-w-0 flex-col rounded-panel bg-white shadow-float lg:absolute lg:inset-0 ${className}`}>
    <div data-sheet="" className="fades-at-edges flex min-h-0 grow flex-col overflow-y-auto overscroll-contain [scrollbar-width:thin]">
      <div className="flex min-h-full flex-none flex-col px-5 pt-5 pb-8 sm:px-8 sm:pt-8">{children}</div>
    </div>
    {foot}
  </section>
)
