'use client'

import type { ReactNode, Ref } from 'react'

/** A fact in the sentence: dark and underlined, because a misread would break it, and pressable, because it can be put right. */
const FACT = 'relative inline cursor-pointer text-ink worth-a-look rounded-[0.2em]'
const MISSING = 'relative inline cursor-pointer rounded-[0.35em] bg-studio px-[0.25em] whitespace-nowrap text-accent'
const OVER = 'absolute inset-0 size-full cursor-pointer opacity-0'
const LIT = 'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'

/** An answer they signed themselves, among many: it can be changed, and nothing says it has to be looked at. */
const PLAIN = 'relative inline text-ink rounded-[0.2em] hover:bg-blush'

type HoleLook = 'fact' | 'plain'
type WordsHoleProps = { name: string; value: string; onChange: (value: string) => void; look?: HoleLook; /** Emptying it means leaving it out. */ mayBeEmpty?: boolean }

/** Words you can change where they stand. */
export const WordsHole = ({ name, value, onChange, look = 'fact', mayBeEmpty }: WordsHoleProps) => (
  <span
    key={value}
    role="textbox"
    tabIndex={0}
    lang="en"
    aria-label={name}
    contentEditable="plaintext-only"
    suppressContentEditableWarning
    onBlur={({ currentTarget }) => {
      const next = currentTarget.textContent.trim()
      if ((next || mayBeEmpty) && next !== value) onChange(next)
      else currentTarget.textContent = value
    }}
    onKeyDown={(event) => {
      const { key, currentTarget } = event
      if (key !== 'Enter' && key !== 'Escape') return
      event.preventDefault()
      if (key === 'Escape') currentTarget.textContent = value
      currentTarget.blur()
    }}
    className={`${look === 'fact' ? FACT : PLAIN} cursor-text focus:bg-studio focus:no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus`}
  >
    {value}
  </span>
)

type DateHoleProps = {
  type: 'date' | 'time'
  name: string
  value: string | null
  /** The day or the time, as people say it. */
  shown: ReactNode
  onChange: (value: string | null) => void
  look?: HoleLook
  ref?: Ref<HTMLInputElement>
}

/** A day or a time. Pressing it opens the device's own picker, which everyone already knows how to turn. */
export const DateHole = ({ type, name, value, shown, onChange, look = 'fact', ref }: DateHoleProps) => (
  <label className={`${!value ? MISSING : look === 'fact' ? FACT : PLAIN} ${LIT}`}>
    {shown}
    <input
      ref={ref}
      type={type}
      aria-label={name}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
      onClick={(event) => event.currentTarget.showPicker()}
      className={OVER}
    />
  </label>
)

type PickHoleProps<Id extends string> = { name: string; value: Id; options: readonly { id: Id; name: string }[]; onChange: (id: Id) => void; look?: HoleLook }

export const PickHole = <Id extends string>({ name, value, options, onChange, look = 'fact' }: PickHoleProps<Id>) => (
  <label className={`${look === 'fact' ? FACT : PLAIN} ${LIT}`}>
    {options.find(({ id }) => id === value)?.name}
    <select aria-label={name} value={value} onChange={(event) => onChange(options.find(({ id }) => id === event.target.value)?.id ?? value)} className={OVER}>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
  </label>
)
