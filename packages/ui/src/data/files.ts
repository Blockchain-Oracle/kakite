// The files Kakite made for them, in their own hands: opened, saved, printed, or given to another app on this device.
import {
  addressOf,
  canPrint,
  fileNameOf,
  isPicture,
  typeOf,
  type MadeFile,
  type PartOfAFile,
  type ToFiles,
} from '@kakite/core/files'
import { asFault, Fault } from '@kakite/core/faults'
import { newJob } from '@kakite/core/jobs'
import { useQuery } from '@tanstack/react-query'
import { ask, take } from './ask.ts'
import { canGiveToApps, giveToApps, type Gave } from './give-out.ts'
import { lookAgain, putNews } from './things.ts'
import { device } from './this-device.ts'
import type { Engine } from '../engine/engine.ts'
import { useEngine } from '../use/provider.tsx'
import { useMe } from '../use/me.ts'

/** Picks one of several, throws one away, or brings it back. */
export function useToFiles() {
  const engine = useEngine(),
    person = useMe().data?.person?.id
  return async (asked: ToFiles) => {
    if (!person) throw new Fault('who-is-this')
    try {
      const { files } = await ask<{ files: MadeFile[] }>('/api/files', { method: 'POST', as: person, body: asked })
      putNews(engine, person, { files })
      return files
    } catch (error) {
      if (asFault(error).code === 'not-yours') await lookAgain(engine)
      throw asFault(error)
    }
  }
}

/** The last one that was fetched. A browser only opens some things right after a press, and by the second press it's here. */
let lately: { of: string; bytes: Promise<Blob> } | undefined
function bytesOf({ id }: MadeFile, part: PartOfAFile) {
  const of = addressOf(id, part)
  if (lately?.of !== of) {
    const mine = { of, bytes: take(of) }
    lately = mine
    mine.bytes.catch(() => {
      if (lately === mine) lately = undefined
    })
  }
  return lately.bytes
}
const inHand = async (file: MadeFile, part: PartOfAFile = 'whole') => ({
  id: file.id,
  name: file.name,
  kind: part === 'print' ? 'pdf' : file.kind,
  bytes: await (await bytesOf(file, part)).arrayBuffer(),
})

/** On a phone, printing is in the list where it's given to other apps. */
const isInHand = () => matchMedia('(hover: none) and (pointer: coarse)').matches
export const prints = (file: MadeFile) => canPrint(file) && !isInHand()

/* ---------- to another app ---------- */

const named = (file: MadeFile, part: PartOfAFile, bytes: Blob[] = []) => {
  const kind = part === 'print' ? 'pdf' : file.kind
  return new File(bytes, fileNameOf({ name: file.name, kind }), { type: typeOf(kind) })
}
/** An empty one of the same name is enough to ask. */
const mayGive = (file: MadeFile, part: PartOfAFile) => canGiveToApps(named(file, part))
/** What can be given to other apps here: the file itself, or else how it looks on paper. */
export const goesAs = (file: MadeFile): PartOfAFile | undefined =>
  device().files || mayGive(file, 'whole') ? 'whole' : file.prints && mayGive(file, 'print') ? 'print' : undefined

export async function giveFile(file: MadeFile): Promise<Gave> {
  const { files } = device(),
    as = goesAs(file)
  if (!as) throw new Fault('broke')
  if (files) {
    await files.share(await inHand(file))
    return 'perhaps'
  }
  return giveToApps(named(file, as, [await bytesOf(file, as)]))
}

/** Only where Kakite is an app of its own. In a browser it's saved, like every other file from there. */
export const opensHere = () => Boolean(device().files)
export const openFile = async (file: MadeFile) => device().files!.open(await inHand(file))

/* ---------- what they changed themselves ---------- */

/** Of the one on this computer. Looked at again whenever they come back to Kakite. */
export function useItsNow({ id }: MadeFile) {
  const { files } = device()
  return useQuery({
    queryKey: ['file-now', id],
    queryFn: () => files!.now(id),
    enabled: Boolean(files),
    networkMode: 'always',
    staleTime: 0,
    refetchOnWindowFocus: 'always',
  }).data
}
/** They say if what lies there under its name is still this one. */
export function useSayIfItsTheirs() {
  const engine = useEngine()
  return async (id: string, isIt: boolean) => {
    await device().files?.isTheirs(id, isIt)
    await engine.asks.invalidateQueries({ queryKey: ['file-now', id] })
  }
}
const TAKES_MS = 55_000
/** Something about this file is asked for. When they changed it in its own app, that's the one they mean: it comes here first, as a new version, and nothing they did gets lost. */
export async function asTheyHaveIt(engine: Engine, id: string, person: string): Promise<string> {
  const { files } = device(),
    theirs = await files?.theirs(id)
  if (!files || !theirs) return id
  const its = newJob(),
    all = new FormData()
  all.set('whole', new Blob([theirs.bytes]))
  if (theirs.picture) all.set('picture', new Blob([theirs.picture]))
  const { files: news } = await ask<{ files: MadeFile[] }>(`${addressOf(id)}?as=${its}`, {
    method: 'PUT',
    as: person,
    file: all,
    within: TAKES_MS,
  })
  putNews(engine, person, { files: news })
  // It can be there already, from the last time they asked.
  const now = news[0]?.id ?? its
  await files.became(id, now)
  return now
}

/* ---------- on paper ---------- */

const PAPER_STAYS_MS = 120_000
/** `opened`: they changed it, so its own app puts it on paper. */
export async function printFile(file: MadeFile): Promise<'printed' | 'opened'> {
  const part = file.prints ? 'print' : 'whole',
    { files } = device()
  if (files) return files.print(await inHand(file, part))
  const address = URL.createObjectURL(
    new Blob([await bytesOf(file, part)], { type: typeOf(part === 'print' ? 'pdf' : file.kind) }),
  )
  // The printer's own window looks at it for as long as it's open, and nobody says when that is.
  setTimeout(() => URL.revokeObjectURL(address), PAPER_STAYS_MS)
  if (!(await fromFrame(address, isPicture(file.kind)))) window.open(address, '_blank', 'noopener')
  return 'printed'
}
/** From a page nobody sees. Where the browser doesn't let us, it opens beside this one, and they print it there. */
async function fromFrame(address: string, isPic: boolean) {
  const frame = document.createElement('iframe')
  frame.className = 'paper'
  frame.ariaHidden = 'true'
  frame.tabIndex = -1
  const isThere = new Promise((there) => {
    frame.addEventListener('load', there, { once: true })
  })
  if (isPic)
    frame.srcdoc = `<style>@page{margin:10mm}body{margin:0}img{display:block;max-width:100%;max-height:100vh;margin:auto}</style><img src="${address}" alt="">`
  else frame.src = address
  document.body.append(frame)
  setTimeout(() => frame.remove(), PAPER_STAYS_MS)
  await isThere
  try {
    frame.contentWindow!.focus()
    frame.contentWindow!.print()
    return true
  } catch {
    frame.remove()
    return false
  }
}
