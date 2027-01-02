// What comes to the top of the screen because of another app: a meeting, a video, a question about a sound. Each says that it would like to, and one of them has its turn.
import { useCard, useTurns } from '@kakite/ui/use/now'
import { AsksToSign, useAsksToSign } from './asks-to-sign.tsx'
import { AfterCall, useAfterCall } from './after-call.tsx'
import { InCall } from './call.tsx'
import { InPlay } from './play.tsx'
import type { useCall } from './use-call.ts'
import { usePlays } from './use-plays.ts'

/** `own`: what of theirs hangs there or is on the screen. It goes first, they've pressed for it. */
export function useOtherApps(call: ReturnType<typeof useCall>, own: string | undefined) {
  const after = useAfterCall(),
    play = usePlays({ isInCall: Boolean(call.now && !call.now.isOver) })
  useCard(own ? { id: `own:${own}`, why: 'pressed' } : undefined)
  const inCall = useCard(call.isShown ? { id: 'on:call', why: 'goes on' } : undefined),
    inPlay = useCard(
      play.isShown ? { id: `on:play:${play.isOnly}`, why: play.isOnly ? 'finished' : 'goes on' } : undefined,
    ),
    afterCall = useCard(after && { id: `after:${after.id}`, why: 'yes' }),
    asks = useAsksToSign(),
    { card } = useTurns()
  return {
    call,
    play,
    asks,
    inCall,
    inPlay,
    afterCall,
    /** One of them stands there. */ isThere: [inCall, inPlay, afterCall].includes('has') || Boolean(asks.asks),
    /** A sound at home has the whole screen. */ isLit: Boolean(card?.id.startsWith('heard:')),
  }
}
type More = Pick<Parameters<typeof InCall>[0], 'waits' | 'isInKakite' | 'open'>
export const OtherApps = ({
  apps: { call, play, asks, inCall, inPlay, afterCall },
  ...more
}: { apps: ReturnType<typeof useOtherApps> } & More) => (
  <>
    <AsksToSign
      {...asks}
      signs={({ isCall, app: id, name }) => (isCall ? call.signs() : play.signs({ id, name }))}
      never={({ isCall, app: id, name }) => (isCall ? call.away() : play.away({ id, name }))}
    />
    {afterCall === 'has' && <AfterCall open={more.open} />}
    {inPlay === 'has' && <InPlay play={play} open={more.open} />}
    {inCall === 'has' && <InCall call={call} {...more} />}
  </>
)
