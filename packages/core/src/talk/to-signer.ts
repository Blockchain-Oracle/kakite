// Brings what they said to the signer: into English first, and once more when it turns out that it was heard wrong.
import { asFault } from '../faults.ts'
import { asSentence } from '../hearing/sentences.ts'
import { ENGLISH } from '../languages.ts'
import { saysOther, sharedOut } from '../signing/same-words.ts'
import type { Theirs } from './kinds.ts'
import { piecesOf } from './lines.ts'
import { TALK } from './numbers.ts'
import type { Signing } from './signing.ts'
import type { State } from './state.ts'

export type ToSigner = ReturnType<typeof newToSigner>
export function newToSigner(talk: State, { sign, wrongAt }: Signing) {
  const { change, isEnglish } = talk
  /** Being put into English right now, and which try of it counts: they may have been heard differently meanwhile. */
  const turning = new Map<string, number>()
  let turns = 0

  /** Signed, once it's in English. `isAgain`: they've seen it signed wrong. */
  function brings(id: string, words: string, language?: string, isAgain = false) {
    const shows = (english: string) => sign(id, isAgain ? `${TALK.correction} ${english}` : english)
    if (isEnglish(language)) return shows(words)
    const mine = ++turns,
      isLast = () => {
        if (turning.get(id) !== mine) return false
        turning.delete(id)
        return true
      }
    turning.set(id, mine)
    void talk.into(words, language ?? ENGLISH, ENGLISH).then(
      ({ words: english, lost, language: found = language }) => {
        if (!isLast()) return
        change<Theirs>(id, { english, lost, language: found, isLooked: false, isSure: false })
        shows(lost ? TALK.notSure : english)
      },
      (error) => {
        if (isLast()) change<Theirs>(id, { why: asFault(error) })
      },
    )
  }

  /** It turned out to be something else. A "not" or a number that was wrong is signed once more, the way an interpreter does it: first that it's a correction, and then all of it. */
  function putRight(id: string, words: string, isMeant: boolean, language?: string) {
    const its = piecesOf(talk.now.lines, id),
      waits = talk.learns?.waits.some((one) => one.id === id)
    // Two of them said it. Each of them only gets what's theirs of it.
    const some =
      its.length > 1
        ? sharedOut(
            its.map((one) => one.words),
            words,
          ).map(asSentence)
        : [words]
    for (const [i, one] of its.entries())
      if (some[i])
        corrects(one, some[i], its.length > 1 ? saysOther(one.words, some[i], true) : isMeant, language, !waits)
    if (!its[0] || !waits) return
    const seen = its[0].signed,
      isAgain = Boolean(seen && talk.learns && seen.from <= talk.learns.at)
    if (seen && isAgain && isMeant && !wrongAt.has(id)) wrongAt.set(id, seen.from)
    brings(id, words, language, isAgain && isMeant)
  }
  function corrects(
    { id, signed: seen }: Theirs,
    words: string,
    isMeant: boolean,
    language: string | undefined,
    isShown: boolean,
  ) {
    change<Theirs>(id, { words, unsure: [], ...(isMeant && { isPutRight: true }) })
    // Nobody saw it signed: it's your own voice, or they only read. When it's still being put into English, that begins anew.
    if (!isShown || !isMeant || (!seen && !turning.has(id))) return
    if (seen && !wrongAt.has(id)) wrongAt.set(id, seen.from)
    brings(id, words, language, Boolean(seen))
  }

  return { brings, putRight }
}
