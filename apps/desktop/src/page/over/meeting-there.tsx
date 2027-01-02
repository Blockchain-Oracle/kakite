// A meeting in another app, at the Mac's camera: only your own side. What they say stands beside the meeting itself, and both read the same talk.
import type { Talk } from '@kakite/core/talk/talk'
import { TimeIsUp } from '@kakite/ui/moments/due'
import { useOnStage } from '@kakite/ui/stage/on-stage'
import { There } from '@kakite/ui/stage/there'
import { useEngine } from '@kakite/ui/use/provider'
import { useStore } from '@kakite/ui/use/store'
import { useAsksThere } from './talk-there.tsx'

export function MeetingThere({
  talk,
  waits,
  open,
}: {
  talk: Talk
  /** So much waits for their yes. */ waits: number
  open: (path: string) => void
}) {
  const engine = useEngine(),
    it = useStore(engine.inApp.now),
    on = useOnStage(talk),
    card = useAsksThere(on)
  return (
    <>
      {it && <There on={on} it={it} waits={waits} card={card} looks={() => open('/home')} />}
      <TimeIsUp />
    </>
  )
}
