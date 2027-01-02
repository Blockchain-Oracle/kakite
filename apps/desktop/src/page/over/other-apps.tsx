// What comes to the top of the screen because of another app: a question about a sound, a video that's being signed, the end of a meeting. Each says that it would like to, and one of them has its turn.
import { AfterMeeting, useAfterMeeting } from '@kakite/ui/moments/after-meeting'
import { MayISign, useMayISign } from '@kakite/ui/moments/may-i-sign'
import { useCard, useTurns } from '@kakite/ui/use/now'
import { InPlay } from './play.tsx'
import { usePlays } from './use-plays.ts'

/** `own`: what of theirs hangs there or is on the screen. It goes first, they've pressed for it. */
export function useOtherApps(isInCall: boolean, own: string | undefined) {
  const after = useAfterMeeting(),
    play = usePlays({ isInCall })
  useCard(own ? { id: `own:${own}`, why: 'pressed' } : undefined)
  const inPlay = useCard(
      play.isShown ? { id: `on:play:${play.isOnly}`, why: play.isOnly ? 'finished' : 'goes on' } : undefined,
    ),
    afterMeeting = useCard(after && { id: `after:${after.id}`, why: 'yes' }),
    asks = useMayISign({
      signs: ({ app: id, name }) => play.signs({ id, name }),
      never: ({ app: id, name }) => play.away({ id, name }),
    }),
    { card } = useTurns()
  return {
    play,
    asks,
    inPlay,
    afterMeeting,
    /** One of them stands there. */ isThere: [inPlay, afterMeeting].includes('has') || asks.isThere,
    /** A sound at home has the whole screen. */ isLit: Boolean(card?.id.startsWith('heard:')),
  }
}
export const OtherApps = ({
  apps: { play, asks, inPlay, afterMeeting },
  open,
}: {
  apps: ReturnType<typeof useOtherApps>
  open: (path: string) => void
}) => (
  <>
    <MayISign {...asks} />
    {afterMeeting === 'has' && <AfterMeeting open={open} />}
    {inPlay === 'has' && <InPlay play={play} />}
  </>
)
