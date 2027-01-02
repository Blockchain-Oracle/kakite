// A video, a lesson or a voice message that's being signed: what it is, at the camera, and the way to leave this one alone. Whoever signs it stands at the edge of the screen (plate-plays.tsx).
import type { Named } from '@kakite/core/hearing/sounds'
import { AppIcon } from '@kakite/ui/moments/app-icon'
import { Line } from '@kakite/ui/moments/line'
import { RoomLine } from '@kakite/ui/parts/moving-line'
import { WhichApp } from '@kakite/ui/stage/there-looks'
import { mac } from '../bridge.ts'
import type { AsksPlay, usePlays } from './use-plays.ts'

type Playing = ReturnType<typeof usePlays>
/** One small word at the edge, and it goes by itself. From the sound alone it can be wrong, so it never says more than this. */
const SOUNDS: Record<Named, string> = {
  laughing: 'Laughing',
  crying: 'Crying',
  clapping: 'Clapping',
  dog: 'A dog',
  ringing: 'Something rings',
  knock: 'Knocking',
  bell: 'A bell',
  siren: 'A siren',
  glass: 'Glass breaks',
  thunder: 'Thunder',
  coughing: 'Coughing',
  scream: 'Screaming',
}

export function InPlay({ play }: { play: Playing }) {
  const { now, asks, named, isAsked } = play
  if (isAsked) return <Line says="The Mac asks if I may hear it. Press Allow." isQuiet />
  if (asks) return <Asks play={play} asks={asks} />
  if (now)
    return (
      <div className="there" data-look="line" data-plays="">
        <AppIcon id={now.app.id} name={now.app.name} />
        <b>{now.app.name}</b>
        <RoomLine talk={now.talk} className="" />
        <button type="button" onClick={play.notThis}>
          Not this one
        </button>
      </div>
    )
  return named ? (
    <Line
      key={`${named.app.id} ${named.what}`}
      says={`${SOUNDS[named.what]} in ${named.app.name}.`}
      gone={play.passed}
    />
  ) : null
}

/** One at a time. Each goes by itself when nobody answers. */
function Asks({ play, asks }: { play: Playing; asks: AsksPlay }) {
  const { close } = play
  switch (asks.is) {
    case 'which':
      return (
        <WhichApp
          says="Two things are talking. Which one?"
          of={asks.apps.map((app) => ({ ...app, does: () => play.this(app) }))}
        />
      )
    case 'silent':
      return (
        <Line
          key="silent"
          says={`I hear nothing from ${asks.app.name}.`}
          small="It may be paused. Try again when you see somebody talking."
          stays="long"
          gone={close}
        />
      )
    case 'nobody':
      return (
        <Line
          key="nobody"
          says="Nobody’s talking in it."
          small="If somebody does, I sign it."
          stays="long"
          acts={[{ says: 'Stop', does: play.stops }]}
          gone={close}
        />
      )
    case 'notAllowed':
      return (
        <Line
          key="notAllowed"
          says="I’m not allowed to hear what your Mac plays."
          acts={[{ says: 'Show me the switch', does: () => void mac.ask('openHearingSwitch') }]}
          stays="waits"
          gone={close}
        />
      )
  }
}
