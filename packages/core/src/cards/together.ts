// "Ask Daniel, Maya and Sam which evening they can come.": the same words to several people, each on their own. It stays one letter for each of them, and it's read once.
import { listed } from '../listed.ts'
import type { Card, Stands } from './card.ts'
import { calledOn, isSend, whereTo } from './says.ts'

/** How it went is another story for each of them, and that has to be seen. */
const WENT_WRONG: Stands[] = ['not-sent', 'unsure', 'left', 'gone']
type Its = Pick<Card, 'to' | 'app' | 'words' | 'about' | 'more' | 'does' | 'stands' | 'here'> & { doubt?: unknown }

const same = (words: string) => words.trim().replace(/\s+/g, ' ')
/** One card can stand for all of them. In two apps each keeps a line of its own with that app's icon, and an address that came from somewhere else has to be looked at by itself. */
export function isOneLetter(cards: readonly Its[]) {
  const [first] = cards
  return (
    first !== undefined &&
    cards.length > 1 &&
    cards.every(
      (one) =>
        isSend(one) &&
        one.to.length === 1 &&
        !one.to[0]!.found &&
        !one.more?.length &&
        !one.doubt &&
        !one.here &&
        !WENT_WRONG.includes(one.stands) &&
        one.app === first.app &&
        same(one.words) === same(first.words) &&
        (one.about ?? '') === (first.about ?? ''),
    )
  )
}
export const everybodyIn = (cards: readonly Pick<Card, 'to'>[]) => listed(cards.flatMap(({ to }) => to.map(calledOn)))
/** Somebody they've never written to from here: who that is stands there in full, or a wrong one goes along unseen. */
export const firstTimes = (cards: readonly Pick<Card, 'to' | 'app' | 'account' | 'moved' | 'does'>[]) =>
  cards.flatMap((card) =>
    card.to.some(({ first }) => first) ? [`${card.to.map(calledOn).join()}: ${whereTo(card)}`] : [],
  )
/** "In Slack, each on their own": nobody sees who else was asked. */
export const whereEach = ([first]: readonly Pick<Card, 'app'>[]) =>
  first?.app ? `In ${first.app}, each on their own` : 'Each on their own'
