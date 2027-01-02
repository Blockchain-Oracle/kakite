// What nobody told Kakite stays open in a letter, as a question. Until it's answered, or left out, the letter doesn't go.
import { gapSays, leftOut } from '@kakite/core/cards/card'
import type { ReactNode } from 'react'
import { useHint } from '../frame/shape-context.ts'

/** What's still open stands out. */
export const WithGaps = ({ words, gaps }: { words: string; gaps: string[] }): ReactNode =>
  gaps.length
    ? words.split(/(\[[^[\]\n]+\])/).map((part, i) =>
        gaps.includes(part) ? (
          <mark key={i} className="open-gap">
            {part.slice(1, -1).replace(/[?？؟;;]$/u, '')}
          </mark>
        ) : (
          part
        ),
      )
    : words
/** Under the question, when they wanted to send it anyway. */
export const HAS_A_GAP = 'There’s a gap in it. So it doesn’t go.'

/** The question, and the one way round it. The answer to it is signed, or typed into the words above. `refused`: so many times they wanted to send it like this. Each time it moves once, so they see what's in the way. */
export function AsksGap({
  words,
  gaps: [gap],
  busy = false,
  put,
  refused = 0,
}: {
  words: string
  gaps: string[]
  busy?: boolean
  put: (words: string, says: string) => void
  refused?: number
}) {
  const without = gap && leftOut(words, gap)
  useHint(gap && gapSays(gap), true)
  if (!gap) return null
  return (
    <div key={refused} className="asks-gap" data-refused={refused ? '' : undefined}>
      <b>{gapSays(gap)}</b>
      {without && (
        <button type="button" disabled={busy} onClick={() => put(without, 'Left out')}>
          Leave it out
        </button>
      )}
      {refused > 0 && <p role="status">{HAS_A_GAP}</p>}
    </div>
  )
}
