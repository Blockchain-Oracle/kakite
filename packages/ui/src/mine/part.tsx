import { Plus } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import type { Language } from '@app/core/i18n'
import type { MineWords } from '@app/core/i18n/mine'
import type { Mine } from '@app/core/mine/contract'

export type PartProps = {
  mine: Mine
  words: MineWords
  language: Language
  onChange: (part: Partial<Mine>) => void
  /** The same, with a way back. */
  onRemove: (what: string, part: Partial<Mine>) => void
}

/** An open place for the next one. */
export const AddKey = ({ children, className = '', ...rest }: ComponentProps<'button'>) => (
  <button
    type="button"
    className={`inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full border-2 border-dashed border-stroke-quiet py-1 pr-5 pl-2 text-body font-semibold transition-colors duration-touch hover:border-stroke hover:bg-blush ${className}`}
    {...rest}
  >
    <span aria-hidden className="grid size-8 flex-none place-items-center rounded-full bg-studio">
      <Plus className="size-4.5" strokeWidth={2.5} />
    </span>
    {children}
  </button>
)

export const FIELD = 'field-sizing-content w-full min-w-0 resize-none rounded-field border-0 border-b-2 border-field bg-blush px-3 py-2.5 text-reading font-medium outline-offset-0 placeholder:font-normal placeholder:text-ink-quiet placeholder:opacity-100 focus:border-ink'

export const Field = ({ name, children }: { name: string; children: ReactNode }) => (
  <label className="grid gap-1 text-body font-medium">
    {name}
    {children}
  </label>
)

export const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-body font-medium text-error">
    {children}
  </p>
)
