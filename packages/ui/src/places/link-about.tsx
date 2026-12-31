// What you can set in a talk with a link: for one of them, and for the talk.
import type { GuestNow, LinkNow } from '@kakite/core/link/host'
import { ENGLISH, languageName } from '@kakite/core/languages'
import type { TalkNow } from '@kakite/core/talk/talk'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { VOICES } from '../data/answering.ts'
import type { LinkTalk as Talking } from '../data/link-talk.ts'
import { setWays, useWays } from '../data/me.ts'
import { useShape } from '../frame/shape-context.ts'
import { Button } from '../parts/button.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { Pick } from './languages.tsx'
import { Invite } from './link-invite.tsx'

export function TheirOwn({ link, guest, close }: { link: Talking['link']; guest: GuestNow; close: () => void }) {
  const { id, name, is, isHere } = guest,
    [picks, setPicks] = useState(false),
    language = is?.language ?? ENGLISH
  if (picks)
    return (
      <Window title={`What does ${name} speak?`} open close={close}>
        <Pick
          has={[language]}
          pick={(one) => {
            link.speaks(id, one)
            close()
          }}
        />
      </Window>
    )
  return (
    <Window title={name} open close={close}>
      <button type="button" className="item bare" disabled={!is} onClick={() => setPicks(true)}>
        <span>
          <b>Speaks {languageName(language)}</b>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      <SwitchSetting
        name="In the same room as you"
        why="Then your device speaks for you, and not their phone."
        on={isHere}
        change={(to) => link.isHere(id, to)}
      />
      {is?.forget && (
        <p className="tip">{name} asked me not to keep what they say. Each sentence goes when the next one comes.</p>
      )}
      <div className="end">
        <Button
          look="plain"
          onClick={() => {
            link.lets(id, 'no')
            close()
          }}
        >
          Take {name} out
        </Button>
        <CloseIt />
      </div>
    </Window>
  )
}

export function About({
  talk,
  room,
  now: { isForgetting },
  address,
  isOpen,
  close,
}: {
  talk: Talking['talk']
  room: LinkNow
  now: TalkNow
  address: string
  isOpen: boolean
  close: () => void
}) {
  const client = useQueryClient(),
    { voice } = useWays(),
    { keep } = useShape(),
    [asks, setAsks] = useState(false),
    shut = () => {
      setAsks(false)
      close()
    }
  if (asks)
    return (
      <Window title="Somebody else" open={isOpen} close={shut}>
        <Invite address={address} room={room} />
        <div className="end">
          <CloseIt />
        </div>
      </Window>
    )
  return (
    <Window title="This talk" open={isOpen} close={shut}>
      <button type="button" className="item bare" onClick={() => setAsks(true)}>
        <span>
          <b>Bring somebody else in</b>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      <Setting name="Your voice">
        <Choice
          name="Your voice"
          of={VOICES}
          now={voice ?? VOICES[0][0]}
          change={(to) => {
            void setWays(client, { voice: to }).catch(() => {})
          }}
        />
      </Setting>
      <SwitchSetting
        name="Write nothing down"
        why="Every sentence goes when the next one comes."
        on={isForgetting}
        change={talk.forget}
      />
      <div className="end">
        <Button
          look="plain"
          onClick={() => {
            shut()
            void keep('Emergency', { typed: true })
          }}
        >
          Emergency
        </Button>
        <CloseIt />
      </div>
    </Window>
  )
}
