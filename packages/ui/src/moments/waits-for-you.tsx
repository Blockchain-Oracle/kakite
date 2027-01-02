// “Who's still waiting for me?” and “Who never answered me?”: one person after the other. Whoever waits longest is in front, the others lie under them, and the next one comes up as soon as this one is answered.
import { answersInvite } from '@kakite/core/day/invite-answers'
import { keyOf, type Thread } from '@kakite/core/inbox/thread'
import { bring, next, NO_ORDER, pileOf, putAway, takeBack } from '@kakite/core/inbox/pile'
import { leavesLetter, letterCalled, movesPile, takesBack } from '@kakite/core/inbox/which-letter'
import { whoIn } from '@kakite/core/inbox/who-wrote'
import { saidToJob } from '@kakite/core/kept/job'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { InboxLooks } from '../engine/inbox.ts'
import { useHint } from '../frame/shape-context.ts'
import { useOtherTime } from '../use/day-of.ts'
import { useEntered } from '../use/entered.ts'
import { useStore } from '../use/store.ts'
import { useAnswers } from './answers.ts'
import { joined, liesOpen, useJoined } from './joined.ts'
import { Looking } from './looking.tsx'
import { SIGN_IT } from './their-letter.tsx'
import { Nobody } from './waits-nobody.tsx'
import { Person } from './waits-person.tsx'
import { Rows } from './waits-rows.tsx'

type Its = {
  its: InboxLooks
  /** How they asked for it. */ words: string
  /** Their answer is on its way. If they put this away, it comes back by itself. */ begun?: (job: string) => void
  done: () => void
}
export function WaitsForYou({ its, words, begun, done }: Its) {
  const { places, found } = useStore(its.now),
    answers = useAnswers(begun),
    left = answers.left(found),
    threads = [...found, ...left],
    [order, setOrder] = useState(NO_ORDER),
    /** Dealt with a moment ago, with what takes that back. The last one comes last. */
    [finished, setFinished] = useState<readonly { key: string; undo: () => void }[]>([]),
    /** Taken back, and it takes a moment until it's here again. */ [returns, setReturns] = useState<string>(),
    [isAll, setIsAll] = useState(false),
    /** Whoever was in front as the hands came up. Somebody may press “Next” before the words are read. */
    signsTo = useRef<string[]>([])

  const byKey = new Map(threads.map((thread) => [keyOf(thread), thread])),
    leaving = threads.filter((thread) => answers.of(thread)?.isGoing),
    isAway = (thread: Thread) => {
      const answer = answers.of(thread)
      return Boolean(answer && (answer.isGoing || answer.isOver))
    },
    queue = pileOf(threads.filter((thread) => !isAway(thread)).map(keyOf), order).map((key) => byKey.get(key)!),
    [front] = queue,
    key = front && keyOf(front),
    answer = front && answers.of(front),
    /** It's only theirs to answer, or to put away, as long as they haven't. */
    isOpen = front !== undefined && (!answer || Boolean(answer.why)),
    isLooking = places.some(({ is }) => is === 'looks'),
    entered = useEntered(front && { thread: front }),
    otherTime = useOtherTime(front)
  // Whoever comes to light meanwhile never takes the place of who's being read.
  if (returns !== undefined && queue.some((thread) => keyOf(thread) === returns)) {
    setReturns(undefined)
    setOrder(bring(order, returns))
  } else if (order.front !== key) setOrder({ ...order, front: key })

  const moves = {
    next: () => front && setOrder((was) => next(was, keyOf(front))),
    bring: (thread: Thread) => setOrder((was) => bring(was, keyOf(thread))),
    finish() {
      if (!front) return
      const undo = its.done(front)
      setFinished((all) => [...all, { key: keyOf(front), undo }])
      setOrder((was) => putAway(was, keyOf(front)))
    },
    /** Dealt with isn't dealt with, or it doesn't go out after all. */
    back(one: string) {
      const mark = finished.find((was) => was.key === one)
      if (!mark) {
        const thread = byKey.get(one)
        if (thread && answers.of(thread)?.says) void answers.back(thread)
        else partOf(one)?.said('back')
        return setReturns(one)
      }
      mark.undo()
      setFinished((all) => all.filter((was) => was !== mark))
      setOrder((was) => takeBack(was, one))
    },
  }
  const askAgain = () => front && answers.askAgain(front, whoIn(front))
  const invited = threads.filter(({ invites }) => invites)
  // They wrote to whoever asked them to come, so nobody waits for them any more. A calendar doesn't know that.
  useOnce(
    invited.filter((thread) => !answers.of(thread)?.says && answers.of(thread)?.isOver),
    keyOf,
    its.done,
  )
  // Nothing went out, because it isn't at that time any more. So that calendar is looked into again.
  useOnce(
    invited.filter((thread) => answers.of(thread)?.its && answers.of(thread)?.why),
    (thread) => answers.of(thread)!.its!.id,
    ({ at }) => its.again(at),
  )

  /** What's for the pile, before it's for whoever is in front. */
  const heard = (said: string) => {
    const going = [...leaving.map(keyOf), ...finished.map((one) => one.key)],
      last = going.at(-1)
    // What was put into the calendar just now is in front of them, and whoever is leaving isn't.
    if (entered?.heard(said) === '') return ''
    if (last !== undefined && takesBack(said)) {
      for (const one of saidToJob(said) === 'undo' ? [last] : going) moves.back(one)
      return ''
    }
    const does = movesPile(said),
      leaves = leavesLetter(said),
      called = letterCalled(said, queue, true)
    if (does === 'next') moves.next()
    else if (does === 'done') {
      // There's an answer of theirs, so nobody can know if it should go or not.
      if (!isOpen) return answer?.cards.length ? NOT_GONE : undefined
      moves.finish()
    } else if (called !== undefined) moves.bring(queue[called]!)
    else if (leaves === 'back') setIsAll(true)
    else if (leaves && front && answer?.isBusy) answers.stop(front)
    else if (leaves && (isOpen || !front)) done()
    else return undefined
    return ''
  }
  const { putOf, partOf } = useJoined((of) => {
    const all = joined(
      key === undefined ? undefined : of(key),
      leaving.flatMap((thread) => of(keyOf(thread)) ?? []),
      heard,
    )
    return {
      ...all,
      ...(isOpen &&
        !liesOpen(all) && {
          answers: (said, begin, signed) => {
            const to = byKey.get(signsTo.current[0] ?? key!) ?? front,
              is = to.invites && answersInvite(said)
            if (is === 'other' && to === front && otherTime) answers.asksFor(to, otherTime)
            else if (!is || is === 'other') answers.answer(to, said, begin)
            else if (signed) void answers.saysSigned(to, said, is, signed)
            else answers.says(to, is)
          },
        }),
      hands() {
        const ends = all.hands?.(),
          mine = key
        if (mine !== undefined) signsTo.current = [...signsTo.current, mine]
        return (said) => {
          ends?.(said)
          signsTo.current = signsTo.current.slice(1)
        }
      },
    }
  })
  // Yes and No stand there already.
  useHint(isOpen && !front.invites ? SIGN_IT : undefined)

  const isNowhere =
      its.to !== undefined &&
      !threads.length &&
      !isLooking &&
      places.every(({ is }) => is === 'there' || is === 'partly'),
    otherwise = useEffectEvent(() => its.to?.otherwise())
  useEffect(() => {
    if (isNowhere) otherwise()
  }, [isNowhere])

  if ((isLooking || isNowhere) && !threads.length) return <Looking words={words} places={places} done={done} />
  const isNever = its.asks === 'never'
  return (
    <>
      {[...leaving, ...(front ? [front] : [])].map((thread) => (
        <Person
          key={keyOf(thread)}
          thread={thread}
          isFront={thread === front}
          answer={answers.of(thread)}
          put={putOf(keyOf(thread))}
          wasRead={() => thread.isNew && its.wasRead(thread)}
          stop={() => answers.stop(thread)}
          forget={() => answers.forget(thread)}
          began={() => answers.began(thread)}
          moves={{
            finish: moves.finish,
            next: queue.length > 1 ? moves.next : undefined,
            askAgain: isNever ? askAgain : undefined,
            picks: (said, of) => answers.picks(thread, said, of),
            offers: its.to?.offers,
            ...(left.includes(thread) ? { isOff: true } : thread.invites && { says: (is) => answers.says(thread, is) }),
            ...(otherTime && { asksFor: () => answers.asksFor(thread, otherTime) }),
          }}
          isHeld={leaving.length > 0 || finished.length > 0}
        />
      ))}
      {!front && !isLooking && (
        <Nobody its={its} places={places} isHeld={leaving.length > 0 || finished.length > 0} done={done} />
      )}
      <Rows
        queue={queue.slice(1)}
        of={answers.of}
        leaving={leaving}
        finished={finished.flatMap((one) => byKey.get(one.key) ?? [])}
        over={(thread) => setFinished((all) => all.filter((one) => one.key !== keyOf(thread)))}
        places={front || isLooking ? places : []}
        again={its.again}
        isAll={isAll}
        showAll={() => setIsAll(true)}
        bring={moves.bring}
        back={(thread) => moves.back(keyOf(thread))}
      />
    </>
  )
}
const NOT_GONE = 'It hasn’t gone yet. Sign “send”, or press the bin.'

/** For each of them, and only the first time it's among them. */
function useOnce(all: readonly Thread[], nameOf: (thread: Thread) => string, then: (thread: Thread) => void) {
  const had = useRef(new Set<string>())
  useEffect(() => {
    for (const thread of all) {
      const name = nameOf(thread)
      if (had.current.has(name)) continue
      had.current.add(name)
      then(thread)
    }
  }, [all, nameOf, then])
}
