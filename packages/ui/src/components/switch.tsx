import type { ReactNode } from 'react'

type SwitchProps = { isOn: boolean; onChange: (isOn: boolean) => void; children: ReactNode; className?: string; /** Which side the words are on. */ words?: 'before' | 'after' }

/** On or off, at once. Its words are part of it, so the whole line can be pressed. */
export const Switch = ({ isOn, onChange, children, className = '', words = 'after' }: SwitchProps) => (
  <label className={`flex min-h-11 cursor-pointer items-center gap-3 text-body font-medium ${words === 'before' ? 'flex-row-reverse justify-between' : ''} ${className}`}>
    <input type="checkbox" role="switch" aria-checked={isOn} checked={isOn} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
    <span
      aria-hidden
      className="relative h-7 w-12 flex-none rounded-full bg-field transition-colors duration-touch peer-checked:bg-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition-[translate] after:duration-200 peer-checked:after:translate-x-5"
    />
    <span className="min-w-0">{children}</span>
  </label>
)
