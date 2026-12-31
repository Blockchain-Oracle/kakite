import { Ellipsis, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { NoteMark } from '../parts/saved-mark.tsx'

// The envelope is the same on the desk and when reopened from the Library.
// A plain draft has no provider. Only an actual connected action gets an app logo.
export function Envelope({ to, status }: { to: string | undefined; status: ReactNode }) {
  return (
    <header className="envelope">
      <NoteMark to={to} />
      <b dir="auto">{to === undefined ? 'A note to yourself' : to || 'A message'}</b>
      <span>{status}</span>
    </header>
  )
}

export function LetterTools({
  main,
  children,
  remove,
}: {
  main: ReactNode
  children: ReactNode
  remove?: (() => void) | undefined
}) {
  const id = useId(),
    more = useRef<HTMLButtonElement>(null)
  const [expanded, expand] = useState(false)
  useEffect(() => {
    if (!expanded) return
    const collapse = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key !== 'Escape') return
      e.preventDefault()
      expand(false)
      more.current?.focus()
    }
    document.addEventListener('keydown', collapse, true)
    return () => document.removeEventListener('keydown', collapse, true)
  }, [expanded])
  return (
    <div className="letter-tools">
      {main}
      <button
        type="button"
        ref={more}
        aria-label="More options"
        title="More options"
        aria-controls={id}
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        <Ellipsis size={22} aria-hidden />
      </button>
      <div className="letter-extra" id={id} hidden={!expanded}>
        {expanded && children}
      </div>
      {remove && (
        <button type="button" className="letter-trash" aria-label="Delete" onClick={remove}>
          <Trash2 size={20} aria-hidden />
        </button>
      )}
    </div>
  )
}
