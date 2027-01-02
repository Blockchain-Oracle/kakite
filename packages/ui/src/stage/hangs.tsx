// The talk on a web page. It hangs at the top, in the middle of the window, where it hangs at the camera on a Mac. On its own page it's large. On any other one it's small, and the talk goes on.
import { addressOf } from '@kakite/core/places'
import type { Talk } from '@kakite/core/talk/talk'
import { useSyncExternalStore } from 'react'
import { device } from '../engine/device.ts'
import { showsInWindow } from '../frame/says-done.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { useTalkHere } from '../use/room.ts'
import { useStore } from '../use/store.ts'
import { useOnStage } from './on-stage.ts'
import { useTellsBlack } from './on-page.ts'
import { useSize } from './size.ts'
import { Stage } from './stage.tsx'
import { TimeIsUp } from '../moments/due.tsx'
import { useAsks } from './use-asks.tsx'

export function TalkHangs() {
  const talk = useTalkHere()
  // On the Mac it hangs at the camera, over every window there is.
  return !talk || device().over ? null : <Hangs talk={talk} />
}

function Hangs({ talk }: { talk: Talk }) {
  const engine = useEngine(),
    { go } = useWhere(),
    tell = useNote(),
    width = useWidth(),
    page = useStore(engine.stage.page),
    on = useOnStage(talk),
    card = useAsks(on, {
      around: { inKakite: true },
      cards: (words, { put }) => showsInWindow(words, put, tell),
    }),
    { size, space, opens } = useSize(on, { page, middle: width / 2, width, housing: 0 })
  useTellsBlack(size === 'page' ? { left: 0, right: width, bottom: space.height } : undefined)
  return (
    <aside className="stage-hangs" data-yours={on.isYours ? '' : undefined}>
      <Stage on={on} size={size} space={space} larger={() => go(addressOf('in-person'))} opens={opens} card={card} />
      <TimeIsUp />
    </aside>
  )
}

const resized = (told: () => void) => {
  window.addEventListener('resize', told)
  return () => window.removeEventListener('resize', told)
}
const useWidth = () =>
  useSyncExternalStore(
    resized,
    () => window.innerWidth,
    () => 0,
  )
