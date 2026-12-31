// A page, and what opens on its right: one thing out of many, and everything about it. The page stays usable beside it. In a narrow page it lies over it.
import { Drawer } from '@base-ui/react/drawer'
import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** A page narrower than this has no room beside it. The prototype's own number (`desk.clientWidth < 780`). It's the page, without the places on the left. */
export const SIDE_NEEDS = 780

export function Side({
  page,
  is,
  close,
  children,
}: {
  page: ReactNode
  /** Which one of the many is open. The next one pressed is another. */ is: string | undefined
  close: () => void
  /** `SideHead` first. Then what it's about, in tabs or in a `side-body`, and a `footer` if there's something to do with it. */
  children: ReactNode
}) {
  const [room, setRoom] = useState<HTMLElement | null>(null),
    isNarrow = useIsNarrow(room),
    paper = useRef<HTMLDivElement>(null),
    from = useRef<HTMLElement>(undefined),
    open = is !== undefined
  const has = (on: Element) => paper.current?.contains(on)
  const isLeft = (on: Element | null | undefined) => !on || has(on) || on === on.ownerDocument.body
  // Closed, you're back on the one you pressed last, and not on the first one that opened it.
  useLayoutEffect(() => {
    const on = room?.ownerDocument.activeElement
    if (is && on && !paper.current?.contains(on)) from.current = on as HTMLElement
  }, [is, room])
  return (
    <div className="with-side" data-open={open ? '' : undefined} data-over={isNarrow ? '' : undefined}>
      <div className="with-side-page" inert={open && isNarrow}>
        {page}
      </div>
      <div className="side-room" ref={setRoom}>
        {/* Never modal: even lying over the page, the places on the left can be pressed, and then it closes. */}
        <Drawer.Root
          open={open}
          onOpenChange={(opens) => opens || close()}
          swipeDirection="right"
          modal={false}
          disablePointerDismissal={!isNarrow}
        >
          <Drawer.Portal container={room}>
            {isNarrow && <Drawer.Backdrop className="side-dim" />}
            <Drawer.Viewport className="side-view">
              <Drawer.Popup
                className="side"
                ref={paper}
                initialFocus={paper}
                // Whoever writes in the page and presses Escape goes on writing.
                finalFocus={() => (isLeft(room?.ownerDocument.activeElement) ? from.current : false)}
              >
                {/* A finger can push it away. In here the mouse picks words, and doesn't drag it. */}
                <Drawer.Content className="side-in">
                  <Stays open={open}>{children}</Stays>
                </Drawer.Content>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </div>
    </div>
  )
}

/** While it slides away it's still what it was. Without this an empty sheet would leave. */
const Stays = memo(
  ({ children }: { open: boolean; children: ReactNode }) => children,
  (_, { open }) => !open,
)

export const SideHead = ({
  name,
  picture,
  about,
}: {
  name: ReactNode
  picture?: ReactNode
  /** One small line under its name. */ about?: ReactNode
}) => (
  <header>
    {picture}
    <span className="side-name">
      <Drawer.Title>{name}</Drawer.Title>
      {about && <Drawer.Description render={<small />}>{about}</Drawer.Description>}
    </span>
    <Drawer.Close className="btn plain small">Close</Drawer.Close>
  </header>
)

function useIsNarrow(room: HTMLElement | null) {
  const [is, set] = useState(false)
  useEffect(() => {
    if (!room) return
    const look = new ResizeObserver(() => set(room.clientWidth < SIDE_NEEDS))
    look.observe(room)
    return () => look.disconnect()
  }, [room])
  return is
}
