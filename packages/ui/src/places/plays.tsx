// A video, a lesson or a voice message, signed. A tab they share, or a file they give. The signer stands beside the video: in a small window in front of the tab, or on this page beside the file.
import { makerHere } from '@kakite/core/hearing/ear'
import { PLAYS } from '@kakite/core/hearing/numbers'
import { baseOf, languageName } from '@kakite/core/languages'
import { addressOf } from '@kakite/core/places'
import type { TalkNow } from '@kakite/core/talk/talk'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  AppWindow,
  ChevronRight,
  Clock,
  EarOff,
  Ellipsis,
  FileVideo,
  Languages,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  X,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { insideOf, useLinkNow, useLinkTalk } from '../data/link-talk.ts'
import {
  canShareTab,
  canStandInFront,
  hearsFiles,
  moveTo,
  playAgain,
  playedSpeaks,
  playFile,
  playOrPause,
  readsPlayed,
  shareTab,
  standInFront,
  stopPlayed,
  usePlayed,
  writeAnyway,
  type Its,
  type Trouble,
} from '../data/played.ts'
import { useInBrowser } from '../data/shared.ts'
import { namesNow } from '../data/things.ts'
import { device } from '../data/this-device.ts'
import { inTheWay, Loud, Says, useSigner, type InTheWay } from '../frame/in-the-way.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { Everybody, WhatYouMissed, WhoIs, type AsksWho } from '../frame/talk-people.tsx'
import { Stands, Words } from '../frame/talk-words.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { SwitchSetting } from '../parts/switch.tsx'
import { Window } from '../parts/window.tsx'
import { Pick } from './languages.tsx'
import { Ways } from './link-talk.tsx'

const SOUNDS = 'audio/*,video/*'

export function Plays() {
  const client = useQueryClient(),
    { its, waits } = usePlayed(),
    { place, inside } = useWhere(),
    isInBrowser = useInBrowser()
  // Dropped or pasted, here or somewhere else. Where nobody but us hears it, there's nothing to say first.
  useEffect(() => {
    if (waits && hearsFiles()) void playFile(client, waits)
  }, [client, waits])
  if (its) return <Playing its={its} opens={place === 'talk' && inside[1] === 'language' ? 'language' : undefined} />
  return (
    <section className="talk" data-empty="">
      <PageHead place="talk" name="Talk">
        <Ways now="plays" />
      </PageHead>
      {isInBrowser && <Choose client={client} />}
    </section>
  )
}

/* ---------- what shall I sign? ---------- */

function Choose({ client }: { client: QueryClient }) {
  const talks = insideOf(useLinkNow(useLinkTalk().its?.link)?.guests ?? []).length > 0,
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
        if (one) void playFile(client, one)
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
          <Go className="btn" to={['talk', 'link']}>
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
          <Button onClick={() => void playFile(client, waits)}>Sign it</Button>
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
        <NotThat trouble={trouble} client={client} pick={pick} />
      </>
    )
  return (
    <div className="before-talk plays-ways">
      <h2>A video, a lesson or a voice message. I sign what they say.</h2>
      {canShareTab() && (
        <button type="button" className="item" onClick={() => void shareTab(client)}>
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
function NotThat({ trouble, client, pick }: { trouble: Trouble; client: QueryClient; pick: () => void }) {
  const another: PressOne = ['Another one', pick],
    tab: PressOne = ['Pick again', () => void shareTab(client)]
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

/* ---------- it plays ---------- */

const useNow = ({ talk }: Its) =>
  useSyncExternalStore(
    talk.listen,
    () => talk.now,
    () => talk.now,
  )

function Playing({ its, opens }: { its: Its; opens: 'language' | undefined }) {
  const client = useQueryClient(),
    { small } = usePlayed(),
    now = useNow(its),
    { talk, film, from, isOver, isRead, hasPicture } = its,
    { go } = useWhere()
  const [asked, setAsked] = useState<AsksWho>(),
    [isOpen, setIsOpen] = useState(false),
    [picks, setPicks] = useState(Boolean(opens)),
    isShown = isOpen || Boolean(opens),
    signs = useSigner(now.signer)?.phase
  const close = () => {
      setIsOpen(false)
      setPicks(false)
      if (opens) go(addressOf('talk', 'plays'))
    },
    room = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null)
  return (
    <section
      className="talk plays"
      data-film={hasPicture ? '' : undefined}
      data-empty={now.lines.length ? undefined : ''}
    >
      <PageHead place="talk" name="Talk">
        <Ways now="plays" />
      </PageHead>
      <Everybody now={now} ask={setAsked} />
      <div className="plays-stage">
        {film && hasPicture && <Film film={film} room={room} />}
        {small ? (
          <p className="plays-away">
            {isRead ? 'The words are' : 'The signer is'} in the small window, in front of your tab.
          </p>
        ) : (
          now.signer && !isRead && <Stands signer={now.signer} now={now} />
        )}
      </div>
      <Words talk={talk} now={now} isOver={false} canKeep={!isRead} ask={setAsked}>
        {!now.lines.length && (
          <div className="talk-hello">
            <p>{film ? 'Listening to it' : 'Press play in your tab'}</p>
            <p>
              {film ? 'Only I hear it. Nothing comes out of the speaker.' : 'As soon as somebody talks, I sign it.'}
            </p>
          </div>
        )}
      </Words>
      {now.missed ? (
        <WhatYouMissed talk={talk} now={now} />
      ) : (
        <SaysNow
          its={its}
          now={now}
          pick={() => {
            setPicks(true)
            setIsOpen(true)
          }}
        />
      )}
      {film && <Moves film={film} />}
      <footer className="talk-foot">
        <p className="talk-turn">
          <Loud talk={talk} isOn={!isOver} />
          <span role="status">{doing(its, now.lines.length > 0, signs === 'signing' || signs === 'coming')}</span>
        </p>
        {isOver && now.lines.length > 0 && <Button onClick={playAgain}>Sign it again</Button>}
        {from === 'tab' && !isOver && !small && canStandInFront() && (
          <Button onClick={() => void standInFront()}>
            <PictureInPicture2 size={20} aria-hidden />
            In front
          </Button>
        )}
        {isOver && (
          <Button
            look="plain"
            onClick={() => {
              if (from === 'tab') void shareTab(client)
              else file.current?.click()
            }}
          >
            Another one
          </Button>
        )}
        <Button look="round" aria-label="More" onClick={() => setIsOpen(true)}>
          <Ellipsis size={22} aria-hidden />
        </Button>
        {isOver ? (
          <Button look="round" aria-label="Close" title="Close" onClick={stopPlayed}>
            <X size={22} aria-hidden />
          </Button>
        ) : (
          <Button look="plain" onClick={stopPlayed}>
            Stop
          </Button>
        )}
        <input
          ref={file}
          type="file"
          aria-label="A voice message or a video"
          accept={SOUNDS}
          hidden
          onChange={({ target }) => {
            const [one] = target.files ?? []
            target.value = ''
            if (one) void playFile(client, one)
          }}
        />
      </footer>
      <Window title={picks || opens ? 'What do they speak?' : 'This one'} open={isShown} close={close}>
        {picks || opens ? (
          <Pick
            has={[now.language]}
            pick={(one) => {
              playedSpeaks(one)
              close()
            }}
          />
        ) : (
          <>
            <SwitchSetting
              name="Sign it"
              why="Off, and you only read the words."
              on={!isRead}
              change={(is) => {
                readsPlayed(!is)
                close()
              }}
            />
            {now.lines.length > 0 && (
              <button
                type="button"
                className="item bare"
                onClick={() => {
                  close()
                  talk.missed()
                }}
              >
                <b>What did I miss?</b>
              </button>
            )}
            <button type="button" className="item bare" onClick={() => setPicks(true)}>
              <span>
                <b>They speak {languageName(baseOf(now.language))}</b>
              </span>
              <ChevronRight size={20} aria-hidden />
            </button>
          </>
        )}
      </Window>
      <WhoIs talk={talk} people={now.people} asked={asked} close={() => setAsked(undefined)} names={namesNow(client)} />
    </section>
  )
}
const doing = ({ from, name, isOver, isShut, isRead }: Its, hasWords: boolean, isSigned: boolean) =>
  isShut
    ? 'You closed the signer, so I stopped listening'
    : isOver && isSigned
      ? 'Signing it'
      : isOver
        ? from === 'tab'
          ? 'You stopped sharing it'
          : 'That’s all of it'
        : from === 'file'
          ? name
          : hasWords
            ? isRead
              ? 'Writing down your tab'
              : 'Signing your tab'
            : 'Listening to your tab'

/** One thing at a time, the same here and in the small window. */
export function useSaysNow(
  { talk, from, name, isOver, isWhole, nothing, asks, quiet, getting, isRead }: Its,
  now: TalkNow,
  pick: () => void,
): InTheWay | undefined {
  const signs = useSigner(now.signer),
    { deaf, language } = now,
    what = from === 'tab' ? 'your tab' : name
  if (asks)
    return {
      Icon: Clock,
      says: 'I’ve signed for 20 minutes. Shall I go on? There’s one hour of signing a day. The words go on either way.',
      acts: [
        ['Go on', () => readsPlayed(false)],
        ['Only the words', () => readsPlayed(true)],
      ],
    }
  if (deaf && !isOver)
    return deaf.code === 'no-internet'
      ? { Icon: EarOff, says: 'No internet, so I can’t hear it.' }
      : deaf.code === 'cant-hear-that'
        ? { Icon: Languages, says: `I can’t hear ${languageName(language)} here.`, acts: [['Another language', pick]] }
        : { Icon: EarOff, says: 'I can’t hear it right now. I keep trying.' }
  if (getting !== undefined)
    return {
      Icon: Languages,
      says: `Getting ${languageName(language)} ready on this device. ${Math.round(getting * 100)}%`,
    }
  if (nothing && isOver && !now.lines.length)
    return nothing === 'silent'
      ? { Icon: EarOff, says: 'There’s no sound in it.' }
      : { Icon: EarOff, says: 'I heard nobody talk in it.', acts: [['Write it down anyway', writeAnyway]] }
  if (quiet === 'silent')
    return { Icon: EarOff, says: `I hear nothing from ${what}. It may be paused, or its maker blocked that.` }
  if (quiet)
    return {
      Icon: Music,
      says: 'Nobody talks in it right now. When somebody does, I sign it.',
      acts: [['Write it down anyway', writeAnyway]],
    }
  // When all its words were there at once, nobody is behind anything.
  return inTheWay(talk, isWhole ? { ...now, behind: 0 } : now, isRead ? undefined : signs, pick, true)
}
function SaysNow({ its, now, pick }: { its: Its; now: TalkNow; pick: () => void }) {
  const it = useSaysNow(its, now, pick),
    signs = useSigner(now.signer)
  if (!it) return null
  return <Says it={it} talk={its.talk} now={now} signs={signs} isRead={its.isRead} />
}

/* ---------- the file ---------- */

function Film({ film, room }: { film: HTMLVideoElement; room: RefObject<HTMLDivElement | null> }) {
  useLayoutEffect(() => {
    room.current?.replaceChildren(film)
  }, [film, room])
  return <div className="plays-film" ref={room} />
}

const MOVES = ['play', 'pause', 'timeupdate', 'seeked', 'durationchange', 'ended'] as const
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
function Moves({ film }: { film: HTMLVideoElement }) {
  const [listen] = useState(() => (tell: () => void) => {
    for (const one of MOVES) film.addEventListener(one, tell)
    return () => {
      for (const one of MOVES) film.removeEventListener(one, tell)
    }
  })
  const plays = useSyncExternalStore(listen, () => !film.paused && !film.ended),
    at = useSyncExternalStore(listen, () => film.currentTime),
    all = useSyncExternalStore(listen, () => (Number.isFinite(film.duration) ? film.duration : 0))
  return (
    <div className="plays-moves">
      <Button
        look="round"
        aria-label={plays ? 'Pause' : 'Play'}
        title={plays ? 'Pause' : 'Play'}
        onClick={() => playOrPause(film)}
      >
        {plays ? <Pause size={22} aria-hidden /> : <Play size={22} aria-hidden />}
      </Button>
      <input
        type="range"
        aria-label="Where in it"
        aria-valuetext={`${clock(at)} of ${clock(all)}`}
        min={0}
        max={all || 1}
        step={0.1}
        value={Math.min(at, all || 1)}
        onChange={({ target }) => moveTo(film, Number(target.value))}
      />
      <time>
        {clock(at)} / {clock(all)}
      </time>
    </div>
  )
}
