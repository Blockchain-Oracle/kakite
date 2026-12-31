// Which sound: something that plays here, a tab, or a file.
import { makerHere } from '@kakite/core/hearing/ear'
import { PLAYS } from '@kakite/core/hearing/numbers'
import { AppWindow, ChevronRight, FileVideo } from 'lucide-react'
import { useRef } from 'react'
import {
  canShareTab,
  canStandInFront,
  hearsFiles,
  playFile,
  shareTab,
  stopPlayed,
  type Trouble,
} from '../data/played.ts'
import { device } from '../engine/device.ts'
import { insideOf } from '../engine/link.ts'
import { Button } from '../parts/button.tsx'
import { Go } from '../parts/which-window.tsx'
import { useLinkNow, useLinkTalk } from '../use/link.ts'
import { usePlayed } from '../use/played.ts'
import { useEngine } from '../use/provider.tsx'
import { SOUNDS } from './plays.tsx'

/* ---------- what shall I sign? ---------- */

export function Choose() {
  const engine = useEngine(),
    talks = insideOf(useLinkNow(useLinkTalk().its?.link)?.guests ?? []).length > 0,
    { isPicking, comes, trouble, waits } = usePlayed(),
    file = useRef<HTMLInputElement>(null),
    pick = () => file.current?.click()
  const picker = (
    <input
      ref={file}
      type="file"
      aria-label="A voice message or a video"
      accept={SOUNDS}
      hidden
      onChange={({ target }) => {
        const [one] = target.files ?? []
        target.value = ''
        if (one) void playFile(engine, one)
      }}
    />
  )
  // One signer at a time, and people go first.
  if (talks)
    return (
      <div className="plays-asks">
        <h2>You’re talking with somebody</h2>
        <p>When that’s over, I can sign a video.</p>
        <div className="gap">
          <Go className="btn" to={['meetings']}>
            Go back to them
          </Go>
        </div>
      </div>
    )
  if (isPicking)
    return (
      <div className="plays-asks" role="status">
        <h2>Pick the tab with your video</h2>
        <p>Switch on “Also share tab audio”, or I can’t hear it. I never look at the picture.</p>
      </div>
    )
  if (comes)
    return (
      <div className="plays-asks" role="status">
        <h2>{comes.name}</h2>
        <p>
          <span className="spinner" aria-hidden />
          {comes.is === 'opening' ? 'Opening it' : 'Sign-Speak writes down what they say'}
        </p>
        <div className="gap">
          <Button look="plain" onClick={stopPlayed}>
            Cancel
          </Button>
        </div>
      </div>
    )
  if (waits && !hearsFiles())
    return (
      <div className="plays-asks">
        <h2>{waits.name}</h2>
        <p>{WHO_HEARS()}</p>
        <div className="gap">
          <Button onClick={() => void playFile(engine, waits)}>Sign it</Button>
          <Button look="plain" onClick={stopPlayed}>
            Cancel
          </Button>
        </div>
      </div>
    )
  if (trouble)
    return (
      <>
        {picker}
        <NotThat trouble={trouble} pick={pick} />
      </>
    )
  return (
    <div className="before-talk plays-ways">
      <h2>A video, a lesson or a voice message. I sign what they say.</h2>
      {canShareTab() && (
        <button type="button" className="item" onClick={() => void shareTab(engine)}>
          <AppWindow size={26} aria-hidden />
          <span>
            <b>A tab</b>
            <small>
              {canStandInFront()
                ? 'You pick it, and the signer stays in front of it in a small window.'
                : 'You pick it, and I sign it here.'}
            </small>
          </span>
          <ChevronRight size={20} aria-hidden />
        </button>
      )}
      <button type="button" className="item" onClick={pick}>
        <FileVideo size={26} aria-hidden />
        <span>
          <b>A voice message or a video</b>
          <small>
            {matchMedia('(pointer: coarse)').matches
              ? 'From this phone.'
              : 'From this computer. You can drop it here too.'}
          </small>
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>
      {picker}
      <p className="tip">{WHO_HEARS()}</p>
      {device().app === 'mac' ? (
        <p className="tip">
          Whatever plays on this Mac I sign by myself, with nothing to press.{' '}
          <Go className="link" to={['you', 'sounds']}>
            When I do that
          </Go>
        </p>
      ) : (
        !canShareTab() && <p className="tip">A video in another tab: open Kakite in Chrome or Edge on a computer.</p>
      )}
    </div>
  )
}
const WHO_HEARS = () =>
  device().ear
    ? 'I hear it on this Mac, and keep nothing.'
    : hearsFiles()
      ? `${makerHere()} made this browser, and hears it to write down the words. I keep nothing.`
      : 'I send Sign-Speak the sound, never the picture. It only hears English, writes down the words, and may keep the sound. That takes from today’s signing.'

type PressOne = [string, () => void]
function NotThat({ trouble, pick }: { trouble: Trouble; pick: () => void }) {
  const engine = useEngine(),
    another: PressOne = ['Another one', pick],
    tab: PressOne = ['Pick again', () => void shareTab(engine)]
  const [says, more, acts] = ((): [string, string | undefined, PressOne[]] => {
    switch (trouble.is) {
      case 'no-sound':
        return [
          'It came without its sound.',
          'Pick a tab, and switch on “Also share tab audio”. A window never has sound.',
          [tab],
        ]
      case 'press':
        return ['Press once more, and pick your tab.', undefined, [tab]]
      case 'cant-open':
        return [`I can’t open ${trouble.name}.`, undefined, [another]]
      case 'no-sound-in-it':
        return [`There’s no sound in ${trouble.name}.`, undefined, [another]]
      case 'too-long':
        return [
          `${trouble.name} is longer than ${PLAYS.longestSentS / 60} minutes.`,
          'On a phone I take one that long at the most. On a computer, in Chrome or Edge, it can be as long as it likes.',
          [another],
        ]
      case 'nobody':
        return [
          `Nobody seems to talk in ${trouble.name}.`,
          undefined,
          [...(trouble.anyway ? [['Write it down anyway', trouble.anyway] as PressOne] : []), another],
        ]
      case 'fault':
        return [
          trouble.fault.says,
          undefined,
          [...(trouble.again ? [['Try again', trouble.again] as PressOne] : []), another],
        ]
    }
  })()
  return (
    <div className="plays-asks" role="status">
      <h2>{says}</h2>
      {more && <p>{more}</p>}
      <div className="gap">
        {acts.map(([name, does], i) => (
          <Button key={name} look={i ? 'plain' : 'main'} onClick={does}>
            {name}
          </Button>
        ))}
        <Button look="plain" onClick={stopPlayed}>
          Back
        </Button>
      </div>
    </div>
  )
}
