// Their answers to what people wrote, one for each conversation. Each is a job of its own, so several can be on their way at once.
import { isGoing, isOver, isWaiting } from '@kakite/core/cards/card'
import { isOnlyEntered } from '@kakite/core/day/entered'
import { asFault } from '@kakite/core/faults'
import { keyOf, type Thread } from '@kakite/core/inbox/thread'
import { isWorking, type Job } from '@kakite/core/kept/job'
import type { MyCard } from '@kakite/core/kept/kept'
import { newNote } from '@kakite/core/kept/thing'
import { useEffect, useState } from 'react'
import { asDeleted, type Making } from '../data/making.ts'
import { begin as beginAnew, toJobs } from '../engine/jobs.ts'
import { useShape } from '../frame/shape-context.ts'
import { useEngine } from '../use/provider.tsx'
import { useSave, useThings } from '../use/things.ts'

/** With `why` it couldn't be begun, and the words are still here. */
type Given = { words: string; job?: string; why?: string; again?: () => void }
export type Answer = Given & {
  its: Job | undefined
  /** What it became. */ cards: MyCard[]
  /** It's being written. */ isBusy: boolean
  /** They said yes, and it's on its way. */ isGoing: boolean
  /** They have it. */ isOver: boolean
}

export function useAnswers(begun: ((job: string) => void) | undefined) {
  const engine = useEngine(),
    save = useSave(),
    { jobOf, cards } = useThings(),
    { inView } = useShape(),
    [all, setAll] = useState<Readonly<Record<string, Given>>>({})
  const set = (thread: Thread, to?: Given) =>
    setAll((before) => {
      const { [keyOf(thread)]: _, ...rest } = before
      return to ? { ...rest, [keyOf(thread)]: to } : rest
    })
  const of = (thread: Thread): Answer | undefined => {
    const given = all[keyOf(thread)],
      its = jobOf(given?.job ?? '')
    // They stopped it, so the letter is open again.
    if (!given || its?.stands === 'stopped') return undefined
    const made = its ? cards.filter(({ group }) => group === its.id) : []
    // That was only for their calendar, and it stands in the strip there. Nobody was answered yet.
    if (its && !made.length && isOnlyEntered(its)) return undefined
    return {
      ...given,
      its,
      cards: made,
      isBusy: !given.why && (!its || isWorking(its)),
      isGoing: made.some(isGoing) && !made.some(isWaiting),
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

  const goes = async (thread: Thread, words: string, begin: () => Promise<string>, again: () => void) => {
    set(thread, { words })
    try {
      const job = await begin()
      begun?.(job)
      set(thread, { words, job })
    } catch (error) {
      set(thread, { words, why: asFault(error).says, again })
    }
  }
  const answer = (thread: Thread, words: string, begin: Making['begin'], note = newNote(words)): void =>
    void goes(
      thread,
      words,
      async () => {
        // Kept first, like everything they sign. Without internet it's only on this device, and that's enough.
        await save(note).catch(() => {})
        const job = await begin(words, { note: note.id, letter: { at: thread.at, thread: thread.id } })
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
      () => beginAnew(engine, `Ask ${name} again.`, { letter: { at: thread.at, thread: thread.id, again: true } }),
      () => askAgain(thread, name),
    )
  return {
    of,
    answer,
    askAgain,
    stop(thread: Thread) {
      const job = all[keyOf(thread)]?.job
      if (job) void toJobs(engine, { do: 'stop', id: job }).catch(() => {})
    },
    /** It lies in the bin, so the letter is open again. */ forget: (thread: Thread) => set(thread),
  }
}
