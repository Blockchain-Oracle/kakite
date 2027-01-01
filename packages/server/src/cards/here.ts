// A card for a button in an app in front of them. It's one press away on their own computer, and nothing is pressed before their yes.
import { keyCalled } from '@kakite/core/apps/app'
import { takesAway } from '@kakite/core/cards/says'
import { isSending, type Holds } from '@kakite/core/deeds/pressing'
import { HERE, type NewCard } from './row.ts'

/** The words are in the box in front of them, and that's where they're changed. What Kakite didn't write there stays between them and that app. */
export const cardInBox = (holds: Holds, device: string): NewCard => {
  const card = cardHere(holds, { device, asked: [] })
  return {
    ...card,
    does: 'Send',
    words: holds.words ?? `What you wrote in ${holds.app}`,
    more: [],
    place: { ...card.place, fixed: true, inBox: true },
  }
}

/** What a button is called is somebody else's word. The card says it, and says "Send" only when that's what it's called, or when it's the Return key after words of ours. One that takes something away for good is called what it does. */
export function cardHere(
  { id: holds, app, to, words, more = [], button, isSeen, isFixed }: Holds,
  { device, asked }: { device: string; asked: string[] },
): NewCard {
  const isLetter = words && (!button || isSending(button)),
    gone = !isLetter && button ? takesAway(button) : undefined,
    logo = keyCalled(app)
  return {
    way: HERE,
    does: isLetter ? 'Send' : (gone ?? 'Press it'),
    app,
    to: to ? [{ name: to }] : [],
    words: words ?? (button ? `Press “${button}”` : 'Press Return'),
    more: [...(words && button ? [{ name: 'Button', is: button }] : []), ...more],
    place: {
      device,
      holds,
      ...(logo && { logo }),
      ...(gone && { kind: 'gone' }),
      ...(to && asked.length && { asked }),
      ...((!words || isFixed) && { fixed: true }),
      ...(isSeen && { isSeen }),
    },
  }
}
