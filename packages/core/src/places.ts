// The places, the same on the computer, the web and the phone. Their addresses are the same everywhere too.
export const PLACES = ['home', 'in-person', 'meetings', 'library', 'apps', 'you'] as const
export type Place = (typeof PLACES)[number]

export const isPlace = (word: string | undefined): word is Place => PLACES.includes(word as Place)

/** "/library/018f…" is the Library with one thing open. */
export type Where = { place: Place; inside: string[] }

export function whereIs(path: string): Where | undefined {
  const [place, ...inside] = path.split('/').filter(Boolean).map(decodeURIComponent)
  return isPlace(place) ? { place, inside } : undefined
}
export const addressOf = (place: Place, ...inside: string[]) =>
  `/${[place, ...inside.map(encodeURIComponent)].join('/')}`
