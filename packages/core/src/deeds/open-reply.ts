// The button that opens the place for an answer, under the message in front of them: "Reply", or "Reply all". Seen in the window itself, so no AI is asked. It's only ever sure or silent, and then whoever can think looks for it.
import { isMail, keyCalled, knownIn } from '../apps/app.ts'
import type { Box, Piece } from '../asking/seeing.ts'
import { BOX } from './pressing.ts'
import { apart, bareButton } from './send-box.ts'

const TO_ONE = /^reply(?: to (?:sender|this|(?:this |the |selected )?(?:message|e-?mail)))?$/i,
  TO_ALL = /^reply (?:to )?all$/i,
  /** Right beside a box, "Reply" sends what's in it. */ BESIDE_A_BOX = 160
const lowest = ([, y, , high]: Box) => y + high

/** In a long conversation the last one answers the last message. That's only so where people write emails: under a post each comment has its own. */
const hasItLast = (app: string, title: string) => {
  const name = knownIn(title) ?? app,
    key = keyCalled(name)
  return isMail(key ?? name)
}
export function replyOf(
  pieces: readonly Piece[],
  {
    app,
    title = '',
    isAll,
  }: { app: string; title?: string | undefined; /** Everybody in it gets the answer. */ isAll: boolean },
): number | undefined {
  const boxes = pieces.flatMap(({ is, at }) => (is === BOX && at ? [at] : [])),
    called = isAll ? TO_ALL : TO_ONE,
    found = pieces
      .flatMap(({ is, words, at }, piece) =>
        (is === 'button' || is === 'link') && at && called.test(bareButton(words)) ? [{ piece, at }] : [],
      )
      .toSorted((one, other) => lowest(other.at) - lowest(one.at)),
    [last, next] = found
  if (!last || boxes.some((box) => apart(box, last.at) <= BESIDE_A_BOX)) return undefined
  if (next && (!hasItLast(app, title) || lowest(next.at) === lowest(last.at))) return undefined
  return last.piece
}
