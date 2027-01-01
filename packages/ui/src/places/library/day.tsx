import { ChevronDown } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { CALENDAR } from '@kakite/core/apps/calendar'
import type { Slip } from '../../use/calendar.ts'
import { LibraryRow } from './bin.tsx'
import { AppMark } from '../../parts/app-mark.tsx'
import type { MyCard } from '@kakite/core/kept/kept'
import { Go } from '../../parts/which-window.tsx'
import type { savedEntries } from './saved.tsx'
import { inOneLine } from './line.tsx'
import { calledOn } from '@kakite/core/cards/says'
import { timeOf } from '@kakite/core/when'

const pileSize = 3
export const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })
const dated = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
export function localDay(when: Date, offset = 0) {
  return new Date(when.getFullYear(), when.getMonth(), when.getDate() + offset).getTime()
}

export function useToday() {
  const [today, set] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => set(new Date())
    const timer = setTimeout(refresh, localDay(today, 1) - Date.now())
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [today])
  return today
}

function label(at: number, today: Date) {
  if (at === localDay(today)) return 'Today'
  if (at === localDay(today, -1)) return 'Yesterday'
  if (at === localDay(today, 1)) return 'Tomorrow'
  return weekday.format(at)
}

export function dateOf(at: number, today: Date) {
  return (new Date(at).getFullYear() === today.getFullYear() ? date : dated).format(at)
}

type Entry = ReturnType<typeof savedEntries>[number] & { people: string[] }
export function frequent(entries: Entry[]) {
  const count = new Map<string, number>()
  for (const entry of entries) {
    for (const name of new Set(entry.people)) count.set(name, (count.get(name) ?? 0) + 1)
  }
  return [...count.keys()].toSorted((a, b) => count.get(b)! - count.get(a)!)
}

// Group after matching, within one local date. The server decides which
// receipts can share a pile. No name, label, or app lookup can create one.
function rowsOf(entries: Entry[], fold: boolean) {
  const messages = new Map<string, MyCard[]>()
  if (fold)
    for (const { message } of entries) {
      if (!message?.correspondence) continue
      const group = messages.get(message.correspondence)
      if (group) group.push(message)
      else messages.set(message.correspondence, [message])
    }
  return entries.flatMap((entry) => {
    const key = entry.message?.correspondence
    const pile = key && messages.get(key)
    if (!pile || pile.length < pileSize) return [{ key: entry.id, entry, rest: [] as MyCard[] }]
    return pile[0]!.id === entry.id ? [{ key, entry, rest: pile.slice(1) }] : []
  })
}

function Pile({ entry, rest, selected }: { entry: Entry; rest: MyCard[]; selected?: string }) {
  const panel = useId()
  const reading = rest.some((card) => card.id === selected)
  const [open, expand] = useState(reading)
  const [revealed, reveal] = useState(reading ? selected : undefined)
  // Opening an older receipt from Home or Apps must reveal the exact link.
  // Leave it visible on return so the reader can give focus back to it.
  const active = reading ? selected : undefined
  if (active !== revealed) {
    reveal(active)
    if (active) expand(true)
  }
  return (
    <li>
      <div className="pile-head" data-selected={entry.id === selected || (!open && reading) || undefined}>
        <LibraryRow id={entry.id}>{entry.line()}</LibraryRow>
        <button
          type="button"
          className="pile"
          aria-controls={panel}
          aria-expanded={open}
          aria-label={(open ? 'Fewer' : rest.length + ' more') + ' messages to ' + calledOn(rest[0]!.to[0]!)}
          onClick={() => expand(!open)}
        >
          {open ? 'Fewer' : rest.length + ' more'}
          <ChevronDown size={14} aria-hidden />
        </button>
      </div>
      <div className="pile-rest" id={panel} hidden={!open}>
        {open &&
          rest.map((card) => (
            <div key={card.id} data-selected={card.id === selected || undefined}>
              <LibraryRow id={card.id}>
                <Go className="item" to={['library', card.id]} aria-current={card.id === selected || undefined}>
                  <span className="one-line" dir="auto">
                    <span className="sr">
                      {card.to[0] && calledOn(card.to[0])}, {timeOf(card.stoodAt)}.{' '}
                    </span>
                    {inOneLine(card.words)}
                  </span>
                </Go>
              </LibraryRow>
            </div>
          ))}
      </div>
    </li>
  )
}

export function LibraryDay({
  day,
  today,
  entries,
  selected,
  fold,
  slip,
}: {
  day: number
  slip?: Slip
  today: Date
  entries: Entry[]
  selected?: string
  fold: boolean
}) {
  return (
    <section className="library-day" data-day={day}>
      <h2>
        {label(day, today)}
        <small>{dateOf(day, today)}</small>
        {slip && (
          <span className="day-slip" title={slip.source}>
            <AppMark small app={CALENDAR} name={slip.source} />
            <span>
              <span className="sr">{slip.source}, </span>
              <bdi>{slip.label}</bdi>
            </span>
          </span>
        )}
      </h2>
      <ul>
        {rowsOf(entries, fold).map(({ entry, key, rest }) =>
          rest.length ? (
            <Pile key={key} entry={entry} rest={rest} selected={selected} />
          ) : (
            <li key={entry.id} data-selected={entry.id === selected || undefined}>
              <LibraryRow id={entry.id}>{entry.line()}</LibraryRow>
            </li>
          ),
        )}
      </ul>
    </section>
  )
}
