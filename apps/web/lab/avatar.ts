// How long the signing avatar takes: from sending the text to its first moving picture.
import { getLivePass } from '@app/core/signing/api'
import { isReady, prepareLiveCall } from '@app/core/signing/live-call'

const GIVE_UP_MS = 25_000

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

export async function avatarTurn(sentences: string[]) {
  const player = document.createElement('video')
  player.muted = true
  player.playsInline = true
  const ready = Promise.withResolvers<void>()
  let started = Promise.withResolvers<void>()
  let done = Promise.withResolvers<void>()
  const problems: string[] = []
  const call = prepareLiveCall({
    pass: await getLivePass({ avatar: true }),
    avatar: true,
    onMessage: (message) => {
      if (isReady(message)) ready.resolve()
      if (message.type === 'slg.render.started') started.resolve()
      if (message.type === 'slg.render.done') done.resolve()
      if (message.type === 'error') problems.push(message.error.code)
    },
    onAvatar: (stream) => {
      player.srcObject = stream
      void player.play().catch(() => {})
    },
    onLost: () => ready.reject(new Error('lost')),
  })
  const turns = []
  try {
    await call.connect()
    await Promise.race([ready.promise, wait(GIVE_UP_MS)])
    for (const text of sentences) {
      started = Promise.withResolvers()
      done = Promise.withResolvers()
      const sent = performance.now()
      const since = () => Math.round(performance.now() - sent)
      call.sign(text)
      // One sentence after the other, so the times don't mix.
      // oxlint-disable-next-line no-await-in-loop
      const began = await Promise.race([started.promise.then(since), wait(GIVE_UP_MS).then(() => null)])
      // oxlint-disable-next-line no-await-in-loop
      const firstPicture = await new Promise<number>((resolve) => {
        player.requestVideoFrameCallback(() => resolve(since()))
      })
      // oxlint-disable-next-line no-await-in-loop
      const finished = await Promise.race([done.promise.then(since), wait(GIVE_UP_MS).then(() => null)])
      turns.push({ text, began, firstPicture, finished, size: `${player.videoWidth}x${player.videoHeight}` })
    }
  } finally {
    await call.hangUp()
  }
  return { turns, problems }
}
