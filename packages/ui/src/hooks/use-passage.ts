import { useState } from 'react'
import { type Film, LONGEST_PASSAGE_S, type Passage, cutPassage, lookAtFilm, movePassage } from '@app/core/signing/passage'

type Picking =
  | { step: 'choose' }
  | { step: 'opening' }
  | { step: 'broken' }
  | { step: 'pick' | 'cutting'; file: File; film: Film; passage: Passage; moved: keyof Passage }

/** A video they already have, from the moment they pick it until one passage of it is on its way. */
export function usePassage() {
  const [now, setNow] = useState<Picking>()
  const [job, setJob] = useState<AbortController>()

  const start = () => {
    job?.abort()
    const next = new AbortController()
    setJob(next)
    return next.signal
  }
  const open = async (file: File) => {
    const signal = start()
    setNow({ step: 'opening' })
    try {
      const film = await lookAtFilm(file)
      if (!signal.aborted) setNow({ step: 'pick', file, film, passage: { from: 0, to: Math.min(film.seconds, LONGEST_PASSAGE_S) }, moved: 'from' })
    } catch {
      if (!signal.aborted) setNow({ step: 'broken' })
    }
  }
  const move = (end: keyof Passage, at: number) =>
    setNow((last) => (last?.step === 'pick' ? { ...last, moved: end, passage: movePassage(last.passage, end, at, last.film.seconds) } : last))
  /** The passage as a film of its own. Nothing, if they changed their mind or it couldn't be cut. */
  const cut = async () => {
    if (now?.step !== 'pick') return undefined
    const signal = start()
    setNow({ ...now, step: 'cutting' })
    try {
      const clip = await cutPassage(now.file, now.passage, signal)
      if (signal.aborted) return undefined
      setNow(undefined)
      return clip
    } catch {
      if (!signal.aborted) setNow({ step: 'broken' })
      return undefined
    }
  }
  return {
    now,
    open: (file: File) => void open(file),
    move,
    cut,
    ask: () => setNow({ step: 'choose' }),
    close: () => {
      job?.abort()
      setNow(undefined)
    },
  }
}

export type PassagePicker = ReturnType<typeof usePassage>
