// What else can be heard, besides words. The model knows 521 sounds by number, and this says which of them matter, and how sure it has to be.
// Tried on 400 marked sounds and an hour of ordinary talk: context/plan/23-more-than-one-person.md.
import { PLAYS } from './numbers.ts'

export type SoundName = 'laughing' | 'crying'
export type HeardSound = { name: SoundName; sure: number }
const SOUNDS: Record<SoundName, { its: readonly number[]; from: number }> = {
  /** Laughter, giggling, a snicker, a belly laugh, a chuckle. */
  laughing: { its: [13, 15, 16, 17, 18], from: 0.2 },
  /** Sobbing, a baby, whimpering, wailing. */
  crying: { its: [19, 20, 21, 22], from: 0.4 },
}
export const heardIn = (scores: ArrayLike<number>): HeardSound[] =>
  (Object.keys(SOUNDS) as SoundName[]).flatMap((name) => {
    const { its, from } = SOUNDS[name],
      sure = Math.max(...its.map((one) => scores[one] ?? 0))
    return sure >= from ? [{ name, sure }] : []
  })

/** What else a computer can play, for one small word at the edge. */
export type Named =
  | 'laughing'
  | 'crying'
  | 'clapping'
  | 'dog'
  | 'ringing'
  | 'knock'
  | 'bell'
  | 'siren'
  | 'glass'
  | 'thunder'
  | 'coughing'
  | 'scream'
const NAMED: Record<Named, readonly number[]> = {
  laughing: SOUNDS.laughing.its,
  crying: SOUNDS.crying.its,
  clapping: [58, 61, 62],
  dog: [69, 70, 71, 72, 73, 74, 75],
  /** A phone, and every kind of alarm: from the sound alone they're too much alike. */
  ringing: [382, 383, 384, 385, 389, 393, 394],
  knock: [353],
  bell: [349, 350],
  siren: [316, 317, 318, 319, 390, 391],
  glass: [435, 437, 464],
  thunder: [280, 281],
  coughing: [42],
  scream: [11],
}
const MUSIC = 132,
  SINGING = [24, 25]
export const musicIn = (scores: ArrayLike<number>) => scores[MUSIC] ?? 0
/** One voice or a choir. With no instruments it's taken for talk at the same time. */
export const singingIn = (scores: ArrayLike<number>) => Math.max(...SINGING.map((one) => scores[one] ?? 0))
/** The likeliest of them, when it's likely enough. */
export function namedIn(scores: ArrayLike<number>): Named | undefined {
  let best: Named | undefined,
    most: number = PLAYS.named
  for (const name of Object.keys(NAMED) as Named[]) {
    const sure = Math.max(...NAMED[name].map((one) => scores[one] ?? 0))
    if (sure >= most) {
      best = name
      most = sure
    }
  }
  return best
}
