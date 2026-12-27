import { useEffect, useRef, useState } from 'react'
import { type GoesOn, think } from '@app/core/agent/api'
import type { Doing } from '@app/core/agent/contract'
import { findOut } from '@app/core/doing/api'
import type { Source } from '@app/core/doing/contract'
import type { Line } from '@app/core/memory/contract'
import type { AppShown } from '@app/core/mind/contract'
import { findLines } from '@app/core/memory/find'
import { memoryNow } from '@app/core/memory/store'
import type { Looked } from '@app/core/waiting/apps'

/** A question to what's kept, and how far its answer is. */
export type Asked = {
  question: string
  /** "asks": it could mean two things. "connect": the app that knows isn't connected. */
  step: 'waiting' | 'told' | 'unknown' | 'asks' | 'connect' | 'failed'
  text: string
  /** The lines it rests on. */
  from: readonly Line[]
  /** Nothing they kept says so, so they had it looked up. */
  web?: 'waiting' | 'done'
  sources: readonly Source[]
  /** The answer would be in an app of theirs that's off, or didn't answer. */
  missing?: Looked['missing'][number]
  /** While it waits, once that's more than thinking. */
  doing?: Doing
  /** The connected apps it was found in. */
  looked?: readonly AppShown[]
  asks?: { question: string; choices: readonly string[]; goesOn?: GoesOn }
  connects?: AppShown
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
  const ask = (question: string, picked?: { asked: string; answer: string; goesOn?: GoesOn }) => {
    const earlier = asked?.step === 'told' ? [{ asked: asked.question, answer: asked.text }] : undefined
    start({ question, step: 'waiting', text: '', from: [], sources: [] }, async (signal, show) => {
      for await (const next of think({ signed: question, level: 'tidy', must: 'know', earlier, told: picked && { asked: picked.asked, answer: picked.answer }, goesOn: picked?.goesOn, remembers: true, base, signal })) {
        if ('doing' in next) {
          show({ doing: next.doing })
          continue
        }
        const { thought, known, missing } = next
        if (thought.kind === 'tell') show({ step: 'told', text: thought.text, from: known.filter(({ id }) => thought.from?.includes(id)), looked: thought.looked })
        else if (thought.kind === 'ask') show({ step: 'asks', asks: { question: thought.question, choices: thought.choices, goesOn: thought.paused && { paused: thought.paused, known, missing } } })
        else if (thought.kind === 'connect') show({ step: 'connect', connects: thought.app })
        else if (thought.kind === 'unfinished') show({ step: 'failed' })
        else show({ step: 'unknown', missing: missing[0] })
      }
    })
  }
  const answer = (choice: string) => asked?.asks && ask(asked.question, { asked: asked.asks.question, answer: choice, goesOn: asked.asks.goesOn })
  const lookOnTheWeb = () =>
    asked &&
    start({ ...asked, step: 'waiting', web: 'waiting' }, async (signal, show) => {
      for await (const { text, sources } of findOut({ question: asked.question, base, signal })) show({ step: 'told', text, sources, web: sources ? 'done' : 'waiting' })
    })
  const close = () => {
    work.current?.abort()
    setAsked(undefined)
  }
  return { asked, ask: (question: string) => ask(question), answer, lookOnTheWeb, close }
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
