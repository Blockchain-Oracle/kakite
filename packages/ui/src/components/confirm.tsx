import type { ReactNode } from 'react'
import { useId } from 'react'
import { Button } from './button'

const focusNow = (key: HTMLButtonElement | null) => key?.focus()

type ConfirmProps = { children: ReactNode; yes: string; no: string; onYes: () => void; onNo: () => void }

/** For the few things that can't be brought back. The way out has the keyboard. */
export function Confirm({ children, yes, no, onYes, onNo }: ConfirmProps) {
  const says = useId()
  return (
    <div role="alertdialog" aria-labelledby={says} className="grid gap-4 rounded-card bg-blush p-5">
      <p id={says} className="text-reading font-semibold text-balance">
        {children}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button look="primary" onClick={onYes}>
          {yes}
        </Button>
        <Button ref={focusNow} look="quiet" onClick={onNo}>
          {no}
        </Button>
      </div>
    </div>
  )
}
