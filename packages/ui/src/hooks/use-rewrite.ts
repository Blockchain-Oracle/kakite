import { useEffect, useRef, useState } from 'react'
import { MOST_TO_REWRITE } from '@app/core/constants/writing'
import { rewrite } from '@app/core/rewriting/api'
import type { HowToRewrite } from '@app/core/rewriting/contract'
import { type Failure, SigningError } from '@app/core/signing/contract'

/** The text after one change, and how it came about. */
type Step = { text: string; how?: HowToRewrite; signed?: string }

export type RewriteView = {
  /** As it was when they began. */
  from: string
  /** As it reads now. */
  text: string
  /** What they signed last, so one that was read wrong is noticed. */
  signed?: string
  /** All they signed so far. A day or a number in there is one they asked for. */
  asked: string
  isChanged: boolean
  /** What made it what it is now. */
  how?: HowToRewrite
  working?: HowToRewrite
  /** It came back just as it was. */
  isSame: boolean
  trouble?: Failure
}

/** One text being changed, a step at a time. Each change works on what they see, and the first text is never lost. */
export function useRewrite(base?: string) {
  const [steps, setSteps] = useState<Step[]>([])
  const [working, setWorking] = useState<HowToRewrite>()
  const [isSame, setIsSame] = useState(false)
  const [trouble, setTrouble] = useState<Failure>()
  const work = useRef<AbortController>(undefined)
  const [first, last] = [steps[0], steps.at(-1)]

  const start = (next: Step[]) => {
    work.current?.abort()
    setSteps(next)
    setWorking(undefined)
    setIsSame(false)
    setTrouble(undefined)
  }
  /** Until the first change the text can still sound another way, so what it says now comes along. */
  const change = async (how: HowToRewrite, live?: string) => {
    const now: Step[] = live && steps.length === 1 ? [{ text: live.trim() }] : steps
    const latest = now.at(-1)
    if (!latest) return
    work.current?.abort()
    setIsSame(false)
    if (latest.text.length > MOST_TO_REWRITE) return setTrouble('too-long')
    const { signal } = (work.current = new AbortController())
    setTrouble(undefined)
    setWorking(how)
    const signed = typeof how === 'string' ? undefined : how.signed
    try {
      const text = await rewrite({ text: latest.text, how, base, signal })
      if (signal.aborted) return
      if (text.trim() === latest.text.trim()) setIsSame(true)
      else setSteps([...now, { text, how, signed }])
    } catch (error) {
      if (!signal.aborted) setTrouble(error instanceof SigningError ? error.failure : 'unknown')
    }
    if (!signal.aborted) setWorking(undefined)
  }
  useEffect(() => () => work.current?.abort(), [])

  const view: RewriteView | undefined = first && last && { from: first.text, text: last.text, signed: last.signed, asked: steps.flatMap(({ signed }) => signed ?? []).join(' '), isChanged: steps.length > 1, how: last.how, working, isSame, trouble }
  return {
    view,
    act: {
      open: (text: string) => start([{ text: text.trim() }]),
      change: (how: HowToRewrite, live?: string) => void change(how, live),
      back: () => start(steps.length > 1 ? steps.slice(0, -1) : steps),
      close: () => start([]),
    },
  }
}
