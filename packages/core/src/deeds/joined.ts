// Somebody was added to an email since the yes. That isn't what was said yes to, so it stopped, and this says who it is. Only when it's sure: otherwise "You changed it." is all there is to say.

/** What came into a box that isn't the message, or beside it, and what that box is called. */
export type Came = { box: string; words: string[] }

/** Apps call the boxes for people like this. Gmail says "CC recipients", Mail says "Cc:", a calendar "Add guests". */
const FOR_PEOPLE =
  /^(?:(?:to|cc|bcc)\b|(?:add |invite )?(?:recipients?|guests?|people|participants?|attendees?|invitees?|members?)\b)/i
/** Buttons that come along with a name. */
const NO_NAME = /^(?:remove|delete|edit|press|select|expand|more|show|add|close|to|cc|bcc|from|subject)\b/i
const ADDRESS = /^\S+@\S+$/,
  LONGEST_NAME = 60

/** An app often says a name twice, and the address beside it. That's still one person. */
export function joinedIn(came: Came[]): string[] {
  if (!came.length || came.some(({ box }) => !FOR_PEOPLE.test(box.trim()))) return []
  const all = came
      .flatMap(({ words }) => words)
      .map((one) => one.trim())
      .filter((one) => /\p{L}/u.test(one) && one.length <= LONGEST_NAME && !NO_NAME.test(one)),
    names = all.filter((one) => !ADDRESS.test(one))
  return [...new Set(names.length ? names : all)].filter(
    (one, _, those) => !those.some((other) => other !== one && other.includes(one)),
  )
}
export const getsItToo = (joined: string[]) =>
  `${new Intl.ListFormat('en', { style: 'long' }).format(joined)} ${joined.length === 1 ? 'gets' : 'get'} it too now.`
