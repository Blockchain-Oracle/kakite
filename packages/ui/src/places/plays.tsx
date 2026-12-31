// A video, a lesson or a voice message, signed. A tab they share, or a file they give. The signer stands beside the video: in a small window in front of the tab, or on this page beside the file.
import { baseOf, languageName } from '@kakite/core/languages'
import { addressOf } from '@kakite/core/places'
import type { TalkNow } from '@kakite/core/talk/talk'
import {
  ChevronRight,
  Clock,
  EarOff,
  Ellipsis,
  Languages,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  X,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import {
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
  writeAnyway,
  type Its,
} from '../data/played.ts'
import { inTheWay, Loud, Says, useSigner, type InTheWay } from '../frame/in-the-way.tsx'
import { PageHead } from '../frame/page-head.tsx'
import { Everybody, WhatYouMissed, WhoIs, type AsksWho } from '../frame/talk-people.tsx'
import { Stands, Words } from '../frame/talk-words.tsx'
import { Button } from '../parts/button.tsx'
import { SwitchSetting } from '../parts/switch.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { Window } from '../parts/window.tsx'
import { useInBrowser } from '../use/in-front.ts'
import { usePlayed } from '../use/played.ts'
import { useEngine } from '../use/provider.tsx'
import { useNow } from '../use/room.ts'
import { Pick } from './languages.tsx'
import { Choose } from './plays-choose.tsx'

export const SOUNDS = 'audio/*,video/*'

export function Plays() {
  const engine = useEngine(),
    { its, waits } = usePlayed(),
    { place, inside } = useWhere(),
    isInBrowser = useInBrowser()
  // Dropped or pasted, here or somewhere else. Where nobody but us hears it, there's nothing to say first.
  useEffect(() => {
    if (waits && hearsFiles()) void playFile(engine, waits)
  }, [engine, waits])
  if (its)
    return <Playing its={its} opens={place === 'in-person' && inside[1] === 'language' ? 'language' : undefined} />
  return (
    <section className="talk" data-empty="">
      <PageHead place="in-person" name="Videos" />
      {isInBrowser && <Choose />}
    </section>
  )
}

/* ---------- it plays ---------- */

function Playing({ its, opens }: { its: Its; opens: 'language' | undefined }) {
  const engine = useEngine(),
    { small } = usePlayed(),
    now = useNow(its.talk),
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
      if (opens) go(addressOf('in-person', 'plays'))
    },
    room = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null)
  return (
    <section
      className="talk plays"
      data-film={hasPicture ? '' : undefined}
      data-empty={now.lines.length ? undefined : ''}
    >
      <PageHead place="in-person" name="Videos" />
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
              if (from === 'tab') void shareTab(engine)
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
            if (one) void playFile(engine, one)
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
      <WhoIs
        talk={talk}
        people={now.people}
        asked={asked}
        close={() => setAsked(undefined)}
        names={engine.things.namesNow()}
      />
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
