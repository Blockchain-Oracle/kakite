// Their answers to what people wrote, one for each conversation. Each is a job of its own, so several can be on their way at once.
import { isGoing, isOver, isWaiting } from '@kakite/core/cards/card'
import { isOnlyEntered } from '@kakite/core/day/entered'
import { answersInvite, SAID_TO_IT, whichInvite } from '@kakite/core/day/invite-answers'
import { asFault } from '@kakite/core/faults'
import { keyOf, type InviteSays, type Thread } from '@kakite/core/inbox/thread'
import { isOpen, isWorking, type Job } from '@kakite/core/kept/job'
import { jobLine } from '@kakite/core/kept/job-line'
import type { MyCard } from '@kakite/core/kept/kept'
import { newNote } from '@kakite/core/kept/thing'
import { newStore } from '@kakite/core/store'
import { useEffect, useState } from 'react'
import { asDeleted, type Making } from '../data/making.ts'
import { begin as beginAnew, toJobs } from '../engine/jobs.ts'
import { revision } from '../engine/leaves.ts'
import type { Signed } from '../engine/signed.ts'
import { useShape } from '../frame/shape-context.ts'
import { useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { useSave, useThings, useToCards } from '../use/things.ts'

/** With `why` it couldn't be begun, and the words are still here. */
type Given = {
  /** This one, and not the one before it. */ run: object
  /** As it was when they answered. */ thread: Thread
  words: string
  job?: string
  why?: string
  again?: () => void
  /** A yes or a no to an invitation. Pressing it was enough, so its five seconds begin by themselves. */ says?: InviteSays
  /** It stands there for a moment, so that they see what they said. */ isFresh?: boolean
  /** Its five seconds have begun, or couldn't. */ hasBegun?: boolean
  /** They signed it, and it's read once more. */ isReread?: boolean
}
export type Answer = Omit<Given, 'run' | 'thread'> & {
  its: Job | undefined
  /** What it became. */ cards: MyCard[]
  /** It's being written. */ isBusy: boolean
  /** They said yes, and it's on its way. */ isGoing: boolean
  /** They have it. */ isOver: boolean
}
/** "Yes, I'll be there." is read in that. */
const SEEN_MS = 700

export function useAnswers(begun: ((job: string) => void) | undefined) {
  const engine = useEngine(),
    save = useSave(),
    { jobOf, cards } = useThings(),
    { inView } = useShape(),
    toCards = useToCards(),
    tell = useNote(),
    [kept] = useState(() => newStore<Readonly<Record<string, Given>>>({})),
    all = useStore(kept)
  const set = (thread: Thread, to?: Given) => {
      const { [keyOf(thread)]: _, ...rest } = kept.now()
      kept.set(to ? { ...rest, [keyOf(thread)]: to } : rest)
    },
    nowOf = (thread: Thread): Given | undefined => kept.now()[keyOf(thread)],
    /** Says if it's still the same answer. They may have taken it back meanwhile. */
    change = (thread: Thread, run: object, more: Partial<Given>) => {
      const now = nowOf(thread)
      if (now?.run !== run) return false
      set(thread, { ...now, ...more })
      return true
    }
  const of = (thread: Thread): Answer | undefined => {
    const given = all[keyOf(thread)],
      its = jobOf(given?.job ?? '')
    // They stopped it, so the letter is open again.
    if (!given || its?.stands === 'stopped') return undefined
    const made = its ? cards.filter(({ group }) => group === its.id) : []
    // That was only for their calendar, and it stands in the strip there. Nobody was answered yet.
    if (its && !made.length && isOnlyEntered(its)) return undefined
    /** She moved it meanwhile, or called it off. So nothing went out, and a yes to that hour means nothing any more. */
    const isVoid = thread.invites && its && !made.length && !isOpen(its),
      isBusy = !given.why && (!its || isWorking(its)),
      isWaitingOnly = made.some(isWaiting)
    return {
      ...given,
      ...(isVoid && { why: jobLine(its), ...(given.says && { words: '' }) }),
      its,
      cards: made,
      isBusy,
      isGoing:
        given.says && !given.hasBegun && !given.why
          ? !given.isFresh && (isBusy || isWaitingOnly)
          : made.some(isGoing) && !isWaitingOnly,
      isOver: made.length > 0 && made.every((card) => isOver(card) && !card.doubt),
    }
  }
  // They stand here, so they don't lie anywhere else too.
  const jobs = Object.values(all)
    .flatMap(({ job }) => job ?? [])
    .join(' ')
  useEffect(() => {
    const leaves = jobs.split(' ').flatMap((job) => (job ? [inView(job, true)] : []))
    return () => {
      for (const leave of leaves) leave()
    }
  }, [jobs, inView])

  const goes = async (
    thread: Thread,
    words: string,
    begin: () => Promise<string>,
    again: () => void,
    more: Pick<Given, 'says' | 'isFresh'> = {},
  ) => {
    const run = {}
    set(thread, { run, thread, words, ...more })
    try {
      const job = await begin()
      if (!change(thread, run, { job })) return void stopped(job)
      begun?.(job)
    } catch (error) {
      change(thread, run, { why: asFault(error).says, again, isFresh: false })
    }
  }
  /** Nothing of it goes out any more, and nothing of it lies there for a yes. Says if it was too late for that. */
  const stopped = async (job: string): Promise<boolean> => {
    const its = await toJobs(engine, { do: 'stop', id: job }).catch(() => engine.things.jobNow(job))
    let isLate = false
    for (const { card: id } of its?.steps ?? []) {
      const card = id === undefined ? undefined : engine.things.cardNow(id),
        [now = card] =
          card && isGoing(card) ? ((await toCards({ do: 'stop', cards: [revision(card)] }).catch(() => [])) ?? []) : []
      if (now && !isWaiting(now)) isLate = true
      else if (id !== undefined) await toCards({ do: 'drop', id }).catch(() => {})
    }
    return isLate
  }
  const answer = (thread: Thread, words: string, begin: Making['begin'], note = newNote(words)): void =>
    void goes(
      thread,
      words,
      async () => {
        // Kept first, like everything they sign. Without internet it's only on this device, and that's enough.
        await save(note).catch(() => {})
        const job = await begin(words, { note: note.id, letter: whichInvite(thread) })
        void save(asDeleted(note)).catch(() => {})
        return job
      },
      () => answer(thread, words, begin, note),
    )
  /** They never answered, so they're asked once more. */
  const askAgain = (thread: Thread, name: string): void =>
    void goes(
      thread,
      `Ask ${name} again.`,
      () => beginAnew(engine, `Ask ${name} again.`, { letter: { ...whichInvite(thread), again: true } }),
      () => askAgain(thread, name),
    )
  /** One press, and it's on its way to whoever asked them. */
  const says = (thread: Thread, is: InviteSays): void => {
    const words = SAID_TO_IT[is]
    void goes(
      thread,
      words,
      () => beginAnew(engine, words, { letter: whichInvite(thread, is) }),
      () => says(thread, is),
      { says: is, isFresh: true },
    )
    const run = nowOf(thread)!.run
    setTimeout(() => change(thread, run, { isFresh: false }), SEEN_MS)
  }
  return {
    of,
    /** Whoever they answered stays until that's through, also when they aren't in the list any more. */ left: (
      found: readonly Thread[],
    ): Thread[] =>
      Object.values(all).flatMap(({ thread }) =>
        found.some((one) => keyOf(one) === keyOf(thread)) || !of(thread) ? [] : [thread],
      ),
    answer,
    askAgain,
    says,
    /** Another time of theirs, in words that are ready already. */ asksFor: (thread: Thread, words: string) =>
      answer(thread, words, (its, more) => beginAnew(engine, its, more)),
    /** They signed a yes or a no, and nobody gets the wrong one of the two: it's read twice. */
    async saysSigned(thread: Thread, words: string, is: InviteSays, signed: Signed) {
      const run = {}
      set(thread, { run, thread, words, isReread: true })
      const again = await signed.makeSure().catch(() => '')
      if (nowOf(thread)?.run !== run) return
      if (answersInvite(again) === is) says(thread, is)
      else set(thread, { run, thread, words: '', why: `I’m not sure you said “${is}”.` })
    },
    /** Its five seconds run, or something stopped them before they began. */ began: (thread: Thread) =>
      change(thread, nowOf(thread)?.run ?? {}, { hasBegun: true }),
    /** A yes or a no they take back. Then the invitation is open again. */
    async back(thread: Thread) {
      const { run, job } = nowOf(thread) ?? {}
      // Not even begun: whoever begins it finds that out.
      const isLate = job !== undefined && (await stopped(job))
      if (isLate) tell({ words: 'Too late, it’s gone' })
      else if (nowOf(thread)?.run === run) set(thread)
    },
    stop(thread: Thread) {
      const { job, isReread } = nowOf(thread) ?? {}
      if (isReread) set(thread)
      else if (job) void toJobs(engine, { do: 'stop', id: job }).catch(() => {})
    },
    /** It lies in the bin, so the letter is open again. */ forget: (thread: Thread) => set(thread),
  }
}
