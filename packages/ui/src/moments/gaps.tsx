// What nobody told Kakite stays open in a letter, as a question. Until it's answered, or left out, the letter doesn't go.
import { filledIn, gapSays, leftOut } from '@kakite/core/cards/card'
import type { ReactNode } from 'react'
import { SaysSo } from '../parts/says-so.tsx'
import { useHint, useShape } from '../frame/shape-context.ts'

/** What's still open stands out. */
export const WithGaps = ({ words, gaps }: { words: string; gaps: string[] }): ReactNode =>
  gaps.length
    ? words
        .split(/(\[[^[\]\n]+\])/)
        .map((part, i) => (gaps.includes(part) ? <mark key={i}>{part.slice(1, -1)}</mark> : part))
    : words
/** Said when they want to send it anyway. */
export const saysOpen = (gap: string) => `${gapSays(gap)} Tell me that first, or leave it out.`

type Props = {
  words: string
  gaps: string[]
  busy?: boolean
  put: (words: string, says: string) => void
  /** In Kakite's own black shape. Otherwise it's under the words on a page. */ inShape?: boolean
  /** The camera is on already, so there's nothing to press for that. */ isListening?: boolean
  /** One more button beside these. */ children?: ReactNode
}
export function AsksGap({
  words,
  gaps: [gap, ...rest],
  busy = false,
  put,
  inShape = false,
  isListening = false,
  children,
}: Props) {
  const { sign } = useShape(),
    without = gap && leftOut(words, gap)
  useHint(gap && gapSays(gap), true)
  if (!gap) return null
  const says = (
      <>
        <b className="named">{gapSays(gap)}</b> Nobody told me, so I left it open.
        {rest.length > 0 && ` ${rest.length === 1 ? 'One' : rest.length} more after that.`}
      </>
    ),
    buttons = (
      <>
        {!isListening && (
          <button
            type="button"
            className="dark white"
            disabled={busy}
            onClick={() =>
              sign({
                says: gapSays(gap),
                got: (said) => {
                  if (said.trim()) put(filledIn(words, gap, said), 'It’s in')
                },
              })
            }
          >
            Sign it
          </button>
        )}
        {without && (
          <button type="button" className="dark" disabled={busy} onClick={() => put(without, 'Left out')}>
            Leave that part out
          </button>
        )}
        {children}
      </>
    )
  return inShape ? (
    <>
      <p className="fine">{says}</p>
      <div className="gap">{buttons}</div>
    </>
  ) : (
    <SaysSo more={buttons}>{says}</SaysSo>
  )
}
