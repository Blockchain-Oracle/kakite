// What somebody who came by the link can set for themself: their face, their hands, the room, and what's kept.
import type { Visit as Visiting, VisitNow } from '@kakite/core/link/guest'
import { Button } from '@kakite/ui/parts/button'
import { SwitchSetting } from '@kakite/ui/parts/switch'
import { CloseIt, Window } from '@kakite/ui/parts/window'

export const unconfirmed = 'I can’t confirm your choice until you reconnect. Earlier words may still be kept.'
export const pending = 'Waiting for confirmation. Earlier words may still be kept.'

export function ThisTalk({
  visit,
  now,
  now: { is, you },
  kemi,
  isOffline,
  forgets,
  open,
  close,
}: {
  visit: Visiting
  now: VisitNow
  kemi: string
  isOffline: boolean
  forgets: (is: boolean) => void
  open: boolean
  close: () => void
}) {
  return (
    <Window title="This talk" open={open} close={close}>
      <SwitchSetting
        name="Show me"
        why={now.noCamera ? now.noCamera.says : 'Everybody in this talk sees your face, also who comes in later.'}
        on={is.camera}
        change={visit.camera}
      />
      <SwitchSetting
        name="I sign too"
        why="Your camera goes on, and everybody in this talk sees your hands."
        on={is.signs}
        change={visit.signs}
      />
      <SwitchSetting
        name={`I’m in the same room as ${kemi}`}
        why="Then the voice comes out there, and not from your phone."
        on={Boolean(you && now.isHere)}
        change={visit.isHere}
      />
      <SwitchSetting
        name="Don’t keep mine"
        why={isOffline ? unconfirmed : now.isWishing ? pending : 'Each of your sentences goes when the next one comes.'}
        on={is.forget}
        change={forgets}
      />
      {is.mic === 'types' ? (
        <div className="end">
          <Button
            onClick={() => {
              visit.talks()
              close()
            }}
          >
            Use my microphone
          </Button>
          <CloseIt />
        </div>
      ) : (
        <div className="end">
          <Button
            look="plain"
            onClick={() => {
              visit.types()
              close()
            }}
          >
            I’d rather type
          </Button>
          <CloseIt />
        </div>
      )}
    </Window>
  )
}
