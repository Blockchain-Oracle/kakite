// What Kakite can put into a form: your name and email, and the texts you saved under a name. All of it stays on the device. No AI ever sees what's in them.
import { partsOf, houseIn } from './address.ts'
import { kindOf, nameOf, type Kind } from './labels.ts'

export type Known = {
  name?: string | undefined
  email?: string | undefined
  /** As they named them: "my address", "library number". */ saved: readonly { name: string; words: string }[]
}
/** What belongs in a box of each kind, and what they saved under the very same name. */
export type Values = { of: Partial<Record<Kind, string>>; named: ReadonlyMap<string, string> }

const oneLine = (words: string) =>
  words
    .split('\n')
    .map((line) => line.trim().replace(/,$/, ''))
    .filter(Boolean)
    .join(', ')

export function valuesOf({ name, email, saved }: Known): Values {
  const of: Values['of'] = {},
    named = new Map<string, string>()
  for (const one of saved) {
    const kind = kindOf(one.name),
      words = one.words.trim()
    if (!words) continue
    if (kind) of[kind] ??= words
    named.set(nameOf(one.name), words)
  }
  const fill = (more: Values['of']) => {
    for (const [kind, words] of Object.entries(more) as [Kind, string][]) if (words) of[kind] ??= words
  }
  fill({ ...(name?.trim() && { name: name.trim() }), ...(email && { email }) })
  // With three names nobody can say where the last name begins.
  const both = of.name?.split(/\s+/) ?? []
  if (both.length === 2) fill({ given: both[0]!, family: both[1]! })
  if (of.given && of.family) fill({ name: `${of.given} ${of.family}` })
  if (of.address) fill(partsOf(of.address))
  return { of, named }
}

/** What else there is a box for changes what goes into this one: with a box for the city, "Address" is only the street. */
export function wordsFor(kind: Kind, label: string, all: ReadonlySet<Kind>, { of, named }: Values): string | undefined {
  const own = named.get(nameOf(label)),
    isInParts = all.has('city') || all.has('postcode')
  // "Name" beside "Surname", and "Nome" on a page that has no other box for it.
  if (kind === 'name' && all.has('family') && !all.has('given')) return of.given
  if ((kind === 'given' && !all.has('family')) || (kind === 'family' && !all.has('given') && !all.has('name')))
    return /^(?:nombre|nome|nom|voornaam)$/.test(nameOf(label)) ? of.name : of[kind]
  if (kind === 'address' || kind === 'street') {
    const whole = kind === 'address' && !isInParts ? (of.address ?? of.street) : of.street
    return all.has('house') && whole ? (houseIn(whole)?.street ?? undefined) : whole && oneLine(whole)
  }
  if (kind === 'house') return of.house ?? (of.street ? houseIn(of.street)?.house : undefined)
  return own && !own.includes('\n') ? own : of[kind]
}
