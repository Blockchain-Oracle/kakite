import { useEffect, useRef, useState } from 'react'
import { findOut } from '@app/core/doing/api'
import type { Source } from '@app/core/doing/contract'
import type { Line } from '@app/core/memory/contract'
import { think } from '@app/core/mind/api'
import { findLines } from '@app/core/memory/find'
import { memoryNow } from '@app/core/memory/store'
import type { Looked } from '@app/core/waiting/apps'

/** A question to what's kept, and how far its answer is. */
export type Asked = {
  question: string
  step: 'waiting' | 'told' | 'unknown' | 'failed'
  text: string
  /** The lines it rests on. */
  from: readonly Line[]
  /** Nothing they kept says so, so they had it looked up. */
  web?: 'waiting' | 'done'
  sources: readonly Source[]
  /** The answer would be in an app of theirs that's off, or didn't answer. */
  missing?: Looked['missing'][number]
}

export function useAsk(base?: string) {
  const [asked, setAsked] = useState<Asked>()
  const work = useRef<AbortController>(undefined)
  useEffect(() => () => work.current?.abort(), [])

  const start = (first: Asked, go: (signal: AbortSignal, show: (part: Partial<Asked>) => void) => Promise<void>) => {
    work.current?.abort()
    const { signal } = (work.current = new AbortController())
    setAsked(first)
    const show = (part: Partial<Asked>) => signal.aborted || setAsked((now) => now && { ...now, ...part })
    void go(signal, show).catch(() => show({ step: 'failed', web: undefined }))
  }
  const ask = (question: string) => {
    const earlier = asked?.step === 'told' ? [{ asked: asked.question, answer: asked.text }] : undefined
    start({ question, step: 'waiting', text: '', from: [], sources: [] }, async (signal, show) => {
      for await (const { thought, known, missing } of think({ signed: question, level: 'tidy', must: 'know', earlier, remembers: true, base, signal })) {
        if (thought.kind === 'tell') show({ step: 'told', text: thought.text, from: known.filter(({ id }) => thought.from?.includes(id)) })
        else show({ step: 'unknown', missing: missing?.[0] })
      }
    })
  }
  const lookOnTheWeb = () =>
    asked &&
    start({ ...asked, step: 'waiting', web: 'waiting' }, async (signal, show) => {
      for await (const { text, sources } of findOut({ question: asked.question, base, signal })) show({ step: 'told', text, sources, web: sources ? 'done' : 'waiting' })
    })
  const close = () => {
    work.current?.abort()
    setAsked(undefined)
  }
  return { asked, ask, lookOnTheWeb, close }
}

/** What has these words in it, spelling forgiven. Unset while nothing is being looked for. */
export function useFound(words: string) {
  const [found, setFound] = useState<{ words: string; lines: readonly Line[] }>()
  useEffect(() => {
    if (!words) return
    let isHere = true
    memoryNow().then(
      (memory) => isHere && setFound({ words, lines: findLines(memory, words, Date.now()) }),
      () => {},
    )
    return () => void (isHere = false)
  }, [words])
  return words ? (found?.lines ?? []) : undefined
}
