// The whole page, for something that's all there is until you close it: signing in, your words for somebody across the table.
import { Dialog } from '@base-ui/react/dialog'
import { useRef, type ReactNode } from 'react'
import { useComeBack } from './focus.ts'
import { useOpensIn } from './which-window.tsx'

export const Whole = ({
  className,
  name,
  isQuiet = false,
  open,
  close,
  children,
}: {
  className: string
  /** For a screen reader, when there's no title in it. */ name?: string
  /** Nothing in it is chosen when it opens: you may still be pressing Enter from what you did just before. */ isQuiet?: boolean
  open: boolean
  close: () => void
  children: ReactNode
}) => {
  const page = useRef<HTMLDivElement>(null),
    comeBack = useComeBack(isQuiet ? () => page.current : undefined)
  return (
    <Dialog.Root open={open} onOpenChange={(now) => !now && close()}>
      <Dialog.Portal container={useOpensIn()}>
        <Dialog.Popup className={className} aria-label={name} ref={page} {...comeBack}>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export const WholeTitle = ({ role, children }: { role?: string; children: ReactNode }) => (
  <Dialog.Title render={(props) => <h1 {...props}>{props.children}</h1>} role={role}>
    {children}
  </Dialog.Title>
)
export const CloseWhole = ({
  className,
  name,
  children,
}: {
  className: string
  name?: string
  children: ReactNode
}) => (
  <Dialog.Close className={className} aria-label={name}>
    {children}
  </Dialog.Close>
)
