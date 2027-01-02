import { isOwn, usable, type App } from '@kakite/core/apps/app'
import { isCalendar, type Days } from '@kakite/core/day/event'
import type { Person } from '@kakite/core/me'
import { useQueries } from '@tanstack/react-query'
import { useState } from 'react'
import { useMe } from './me.ts'
import { useEngine } from './provider.tsx'

export type Slip = { label: string; source: string; app: string }
export type Slips = Map<number, Slip[]>
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const instant = (text: string) => Date.parse(dateOnly.test(text) ? text + 'T00:00:00' : text)

export function monthOf(at: number, offset = 0) {
  const d = new Date(at)
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime()
}

// Rare events are better landmarks than daily meetings. Count before
// filtering to visible dates, then keep the rest for the month picker.
function slipsFor(days: number[], readings: { source: string; app: string; data: Days }[]) {
  const counts = new Map<string, number>()
  const all = readings.flatMap(({ source, app, data }) =>
    data.events.flatMap(({ title, ...item }) => {
      if (!title) return []
      const name = title.toLocaleLowerCase()
      counts.set(name, (counts.get(name) ?? 0) + 1)
      return { start: instant(item.start), end: instant(item.end), name, item: { ...item, title }, source, app }
    }),
  )
  const sorted = all.toSorted(
    (a, b) =>
      counts.get(a.name)! - counts.get(b.name)! ||
      Number(!!a.item.series) - Number(!!b.item.series) ||
      a.start - b.start,
  )
  const slips: Slips = new Map()
  for (const day of days) {
    const next = new Date(day)
    next.setDate(next.getDate() + 1)
    const found: Slip[] = []
    for (const { start, end, item, source, app } of sorted) {
      if (start >= next.getTime() || Math.max(end, start + 1) <= day) continue
      const time = clock
        .format(start)
        .replace(/^0(?=[1-9])/, '')
        .replace(/:00$/, '')
      const label = dateOnly.test(item.start) || start < day ? item.title : item.title + ' at ' + time
      found.push({ source, label, app })
    }
    if (found.length) slips.set(day, found)
  }
  return slips
}

/** Every calendar of theirs that may be looked into without asking. */
export const calendarsOf = (apps: readonly App[], person: Person) =>
  apps.filter(
    (app) =>
      isCalendar(app.app) && !isOwn(app) && usable(app) && (app.may.reads ?? person.ways.apps.reads) === 'always',
  )

/** Every calendar of theirs that something can go into. */
export const putsInto = (apps: readonly App[], person: Person) =>
  apps.filter(
    (app) => isCalendar(app.app) && !isOwn(app) && usable(app) && (app.may.mine ?? person.ways.apps.mine) !== 'never',
  )

export function useCalendar(apps: App[], days: Map<number, unknown>, fresh: boolean) {
  const engine = useEngine(),
    me = useMe()
  const person = me.data?.person
  const [month, showMonth] = useState<number>()
  const visible = month === undefined ? [] : [...days.keys()].filter((day) => monthOf(day) === month)
  const calendars = person && fresh && !me.error && visible.length ? calendarsOf(apps, person) : []
  const read = useQueries({
    queries: calendars.map(({ id, n }) =>
      engine.questions.month(person!.id, n, {
        at: id,
        from: new Date(month!).toISOString(),
        until: new Date(monthOf(month!, 1)).toISOString(),
      }),
    ),
  })
  const readings = read.flatMap(({ data }, index) => {
    const app = calendars[index]!
    const source = calendars.length > 1 ? [app.name, app.called ?? app.who].filter(Boolean).join(' · ') : app.name
    return data ? [{ data, source, app: app.app }] : []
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
