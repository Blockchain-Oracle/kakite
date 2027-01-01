// A heading, the things it's about, and what can be pressed. Every button can be signed as well.
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '../parts/button.tsx'
import { useSignedAnswers } from './signed-answers.ts'

export function ToldCard({
  title,
  small,
  is,
  answers,
  bin,
  isBusy = false,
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
  close: () => void
  children?: ReactNode
}) {
  useSignedAnswers([...answers, ...(bin ? [{ says: bin, does: close }] : [])], false)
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
      {answers.length > 0 && (
        <div className="ends">
          {answers.map(({ says, does, isMain }) => (
            <Button key={says} look={isMain ? 'main' : 'plain'} disabled={isBusy} onClick={does}>
              {says}
            </Button>
          ))}
          {bin && (
            <Button look="round" aria-label={bin} title={bin} onClick={close}>
              <Trash2 size={21} aria-hidden />
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
