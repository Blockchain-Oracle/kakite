// An address somebody saved as one text, in the parts a form asks for. Only what's certain: a part that isn't gets left to them.

export type Parts = {
  street: string
  postcode?: string
  city?: string
  region?: string
  country?: string
}

/** As countries write theirs, the most exact first: the UK, Canada, the Netherlands, the US, and then only digits. */
const POSTCODES = [
    /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/i,
    /\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/i,
    /\b\d{4} ?[A-Z]{2}\b/,
    /\b\d{5}-\d{4}\b/,
    /\b\d{4,6}\b/,
  ],
  /** "Austin, TX" */ A_STATE = /^(.*?)[\s,]+([A-Z]{2})$/,
  ONLY_A_STATE = /^[A-Z]{2}$/,
  ALSO_COUNTRIES = [
    'uk',
    'usa',
    'us',
    'england',
    'scotland',
    'wales',
    'northern ireland',
    'the netherlands',
    'holland',
  ],
  LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

const bare = (name: string) =>
  name
    .normalize('NFD')
    .replaceAll(/\p{M}|[^\p{L}\p{N} ]/gu, '')
    .toLowerCase()
    .trim()
let countries: Set<string> | undefined
/** What the computer itself knows by name, in English and as their own language says it. */
function isCountry(name: string) {
  countries ??= new Set([
    ...ALSO_COUNTRIES,
    ...['en', undefined].flatMap((language) => {
      const names = new Intl.DisplayNames(language, { type: 'region', fallback: 'none' })
      return LETTERS.flatMap((a) => LETTERS.flatMap((b) => names.of(a + b) ?? [])).map(bare)
    }),
  ])
  return countries.has(bare(name))
}

export function partsOf(address: string): Parts {
  const lines = address
      .split(/[\n,]/)
      .map((one) => one.trim().replaceAll(/\s+/g, ' '))
      .filter(Boolean),
    country = lines.length > 1 && isCountry(lines.at(-1)!) ? lines.pop() : undefined,
    [first = '', ...after] = lines,
    ends = { ...(country && { country }) }
  for (const is of POSTCODES) {
    const at = after.flatMap((one, i) => (is.test(one) ? [i] : []))
    // Never in the first line: there it's the number of the house. Two of them, and nobody knows which.
    if (at.length !== 1) continue
    const line = after[at[0]!]!,
      postcode = is.exec(line)![0],
      beside = line.replace(postcode, '').replace(/^[\s-]+|[\s-]+$/g, ''),
      // "Austin, TX 78701": the state stands beside it, and the city before it.
      isState = ONLY_A_STATE.test(beside),
      isAlone = !beside || isState,
      cityAt = isAlone ? at[0]! - 1 : at[0]!,
      said = isAlone ? after[cityAt] : beside,
      state = isState ? undefined : A_STATE.exec(said ?? ''),
      city = state?.[1] || said,
      region = isState ? beside : state?.[2],
      between = after.filter((_, i) => i !== at[0] && i !== cityAt)
    // Something stands behind it that nobody can place.
    if (at[0]! < after.length - 1 && between.includes(after.at(-1)!)) return { street: first, postcode, ...ends }
    return {
      street: [first, ...between].join(', '),
      postcode,
      ...(city && { city }),
      ...(region && { region }),
      ...ends,
    }
  }
  const [city] = after
  return { street: first, ...(city && after.length === 1 && { city }), ...ends }
}

/** "12 Harbor Street" and "Lindenstraße 7", for a form that has a box of its own for the number. */
export function houseIn(street: string): { street: string; house: string } | undefined {
  const before = /^(\d+ ?[a-z]?),? (\p{L}.*)$/iu.exec(street),
    behind = /^(\D*\p{L}\D*?),? (\d+ ?[a-z]?)$/iu.exec(street)
  return before
    ? { street: before[2]!, house: before[1]! }
    : behind
      ? { street: behind[1]!, house: behind[2]! }
      : undefined
}
