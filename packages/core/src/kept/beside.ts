// What they asked for and what goes on without them. It lies beside the notch while they do something else, and what's news comes to them by itself: once, when nothing else stands there.
import { goesOnLater, waitsForYes, wentWrong } from './job-line.ts'
import type { Job } from './job.ts'
import type { MadeNow } from './made.ts'

export type Is =
  | 'going'
  /** It can't go on without them, and it can be thrown away. So it lies there until they've said something. */
  | 'needs them'
  /** It tells them something, and after that it lies in Library. */
  | 'wrong'
  | 'over'
  /** They stopped it themselves, or it goes on by itself another day. */
  | 'quiet'

/** `made`: what it made, when that's all it did. */
export function besideIs(job: Job, made?: MadeNow['is']): Is {
  if (job.stands === 'going') return 'going'
  if (job.stands === 'stopped' || goesOnLater(job)) return 'quiet'
  if (job.stands === 'asking' || made === 'pick' || made === 'missing') return 'needs them'
  // Its card has a place of its own at the notch: the person's face.
  return wentWrong(job) && !waitsForYes(job) ? 'wrong' : 'over'
}

export type One = { id: string; is: Is }
export type Beside = {
  /** The one they look at. */ front?: string | undefined
  /** Those that were at it. */ going: string[]
  /** What they haven't seen yet. */ news: string[]
  /** Those of them that come in front by themselves. */ comes: string[]
}
export const NOTHING_BESIDE: Beside = { going: [], news: [], comes: [] }

type Place = {
  front?: string | undefined
  /** Nothing at all stands in front, so whatever stood there was put away, and didn't only make room. */ isFree: boolean
  /** They see it lying there with its name. So it only comes in front when nothing else was there as it got ready. */ isInSight?: boolean
}
export function besideNow(had: Beside, all: One[], { front, isFree, isInSight = false }: Place): Beside {
  const isOf = (id: string) => all.find((one) => one.id === id)?.is,
    going = all.flatMap(({ id, is }) => (is === 'going' ? [id] : [])),
    left = had.front !== undefined && had.front !== front && !isFree ? had.front : undefined,
    madeRoom = left !== undefined && ['needs them', 'wrong'].includes(isOf(left) ?? '') ? [left] : [],
    ended = had.going.filter((id) => !going.includes(id)),
    news = [...new Set([...had.news, ...madeRoom, ...ended])].filter((id) => {
      const is = isOf(id)
      return id !== front && is !== undefined && is !== 'going' && is !== 'quiet'
    })
  const comes = isInSight ? news.filter((id) => had.comes.includes(id) || (isFree && !had.news.includes(id))) : news
  return { front, going, news, comes }
}
export const isSameBeside = (a: Beside, b: Beside) =>
  a.front === b.front && (['going', 'news', 'comes'] as const).every((its) => String(a[its]) === String(b[its]))

/** In this order: what they have to know first, and then what still goes on. */
export function liesBeside<Its extends One>(all: Its[], { front, news }: Beside) {
  const its = all.filter(({ id, is }) => id !== front && (is === 'going' || is === 'needs them' || news.includes(id)))
  return its.toSorted((a, b) => Number(a.is === 'going') - Number(b.is === 'going'))
}
