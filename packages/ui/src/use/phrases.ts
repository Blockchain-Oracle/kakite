// What you say often when you're out. Kept with your other things, and said by this device itself when there's no internet.
import { asChange, type Of } from '@kakite/core/kept/kept'
import { newStore } from '@kakite/core/store'
import { isSamePhrase, newPhrase, phrasesOf, type Phrase as Of_ } from '@kakite/core/kept/phrase'
import { newVoice, type Voice } from '@kakite/core/talk/voice'
import { nextOf, type Change } from '@kakite/core/kept/thing'
import type { Engine } from '../engine/engine.ts'
import { whenLeft } from '../engine/leaving.ts'
import { notYet, useNote } from './note.ts'
import { useKind, useSave } from './things.ts'

export type Phrase = Of_<Of<'phrase'>>

export function usePhrases() {
  const { things, loading, fault } = useKind('phrase'),
    save = useSave(),
    tell = useNote(),
    all = phrasesOf(things)
  const keep = (change: Change) => void save(change).catch((error) => tell(notYet(error)))
  const isThere = (words: string, but?: Phrase) =>
    all.some((one) => one.id !== but?.id && isSamePhrase(one.words, words))
  return {
    all,
    loading,
    fault,
    isThere,
    add(words: string) {
      if (isThere(words)) tell({ words: 'You have that one already' })
      else keep(newPhrase(words))
    },
    change({ was, starter }: Phrase, words: string) {
      keep(was ? nextOf(asChange(was), { words: words.trim() }) : newPhrase(words, starter))
    },
    /** One that was there from the start stays gone: what's kept is that it has no words. */
    remove({ was, starter, words }: Phrase) {
      const gone = was ? nextOf(asChange(was), starter ? { words: '' } : { gone: true }) : newPhrase('', starter)
      keep(gone)
      tell({ words: 'That phrase is gone', undo: () => keep(nextOf(gone, { words, gone: false })) })
    },
  }
}

/** Words that fill the whole screen, for whoever is in front of you. */
type Big = {
  words: string
  /** Its own voice. */ voice?: Voice
  /** In a talk, the talk says it. */ again?: () => void
  /** They're asked to write, so that's what comes next. */ writes?: boolean
}
export const big = newStore<Big | undefined>(undefined)
/** In the middle of a press, so that it may speak at once. */
export function sayBig(engine: Engine, { words, starter }: Pick<Phrase, 'words' | 'starter'>) {
  const voice = newVoice({ sound: engine.room.chosenVoice() })
  voice.wake()
  big.set({ words, voice, writes: starter === 'write' })
}

/** Somebody in front of you learns a sign. Empty: what they learn isn't picked yet. */
export const lesson = newStore<string | undefined>(undefined)

/** Whoever sits here next sees none of it. */
whenLeft(() => {
  big.set(undefined)
  lesson.set(undefined)
})
