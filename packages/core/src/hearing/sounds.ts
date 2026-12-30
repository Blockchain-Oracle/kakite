// What else can be heard, besides words. The model knows 521 sounds by number, and this says which of them matter, and how sure it has to be.
// Tried on 400 marked sounds and an hour of ordinary talk: context/plan/23-more-than-one-person.md.
export type SoundName = 'laughing' | 'crying'
export type HeardSound = { name: SoundName; sure: number }
const SOUNDS: Record<SoundName, { its: readonly number[]; from: number }> = {
  /** Laughter, giggling, a snicker, a belly laugh, a chuckle. */
  laughing: { its: [13, 15, 16, 17, 18], from: 0.2 },
  /** Sobbing, a baby, whimpering, wailing. */
  crying: { its: [19, 20, 21, 22], from: 0.4 },
}
export const heardIn = (scores: ArrayLike<number>): HeardSound[] => (Object.keys(SOUNDS) as SoundName[]).flatMap((name) => { const { its, from } = SOUNDS[name], sure = Math.max(...its.map((one) => scores[one] ?? 0)); return sure >= from ? [{ name, sure }] : [] })
