// What an action would be given: cleaned, checked against what the app takes, and taken apart into its single values.
import * as z from 'zod'
import { DEEPEST } from '@app/core/constants/connected'
import type { Path } from '@app/core/connected/act'

/** One piece of page code. A tag's name has no "@" and no dot in it, so "Sam <sam@rivera.example>" isn't one. */
export const TAG = /<\/?[a-z][\w:-]*(?:\s[^<>]*|\/)?>/i

const squeezed = (text: string) => (cleaned(text) as string).replaceAll(/\s+/g, ' ').trim()
/** Letter for letter. Where a line breaks doesn't count. */
export const isSameText = (one: string, other: string) => squeezed(one) === squeezed(other)

export type Schema = { type?: string; title?: string; description?: string; default?: unknown; enum?: unknown[]; format?: string; properties?: Record<string, Schema>; items?: Schema; required?: string[]; anyOf?: Schema[]; oneOf?: Schema[] }
export type Values = Record<string, unknown>

/** Letters nobody can see, and those that turn the reading direction: an address can hide behind them. The one that joins two emoji into one stays. */
const UNSEEN = /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D|[\u00AD\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u115F\u1160\u3164\uFFA0\u{E0000}-\u{E007F}]/gu
export const cleaned = (value: unknown): unknown => {
  if (typeof value === 'string') return value.replaceAll(UNSEEN, '')
  if (Array.isArray(value)) return value.map(cleaned)
  return isInside(value) ? Object.fromEntries(Object.entries(value).map(([name, inside]) => [name, cleaned(inside)])) : value
}
export const isInside = (value: unknown): value is Values => typeof value === 'object' && value !== null && !Array.isArray(value)

export type Fits = { isFine: true; /** What will really be sent, with what the app fills in by itself. */ values: Values } | { isFine: false; /** For the next try. */ wrong: string[] }

/** Against what the app says it takes. What it doesn't know is left out, so nothing goes along unseen. */
export function fits(takes: Values, given: Values): Fits {
  const { properties = {} } = takes as Schema
  const known = Object.fromEntries(Object.entries(given).filter(([name, value]) => Object.hasOwn(properties, name) && value !== null && value !== undefined))
  const checked = z.fromJSONSchema(takes as Parameters<typeof z.fromJSONSchema>[0]).safeParse(cleaned(known))
  if (!checked.success) return { isFine: false, wrong: checked.error.issues.slice(0, 5).map(({ path, message }) => `${path.join('.')}: ${message}`) }
  return { isFine: true, values: checked.data as Values }
}

export const keyOf = (path: Path) => JSON.stringify(path)

/** One value by itself, with where it stands and what the app says about it. */
export type Leaf = { path: Path; /** The names on the way to it, without the numbers of a list. */ names: string[]; value: unknown; schema: Schema; /** Of the names on the way, as the app writes them. */ titles: string[] }

const isKind = (value: unknown, { type }: Schema) => (type === 'array' ? Array.isArray(value) : type === 'object' ? isInside(value) : type === 'integer' || type === 'number' ? typeof value === 'number' : type === 'string' || type === 'boolean' ? typeof value === type : false)
/** Of several kinds it may be, the one it is. */
const thisKind = (schema: Schema | undefined, value: unknown): Schema => {
  const several = schema?.anyOf ?? schema?.oneOf
  return several ? { ...schema, ...several.find((one) => isKind(value, one)), title: schema?.title } : (schema ?? {})
}

/** Every single value that will be sent, none left out. One that's empty, or too deep to take apart, stays whole. */
export function leavesOf(takes: Values, values: Values): Leaf[] {
  const open = ({ path, names, value, schema, titles }: Leaf): Leaf[] => {
    const own = thisKind(schema, value)
    const whole = [{ path, names, value, schema: own, titles }]
    if (path.length >= DEEPEST) return whole
    if (Array.isArray(value)) return value.length === 0 ? whole : value.flatMap((one, i) => open({ path: [...path, i], names, value: one, schema: own.items ?? {}, titles }))
    if (!isInside(value) || Object.keys(value).length === 0) return whole
    return Object.entries(value).flatMap(([name, one]) => {
      const inner = own.properties?.[name] ?? {}
      return open({ path: [...path, name], names: [...names, name], value: one, schema: inner, titles: [...titles, inner.title ?? name] })
    })
  }
  return open({ path: [], names: [], value: values, schema: takes as Schema, titles: [] }).filter(({ path }) => path.length > 0)
}

/** The same values with one of them changed. */
export function withOne(values: Values, path: Path, next: unknown): Values {
  const put = (inside: unknown, [step, ...rest]: Path): unknown => {
    if (step === undefined) return next
    if (Array.isArray(inside)) return inside.map((one, i) => (i === step ? put(one, rest) : one))
    return isInside(inside) && Object.hasOwn(inside, step) ? { ...inside, [step]: put(inside[step], rest) } : inside
  }
  return put(values, path) as Values
}
