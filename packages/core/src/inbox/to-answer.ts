// What the one who writes answers is told about a letter that lies open: the whole conversation as they both see it, and who it's to. A code to sign in is taken out of it first.
import type { ToAnswer } from '../asking/answers.ts'
import { MOST_TO_WRITE } from '../asking/writing.ts'
import { withoutCodes } from './codes.ts'
import type { Thread } from './thread.ts'
import { isFromSomebody, whoIn } from './who-wrote.ts'

/** The last of it says what's asked, so a long one loses its beginning. */
export function toAnswer(thread: Thread): ToAnswer {
  const head = thread.about ? `About: ${thread.about}` : '',
    said: string[] = []
  let room = MOST_TO_WRITE - head.length
  for (const { by, isMine, words } of thread.said.toReversed()) {
    const one = `${isMine ? 'You' : by.name}:\n${withoutCodes(words).trim()}`
    room -= one.length + 2
    if (room < 0 && said.length) break
    said.unshift(one)
  }
  return {
    selected: [head, ...said].filter(Boolean).join('\n\n').slice(0, MOST_TO_WRITE),
    to: whoIn(thread),
    app: thread.app,
  }
}
/** Somebody waits for words of theirs. An invitation has its own Yes and No, and under their own letter there's nothing to answer. */
export const canAnswer = (thread: Thread) => !thread.invites && !thread.isNotice && isFromSomebody(thread)
