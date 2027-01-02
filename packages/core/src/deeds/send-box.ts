// "Send", with the words already in a box in front of them. Which button that is, and whose chat it stands in, is seen in the window itself, so no AI is asked. It's only ever sure or silent: with two that could be meant, somebody else has to think about it.
import type { Box, Piece } from '../asking/seeing.ts'
import { BOX, isBox, isSameText, lettersOf } from './pressing.ts'

/** What's called like this sends what's in a box. "Send money", "Send later" and "Send a file" do something else. */
const SEND = /^send(?: (?:now|it|message|e-?mail|reply|text|sms|chat|comment))?$/i
/** Under a post it's called like this. Most of them only open a box, so they count right beside one with words in it, and nowhere else. */
const RIGHT_THERE = /^(?:post|reply|comment|publish|submit|tweet|post reply|add comment)$/i
const CLOSE = 120
/** Apps put marks for the writing direction into names, and the keys that do the same: "Send (⌘Enter)". */
const MARKS = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,
  KEYS = /\s*\([^)]*\)\s*$/
const LONGEST_NAME = 60,
  /** Whose chat it is gets checked one by one where the window really is. */ MOST_NAMES = 3

export const bareButton = (name: string) => name.replaceAll(MARKS, '').replace(KEYS, '').trim()
export const sendsIt = (button: string) => SEND.test(bareButton(button))
const isRightThere = (button: string) => RIGHT_THERE.test(bareButton(button))
/** By everything that stands on it. "Send" with "money" under it is another button. */
export const canSend = (button: string) => sendsIt(button) || isRightThere(button)

/** How far apart two things stand. Nothing between them is nothing. */
export function apart([x, y, wide, high]: Box, [x2, y2, wide2, high2]: Box) {
  const across = Math.max(0, x2 - (x + wide), x - (x2 + wide2)),
    down = Math.max(0, y2 - (y + high), y - (y2 + high2))
  return Math.hypot(across, down)
}
const sharesColumn = ([x, , wide]: Box, [x2, , wide2]: Box) => x < x2 + wide2 && x2 < x + wide

export type SendThere = {
  /** Which piece is the button. */ button: number
  /** Names that may say whose chat this is, the likeliest first. */ names: number[]
  /** As it stands in the box now. */ words: string
}
/** `ours`: what Kakite wrote there last. With several boxes filled in, it's that one. */
export function sendOf(pieces: Piece[], title = '', ours?: string): SendThere | undefined {
  const filled = pieces.flatMap(({ is, now = '', at }) => (is === BOX && now.trim() && at ? [{ words: now, at }] : [])),
    // They may have gone on writing there.
    mine = ours ? filled.filter(({ words }) => lettersOf(words).includes(lettersOf(ours))) : [],
    [box, other] = mine.length ? mine : filled
  if (!box || (other && !isSameText(box.words, other.words))) return undefined
  const buttons = pieces
      .flatMap(({ is, words, at }, piece) =>
        is === 'button' && at ? [{ piece, name: words, far: apart(box.at, at) }] : [],
      )
      .toSorted((one, two) => one.far - two.far),
    [button, next] =
      [
        buttons.filter(({ name }) => sendsIt(name)),
        buttons.filter(({ name, far }) => isRightThere(name) && far <= CLOSE),
      ].find((all) => all.length) ?? []
  // Two just as near: nobody knows which box each of them is for.
  if (!button || (next && next.far === button.far)) return undefined
  const called = lettersOf(title),
    over = pieces.flatMap(({ is, words, at }, piece) => {
      const name = words.trim()
      if (!at || isBox(is) || !name || name.length > LONGEST_NAME || at[1] + at[3] > box.at[1]) return []
      const isCalled = lettersOf(name).length > 1 && called.includes(lettersOf(name))
      return isCalled || (is === 'heading' && sharesColumn(at, box.at)) ? [{ piece, isCalled, top: at[1] }] : []
    })
  return {
    button: button.piece,
    names: over
      .toSorted((one, two) => Number(two.isCalled) - Number(one.isCalled) || one.top - two.top)
      .slice(0, MOST_NAMES)
      .map(({ piece }) => piece),
    words: box.words,
  }
}
/** They're in a place to write, nothing stands there, and nothing else waits to go either: a photo would have its button. */
export const isNothingThere = (pieces: Piece[]) =>
  pieces.some(({ is }) => is === BOX) &&
  !pieces.some(({ is, now = '', words }) => (is === BOX && now.trim()) || (is === 'button' && sendsIt(words)))
/** The row that opens somebody's chat again. Only when there's exactly one of that name. */
export function rowOf(pieces: Piece[], name: string): number | undefined {
  const wanted = lettersOf(name),
    rows = pieces.flatMap(({ is, words, now }, piece) =>
      !isBox(is) && is !== 'heading' && now === undefined && wanted && lettersOf(words) === wanted ? [piece] : [],
    )
  return rows.length === 1 ? rows[0] : undefined
}
