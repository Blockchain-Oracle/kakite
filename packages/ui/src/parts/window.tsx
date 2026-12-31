// The small window in the middle: one look, one decision.
import { Dialog } from '@base-ui/react/dialog'
import { useRef, type ReactNode } from 'react'
import { useComeBack } from './focus.ts'
import { useOpensIn } from './which-window.tsx'
import { Button } from './button.tsx'

/** Every one has a button that says how you leave it without doing anything: "Not now", "Keep it", or `<CloseIt />`. */
export const Window = ({
  title,
  picture,
  open,
  close,
  children,
}: {
  title: string
  /** An app's logo, or a face. It looks out over the top. */ picture?: ReactNode
  open: boolean
  close: () => void
  children: ReactNode
}) => {
  const it = useRef<HTMLDivElement>(null),
    /** A field to type in, or the button that does it. When that takes something away for good, the way out. */ first =
      () =>
        it.current?.querySelector<HTMLElement>('input:not([type=checkbox]), textarea') ??
        it.current?.querySelector<HTMLElement>('.end .btn:not(.gone)') ??
        it.current
  return (
    <Dialog.Root open={open} onOpenChange={(now) => !now && close()}>
      <Dialog.Portal container={useOpensIn()}>
        <Dialog.Backdrop className="window-behind" forceRender />
        <Dialog.Viewport className="window-room">
          <Dialog.Popup ref={it} className="window" {...useComeBack(first)}>
            {picture && (
              <span className="window-picture" aria-hidden>
                {picture}
              </span>
            )}
            <div className="window-in">
              <Dialog.Title>{title}</Dialog.Title>
              {children}
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export const CloseIt = ({ says = 'Close' }: { says?: string }) => (
  <Dialog.Close render={<Button look="plain" />}>{says}</Dialog.Close>
)
