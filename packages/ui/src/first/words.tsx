import { useEffect, useRef, type CSSProperties } from 'react'
import { reduced } from '../use/reduced.ts'

const flightMs = 700,
  nextWordMs = 55,
  allWordsMs = 800
const fullSizeUpTo = 50 // letters

/** Your words leave the shape above and land where they belong. The marker passes over them once. */
export function Ink({ words }: { words: string }) {
  const parts = words.split(/\s+/)
  const line = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const from = document.querySelector('.above:not([data-is=none])')?.getBoundingClientRect()
    if (!line.current || !from || reduced()) return
    const step = Math.min(nextWordMs, allWordsMs / parts.length)
    const easing = getComputedStyle(line.current).getPropertyValue('--slow')
    const moves = Array.from(line.current.querySelectorAll('.fm-w'), (el, i) => {
      const to = el.getBoundingClientRect()
      const dx = from.x + from.width / 2 - to.x - to.width / 2
      const dy = from.bottom - 10 - to.y - to.height / 2
      return el.animate(
        [
          { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: 0 },
          { opacity: 1, offset: 0.25 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: flightMs, delay: i * step, easing, fill: 'backwards' },
      )
    })
    return () => moves.forEach((move) => move.cancel())
  }, [parts.length])
  return (
    <span className="fm-inked" ref={line}>
      <Parts parts={parts} />
      {/* Two layers: the colour of one line must not cover the tails of the letters above it. */}
      <span className="fm-marker lit" aria-hidden>
        <span>{words}</span>
        <b>{words}</b>
      </span>
    </span>
  )
}

function Parts({ parts, duration = 0 }: { parts: string[]; duration?: number }) {
  return parts.map((word, i) => {
    const after = duration ? 0.3 + (i / parts.length) * duration * 0.8 : i * 0.05
    return (
      <span key={i}>
        {i > 0 && ' '}
        <span className="fm-w" style={{ '--d': after + 's' } as CSSProperties}>
          {word}
        </span>
      </span>
    )
  })
}

/** The one big line of a page: yours, or what Kakite says, in the time of its signing. */
export function Words({ words, mine, duration }: { words: string; mine: boolean; duration: number }) {
  // Long sentences get smaller letters, so all of it fits on the page.
  const fit = Math.min(1, Math.sqrt(fullSizeUpTo / words.length))
  return (
    <h1 tabIndex={-1} className={'fm-line' + (mine ? ' fm-yours' : '')} style={{ '--fit': fit } as CSSProperties}>
      {mine ? (
        <Ink words={words} />
      ) : (
        <span className="fm-inked">
          <Parts parts={words.split(/\s+/)} duration={duration} />
        </span>
      )}
    </h1>
  )
}
