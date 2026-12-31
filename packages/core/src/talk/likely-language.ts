// Which two languages it most likely is, when nobody can tell. What this device already knows, so it costs nothing and nobody waits.
import { baseOf, SPOKEN_MOST } from '../languages.ts'

/** What's spoken a lot beside English where somebody is. Only the first ones, and only where the list for everywhere would be wrong. */
const NEARBY: Record<string, string[]> = {
  'Africa/Lagos': ['yo', 'ha'],
  'Africa/Accra': ['ak', 'ee'],
  'Africa/Nairobi': ['sw', 'so'],
  'Africa/Johannesburg': ['zu', 'xh'],
  'America/Toronto': ['fr', 'zh'],
  'America/Montreal': ['fr', 'es'],
  'Asia/Kolkata': ['hi', 'bn'],
  'Asia/Manila': ['tl', 'es'],
  'Asia/Singapore': ['zh', 'ms'],
}
export const HOW_MANY = 2
export function likelyLanguages({
  spoken,
  reads,
  zone,
  not,
}: {
  /** What people talked in before, the last one first. */ spoken: readonly string[]
  /** What they write in, and what this device is set to. */ reads: readonly string[]
  zone: string
  /** It isn't this one. */ not: string
}) {
  const all = [...spoken, ...reads, ...(NEARBY[zone] ?? []), ...SPOKEN_MOST].map(baseOf)
  return [...new Set(all)].filter((one) => one !== baseOf(not)).slice(0, HOW_MANY)
}
