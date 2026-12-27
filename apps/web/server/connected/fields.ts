// Every value that will be sent, as a person can check it: who it goes to first, codes folded away, days as days.
import type { Box, Field, Role } from '@app/core/connected/act'
import { MOMENT } from '@app/core/connected/moment'
import { type From, type Sources, whereFrom } from './origins.ts'
import { cleaned, isInside, keyOf, type Leaf, leavesOf, type Values } from './values.ts'

const LONG = 120
const partsOf = (name: string) => name.replaceAll(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(/[\s_-]+/)
const GOES = new Set(['to', 'cc', 'bcc', 'recipient', 'recipients', 'email', 'emails', 'attendee', 'attendees', 'invitee', 'invitees', 'guests', 'member', 'members', 'participant', 'participants', 'assignee', 'assignees', 'channel', 'channels', 'phone', 'url', 'uri', 'link', 'webhook', 'domain', 'share', 'collaborator', 'collaborators', 'users', 'conversation', 'chat'])
const CODES = new Set(['id', 'ids', 'gid', 'uuid', 'urn', 'key', 'ts'])
const ZONES = new Set(['timezone', 'tz', 'zone'])
/** Something that reaches somebody: an address, a page, a phone. */
export const REACHES = /[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+|\bhttps?:\/\/|\bwww\.|^\+?[\d\s().-]{8,}$/i
export const IS_CODE = /^(?=.*\d)[\w-]{12,}$/
/** What they'd be writing, however short it is. */
const WRITTEN = new Set(['body', 'text', 'message', 'content', 'markdown', 'comment', 'description', 'note', 'notes', 'caption', 'reply'])

const asText = (value: unknown): string => (typeof value === 'string' ? value : value === null || value === undefined ? '' : Array.isArray(value) || isInside(value) ? (Object.keys(value).length === 0 ? '' : JSON.stringify(value)) : String(value))

function roleOf(names: readonly string[], value: unknown, text: string): Role {
  if (typeof value === 'boolean') return 'plain'
  // "attendees", then "email": either one says that it goes to somebody.
  const parts = names.flatMap(partsOf)
  const own = partsOf(names.at(-1) ?? '')
  if (MOMENT.test(text)) return 'when'
  // Whatever it's called: something that reaches somebody is never folded away.
  if (REACHES.test(text) || (typeof value === 'string' && parts.some((part) => GOES.has(part)))) return text.length > LONG && !parts.some((part) => GOES.has(part)) ? 'long' : 'goes'
  if (own.some((part) => CODES.has(part)) || IS_CODE.test(text)) return 'code'
  return text.length > LONG || text.includes('\n') || (typeof value === 'string' && WRITTEN.has(own.at(-1) ?? '')) ? 'long' : 'plain'
}

function boxOf({ value, schema }: Leaf, text: string): Box {
  if (Array.isArray(value) || isInside(value) || value === null) return 'fixed'
  if (typeof value === 'boolean') return 'yes-no'
  if (schema.enum && schema.enum.length > 1) return 'pick'
  if (typeof value === 'number') return 'number'
  return MOMENT.test(text) ? (text.length > 10 ? 'moment' : 'day') : 'words'
}

/** "RemindersInput" and "start_time" as somebody would say them. */
const inPlain = (title: string) => partsOf(title.replace(/(?<=[a-z])Input$/, '')).join(' ').replace(/^markdown(?: text)?$/, 'text').trim()
const labelOf = ({ titles }: Leaf) => {
  const said = [...new Set(titles.map(inPlain))].join(' · ')
  return said.slice(0, 1).toUpperCase() + said.slice(1)
}

const NAMES = ['name', 'title', 'summary', 'subject', 'display_name', 'displayName', 'real_name', 'full_name', 'content', 'email']
/** One app writes 42 and takes "42". */
const has = (inside: Values, code: string) => Object.values(inside).some((value) => (typeof value === 'string' || typeof value === 'number') && String(value) === code)
/** What a code stands for: the name beside it, wherever it stood in what we looked at. */
export function nameOf(code: string, inside: unknown, depth = 0): string | undefined {
  if (!inside || typeof inside !== 'object' || depth > 12) return undefined
  if (isInside(inside) && has(inside, code)) {
    const beside = NAMES.map((name) => inside[name]).find((name): name is string => typeof name === 'string' && name.trim() !== '' && name !== code)
    if (beside) return (cleaned(beside) as string).slice(0, LONG)
  }
  for (const next of Object.values(inside)) {
    const found = nameOf(code, next, depth + 1)
    if (found) return found
  }
  return undefined
}

/** The thing with that code, as it stood where we looked: the event, the task, the page. */
function holderOf(code: string, inside: unknown, depth = 0): Values | undefined {
  if (!inside || typeof inside !== 'object' || depth > 12) return undefined
  if (isInside(inside) && has(inside, code)) return inside
  for (const next of Object.values(inside)) {
    const found = holderOf(code, next, depth + 1)
    if (found) return found
  }
  return undefined
}
/** What stands there now: its "start", "dateTime" is what a new "start_time" takes the place of. */
function wasIn(things: readonly Values[], path: Leaf['path'], role: Role, text: string) {
  const wanted = partsOf(String(path[0]))[0]
  for (const thing of things)
    for (const { names, value } of leavesOf({}, thing)) {
      const was = asText(value)
      if (partsOf(names[0] ?? '')[0] === wanted && was !== '' && was !== text && roleOf(names, value, was) === role) return (cleaned(was) as string).slice(0, LONG)
    }
  return undefined
}

/** They'd get this without anybody asking for it. Never who it goes to, whatever the app would have done. */
const isUsual = ({ path, value, schema, names }: Leaf, role: Role, takes: Values, values: Values, zone: string) => {
  if (role === 'goes') return false
  const [top] = path
  const usual = (takes as Leaf['schema']).properties?.[String(top)]?.default
  if (usual !== undefined && asText(usual) === asText(values[String(top)])) return true
  // "Use 'primary' for the main one": the app's own word, and nothing anybody made up.
  const isTheirWord = typeof value === 'string' && value.length > 1 && !REACHES.test(value) && !IS_CODE.test(value) && new RegExp(`['"\u0060“‘]${RegExp.escape(value)}['"\u0060”’]`).test(schema.description ?? '')
  return asText(value) === '' || isTheirWord || (schema.default !== undefined && asText(schema.default) === asText(value)) || (value === zone && partsOf(names.at(-1) ?? '').some((part) => ZONES.has(part)))
}

const ORDER: Record<Role, number> = { goes: 0, when: 2, plain: 3, code: 4, long: 5 }
/** Who it goes to, then what it's about: a code we know the name of is the thing they'd be changing. */
const orderOf = ({ role, named }: Field) => (role === 'code' && named ? 1 : ORDER[role])
/** "Event id" stands for the event. */
const withoutCode = (label: string) => label.replace(/\s+(?:ids?|gid|uuid|urn|key|ts)$/i, '')

type Known = From & { named?: string; was?: string }
/** All of them, in the order they matter. `from` says where one came from. */
export function layOut(takes: Values, values: Values, zone: string, from: (role: Role, text: string, path: Leaf['path']) => Known): Field[] {
  return leavesOf(takes, values)
    .map((leaf): Field => {
      const text = asText(leaf.value)
      const role = roleOf(leaf.names, leaf.value, text)
      const box = boxOf(leaf, text)
      const known = from(role, text, leaf.path)
      return { path: leaf.path, label: role === 'code' && known.named ? withoutCode(labelOf(leaf)) : labelOf(leaf), role, text, ...known, isUsual: isUsual(leaf, role, takes, values, zone), box, ...(box === 'pick' ? { options: leaf.schema.enum?.map(String) } : {}) }
    })
    .toSorted((a, b) => Number(a.isUsual) - Number(b.isUsual) || orderOf(a) - orderOf(b) || (a.role === 'when' && b.role === 'when' ? a.text.localeCompare(b.text) : 0))
}

/** How far it's moved, in milliseconds. */
const byOf = ({ role, text, was }: Field) => (role === 'when' && was ? Date.parse(text) - Date.parse(was) : undefined)
/** The end moves along with the start. As long as before, so nobody has to sign it. */
function movedAlong(fields: readonly Field[]): Field[] {
  const known = fields.filter(({ origin }) => origin !== 'nowhere')
  return fields.map((field) => {
    const by = field.origin === 'nowhere' ? byOf(field) : undefined
    const along = by === undefined ? undefined : known.find((other) => byOf(other) === by)
    return along ? { ...field, origin: along.origin, apps: along.apps } : field
  })
}

const isCode = ({ names, value }: Leaf) => roleOf(names, value, asText(value)) === 'code'
/** `isChange`: it takes the place of something that's there now. */
export function fieldsOf(takes: Values, values: Values, sources: Sources, isChange = false): Field[] {
  const things = isChange ? leavesOf(takes, values).filter(isCode).map(({ value }) => holderOf(asText(value), sources.looks)).filter((thing) => thing !== undefined) : []
  const fields = layOut(takes, values, sources.zone, (role, text, path) => {
    const was = role === 'code' ? undefined : wasIn(things, path, role, text)
    return { ...whereFrom(role, text, sources, was), named: role === 'code' || IS_CODE.test(text) ? nameOf(text, sources.looks) : undefined, was }
  })
  return movedAlong(fields)
}

const byPath = (fields: readonly Field[]) => new Map(fields.map((field) => [keyOf(field.path), field]))
/** After they changed one by hand. That one is theirs now, and the others stay where they came from. */
export function fieldsAgain(takes: Values, values: Values, zone: string, before: readonly Field[], changed: Leaf['path']): Field[] {
  const known = byPath(before)
  return layOut(takes, values, zone, (_, text, path) => {
    const was = known.get(keyOf(path))
    if (keyOf(path) === keyOf(changed)) return { origin: 'typed', pieces: [], was: was?.was }
    return was && was.text === text ? { origin: was.origin, pieces: was.pieces, apps: was.apps, named: was.named, was: was.was } : { origin: 'nowhere', pieces: [] }
  })
}
