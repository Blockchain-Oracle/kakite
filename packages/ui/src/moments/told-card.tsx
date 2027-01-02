// A heading, the things it's about, and what can be pressed. Every button can be signed as well.
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../parts/button.tsx'
import { useSlots } from '../use/slots.ts'
import { useInFront, type InFront } from '../frame/shape-context.ts'
import { useAsks } from './signed-answers.ts'

export function ToldCard({
  title,
  small,
  is,
  answers,
  bin,
  isBusy = false,
  front,
  close,
  children,
}: {
  title: string
  small?: string
  /** `many`: a list. `both`: two versions of the same thing. */ is?: 'many' | 'both' | undefined
  answers: {
    says: string
    does: () => void
    isMain?: boolean
    /** A signed one is read twice. */ isFinal?: boolean
  }[]
  /** What throwing it away is called. */ bin?: string | undefined
  isBusy?: boolean
  /** What else can be said to it. */ front?: Partial<InFront>
  close: () => void
  children?: ReactNode
}) {
  // On Home's paper they stand in the row to sign on.
  const { starts, ends } = useSlots(),
    acts = answers.length > 0 && (
      <span className="told-acts">
        {answers.map(({ says, does, isMain }) => (
          <Button key={says} look={isMain ? 'main' : 'plain'} disabled={isBusy} onClick={does}>
            {says}
          </Button>
        ))}
      </span>
    ),
    throws = bin && answers.length > 0 && (
      <Button look="round" aria-label={bin} title={bin} onClick={close}>
        <Trash2 size={21} aria-hidden />
      </Button>
    )
  const signable = [...answers, ...(bin ? [{ says: bin, does: close }] : [])],
    asks = useAsks(signable, false)
  useInFront(signable.length || front ? { said: () => undefined, asks, ...front } : undefined)
  return (
    <section
      className="told-card"
      data-many={is === 'many' ? '' : undefined}
      data-both={is === 'both' ? '' : undefined}
      role="status"
      aria-busy={isBusy}
    >
      <h2 dir="auto">{title}</h2>
      {small && <p dir="auto">{small}</p>}
      {children}
      {(acts && !starts) || (throws && !ends) ? (
        <div className="ends">
          {!starts && acts}
          {!ends && throws}
        </div>
      ) : null}
      {starts && createPortal(acts, starts)}
      {ends && createPortal(throws, ends)}
    </section>
  )
}
