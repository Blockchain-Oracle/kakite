// Who gets what you sign while you talk with people. They do, always. Your key makes the next thing only for Kakite, and then it's theirs again (rule 78).
// A plain function: what was, and what happened. The label at your picture says what comes out of it, before you sign.

export type Gets =
  | {
      to: 'people'
      /** Kakite has just answered, and nobody else heard it. It says so until something else is said. */ after?:
        | { wasOff: boolean; /** What you asked. It stays over the answer. */ words?: string | undefined }
        | undefined
      /** You pressed Answer while your camera was off, and your hands aren't up yet. */ waits?: true | undefined
    }
  | {
      to: 'kakite'
      /** It waits for your question, or you type it. It has it. Its answer stands there. */ at:
        | 'waits'
        | 'types'
        | 'asks'
      /** What you asked. It stands there until the answer does. */ words?: string | undefined
      /** Your camera was off when you pressed. It goes off again after the answer. */ wasOff: boolean
    }
  /** You pressed while your hands were up. Nobody guesses, and nothing is said before you've pressed one. */
  | { to: 'nobody'; words?: string | undefined; wasOff: false }

export type Happens =
  | {
      is: 'key'
      /** Your camera is off. */ isOff: boolean
      /** Your hands are up, what they said is being read, or it waits to be said. */ isBusy: boolean
      /** What waited to be said. */ words?: string | undefined
    }
  /** "Answer": your camera goes on, and the next thing is for them. */
  | { is: 'answer' }
  | { is: 'hands up' }
  /** What your hands said. */
  | { is: 'read'; words: string }
  /** Your hands came down, and nothing was read. */
  | { is: 'nothing' }
  | { is: 'types' }
  | { is: 'asks'; words: string }
  | { is: 'answered' }
  /** "Not now", your camera went, or you're somewhere else. */
  | { is: 'not now' }
  /** "To Daniel" or "Only to Kakite", pressed. */
  | { is: 'theirs' }
  | { is: 'only me' }
  /** Somebody says something, or you do. */
  | { is: 'goes on' }

export const PEOPLE_GET_IT: Gets = { to: 'people' }

export function getsAfter(now: Gets, it: Happens): Gets {
  switch (now.to) {
    case 'people':
      if (it.is === 'key')
        return it.isBusy
          ? { to: 'nobody', wasOff: false, ...(it.words && { words: it.words }) }
          : { to: 'kakite', at: 'waits', wasOff: it.isOff || Boolean(now.waits) }
      if (it.is === 'answer') return { to: 'people', waits: true }
      // They may go on talking while you think of your answer. Only your hands, or "Not now", end that.
      if (now.waits) return it.is === 'hands up' || it.is === 'not now' || it.is === 'read' ? PEOPLE_GET_IT : now
      return now.after && (it.is === 'goes on' || it.is === 'hands up') ? PEOPLE_GET_IT : now
    case 'nobody':
      if (it.is === 'read') return { ...now, words: it.words }
      if (it.is === 'nothing') return now.words ? now : PEOPLE_GET_IT
      if (it.is === 'theirs' || it.is === 'not now') return PEOPLE_GET_IT
      return it.is === 'only me' ? { to: 'kakite', at: 'asks', words: now.words, wasOff: false } : now
    case 'kakite':
      if (it.is === 'answered')
        return { to: 'people', after: { wasOff: now.wasOff, ...(now.words && { words: now.words }) } }
      // It has your question already. From here only its answer changes who gets what you sign.
      if (it.is === 'asks') return { ...now, at: 'asks', words: it.words }
      if (now.at === 'asks') return it.is === 'nothing' ? { ...now, at: 'waits' } : now
      if (it.is === 'key' || it.is === 'not now') return PEOPLE_GET_IT
      if (it.is === 'types') return { ...now, at: 'types' }
      return it.is === 'hands up' ? { ...now, at: 'asks' } : now
  }
}

export const ONLY_KAKITE = 'Only to Kakite',
  NOBODY_YET = 'To nobody yet',
  ALOUD = 'Out loud',
  /** They're the ones in the picture, and show a sign. */ THEM = 'Them'
/** `names`: everybody's you know, and never yours. */
export const theirLabel = (names: readonly string[], many = names.length) =>
  many > 1 ? 'To everybody' : names[0] ? `To ${names[0]}` : ALOUD
/** At your picture. It always says who gets it. `isBack`: Kakite has just answered you, so it says that it's theirs again. */
export const labelOf = (gets: Gets, names: readonly string[], many?: number, isBack = false) =>
  gets.to === 'kakite'
    ? ONLY_KAKITE
    : gets.to === 'nobody'
      ? NOBODY_YET
      : `${theirLabel(names, many)}${isBack ? ' again' : ''}`
/** After Kakite has answered: where your words go from now on. */
export const nextGoes = (names: readonly string[], many = names.length) =>
  many > 1
    ? 'What you sign next goes to everybody.'
    : names[0]
      ? `What you sign next goes to ${names[0]}.`
      : 'What you sign next is said out loud.'
