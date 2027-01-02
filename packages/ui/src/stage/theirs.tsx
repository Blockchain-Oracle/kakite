// What they say, right beside the hands. The words come one by one while somebody talks, and a line runs under them exactly as far as it's been signed.
import { ENGLISH, languageName } from '@kakite/core/languages'
import type { OpenSigner } from '@kakite/core/signing/signer'
import { HOW, nameOf, saidBy } from '@kakite/core/talk/people'
import type { TalkNow, Theirs } from '@kakite/core/talk/talk'
import { signedSoFar } from '@kakite/core/talk/what-stands'
import { useEffect, useRef, type ReactNode } from 'react'
import { useFits } from '../parts/fits.ts'
import type { Letters } from './letters.ts'

export function TheirWords({
  now,
  lines,
  letters,
  children,
}: {
  now: TalkNow
  lines: readonly Theirs[]
  letters: Letters
  /** What isn't right stands right under the words, where they look anyway. */ children?: ReactNode
}) {
  const box = useFits<HTMLDivElement>(lines.length > 1 ? letters.several : letters.alone, letters.least)
  return (
    <div className="stage-fits" ref={box}>
      <div role="log" aria-label="What they say">
        {lines.map((line) => (
          <One key={line.id} line={line} now={now} />
        ))}
        {children}
      </div>
    </div>
  )
}

function One({ line, now }: { line: Theirs; now: TalkNow }) {
  const who = now.people.length > 1 || line.name ? saidBy(now, line) : undefined
  return <Said line={line} now={now} name={who?.person ? nameOf(who.person) : who?.name} />
}
/** One sentence of theirs. Without a name it stands in a place that says already who it is. */
export function Said({ line, now, name }: { line: Theirs; now: TalkNow; name?: string | undefined }) {
  const { english, words, lost, isSure, isGuess, why, how } = line,
    // Not a word of it is certain. Then it isn't about words any more.
    isAllUnsure = !english && !line.isDraft && line.unsure.length >= words.trim().split(/\s+/).length,
    isUnsure = Boolean((lost || isAllUnsure || (isGuess && !line.isDraft)) && !isSure),
    from = english || why ? `From ${languageName(line.language ?? ENGLISH)}` : undefined,
    about = [isUnsure ? 'I’m not sure of this one' : from, how && HOW[how]].filter(Boolean)
  return (
    <div className="stage-said" data-unsure={isUnsure ? '' : undefined} data-loud={how === 'shouting' ? '' : undefined}>
      {(name || about.length > 0) && (
        <p className="stage-who">
          {name && <b dir="auto">{name}</b>}
          {about.map((one) => (
            <span key={one}>{one}</span>
          ))}
        </p>
      )}
      <p className="stage-theirs" dir="auto" lang={english || isGuess ? ENGLISH : line.language}>
        <span className="sr">They: </span>
        <Runs signer={now.signer} line={line}>
          <WordByWord words={english ?? words} unsure={english || isAllUnsure ? [] : line.unsure} />
        </Runs>
      </p>
      {english && (
        <p className="stage-first" dir="auto" lang={line.language}>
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
        className="stage-word"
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
    <span className="stage-runs" ref={words}>
      {children}
    </span>
  )
}
