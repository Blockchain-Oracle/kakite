// A few short names beside each other, and one of them may be on: the answers to a message, or who gets one. Pressing another is enough to change it.
import { useEffect, useEffectEvent } from 'react'

/** A number somebody types into a field is for that field. */
const WRITES = 'input, textarea, select, [contenteditable]'

export function Names({
  label,
  of,
  now,
  pick,
  isBusy = false,
  hasKeys = false,
}: {
  /** What they're for, said to whoever can't see the row. */ label: string
  of: readonly string[]
  /** Which one is on. */ now?: number | undefined
  pick: (at: number) => void
  isBusy?: boolean
  /** 1, 2 and 3 on the keyboard press them too. Only for one row at a time. */ hasKeys?: boolean
}) {
  const typed = useEffectEvent((key: KeyboardEvent) => {
    const at = Number(key.key) - 1
    if (isBusy || key.metaKey || key.ctrlKey || key.altKey || !(at in of)) return
    if (key.target instanceof Element && key.target.closest(WRITES)) return
    key.preventDefault()
    pick(at)
  })
  useEffect(() => {
    if (!hasKeys) return
    const hears = (key: KeyboardEvent) => typed(key)
    addEventListener('keydown', hears)
    return () => removeEventListener('keydown', hears)
  }, [hasKeys])
  return (
    <div className="names" role="group" aria-label={label} aria-busy={isBusy || undefined}>
      {of.map((name, at) => (
        <button key={name} type="button" aria-pressed={at === now} disabled={isBusy} onClick={() => pick(at)}>
          <span dir="auto">{name.replace(/[.!]$/, '')}</span>
        </button>
      ))}
    </div>
  )
}
