// A message to somebody in an app that isn't connected, written on the screen in front of them (rule 22).
// For an email there's a page with who gets it and its subject filled in. Only the words are missing, so a rule does it. Whose chat it is has to be looked up there, step by step, like anything else in another app.
import { bodyOf, isFor, pageToWrite } from '@kakite/core/apps/write-at'
import { Cannot } from '@kakite/core/deeds/deed'
import type { DidHere, With } from '@kakite/core/deeds/index'
import type { Presses } from '@kakite/core/deeds/pressing'
import { canSend, sendOf } from '@kakite/core/deeds/send-box'
import { device } from './device.ts'
import { Shut, STOPPED, workInApp, type Asks } from './pressing.ts'

type Message = With<'write_there'>

export async function writeThere(presses: Presses, message: Message, asks: Asks): Promise<DidHere> {
  const { key, app, to, address, about, words } = message,
    known =
      (await device()
        .knows?.now()
        .catch(() => [])) ?? [],
    at = pageToWrite({ app: key, address, about }, known)
  try {
    if (at?.isLetter) {
      if (at.isOut) throw new Shut(`Nobody is signed in at ${app}.`)
      return await writeLetter(presses, at.page, message, asks.isStopped)
    }
    return await workInApp(
      presses,
      {
        app,
        ...(at && !at.isOut && { page: at.page }),
        goal: `${to}’s chat, with the message in its box`,
        find: [to],
        writes: [{ what: 'the message', words }],
        others: true,
      },
      asks,
    )
  } catch (error) {
    if (error instanceof Shut) return { said: error.message, isShut: true }
    throw error
  }
}

const COMES_WITHIN_MS = 20_000,
  LOOKS_AGAIN_MS = 300,
  /** The box is there, and who it's for still isn't. Then the card says that they have to look. */ NAMES_COME_MS = 3_000,
  LONGEST_BUTTON = 200
const wait = (ms: number) =>
  new Promise((next) => {
    setTimeout(next, ms)
  })

async function writeLetter(
  presses: Presses,
  page: string,
  { app, address = '', words }: Message,
  isStopped: () => boolean,
): Promise<DidHere> {
  const began = await presses.begin({ page })
  if ('cannot' in began) throw new Shut(began.cannot)
  const { run } = began
  const look = async () => {
    const seen = await presses.look(run, false)
    if (isStopped()) throw new Cannot(STOPPED)
    if ('cannot' in seen) throw new Cannot(seen.cannot)
    return seen
  }
  /** It takes a while until such a page stands there. */
  const itsBox = async () => {
    const until = Date.now() + COMES_WITHIN_MS
    let since: number | undefined
    while (Date.now() < until) {
      const { isOut, sees } = await look()
      if (isOut) throw new Shut(`Nobody is signed in at ${app}.`)
      const piece = bodyOf(sees.pieces)
      if (piece !== undefined) {
        since ??= Date.now()
        const isSeen = isFor(sees.pieces, address)
        if (isSeen || Date.now() - since > NAMES_COME_MS)
          return { piece, isSeen, had: Boolean(sees.pieces[piece]!.now?.trim()) }
      }
      await wait(LOOKS_AGAIN_MS)
    }
    throw new Shut(`${app} didn’t show a new email.`)
  }
  try {
    const { piece, isSeen, had } = await itsBox(),
      did = await presses.act(run, { does: 'write', piece, words, isFind: false, isFirst: true })
    if (did.is !== 'did') throw new Shut(did.is === 'stop' ? did.why : 'The words didn’t go into the email.')
    const { sees } = await look(),
      its = sendOf(sees.pieces, sees.title, words),
      button = its && (await presses.whole(run, { piece: its.button })),
      held =
        button &&
        canSend(button.name) &&
        (await presses.hold(run, { piece: its.button, name: button.name, isKey: false, text: its.words }))
    if (!held) throw new Cannot(`The email is written in ${app}. I can’t find “Send” there, so that press is theirs.`)
    return {
      said: `One press is left in ${app}, and it waits for their yes.`,
      holds: {
        id: held.id,
        app,
        to: address,
        words,
        button: button.name.slice(0, LONGEST_BUTTON),
        ...(isSeen && !held.hasMore
          ? { isSeen: true }
          : { more: [{ name: 'To', is: 'I can’t read who this is for. Look there first.' }] }),
        ...(had && { isFixed: true }),
      },
    }
  } finally {
    await presses.end(run, false)
  }
}
