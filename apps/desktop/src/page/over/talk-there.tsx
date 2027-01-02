// A talk with the people around you, at the Mac's camera. It hangs over whatever you look at, large over the talk's own page, and small over everything else.
import { addressOf } from '@kakite/core/places'
import type { Talk } from '@kakite/core/talk/talk'
import { JobIn } from '@kakite/ui/moments/job'
import { TimeIsUp } from '@kakite/ui/moments/due'
import { useOnStage, type OnStage } from '@kakite/ui/stage/on-stage'
import { useTellsBlack } from '@kakite/ui/stage/on-page'
import { useSize } from '@kakite/ui/stage/size'
import { Stage } from '@kakite/ui/stage/stage'
import { useAsks } from '@kakite/ui/stage/use-asks'
import { useEngine } from '@kakite/ui/use/provider'
import { useStore } from '@kakite/ui/use/store'
import type { Top } from '../../contract.ts'
import { showsAtNotch } from './shows.ts'

/** What you ask only Kakite in the middle of a talk. A card hangs here, like everything else of yours. */
export const useAsksThere = (on: OnStage) =>
  useAsks(on, {
    around: {},
    cards: (_, { put, says }) =>
      showsAtNotch({
        says: (what, more) => says({ says: what, ...(more?.acts?.length && { acts: more.acts }) }),
        hang: put,
        next: () => put(null),
        look: (job) => put(<JobIn key={job} id={job} done={() => put(null)} />),
        begun: () => {},
        instead: [],
      }),
  })

export function TalkThere({ talk, top, open }: { talk: Talk; top: Top; open: (path: string) => void }) {
  const engine = useEngine(),
    page = useStore(engine.stage.page),
    isFront = useStore(engine.inWindow.isFront),
    on = useOnStage(talk),
    card = useAsksThere(on),
    // Both lie on the same screen, so that's what they're measured by.
    middle = window.screenX + window.innerWidth / 2 + (top.aside ?? 0),
    { size, space, opens } = useSize(on, {
      page: isFront ? page : undefined,
      middle,
      width: window.innerWidth,
      housing: top.height,
    })
  useTellsBlack(
    size === 'page'
      ? { left: middle - space.width / 2, right: middle + space.width / 2, bottom: window.screenY + space.height }
      : undefined,
  )
  return (
    <>
      <Stage on={on} size={size} space={space} larger={() => open(addressOf('in-person'))} opens={opens} card={card} />
      <TimeIsUp />
    </>
  )
}
