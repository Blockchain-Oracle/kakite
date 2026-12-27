'use client'

import { RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { textButtonLook } from '@app/ui/components/button'
import type { Cutout } from '@app/ui/signed/cutout'
import { Signer } from '@app/ui/signed/signer'
import { Marked } from './desk'
import { filmOf, PEOPLE } from './films'
import { shown } from './guide'
import { type Beat, LESS_MOVEMENT, signIt, useInView, useMedia, useShow, useWatching, wait } from './show'
import type { LandingWords } from './words'
import { Written } from './written'

// Both came back for this same film: the quick model first, the careful one second.
const READINGS = {
  first: 'I can’t see your screen [either].',
  second: '[No], I can’t see your screen.',
} as const
type Which = keyof typeof READINGS
const SIGNED: Which = 'second'

const START_MS = 250
const FIRST_MS = 460
const APART_MS = 350
const SECOND_MS = 700
const COMPARE_MS = 350
const CHOOSE_MS = 4_500

type ReadingsProps = { words: LandingWords['check']; signerLabel: string }

/** She signs once and two readings come back, one on each side of her. They don't agree, so the visitor does what the app asks of everyone: look, and choose. */
export function Readings({ words, signerLabel }: ReadingsProps) {
  const [box, isInView] = useInView(0.45)
  const [signer, setSigner] = useState<Cutout | null>()
  const [times, setTimes] = useState(0)
  const [beats, setBeats] = useState<Record<Which, Beat>>({ first: 'still', second: 'still' })
  const [isCompared, setIsCompared] = useState(false)
  const [choice, setChoice] = useState<Which>()
  const wantsLess = useMedia(LESS_MOVEMENT)
  const isWatching = useWatching()
  const firstLine = useRef<HTMLDivElement>(null)
  const secondLine = useRef<HTMLDivElement>(null)

  useShow(
    isInView && isWatching && signer !== undefined && !(wantsLess && times === 0),
    String(times),
    async (signal) => {
      setIsCompared(false)
      setBeats({ first: 'said', second: 'said' })
      for (const line of [firstLine.current, secondLine.current]) line?.style.setProperty('--drawn', '0')
      signer?.prepare(filmOf('answer'))
      signer?.rest(PEOPLE.you.rest)
      await wait(START_MS, signal)
      setBeats({ first: 'signing', second: 'signing' })
      await signIt(signer ?? null, 'answer', signal, firstLine.current, secondLine.current)
      if (signal.aborted) return
      signer?.rest(PEOPLE.you.rest)
      setBeats({ first: 'writing', second: 'checking' })
      await wait(FIRST_MS, signal)
      setBeats({ first: 'written', second: 'checking' })
      await wait(APART_MS, signal)
      setBeats({ first: 'written', second: 'writing' })
      await wait(SECOND_MS, signal)
      setBeats({ first: 'written', second: 'written' })
      await wait(COMPARE_MS, signal)
      setIsCompared(true)
      await wait(CHOOSE_MS, signal)
      shown('check')
    },
    () => {
      setBeats({ first: 'written', second: 'written' })
      setIsCompared(true)
      signer?.pause()
    },
  )

  const card = (which: Which) => (
    <button
      type="button"
      className={`reading reading-${which}`}
      aria-pressed={choice === which}
      data-passed={choice !== undefined && choice !== which}
      onClick={() => setChoice(which)}
    >
      <span className="text-body text-ink-quiet">{words[which]}</span>
      <Written film="answer" beat={beats[which]} line={which === 'first' ? firstLine : secondLine} className="reading-words">
        <Marked text={READINGS[which]} />
      </Written>
    </button>
  )

  return (
    <div className="check" data-compared={isCompared}>
      <div className="part-head">
        <h2 className="text-section font-[640]">{words.title}</h2>
        <p className="text-lead text-pretty text-ink-quiet">{words.body}</p>
      </div>
      <div ref={box} data-scene role="group" aria-labelledby="which" className="check-room studio">
        <Signer still={PEOPLE.you.still} label={signerLabel} onReady={setSigner} className="check-signer" />
        {card('first')}
        {card('second')}
      </div>
      <div className="check-ask">
        <output id="which" className="text-card font-semibold" data-chosen={choice !== undefined}>
          {choice === undefined ? words.ask : choice === SIGNED ? words.right : words.wrong}
        </output>
        <button
          type="button"
          onClick={() => {
            setChoice(undefined)
            setTimes(times + 1)
          }}
          className={textButtonLook}
        >
          <RotateCcw aria-hidden className="size-4" /> {words.again}
        </button>
        <p className="text-body text-pretty text-ink-quiet">{words.note}</p>
      </div>
    </div>
  )
}
