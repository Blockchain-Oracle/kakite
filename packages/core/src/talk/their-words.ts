// What they say, from the ear to a line of the talk: a draft while they're saying it, and then the sentence, which goes to the signer.
import { asFault } from '../faults.ts'
import type { Hearing, OpensEar } from '../hearing/ear.ts'
import { sentencesFrom, withMarks, type Sentence } from '../hearing/sentences.ts'
import { ENGLISH } from '../languages.ts'
import type { Theirs } from './kinds.ts'
import { piecesOf } from './lines.ts'
import { TALK } from './numbers.ts'
import type { People } from './people.ts'
import type { Room } from './room.ts'
import type { Signing } from './signing.ts'
import type { State } from './state.ts'
import { mayBeOurs, withoutOurs } from './steer.ts'
import type { ToSigner } from './to-signer.ts'

type Needs = {
  opensEar: OpensEar
  room: Room
  people: People
  signing: Signing
  toSigner: ToSigner
}
export type TheirWords = ReturnType<typeof newTheirWords>
export function newTheirWords(talk: State, { opensEar, room, people, signing, toSigner }: Needs) {
  const { link, tell, change, add, drop, isOver, isEnglish, lively } = talk
  /** When somebody's words came. */
  let theyAt = -Infinity

  function openEar() {
    const { mic } = talk
    if (!mic || isOver()) return
    talk.ear?.close()
    // Every ear counts from one. Without a name of its own, the first thing it hears would take the place of the first thing the one before heard.
    const name = link ? '' : `${crypto.randomUUID().slice(0, 6)}:`,
      takes = sentencesFrom({ draft, sentence })
    try {
      talk.ear = opensEar({
        track: mic.track,
        gives: mic.sound,
        sound: (is) => {
          if (is) {
            room.voiceBegan()
            signing.getReady()
            if (!talk.saying) lively()
          }
          talk.isTheirVoice = is && (!talk.saying || Boolean(talk.call))
          tell({})
        },
        hears: (heard) => hears({ ...heard, id: name + heard.id }, takes),
        lost: (why) => {
          talk.isTheirVoice = false
          endDraft()
          tell({ deaf: why, getting: undefined })
        },
        back: () => tell({ deaf: undefined }),
        getting: (part) => tell({ getting: part }),
      })
    } catch (error) {
      tell({ deaf: asFault(error) })
    }
  }
  function hears(it: Hearing, takes: (it: Hearing) => void) {
    lively()
    room.isUnderstood()
    if (talk.now.deaf || talk.now.hard === 'noise') tell({ deaf: undefined, hard: undefined })
    const ours = room.oursIn(it),
      words = ours ? withoutOurs(it.words, ours, isEnglish(it.language)) : it.words
    if (words.trim()) theyAt = performance.now()
    // A word or two of ours, and more of it is coming: it's looked at when it's longer.
    if (ours && !it.isFinal && mayBeOurs(words, ours)) return
    // It was our own voice, or somebody else's sentence. What was there of it already goes.
    if (!words.trim()) takes({ ...it, words: '', isFinal: false })
    if (words.trim() || it.isFinal) takes({ ...it, words })
  }
  /** Nobody hears the end of it any more. What was heard of it was still said. */
  const endDraft = () => {
    for (const one of talk.now.lines)
      if (one.by === 'them' && one.isDraft)
        sentence({
          id: one.id,
          words: isEnglish(one.language) && !one.isGuess ? withMarks(one.words) : one.words,
          unsure: [],
          language: one.language,
          isGuess: one.isGuess,
        })
  }

  const begins = (id: string, its: Pick<Theirs, 'words' | 'isDraft' | 'unsure' | 'language' | 'isGuess'>) =>
    add({
      by: 'them',
      id,
      at: Date.now(),
      ...its,
      ...(link?.forgets(id) && { goes: true }),
      ...people.of?.(id),
    })
  function draft(id: string, words: string, isGuess: boolean) {
    const its = talk.now.lines.find((one) => one.id === id)
    if (!words) {
      if (its) drop(id)
      return
    }
    if (its) return change<Theirs>(id, { words, isGuess })
    people.begins(id)
    begins(id, { words, isDraft: true, unsure: [], isGuess })
  }
  function sentence({ id, words, unsure, at, again, language, isGuess = false }: Sentence) {
    if (again) return toSigner.putRight(id, words, again === 'meaning', language)
    if (!link) talk.isTheirVoice = false
    people.said(id, at)
    const its = { words, unsure, isDraft: false, isGuess, language }
    if (talk.now.lines.some((one) => one.id === id)) change<Theirs>(id, its)
    else begins(id, its)
    // Nobody signs what nobody is sure of.
    if (isGuess) return
    // Through a link each of them is answered where they are.
    if (!link) tell({ language: language ?? ENGLISH })
    // Nobody signs you your own voice.
    const isMine = people.isMine(id),
      brought = () =>
        toSigner.brings(
          id,
          piecesOf(talk.now.lines, id)
            .map((one) => one.words)
            .join(' ') || words,
          language,
        )
    if (typeof isMine !== 'boolean')
      void isMine.then((is) => {
        if (!is && !isOver()) brought()
      })
    else if (!isMine) brought()
  }

  return {
    openEar,
    endDraft,
    sentence,
    /** Somebody has just said something, so "slower" can be about that. */
    isAnswer: () => performance.now() - theyAt < TALK.answersWithinMs,
  }
}
