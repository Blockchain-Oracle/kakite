import { CalendarDays, CircleDashed } from 'lucide-react'
import type { Language } from '@app/core/i18n'
import { memoryWords } from '@app/core/i18n/memory'
import type { Line } from '@app/core/memory/contract'
import { titleOfPlanned } from '@app/core/waiting/apps'
import { dayAhead } from '../kept/days'

/** What a line is: a day that's coming, or whose promise. */
function inShort({ kind, day, time, by, said }: Line, language: Language) {
  const words = memoryWords(language)
  if (kind === 'date' && day) return dayAhead(day, language, time)
  return by === 'them' ? words.them : said === 'them' ? words.asked : words.you
}

/** The same for beside the line that voices draw: in one row, or one under the other where a row would cut them off. */
export const KnownInRow = ({ lines, language, isNarrow = false }: { lines: readonly Line[]; language: Language; isNarrow?: boolean }) => (
  <ul aria-label={memoryWords(language).title} className={`flex min-w-0 animate-arrive gap-x-5 text-body font-medium ${isNarrow ? 'flex-none flex-col' : ''}`}>
    {lines.map((line) => {
      const Icon = line.kind === 'date' ? CalendarDays : CircleDashed
      return (
        <li key={line.id} className="flex min-w-0 items-center gap-2">
          <Icon aria-hidden className="size-4.5 shrink-0 text-accent" />
          <span className="truncate">
            {inShort(line, language)}: <span lang="en">{titleOfPlanned(line)}</span>
          </span>
        </li>
      )
    })}
  </ul>
)

/** What they have that day, and what's still open between the two of them, while they think about their answer. */
export function Known({ lines, language }: { lines: readonly Line[]; language: Language }) {
  if (lines.length === 0) return null
  return (
    <ul aria-label={memoryWords(language).title} className="mt-2 mb-1 grid animate-arrive gap-1 text-body font-medium">
      {lines.map((line) => {
        const { id, kind } = line
        const Icon = kind === 'date' ? CalendarDays : CircleDashed
        return (
          <li key={id} className="flex gap-2">
            <Icon aria-hidden className="mt-1 size-4.5 shrink-0 text-accent" />
            <span className="text-pretty">
              {inShort(line, language)}: <span lang="en">{titleOfPlanned(line)}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
