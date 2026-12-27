// Two turns on one call, with the camera off in between: is the second press really faster?
import { DEADLINE_MS } from '@app/core/constants/signing'
import { getLivePass } from '@app/core/signing/api'
import { isReady, prepareLiveCall } from '@app/core/signing/live-call'
import { type Source, framesFlowing, within } from './turn'

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

const since = (from: number, to = performance.now()) => Math.round(to - from)

type Turn = { framesAt: number; startedAt: number; draftAt?: number; finalAfterStop: number; text: string; confidence: number | null }

export async function twoTurns(openSource: () => Promise<Source>, quietMs: number) {
  const ready = Promise.withResolvers<void>()
  let started = Promise.withResolvers<void>()
  let final = Promise.withResolvers<{ text: string; confidence: number | null }>()
  let firstDraft: number | undefined
  let creditSeconds = 0
  const problems: string[] = []
  const call = prepareLiveCall({
    pass: await getLivePass({ avatar: false }),
    onMessage: (message) => {
      if (isReady(message)) ready.resolve()
      if (message.type === 'slr.started') started.resolve()
      if (message.type === 'slr.transcript.delta') firstDraft ??= performance.now()
      if (message.type === 'slr.transcript.done') final.resolve({ text: message.text, confidence: message.confidence ?? null })
      if (message.type === 'usage.update') creditSeconds += message.usage.input_seconds
      if (message.type === 'error') problems.push(message.error.code)
      if (message.type === 'session.ended') problems.push(`ended: ${message.reason}`)
    },
    onLost: () => problems.push('lost'),
  })

  const turn = async (): Promise<Turn> => {
    const source = await openSource()
    started = Promise.withResolvers()
    final = Promise.withResolvers()
    firstDraft = undefined
    const pressed = performance.now()
    await call.show(source.camera)
    await framesFlowing(call)
    const framesAt = since(pressed)
    call.start()
    await within(started.promise, 10_000)
    const startedAt = since(pressed)
    const signing = performance.now()
    await source.begin()
    await source.ended
    const stopped = performance.now()
    call.stop()
    const words = await within(final.promise, DEADLINE_MS.finalWords * 4)
    const finalAfterStop = since(stopped)
    await call.show(null)
    source.close()
    return { framesAt, startedAt, draftAt: firstDraft && since(signing, firstDraft), finalAfterStop, ...words }
  }

  try {
    await call.connect()
    await within(ready.promise, 20_000)
    const first = await turn()
    await pause(quietMs)
    const second = await turn()
    await pause(700) // The bill arrives just after the words.
    return { first, second, creditSeconds, problems }
  } finally {
    await call.hangUp()
  }
}
