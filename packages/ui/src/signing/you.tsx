'use client'

import { Pause, Play, RotateCcw } from 'lucide-react'
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import { LONGEST_TURN_MS, TURN_NEARLY_OVER_MS } from '@app/core/constants/signing'
import { SIGNER } from '@app/core/constants/samples'
import type { SigningWords } from '@app/core/i18n/signing'
import { useFilm } from '../hooks/use-film'
import type { Cutout } from '../signed/cutout'
import { Signer } from '../signed/signer'
import type { WaitingNow } from '../hooks/use-waiting'
import type { SentenceView, Shot, StageView } from './view'
import { WaitingLine } from './waiting-line'

/** Counts down the last seconds of a turn, and says nothing before them. */
function useSecondsLeft(isSigning: boolean) {
  const [left, setLeft] = useState<number>()
  useEffect(() => {
    if (!isSigning) return
    const endsAt = performance.now() + LONGEST_TURN_MS
    const timer = setInterval(() => {
      const ms = endsAt - performance.now()
      setLeft(ms <= TURN_NEARLY_OVER_MS ? Math.max(0, Math.ceil(ms / 1_000)) : undefined)
    }, 500)
    return () => {
      clearInterval(timer)
      setLeft(undefined)
    }
  }, [isSigning])
  return left
}

/** One short line about the picture. What's happening to the words is said beside them, not here. */
function lineOf({ phase, by, help, handsSeen }: StageView, words: SigningWords, secondsLeft?: number) {
  if (phase === 'asking') return words.asking
  if (phase === 'opening') return by === 'sample' ? words.openingHer : words.opening
  if (phase !== 'signing') return undefined
  if (by === 'sample') return words.nowSample
  if (help) return words.help[help]
  if (secondsLeft !== undefined) return words.secondsLeft(secondsLeft)
  return handsSeen ? words.seen : words.now
}

type YouProps = {
  view: StageView
  /** What was just read, with the clip it came from. */
  read?: { id: string; view: SentenceView; shot?: Shot }
  words: SigningWords
  /** On a phone the words need the room now, so the picture makes some, or steps out. */
  size?: 'full' | 'small' | 'aside' | 'none' | 'fill' | 'room'
  /** The camera is on between turns, for a wave. */
  waiting?: WaitingNow & { onOff: () => void }
  /** Instead of all of this, while a passage is being picked. */
  children?: ReactNode
}

/** A phone's own camera, until the real shape is known. */
const PORTRAIT = 0.75
/** On a phone the room takes the shape of the film in it, up to a limit, so there's never a box in a box. On a wide screen it's always 4 by 3. */
const HEIGHT = {
  full: 'max-lg:h-[min(56svh,calc((100vw-2rem)/var(--shape)))]',
  small: 'max-lg:h-[min(var(--picture-small),calc((100vw-2rem)/var(--shape)))]',
  /** Nobody is signing yet, and there's a message to read. On a short phone that needs all of it. */
  aside: 'max-lg:h-[var(--picture-small)] max-lg:[@media(height<44rem)]:hidden',
  none: 'max-lg:hidden',
  /** As big as the place it's in, for the Mac's panel. */
  fill: 'h-full',
  /** The same, with the avatar in it for examples. */
  room: 'h-full',
}
const WIDTH = { full: 'max-lg:mx-auto max-lg:w-[min(100%,calc(56svh*var(--shape)))]', small: 'max-lg:mx-auto max-lg:w-[min(100%,calc(var(--picture-small)*var(--shape)))]', aside: '', none: '', fill: '', room: '' }
/** Waiting, she makes room for what to do. Signing, she's as big as she can be. */
const HEIGHT_OF_HERS = { full: 'max-lg:h-[var(--picture-hers)]', small: 'max-lg:h-[var(--picture-small)]', aside: HEIGHT.aside, none: 'max-lg:hidden', fill: 'h-full', room: 'h-full' }
const HERS_SIGNING = 'max-lg:h-[42svh]'
/** All of what is sent is shown, never a crop. A film of another shape stands in the room as a card. */
export const WHOLE_PICTURE = 'absolute inset-0 m-auto h-auto w-[min(100cqw,100cqh*var(--shape))] rounded-panel [aspect-ratio:var(--shape)]'

/** The room where the signing happens. The avatar stands in it until your camera is on. */
export function You({ view, read, words, size = 'full', waiting, children }: YouProps) {
  const { phase, by, sample } = view
  const isSigning = phase === 'signing'
  const secondsLeft = useSecondsLeft(isSigning && by === 'camera')
  const line = lineOf(view, words, secondsLeft)
  const isLive = phase !== 'rest'
  const shot = (isLive ? view.shot : read?.shot) ?? (waiting?.stream && { stream: waiting.stream, mirrored: true })
  const film = isLive ? sample : read?.view.sample
  const [shape, setShape] = useState(PORTRAIT)
  const needsHelp = view.help !== undefined || secondsLeft !== undefined

  return (
    <div
      style={{ '--shape': shape } as CSSProperties}
      className={`studio relative isolate [container-type:size] overflow-clip rounded-panel transition-[height,width] duration-settle ease-settle ${size === 'fill' || size === 'room' ? '' : 'lg:aspect-4/3'} ${children ? HEIGHT[size] : shot ? `${HEIGHT[size]} ${WIDTH[size]}` : size === 'full' && isLive && by === 'sample' ? HERS_SIGNING : HEIGHT_OF_HERS[size]}`}
    >
      {children ?? (
        <>
          {/* In the Mac's panel it's only ever you. */}
          {size !== 'fill' && <Avatar film={film} isSigning={isSigning && by === 'sample'} read={isLive ? undefined : film && read?.id} isAway={shot !== undefined || (isLive && by !== 'sample' && phase !== 'failed')} words={words} />}
          {shot && <Picture shot={shot} isDim={phase === 'opening'} isHeld={phase === 'reading' && shot.stream !== undefined} onShape={setShape} words={words} />}
          {isSigning && by === 'camera' && (
            <svg aria-hidden className={`pointer-events-none absolute inset-0 size-full fill-none stroke-[6] ${needsHelp ? 'stroke-accent' : 'stroke-stroke'}`}>
              <rect
                pathLength={1}
                strokeDasharray={1}
                className="[x:3px] [y:3px] h-[calc(100%-6px)] w-[calc(100%-6px)] [rx:calc(var(--radius-panel)-3px)]"
                style={{ animation: `ring-empties ${TURN_NEARLY_OVER_MS}ms linear ${LONGEST_TURN_MS - TURN_NEARLY_OVER_MS}ms forwards` }}
              />
            </svg>
          )}
          {/* Whatever else is going on: if the camera is on, it says so. */}
          {waiting && <WaitingLine state={waiting.state} isMore={read !== undefined} words={words} onOff={waiting.onOff} />}
          {/* Above the head, never over the hands. In a small picture only what they should change is worth covering anything for. */}
          <output className={line ? 'absolute inset-x-4 top-3 flex justify-center [@container(height<17rem)]:inset-x-2 [@container(height<17rem)]:top-2' : 'sr-only'}>
            {line && (
              <span key={line} data-fine={!needsHelp && view.handsSeen} className="flex min-h-11 animate-arrive items-center gap-2.5 rounded-[1.375rem] bg-white px-5 py-2 text-center text-body leading-snug font-semibold text-balance shadow-float [@container(height<17rem)]:min-h-7 [@container(height<17rem)]:px-3 [@container(height<17rem)]:py-1 [@container(height<17rem)]:text-small [@container(height<17rem)]:data-[fine=true]:sr-only">
                {view.shot?.stream && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-accent" />}
                {line}
              </span>
            )}
          </output>
        </>
      )}
    </div>
  )
}

type AvatarProps = {
  film?: string
  isSigning: boolean
  /** The example just read, which can be watched again. */
  read?: string
  isAway: boolean
  words: SigningWords
}

/** How long she breathes before she stands still. Nothing here moves for ever beside something to read. */
const BREATHES_MS = 5_000

/** She breathes while she waits, signs when asked, and steps out when your camera is on. */
function Avatar({ film, isSigning, read, isAway, words: { you } }: AvatarProps) {
  const [cutout, setCutout] = useState<Cutout | null>()
  const [replay, setReplay] = useState<{ of: string }>()

  useEffect(() => {
    if (!cutout) return
    if (isAway) return cutout.pause()
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    let still: ReturnType<typeof setTimeout> | undefined
    const rest = () => {
      if (isStill) return cutout.pause()
      cutout.rest(SIGNER.rest)
      still = setTimeout(() => cutout.pause(), BREATHES_MS)
    }
    const holdOn = () => clearTimeout(still)
    if (film) cutout.prepare(SIGNER.film(film))
    if (!film || !(isSigning || (read && replay?.of === read))) {
      rest()
      return holdOn
    }
    const stop = new AbortController()
    void cutout.play(SIGNER.film(film), { signal: stop.signal }).then(() => stop.signal.aborted || rest())
    return () => {
      stop.abort()
      holdOn()
    }
  }, [cutout, film, isSigning, read, replay, isAway])

  return (
    <div className={`absolute inset-0 flex items-end justify-center transition-opacity duration-300 ${isAway ? 'invisible opacity-0' : ''}`}>
      <Signer still={SIGNER.still} label={you.signer} eager onReady={setCutout} className="h-[90%] max-w-none shrink-0" />
      {read && cutout && (
        <CornerButton onClick={() => setReplay({ of: read })} name={you.watchAgain}>
          <RotateCcw aria-hidden className="size-5" />
        </CornerButton>
      )}
    </div>
  )
}

export const CornerButton = ({ name, onClick, children }: { name: string; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={name}
    title={name}
    className="absolute right-4 bottom-4 grid size-12 cursor-pointer place-items-center rounded-full bg-white text-ink shadow-float transition-colors duration-touch hover:bg-blush"
  >
    {children}
  </button>
)

/** Your camera while you sign, then your own clip, over and over, to hold beside the words. */
function Picture({ shot, isDim, isHeld, onShape, words: { you } }: { shot: Shot; isDim: boolean; isHeld: boolean; onShape: (shape: number) => void; words: SigningWords }) {
  const player = useFilm({ ...shot, isHeld })
  const [isPlaying, setIsPlaying] = useState(true)

  const toggle = () => void (player.current?.paused ? player.current.play() : player.current?.pause())

  return (
    <div className={WHOLE_PICTURE}>
      <video
        ref={player}
        aria-label={shot.stream ? you.camera : you.clip}
        muted
        playsInline
        loop={!shot.stream}
        onResize={({ currentTarget: { videoWidth, videoHeight } }) => {
          if (videoWidth && videoHeight) onShape(videoWidth / videoHeight)
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className={`size-full rounded-[inherit] transition-[filter] duration-300 ${shot.mirrored ? '-scale-x-100' : ''} ${isDim ? 'brightness-60' : ''}`}
      />
      {!shot.stream && (
        <CornerButton onClick={toggle} name={isPlaying ? you.pause : you.play}>
          {isPlaying ? <Pause aria-hidden className="size-5" fill="currentColor" /> : <Play aria-hidden className="size-5" fill="currentColor" />}
        </CornerButton>
      )}
    </div>
  )
}
