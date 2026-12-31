import type { Tone } from '@kakite/core/ways'

export const TONES = [
  ['warm', 'Warm'],
  ['plain', 'Plain'],
  ['formal', 'Formal'],
] as const satisfies [Tone, string][]
