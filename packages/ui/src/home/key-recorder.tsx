import { useEffect, useEffectEvent, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { keyCaps, type MacWords } from '@app/core/i18n/mac'
import { askMac } from '@app/core/mac/ask'
import type { KeyAnswer } from '@app/core/mac/contract'

const HOLDS = [
  ['ctrlKey', 'Control'],
  ['altKey', 'Alt'],
  ['shiftKey', 'Shift'],
  ['metaKey', 'Command'],
] as const

const nameOf = (code: string) => /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2})|(Space))$/.exec(code)?.slice(1).find(Boolean)
const heldIn = (event: KeyboardEvent) => HOLDS.filter(([flag]) => event[flag]).map(([, name]) => name)

const CAP = 'grid place-items-center border border-line bg-linear-to-b from-white to-blush font-semibold text-ink shadow-key'
const SIZE = {
  row: { cap: 'min-h-8 min-w-8 rounded-[0.4375rem] px-2.5 text-small', gap: 'gap-1.5' },
  big: { cap: 'min-h-14 min-w-14 rounded-xl px-4 text-reading', gap: 'gap-2' },
}

type KeyRecorderProps = {
  /** None yet. */
  keys?: string
  label: string
  /** What stands there while there's no key. */
  empty?: string
  size?: keyof typeof SIZE
  language: Language
  words: MacWords['settings']
  onPick: (keys: string) => Promise<KeyAnswer>
}
/** Our own two keys are changed the same way everywhere. */
export const ourKey = (which: 'signKey' | 'actKey') => (keys: string) => askMac('changeKey', { which, keys })

/** The keys themselves are the button. Press it, then press the new ones: they light up as they're held. */
export function KeyRecorder({ keys = '', label, empty, size = 'row', language, words, onPick }: KeyRecorderProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [held, setHeld] = useState<string[]>([])
  const [problem, setProblem] = useState<'taken' | 'same'>()

  const close = () => {
    setIsOpen(false)
    setHeld([])
    setProblem(undefined)
  }
  const pick = async (picked: string) => {
    if (picked === keys) return close()
    const answer = await onPick(picked)
    if (answer === 'changed') return close()
    setProblem(answer)
    setHeld([])
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const holds = heldIn(event)
    if (event.type === 'keyup') return setHeld(holds)
    if (event.code === 'Escape' && holds.length === 0) return close()
    const name = nameOf(event.code)
    setHeld(name ? [...holds, name] : holds)
    // A letter on its own, or a capital, would stop them typing it anywhere.
    if (name && (/^F\d/.test(name) || holds.some((hold) => hold !== 'Shift'))) void pick([...holds, name].join('+'))
  })

  useEffect(() => {
    if (!isOpen) return
    void askMac('holdKeys', true)
    const listen = (event: KeyboardEvent) => onKey(event)
    addEventListener('keydown', listen, true)
    addEventListener('keyup', listen, true)
    return () => {
      removeEventListener('keydown', listen, true)
      removeEventListener('keyup', listen, true)
      void askMac('holdKeys', false)
    }
  }, [isOpen])

  const shown = isOpen ? held.join('+') : keys
  const { cap, gap } = SIZE[size]
  return (
    <span className={`inline-flex flex-col gap-1 ${size === 'row' ? 'items-end' : 'items-center'}`}>
      <button
        type="button"
        aria-label={keys ? `${label}: ${keyCaps(keys, language).join(' ')}. ${words.change}` : label}
        aria-pressed={isOpen}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        onBlur={close}
        className={`group inline-flex min-h-11 cursor-pointer items-center ${gap} rounded-xl px-1.5 aria-pressed:bg-studio ${isOpen ? 'px-3' : ''}`}
      >
        {shown ? (
          keyCaps(shown, language).map((key) => (
            <kbd key={key} className={`${CAP} ${cap} font-sans group-hover:border-stroke-quiet`}>
              {key}
            </kbd>
          ))
        ) : (
          <span className={`text-body ${isOpen ? 'font-medium' : 'text-ink-quiet underline underline-offset-4'}`}>{isOpen ? words.press : empty}</span>
        )}
      </button>
      <output className="text-small font-medium text-error empty:hidden">{isOpen && problem && words[problem]}</output>
    </span>
  )
}
