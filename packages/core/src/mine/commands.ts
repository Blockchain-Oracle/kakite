// A few signs that change what's written instead of adding to it. Only when they're all that was signed.
export const COMMANDS = ['delete', 'new-line', 'undo', 'send'] as const
export type Command = (typeof COMMANDS)[number]

// Measured 2026-12-26 on the avatar's signing. Whole sentences come back word for word; two signs alone ("delete that") mostly don't.
const WAYS_TO_SAY: Record<Command, readonly string[]> = {
  delete: ['delete', 'delete that', 'delete it', 'delete this', 'erase', 'erase that', 'erase it', 'remove that', 'remove it', 'scratch that', 'delete the last sentence', 'delete that sentence', 'delete my last sentence', 'remove that sentence', 'remove my last sentence', 'remove the last sentence', 'i want to delete that sentence', 'i want to get rid of that sentence', 'take that out'],
  'new-line': ['new line', 'next line', 'new paragraph', 'start a new line', 'go to the next line', 'start new line', 'a new line', 'the next line', 'this is a new line'],
  undo: ['undo', 'undo that', 'undo it', 'bring it back', 'put it back'],
  send: ['send', 'send it', 'send that', 'send this', 'send now', 'send it now', 'send this message', 'send the message', 'send my message'],
}
/** The sentence to teach for each: the ones that were read right every time. */
export const TO_SIGN: Record<Command, string> = { delete: 'Remove my last sentence', 'new-line': 'Go to the next line', undo: 'Undo', send: 'Send this message' }
const plain = (text: string) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((part) => part !== 'please').join(' ')

export function commandIn(text: string): Command | undefined {
  // "Send it?" is a question to somebody.
  if (text.includes('?')) return undefined
  const said = plain(text)
  return COMMANDS.find((command) => WAYS_TO_SAY[command].includes(said))
}

/** The next sentence goes behind what's there, or on the line they just started. */
export const joinText = (page: string, sentence: string) => (!page.trim() ? sentence : !sentence ? page : page.endsWith('\n') ? `${page}${sentence}` : `${page.trimEnd()} ${sentence}`)

/** Changes only the last place the sentence stands, and nothing at all if it was edited since. */
export const replaceLast = (page: string, from: string, to: string) => {
  const at = page.lastIndexOf(from)
  return at < 0 || !from ? page : `${page.slice(0, at)}${to}${page.slice(at + from.length)}`.trimEnd()
}

/** Without what they signed last, or, if that was changed since, without its last sentence. */
export const withoutLast = (page: string, last?: string) => {
  const end = page.trimEnd()
  if (last && end.endsWith(last)) return end.slice(0, -last.length).trimEnd()
  return end.replace(/(?:^|(?<=[.!?\n]))[^.!?\n]*[.!?]*$/, '').trimEnd()
}
