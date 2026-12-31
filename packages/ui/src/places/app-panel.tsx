import { Dialog } from '@base-ui/react/dialog'
import { isOwn, type App } from '@kakite/core/apps'
import { addressOf } from '@kakite/core/places'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useWhere } from '../frame/where.tsx'
import { useComeBack } from '../parts/focus.ts'

const besideAt = 780

/** Leave enough usable space for the app row. Measure the actual workspace
 * after the navigation rail and the Mac window decorations have taken theirs. */
export function AppWorkspace({
  children,
  detail,
  name,
  close,
}: {
  children: ReactNode
  detail: ReactNode
  name?: string | undefined
  close: () => void
}) {
  const space = useRef<HTMLDivElement>(null)
  const [over, overlay] = useState<boolean>()
  const focus = useComeBack()
  useLayoutEffect(() => {
    if (!space.current) return
    const node = space.current
    const check = () => overlay(node.clientWidth < besideAt)
    const watch = new ResizeObserver(check)
    watch.observe(node)
    check()
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!detail || over) return
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[role="dialog"],.watch-panel'))
        return
      event.preventDefault()
      close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [detail, over, close])
  return (
    <div className="app-space" ref={space}>
      <div className="app-list-pane">{children}</div>
      {detail && over === false && (
        <aside className="app-aside" aria-label={name}>
          {detail}
        </aside>
      )}
      {detail && over && (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) close()
          }}
        >
          <Dialog.Portal>
            <Dialog.Viewport className="app-dim kakite-desk">
              <Dialog.Popup className="app-aside" {...focus}>
                <Dialog.Title className="sr">{name}</Dialog.Title>
                {detail}
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  )
}

// Two named sign-ins share a tile. Apps connected by address have their
// own identity, even if two servers chose the same display name.
export const groupOf = (app: App) => (isOwn(app) ? app.id : app.app)
export const accountName = (app: App) => [app.called, app.who].filter(Boolean).join(', ') || app.host || app.name
export function Accounts({ app, accounts }: { app: App; accounts: App[] }) {
  const {
    go,
    inside: [open, section],
  } = useWhere()
  if (accounts.length < 2)
    return (
      <span dir="auto">
        {app.called || app.who || app.host ? accountName(app) : app.stands === 'works' ? 'Connected' : 'Disconnected'}
      </span>
    )
  return (
    <select
      className="app-account"
      aria-label={app.name + ' account'}
      value={app.id}
      onChange={(e) =>
        go(addressOf('apps', e.target.value, section === 'history' ? 'history' : 'permissions'), Boolean(open))
      }
    >
      {accounts.map((item, i) => (
        <option key={item.id} value={item.id}>
          {accountName(item)}
          {accounts.some((a) => item.id !== a.id && accountName(a) === accountName(item)) ? ' (' + (i + 1) + ')' : ''}
        </option>
      ))}
    </select>
  )
}
