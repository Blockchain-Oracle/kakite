// Where somebody signs beside another app: in the corner of the screen, behind a narrow black plate. A meeting and a video both stand like this. It can be dragged away from there.
import type { OpenSigner } from '@kakite/core/signing/signer'
import { useRef, useSyncExternalStore, type ReactNode } from 'react'
import { WindowProvider } from '../parts/which-window.tsx'
import { useDragged } from '../use/dragged.ts'
import { useShown } from '../use/shown.ts'
import { useStands } from '../use/signs.ts'

/** Its window goes down to the edge of the screen. Where the Dock is, it ends above it. */
const hears = (tell: () => void) => {
    addEventListener('resize', tell)
    return () => removeEventListener('resize', tell)
  },
  reachesTheEdge = () => innerHeight >= screen.height

export function PlateStands({
  says,
  signer,
  isThere,
  name,
  children,
}: {
  /** What stands on it, for somebody who can't see it. */ name: string
  signer: OpenSigner | undefined
  isThere: boolean
  /** How the plate looks. */ says?: string
  children: ReactNode
}) {
  const itsRef = useRef<HTMLElement>(null),
    dragged = useDragged(itsRef),
    { size } = useStands(),
    hasFloor = useSyncExternalStore(hears, reachesTheEdge, () => false) && dragged.isAtHome
  return (
    <section
      ref={itsRef}
      className="plate-there"
      aria-label={name}
      data-floor={hasFloor ? '' : undefined}
      data-size={size}
      {...dragged.with}
    >
      {signer && <WhoSigns seen={signer.seen} isThere={isThere} />}
      {/* A list that opens from here opens in here, so a press on it is ours too. */}
      <WindowProvider>
        <div className="plate" data-is={says}>
          {children}
        </div>
      </WindowProvider>
    </section>
  )
}

/** They come up from behind the words, and never stand in front of them. */
function WhoSigns({ seen, isThere }: { seen: OpenSigner['seen']; isThere: boolean }) {
  const shown = useShown(seen)
  return (
    <div className="plate-signer" data-up={isThere ? '' : undefined} aria-hidden>
      <canvas ref={shown} />
    </div>
  )
}
