// What they asked about something they selected, or about their screen, and what I said. It stays while they read it, and they can go on asking.
import { baseOf, languageName } from '@kakite/core/languages'
import { Pills, Tells, WAITS_MS } from '@kakite/ui/moments/line'
import { SignIt, SignsItself } from '@kakite/ui/moments/sign-it'
import { Day, dayIn } from '@kakite/ui/moments/day'
import { Copy } from '@kakite/ui/parts/copy'
import { usePasses } from '@kakite/ui/use/passes'
import type { Answer } from './shown.ts'

const ORDERS = 'Something there gave me orders. I only listen to you.'

export function Answered({
  made,
  of,
  acts = [],
  wipe,
  leaves,
}: Answer & {
  /** There's something of mine on their screen. */ wipe: (() => void) | undefined
  leaves?: () => void
}) {
  const { words = '', language, english, tried, is } = made.written ?? {},
    isQuestion = is === 'which',
    day = dayIn(words)
  usePasses(leaves && WAITS_MS, leaves ?? (() => {}))
  const notes = [
    !isQuestion && made.sees && 'I only looked at your screen.',
    !isQuestion && !made.sees && of && 'I only read what you selected.',
    english && language && `In ${languageName(baseOf(language))}. In English: ${english}`,
    tried && ORDERS,
  ].filter((note) => typeof note === 'string')
  return (
    <div className="tell answer" role="status">
      <Tells small={notes.join(' ')}>{day.length > 1 ? undefined : <span dir="auto">{words}</span>}</Tells>
      {day.length > 1 && <Day of={day} />}
      <SignsItself id={made.note.id} words={words} asks={isQuestion} />
      <Pills acts={[...acts, ...(wipe && !isQuestion ? [{ says: 'Take it away', does: wipe }] : [])]}>
        {!isQuestion && (
          <>
            {!acts.length && <Copy words={words} />}
            <SignIt words={words} />
          </>
        )}
      </Pills>
    </div>
  )
}
