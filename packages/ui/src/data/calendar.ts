import { isOwn, type App } from '@kakite/core/apps'
import { CALENDAR, type CalendarReading } from '@kakite/core/calendar'
import { useQueries } from '@tanstack/react-query'
import { useState } from 'react'
import { usable } from './app-examples.ts'
import { ask } from './ask.ts'
import { useMe } from '../use/me.ts'

export type Slip = { label: string; source: string }
export type Slips = Map<number, Slip[]>
const settleMs = 280
// Allow for the provider's session setup and one minute execution window.
const calendarReadMs = 90_000
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const instant = (text: string) => Date.parse(dateOnly.test(text) ? text + 'T00:00:00' : text)

export function monthOf(at: number, offset = 0) {
  const d = new Date(at)
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime()
}

// Rare events are better landmarks than daily meetings. Count before
// filtering to visible dates, then keep the rest for the month picker.
function slipsFor(days: number[], readings: { source: string; data: CalendarReading }[]) {
  const counts = new Map<string, number>()
  const all = readings.flatMap(({ source, data }) =>
    data.events.map((item) => {
      const name = item.title.toLocaleLowerCase()
      counts.set(name, (counts.get(name) ?? 0) + 1)
      const start = instant(item.start),
        end = item.end ? instant(item.end) : start + 1
      return { start, end, name, item, source }
    }),
  )
  const sorted = all.toSorted(
    (a, b) =>
      counts.get(a.name)! - counts.get(b.name)! ||
      Number(!!a.item.repeats) - Number(!!b.item.repeats) ||
      a.start - b.start,
  )
  const slips: Slips = new Map()
  for (const day of days) {
    const next = new Date(day)
    next.setDate(next.getDate() + 1)
    const found: Slip[] = []
    for (const { start, end, item, source } of sorted) {
      if (start >= next.getTime() || Math.max(end, start + 1) <= day) continue
      const time = clock
        .format(start)
        .replace(/^0(?=[1-9])/, '')
        .replace(/:00$/, '')
      const label = dateOnly.test(item.start) || start < day ? item.title : item.title + ' at ' + time
      found.push({ source, label })
    }
    if (found.length) slips.set(day, found)
  }
  return slips
}

export function useCalendar(apps: App[], days: Map<number, unknown>, fresh: boolean) {
  const me = useMe()
  const person = me.data?.person
  const [month, showMonth] = useState<number>()
  const visible = month === undefined ? [] : [...days.keys()].filter((day) => monthOf(day) === month)
  const calendars =
    person && fresh && !me.error && visible.length
      ? apps.filter(
          (app) =>
            app.app === CALENDAR &&
            !isOwn(app) &&
            usable(app) &&
            (app.may.reads ?? person.ways.apps.reads) === 'always',
        )
      : []
  // A separate, memory-only query for each original account revision.
  // Never write calendar data into the persisted ME or THINGS queries.
  const read = useQueries({
    queries: calendars.map(({ id, n }) => {
      const body = { id, n, from: new Date(month!).toISOString(), until: new Date(monthOf(month!, 1)).toISOString() }
      return {
        queryKey: ['calendar-window', person!.id, body],
        queryFn: async ({ signal }: { signal: AbortSignal }) => {
          await new Promise((resolve) => setTimeout(resolve, settleMs))
          signal.throwIfAborted()
          return ask<CalendarReading>('/api/apps/calendar', {
            method: 'POST',
            as: person!.id,
            body,
            gone: signal,
            within: calendarReadMs,
          })
        },
        retry: false,
        gcTime: 0,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
      }
    }),
  })
  const readings = read.flatMap(({ data }, index) => {
    const app = calendars[index]!
    const source = calendars.length > 1 ? [app.name, app.called ?? app.who].filter(Boolean).join(' · ') : app.name
    return data ? [{ data, source }] : []
  })
  const partial = read.some((result) => result.isError || result.data?.partial)
  const retry = () => {
    for (const result of read) if (!result.isFetching && (result.isError || result.data?.partial)) void result.refetch()
  }
  return {
    slips: slipsFor(visible, readings),
    partial,
    showMonth,
    retry,
    busy: read.some((result) => result.isFetching),
  }
}
