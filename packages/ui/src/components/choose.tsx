import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

type ChooseProps = { label: string; value: string; onPick: (value: string) => void; children: ReactNode; /** Nothing beside it says what it's for, so it says so itself. */ isNamed?: boolean }
/** One of many, in the system's own list. */
export const Choose = ({ label, value, onPick, children, isNamed = false }: ChooseProps) => {
  const list = (
    <span className="relative inline-flex items-center">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onPick(event.target.value)}
        className="min-h-11 max-w-72 cursor-pointer appearance-none truncate rounded-full bg-blush pr-10 text-body font-medium text-ink hover:bg-studio pl-4"
      >
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3.5 size-4.5" />
    </span>
  )
  if (!isNamed) return list
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2.5 text-body">
      <span aria-hidden>{label}</span>
      {list}
    </span>
  )
}
