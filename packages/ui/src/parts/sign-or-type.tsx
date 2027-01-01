// One line on a page that you sign or type into: the hand, and the words. Library looks for something with it, and You takes a change.
import { ArrowUp, Hand } from 'lucide-react'
import type { InputHTMLAttributes, ReactNode, Ref } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'className'> & {
  says: string
  /** What the hand is called for somebody who can't see it. */ signs: string
  sign: () => void
  isBusy: boolean
  words: string
  change: (words: string) => void
  field?: Ref<HTMLInputElement>
  /** What you typed goes off with this. Without it, it looks while you type. */ go?: () => void
  className?: string
  children?: ReactNode
  /** “Type”, pressed while you sign, goes here. */ 'data-takes'?: ''
}

export function SignOrType({
  says,
  signs,
  sign,
  isBusy,
  words,
  change,
  field,
  go,
  className,
  children,
  'data-takes': takes,
  ...its
}: Props) {
  const goes = Boolean(go && words.trim())
  return (
    <div
      className={`sign-or-type ${className ?? ''}`}
      data-takes={takes}
      role={go ? 'group' : 'search'}
      aria-label={says}
    >
      <button type="button" aria-label={goes ? 'Go' : signs} disabled={isBusy} onClick={goes ? go : sign}>
        {goes ? <ArrowUp size={22} aria-hidden /> : <Hand size={22} aria-hidden />}
      </button>
      <input
        {...its}
        ref={field}
        value={words}
        aria-label={says}
        placeholder={says}
        autoComplete="off"
        onChange={(typed) => change(typed.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          its.onKeyDown?.(event)
          if (goes && event.key === 'Enter' && !event.defaultPrevented) {
            event.preventDefault()
            go?.()
          }
        }}
      />
      {children}
    </div>
  )
}
