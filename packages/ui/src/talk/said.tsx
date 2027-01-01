// Their words, right beside the hands. They come one by one while somebody talks, and a line runs under them exactly as far as it's been signed.
import type { OpenSigner } from '@kakite/core/signing/signer'
import { ENGLISH, languageName } from '@kakite/core/languages'
import { nameOf, saidBy } from '@kakite/core/talk/people'
import type { TalkNow, Theirs } from '@kakite/core/talk/talk'
import { useEffect, useRef, type ReactNode } from 'react'
import { HOW } from '../frame/talk-people.tsx'
import { signedSoFar } from './beside.ts'
import { useFits } from './fits.ts'

type Size = { alone: number; several: number; least: number }
const LARGE: Size = { alone: 52, several: 34, least: 18 }

export function Said({
  now,
  beside,
  showsHow,
  size = LARGE,
  children,
}: {
  now: TalkNow
  beside: readonly Theirs[]
  showsHow: boolean
  size?: Size
  /** What gets in the way stands right under the words, where they look anyway. */ children?: ReactNode
}) {
  const box = useFits<HTMLDivElement>(beside.length > 1 ? size.several : size.alone, size.least)
  return (
    <div className="said-beside" ref={box}>
      <div role="log" aria-label="What they say">
        {beside.map((line) => (
          <One key={line.id} line={line} now={now} showsHow={showsHow} />
        ))}
        {children}
      </div>
    </div>
  )
}

function One({ line, now, showsHow }: { line: Theirs; now: TalkNow; showsHow: boolean }) {
  const { english, words, lost, isSure, isGuess, why, how } = line,
    who = now.people.length > 1 || line.name ? saidBy(now, line) : undefined,
    from = english || why ? languageName(line.language ?? ENGLISH) : undefined,
    isUnsure = Boolean((lost || (isGuess && !line.isDraft)) && !isSure),
    about = [
      who?.person ? nameOf(who.person) : who?.name,
      isUnsure ? 'I’m not sure of this one' : from && `From ${from}`,
      showsHow && how && HOW[how],
    ].filter(Boolean)
  return (
    <div className="said" data-unsure={isUnsure ? '' : undefined} data-loud={how === 'shouting' ? '' : undefined}>
      {about.length > 0 && (
        <p className="said-who">
          {about.map((one, i) => (i || !who ? <span key={i}>{one}</span> : <b key={i}>{one}</b>))}
        </p>
      )}
      <p className="said-words" dir="auto" lang={english || isGuess ? ENGLISH : line.language}>
        <span className="sr">They: </span>
        <Runs signer={now.signer} line={line}>
          <WordByWord words={english ?? words} unsure={english ? [] : line.unsure} />
        </Runs>
      </p>
      {english && (
        <p className="said-first" dir="auto" lang={line.language}>
          {words}
        </p>
      )}
    </div>
  )
}

const bare = (word: string) => word.replace(/[.,!?;:]+$/, '').toLowerCase()
function WordByWord({ words, unsure }: { words: string; unsure: readonly { word: string }[] }) {
  return words.split(/(\s+)/).map((piece, i) =>
    piece.trim() ? (
      <span
        key={i}
        className="word"
        data-maybe={unsure.some(({ word }) => bare(word) === bare(piece)) ? '' : undefined}
      >
        {piece}
      </span>
    ) : (
      ' '
    ),
  )
}

/** The line under the words. It's drawn with every picture, so React has nothing to do with it. */
export function Runs({
  signer,
  line,
  children,
}: {
  signer: OpenSigner | undefined
  line: Pick<Theirs, 'signed'>
  children: ReactNode
}) {
  const words = useRef<HTMLSpanElement>(null),
    from = line.signed?.from,
    to = line.signed?.to
  useEffect(() => {
    const its = words.current
    if (!its) return
    delete its.dataset.ran
    its.style.setProperty('--run', '0')
    if (!signer || from === undefined || to === undefined) return
    let frame = 0
    const draw = () => {
      const far = signedSoFar({ signed: { from, to } }, { ...signer.now, through: signer.through })
      its.style.setProperty('--run', far.toFixed(3))
      if (far >= 1) its.dataset.ran = ''
      else frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [signer, from, to])
  return (
    <span className="runs" ref={words}>
      {children}
    </span>
  )
}
