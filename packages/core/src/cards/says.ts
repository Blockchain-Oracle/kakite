// What a card says: who it’s for, where it stands, and why something can’t be done with it now. The same words in a list, on the card and for the signer.
import { CHECKING_AFTER_MS, SIGN_TO_SEND, type Detail, type Reader } from './card.ts'
import type { MyCard } from '../kept/kept.ts'
import { givesSecret } from '../memory/never.ts'
import { firstName } from '../memory/who.ts'
import { dayOf, timeOf } from '../when.ts'

/** What a card does when nothing else is said. Only this one has a sign the box can show. */
export const SENDS = 'Send'

/** Their own word for somebody, or else the name. */
export const calledOn = ({ called, name }: Reader) => called ?? name
/** "Maya", once her whole name has been said. */
const firstOf = ({ called, name }: Reader) => called ?? firstName(name)
export const names = ({ to }: Pick<MyCard, 'to'>) => to.map(calledOn).join(to.length > 2 ? ', ' : ' and ')
/** "To Maya", or what it is when it isn't for anybody: "Dinner at Oma's". */
export const titleOf = (card: Pick<MyCard, 'to' | 'about' | 'app'>) =>
  card.to.length ? `To ${names(card)}` : (card.about ?? card.app ?? 'A message')
/** The whole name of somebody they have a word for, as long as nothing went there. */
const wholeName = ({ called, first, name, address }: Reader) =>
  called && first && name !== address && !name.includes('@') ? name : undefined
/** Where it goes: the address, or else the app. Its logo says already which app the address is for. Which account only when they have two there. */
export function whereTo({ to, app, account, moved, does }: Pick<MyCard, 'to' | 'app' | 'account' | 'moved' | 'does'>) {
  // They're in it already, and the app knows where to write to them.
  if (moved && to.length && isSend({ does })) return to.length > 1 ? 'get the new time' : 'gets the new time'
  const hasAddress = to.some(({ address, called, name }) => address || (called && name.includes('@'))),
    each = to.map((one) => [wholeName(one), hasAddress && (one.address ?? one.name)].filter(Boolean).join(' · '))
  return [...each, ...(hasAddress ? [] : [app]), account && `from ${account}`].filter(Boolean).join(', ')
}
/** Where it stands, in one line. The same words in a list and on the card. */
export function standsLine(card: MyCard, now = Date.now()) {
  const there = card.here && standsThere(card)
  if (there) return there
  const { stands, app = 'The app', why } = card,
    to = card.to.length ? ` to ${names(card)}` : '',
    at = `${dayOf(card.stoodAt) === 'Today' ? '' : `${dayOf(card.stoodAt)} `}at ${timeOf(card.stoodAt)}`
  const isSent = isSend(card)
  if (stands === 'counting') return card.until === undefined ? 'Waiting for confirmation' : goesNow(card)
  if (stands === 'sending')
    return now - (card.since ?? now) > CHECKING_AFTER_MS
      ? `Checking if it ${isSent ? 'went' : 'worked'}`
      : goesNow(card)
  if (stands === 'sent' && card.sentThere)
    return `You sent it from ${app}${card.sentThere === true ? '' : ` at ${timeOf(card.sentThere)}`}`
  if (stands === 'sent' && card.moved) return isMoved(card)
  if (stands === 'sent') return `${isSent ? `Sent${to}` : 'Done'} ${at}`
  if (stands === 'not-sent' && card.draft?.isGone && why) return why
  if (stands === 'not-sent') return `Not ${isSent ? 'sent' : 'done'}. ${why ?? `${app} didn’t take it.`}`
  if (stands === 'unsure') return `I’m not sure it ${isSent ? 'went' : 'worked'}`
  if (stands === 'left') return `Nobody knows if it ${isSent ? 'went' : 'worked'}`
  return `Not ${isSent ? 'sent' : 'done'} yet${card.draft && !card.draft.isTheirs ? `. Saved in your ${app} drafts` : ''}`
}
/** It counts down right here, or it's on its way. */
export const goesNow = ({ does, moved }: Pick<MyCard, 'does' | 'moved'>) =>
  moved ? 'Moving it' : isSend({ does }) ? 'Sending' : 'Doing it'
/** "Maya knows", and not when that was: it's the new time that counts. */
const isMoved = ({ to, does }: Pick<MyCard, 'to' | 'does'>) =>
  !to.length || !isSend({ does })
    ? 'Moved'
    : `Moved. ${to.length > 2 ? 'They all know' : `${to.map(firstOf).join(' and ')} ${to.length > 1 ? 'know' : 'knows'}`}`
/** The same in two words, at the top of its own card. Nothing while it only waits for them. */
export function stateOf(card: MyCard, now = Date.now()) {
  const { stands, stoodAt } = card,
    isSent = isSend(card),
    day = dayOf(stoodAt)
  if (stands === 'counting') return card.until === undefined ? 'Waiting for confirmation' : goesNow(card)
  if (stands === 'sending') return now - (card.since ?? now) > CHECKING_AFTER_MS ? 'Checking' : goesNow(card)
  if (stands === 'sent' && card.sentThere)
    return `You sent it from ${card.app ?? 'there'}${card.sentThere === true ? '' : `, ${timeOf(card.sentThere)}`}`
  if (stands === 'sent' && card.moved) return isMoved(card)
  if (stands === 'sent')
    return (
      // The message stands right there in front of them, so only the time is news.
      (card.here && !card.here.inBox && standsThere(card)) ||
      `${isSent ? 'Sent' : 'Done'}${day === 'Today' ? '' : ` ${day === 'Yesterday' ? 'yesterday' : day}`}, ${timeOf(stoodAt)}`
    )
  // They're asked if it went, so nothing above the question may say that it didn't.
  if (stands === 'not-sent') return card.draft?.isGone ? undefined : `Not ${isSent ? 'sent' : 'done'}`
  return stands === 'unsure' || stands === 'left' ? 'Not sure' : undefined
}
/** What they have to know before they press anything. It stands above the words. */
export function noteOf(card: MyCard) {
  const { stands, app = 'the app', why, here } = card,
    isSent = isSend(card)
  if (stands === 'not-sent') return why ?? `${card.app ?? 'The app'} didn’t take it.`
  if (stands === 'waiting' && card.to.length === 1 && card.to[0]?.first === 'wrote')
    return 'You’ve written to them there.'
  // It's theirs to send. An hour later it isn't here any more, and it's better to know that now than to look for it then.
  if (stands === 'waiting' && givesSecret(card.words)) return 'I won’t keep this one.'
  if (stands !== 'unsure') return undefined
  if (here)
    return `${why ? `${why.replace(/\.$/, '')}. ` : ''}I pressed it once, and won’t do it twice. Look in ${app} if it’s still in the box.`
  return `I’m not sure this was ${isSent ? 'sent' : 'done'}. Look before you ${isSent ? 'send it' : 'do it'} again.`
}
/** In an app without a connection nobody gives us a receipt. So it says what was seen in that window, and never "sent". */
function standsThere({ stands, to, app = 'that app', does, stoodAt, why }: MyCard) {
  if (stands === 'sent')
    return does !== SENDS
      ? `Pressed in ${app} at ${timeOf(stoodAt)}`
      : to.length
        ? `It’s in the chat with ${names({ to })}`
        : `It’s in ${app}`
  if (stands === 'sending') return `Pressing it in ${app}`
  return stands === 'unsure' ? (why ?? undefined) : undefined
}

/** One thing more on it, in words. */
export const detailOf = ({ name, is }: Detail) => `${name}: ${is}`

/** Before a yes, all of it: who it's for, what it's about, every word, and everything that goes along. */
export const asCard = ({ to, about, words, more = [] }: MyCard) =>
  [
    to.length ? `To ${names({ to })}` : '',
    to.some(({ found }) => found) ? 'This address came from something I read, not from you' : '',
    about,
    words,
    ...more.map(detailOf),
  ]
    .filter(Boolean)
    .map((one) => (/[.!?]$/.test(one!) ? one : `${one}.`))
    .join('\n')
/** A letter is sent. An event is made, and a task is given away. */
export const isSend = ({ does }: Pick<MyCard, 'does'>) => does === SENDS
/** "Send" is a yes to a letter, and to nothing else. Whatever this one does is only done by its own button. */
export const isOnlyPressed = ({ does, forGood }: Pick<MyCard, 'does' | 'forGood'>) =>
  forGood
    ? `That can’t be undone, so press “${does}”, or “Keep it”.`
    : `“Send” is only for messages. For this one, press “${does}”.`
/** They nodded at it. Nothing goes out on that, so this says what does it. */
export const howItGoes = (card: Pick<MyCard, 'does' | 'forGood'>, isSigned: boolean) =>
  card.forGood
    ? isOnlyPressed(card)
    : isSend(card) && isSigned
      ? `${SIGN_TO_SEND}, and it goes.`
      : `Press “${card.does}”, and it ${isSend(card) ? 'goes' : 'happens'}.`
/** "Delete", when that's what it's called. */
export const takesAway = (says: string) => {
  const [, verb] = /^(delete|remove|empty)\b/i.exec(says.trim()) ?? []
  return verb && verb.charAt(0).toUpperCase() + verb.slice(1).toLowerCase()
}
/** What its button says. Something that's gone for good is named, so nobody presses "Do it" and wonders. */
export const buttonFor = (kind: string, says: string) => (kind === 'gone' && takesAway(says)) || 'Do it'

/** They said something to it that can't be done now. This is why. */
export function whyNot(cards: MyCard[]) {
  const has = (stands: MyCard['stands']) => cards.some((card) => card.stands === stands)
  if (has('sending')) return 'It’s on its way already.'
  // Beginning to say something takes it back, and they were quicker than our server.
  if (has('counting')) return 'I stopped it while you said that. Say it once more.'
  if (has('unsure')) return 'Look first if it’s there. I won’t send it twice.'
  return cards.length > 1 ? 'That’s all of them.' : `${standsLine(cards[0]!)}.`
}
export const onDay = (iso: string) => {
  const day = dayOf(iso)
  return day === 'Today' ? `at ${timeOf(iso)}` : day === 'Yesterday' ? 'yesterday' : `on ${day}`
}

/** What became of it, beside the arrow that brings it back. */
export const thrownAway = ({ app, here, fixed, forGood }: MyCard) =>
  here && !fixed ? `Not sent. The words are still in the box in ${app}` : forGood ? 'I left it there' : 'Thrown away'
