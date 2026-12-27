'use client'

import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { filmOf, FILMS, PEOPLE } from './films'
import { type Ball, FlagBall } from './flag-ball'
import { shown } from './guide'
import { type Beat, LESS_MOVEMENT, signIt, useInView, useMedia, useShow, useWatching, wait } from './show'
import { SPOKEN, SPOKEN_FILM } from './spoken'
import type { LandingWords } from './words'
import { Written } from './written'

const START_MS = 300
const EACH_MS = 2_300
/** Someone who only watches sees this many before the page moves on. */
const LANGUAGES_FIRST = 4

const FLAGS = SPOKEN.map(({ id }) => `/flags/${id}.svg`)
/** The room's own colour, which the flags at the back fade into. */
const AIR = [1, 0.62, 0.62] as const

type LanguagesProps = { words: LandingWords['languages']; signerLabel: string }

/** Signed once, then written in one language after another while a ball of flags rolls on. */
export function Languages({ words, signerLabel }: LanguagesProps) {
  const [box, isInView] = useInView(0.45)
  const [signer, setSigner] = useState<Cutout | null>()
  const [ball, setBall] = useState<Ball | null>()
  const [at, setAt] = useState(0)
  const [beat, setBeat] = useState<Beat>('still')
  /** Once someone takes the ball, it goes where they send it. */
  const [isHeld, setIsHeld] = useState(false)
  const hasSigned = useRef(false)
  const line = useRef<HTMLDivElement>(null)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()
  const now = SPOKEN[at] ?? SPOKEN[0]

  const show = (next: number) => {
    setAt(next)
    // Nothing is written until she has signed it.
    setBeat((last) => (last === 'said' || last === 'signing' || last === 'still' ? last : 'writing'))
  }

  useShow(
    isInView && isWatching && !wantsLess && signer !== undefined && ball !== undefined,
    isHeld ? 'held' : 'rolling',
    async (signal) => {
      signer?.prepare(filmOf(SPOKEN_FILM))
      signer?.rest(PEOPLE.you.rest)
      if (isHeld) return
      if (!hasSigned.current) {
        line.current?.style.setProperty('--drawn', '0')
        setBeat('said')
        await wait(START_MS, signal)
        setBeat('signing')
        await signIt(signer ?? null, SPOKEN_FILM, signal, line.current)
        if (signal.aborted) return
        hasSigned.current = true
        signer?.rest(PEOPLE.you.rest)
        setBeat('writing')
      }
      for (let seen = 1, next = at; ; seen++) {
        await wait(EACH_MS, signal)
        if (seen >= LANGUAGES_FIRST) shown('languages')
        if (ball) ball.roll()
        else show((next = (next + 1) % SPOKEN.length))
      }
    },
    () => {
      setBeat('written')
      signer?.pause()
    },
  )

  return (
    <div ref={box} className="tongues">
      <div data-scene className="tongues-scene">
        <div className="tongues-words">
          <h2 className="text-section font-[640]">
            {words.title[0]}
            <br />
            {words.title[1]}
          </h2>
          <p className="mt-5 max-w-[25em] text-lead text-pretty">{words.body}</p>
        </div>
        <div className="tongues-said">
          <Signer still={PEOPLE.you.still} label={signerLabel} onReady={setSigner} className="tongues-signer" />
          <div className="tongues-letter">
            <p className="tongues-english" data-in={beat !== 'said' && beat !== 'signing'}>
              <img src="/flags/us.svg" alt="" width={24} height={24} />
              <span className="sr-only">{words.english} </span>
              <span lang="en">{FILMS[SPOKEN_FILM]}</span>
            </p>
            <Written key={now.id} film={SPOKEN_FILM} beat={beat} line={line} className="tongues-big">
              <p lang={now.id} dir={'dir' in now ? now.dir : undefined}>
                {now.text}
              </p>
            </Written>
          </div>
        </div>
        <div className="tongues-world" data-drawn={ball !== null}>
          <FlagBall flags={FLAGS} air={AIR} onFront={show} onHeld={() => setIsHeld(true)} onReady={setBall} className="tongues-ball" />
          <label className="tongues-pick">
            <span className="sr-only">{words.pick}</span>
            <img src={FLAGS[at]} alt="" width={28} height={28} />
            <select
              value={at}
              onChange={(event) => {
                const next = Number(event.target.value)
                setIsHeld(true)
                show(next)
                ball?.turnTo(next)
              }}
            >
              {SPOKEN.map(({ id, name }, i) => (
                <option key={id} value={i} lang={id}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden />
          </label>
        </div>
      </div>
    </div>
  )
}
