import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { useComeBack } from './focus.ts'

/** One question, in the middle of the screen. On a phone it comes up from the bottom. */
export const Task = ({ title, open, close, children }: { title: string; open: boolean; close: () => void; children: ReactNode }) => (
  <Dialog.Root open={open} onOpenChange={(now) => { if (!now) close() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="behind">
        <Dialog.Content className="task" aria-describedby={undefined} {...useComeBack()}>
          <Dialog.Title>{title}</Dialog.Title>
          {children}
          <Dialog.Close className="shut" aria-label="Close"><X size={22} aria-hidden /></Dialog.Close>
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Portal>
  </Dialog.Root>
)
