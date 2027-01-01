// They take something back, and meanwhile it was changed in its app. Both stand there then: the way Kakite left it, and the way it is now.
import { agoOf, dayAndTime, momentOf, timeOf } from '../when.ts'

/** One thing in an app, as it was there at one moment. */
export type Version = {
  name: string
  /** "2027-01-02", or the moment. */ at?: string
  until?: string
  where?: string
  /** Who else is in it. */ who?: string[]
  isDone?: boolean
  /** The app's own code for whoever wrote in it last. */ editor?: string
}
export type Since = {
  /** Where it lies. */ app: string
  logo?: string
  was: Version
  is: Version
  /** When that was, if the app says so. None of them says who it was. */ changedAt?: string
  /** It wasn't there before Kakite put it in, so taking it back takes it out. */ isNew: boolean
}

const same = (a = '', b = '') => (a && b ? momentOf(a).getTime() === momentOf(b).getTime() : a === b)
const list = (who: readonly string[] = []) => who.toSorted().join('\n')
/** Only what somebody would see there. That a guest said yes, or that an app counted something up, is no change. */
export const isOther = (was: Version, is: Version) =>
  was.name !== is.name ||
  !same(was.at, is.at) ||
  !same(was.until, is.until) ||
  (was.where ?? '') !== (is.where ?? '') ||
  list(was.who) !== list(is.who) ||
  Boolean(was.isDone) !== Boolean(is.isDone) ||
  (was.editor !== undefined && is.editor !== undefined && was.editor !== is.editor)

const HAS_TIME = /T/,
  dayIn = (at: string) => momentOf(at).toDateString()
/** Its name and its time, and of the rest only what isn't the same in the other one. */
function saysOne(one: Version, other: Version, now: Date) {
  const { name, at, until, where, who = [], isDone } = one,
    isOtherDay = at && other.at && dayIn(at) !== dayIn(other.at),
    lasts = same(at, other.at) && !same(until, other.until) && until && HAS_TIME.test(until),
    when = !at ? undefined : isOtherDay ? dayAndTime(at, now) : HAS_TIME.test(at) ? timeOf(at) : undefined
  return [
    name,
    when && (lasts ? `${when} to ${timeOf(until)}` : when),
    (where ?? '') !== (other.where ?? '') && where,
    list(who) !== list(other.who) && who.length > 0 && `with ${who.join(', ')}`,
    isDone && !other.isDone && 'done',
  ]
    .filter(Boolean)
    .join(', ')
}

export const LEAVE_IT = 'Leave it'
export const anyway = ({ isNew }: Pick<Since, 'isNew'>) => (isNew ? 'Take it out' : 'Put it back')
export const asksAnyway = (its: Pick<Since, 'isNew'>) => `It was changed since. ${anyway(its)} anyway?`
/** The way it was first, the way it is now under it. */
export function bothOf({ was, is, changedAt, isNew }: Omit<Since, 'app'>, now = new Date()) {
  const ago = changedAt && agoOf(changedAt, now.getTime())
  return [
    { says: saysOne(was, is, now), small: isNew ? 'The way I put it in' : 'The way I left it', when: was.at },
    {
      says: saysOne(is, was, now),
      small: ago ? `Changed ${ago.charAt(0).toLowerCase()}${ago.slice(1)}` : 'The way it is now',
      when: is.at,
    },
  ] as const
}
