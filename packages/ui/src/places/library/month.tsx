import { Popover } from '@base-ui/react/popover'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { CALENDAR } from '@kakite/core/apps/calendar'
import { monthOf, type useCalendar } from '../../use/calendar.ts'
import { AppMark } from '../../parts/app-mark.tsx'
import { Face } from '../../parts/face.tsx'
import { localDay } from './day.tsx'

type Days = Map<number, string | undefined>
type Root = RefObject<HTMLDivElement | null>
const month = new Intl.DateTimeFormat('en-GB', { month: 'long' })
const short = new Intl.DateTimeFormat('en-GB', { month: 'short' })
const full = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const spoken = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' })
const week = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const shortDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' })

function move(event: KeyboardEvent, days: number[], from: number) {
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -week.length, ArrowDown: week.length }[event.key]
  if (!by && event.key !== 'Home' && event.key !== 'End') return
  event.preventDefault()
  const to = !by
    ? days.at(event.key === 'Home' ? 0 : -1)
    : by > 0
      ? (days.find((at) => at >= localDay(new Date(from), by)) ?? days.at(-1))
      : (days.findLast((at) => at <= localDay(new Date(from), by)) ?? days[0])
  event.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-at="${to}"]`)?.focus()
}

function Grid({
  days,
  first,
  change,
  jump,
  today,
}: {
  days: Days
  today: Date
  first: number
  change: (at: number) => void
  jump: (day: number) => void
}) {
  const start = new Date(first)
  const next = monthOf(first, 1)
  const last = localDay(new Date(next), -1)
  const dates = Array.from({ length: new Date(last).getDate() }, (_, i) => localDay(start, i))
  const enabled = dates.filter((day) => days.has(day))
  const offset = (start.getDay() + week.length - 1) % week.length
  const all = [...days.keys()]
  const head = useRef<HTMLDivElement>(null)
  const paging = useRef(false)
  const page = (to: number) => {
    paging.current = true
    change(to)
  }
  useLayoutEffect(() => {
    if (!paging.current) return
    paging.current = false
    const cells = head.current?.nextElementSibling?.querySelectorAll<HTMLElement>('button')
    const target = cells?.[cells.length - 1] ?? head.current?.querySelector<HTMLElement>('button:enabled')
    target?.focus({ preventScroll: true })
  })
  return (
    <>
      <div ref={head} className="month-title">
        <b aria-live="polite">{full.format(first)}</b>
        <button
          type="button"
          aria-label="Previous month"
          disabled={!all.some((day) => day < first)}
          onClick={() => page(monthOf(first, -1))}
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={next > Math.max(today.getTime(), all[0]!)}
          onClick={() => page(next)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="month-days">
        {week.map((letter, i) => (
          <span aria-hidden key={i}>
            {letter}
          </span>
        ))}
        {offset > 0 && <span aria-hidden style={{ gridColumn: 'span ' + offset }} />}
        {dates.map((day, i) => {
          if (!days.has(day))
            return (
              <span className="no-day" key={day}>
                {i + 1}
              </span>
            )
          const name = days.get(day)
          return (
            <button
              key={day}
              type="button"
              data-at={day}
              aria-label={[spoken.format(day), name].filter(Boolean).join(', ')}
              onKeyDown={(e) => move(e, enabled, day)}
              onClick={() => jump(day)}
            >
              {name ? <Face name={name} /> : <span className="no-person" />}
              <b>{i + 1}</b>
            </button>
          )
        })}
      </div>
    </>
  )
}

// Keep the month in the margin while only the list scrolls. Look up the
// first visible day by binary search, even with years of saved work.
export function LibraryMonth({
  days,
  root,
  list,
  today,
  calendar,
}: {
  calendar: ReturnType<typeof useCalendar>
  days: Days
  today: Date
  root: Root
  list: Root
}) {
  const newest = days.keys().next().value!
  const [label, show] = useState(() => monthOf(newest))
  const [first, change] = useState(label),
    [open, toggle] = useState(false)
  const { slips, partial, showMonth } = calendar
  const shown = open ? first : label
  useEffect(() => {
    showMonth(shown)
  }, [shown, showMonth])
  const popup = useRef<HTMLDivElement>(null),
    destination = useRef<HTMLElement | null>(null)
  const margin = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const parent = list.current
    if (!parent) return
    const sections = [...parent.querySelectorAll<HTMLElement>('.library-day')].filter((section) =>
      days.has(Number(section.dataset.day)),
    )

    const update = () => {
      margin.current!.toggleAttribute('data-scrolled', parent.scrollTop > 0)
      const top = Math.max(parent.getBoundingClientRect().top, margin.current!.getBoundingClientRect().bottom)
      let low = 0,
        high = sections.length - 1
      while (low < high) {
        const mid = Math.floor((low + high) / 2)
        if (sections[mid]!.getBoundingClientRect().bottom <= top) low = mid + 1
        else high = mid
      }
      const section = sections[low]
      if (section) show(monthOf(Number(section.dataset.day)))
    }
    const close = () => {
      toggle(false)
      update()
    }
    parent.addEventListener('scroll', close)
    window.addEventListener('resize', close)
    const watch = new ResizeObserver(update)
    watch.observe(parent)
    update()
    return () => {
      parent.removeEventListener('scroll', close)
      window.removeEventListener('resize', close)
      watch.disconnect()
    }
  }, [list, days])
  const jump = (day: number) => {
    const section = list.current?.querySelector<HTMLElement>(`[data-day="${day}"]`)
    if (!section) return
    destination.current = section.querySelector<HTMLElement>('.item')
    toggle(false)
    const still = section.closest('[data-still]') || matchMedia('(prefers-reduced-motion: reduce)').matches
    section.scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' })
  }
  const year = new Date(label).getFullYear()
  const suffix = year === today.getFullYear() ? '' : ' ' + year
  return (
    <div className="library-month" ref={margin}>
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          if (next) {
            change(label)
            destination.current = null
          }
          toggle(next)
        }}
      >
        <Popover.Trigger className="library-filter" aria-label={'Jump to a day in ' + full.format(label)}>
          <span>
            {month.format(label)}
            {suffix}
          </span>
          <span>
            {short.format(label)}
            {suffix}
          </span>
          <ChevronDown size={14} aria-hidden />
        </Popover.Trigger>
        <Popover.Portal container={root}>
          <Popover.Positioner className="library-floating" align="start" sideOffset={6} positionMethod="fixed">
            <Popover.Popup
              ref={popup}
              className="library-menu calendar-jump"
              aria-label="Jump to a saved day"
              initialFocus={() =>
                Array.from(popup.current?.querySelectorAll<HTMLElement>('[data-at]') ?? []).at(-1) ?? true
              }
              finalFocus={() => destination.current ?? true}
            >
              <div className="month-grid">
                <Grid today={today} days={days} first={first} change={change} jump={jump} />
              </div>
              {(slips.size > 0 || partial) && (
                <div className="month-events">
                  <h3>What else was on</h3>
                  {[...slips].map(
                    ([day, events]) =>
                      monthOf(day) === first &&
                      events.map(({ label: title, source }, index) => (
                        <button type="button" key={day + '-' + index} onClick={() => jump(day)} title={source}>
                          <AppMark small app={CALENDAR} name={source} />
                          <span className="sr">{source}, </span>
                          <bdi>{title}</bdi>
                          <small>{shortDay.format(day)}</small>
                        </button>
                      )),
                  )}
                  {partial && (
                    <p role="status">
                      I couldn’t check everything in Calendar.
                      <button type="button" className="link" disabled={calendar.busy} onClick={calendar.retry}>
                        Try again
                      </button>
                    </p>
                  )}
                </div>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
