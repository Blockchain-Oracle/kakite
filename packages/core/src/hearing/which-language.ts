// Is what was written down English at all? The Mac's hearing and the browser's know one language at a time, and write English words whatever was said.
// A plain rule, measured on the Mac with 176 clips, 31 December 2026: every other language was noticed, and none of 94 in ordinary English (context/research/which-language.md).
import { looksEnglish } from '../signing/shorter.ts'
import type { Hearing } from './ear.ts'
import { SECOND } from './numbers.ts'

const count = (words: string) => words.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)?.length ?? 0
/** `isOther`: the sentence before wasn't English. Then a short one that nobody could tell from its words goes with it. */
export function isInEnglish({ words, sure = 1 }: Pick<Hearing, 'words' | 'sure'>, isOther = false) {
  if (count(words) < SECOND.words) return !isOther
  return sure >= SECOND.sure && looksEnglish(words)
}
