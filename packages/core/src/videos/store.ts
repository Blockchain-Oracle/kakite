// The videos someone is working on, on their own device and nowhere else.
import { answerOf } from '../kept/store'
import type { Failure } from '../signing/contract'
import type { Film } from '../signing/passage'
import type { Line } from './lines'
import type { Stretch } from './parts'

export type Part = Stretch & {
  /** Its name with our server. The same part asked for twice is read once and counted once. */
  id: string
  state: 'waiting' | 'reading' | 'read' | 'failed'
  /** It was sent, so there may be an answer waiting even if this page was closed since. */
  wasSent?: boolean
  /** The second reader has been over it too. */
  isChecked?: boolean
  why?: Failure
}

export type Video = {
  id: string
  name: string
  at: number
  film: Film
  /** The part of it they want read. */
  range: Stretch
  /** How high the hands were, look by look, from the start of the film. */
  hands: number[]
  /** Up to which look it has been cut into parts. */
  cutTo: number
  isLooked: boolean
  parts: Part[]
  lines: Line[]
  /** Nothing is read before this. */
  isStarted: boolean
  still?: Blob
}

const NAME = 'videos'
const VIDEOS = 'videos'
const FILMS = 'films'

let opened: Promise<IDBDatabase> | undefined
const forget = () => void (opened = undefined)
async function openIt() {
  const request = indexedDB.open(NAME, 1)
  request.addEventListener('upgradeneeded', () => {
    request.result.createObjectStore(VIDEOS, { keyPath: 'id' }).createIndex('at', 'at')
    request.result.createObjectStore(FILMS)
  })
  const database = await answerOf(request)
  database.addEventListener('versionchange', () => {
    database.close()
    forget()
  })
  database.addEventListener('close', forget)
  return database
}
const open = () =>
  (opened ??= openIt().catch((error: unknown) => {
    opened = undefined
    throw error
  }))

const listeners = new Set<() => void>()
export const onVideosChange = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const changed = () => {
  for (const listener of listeners) listener()
}

const change = async (work: (videos: IDBObjectStore, films: IDBObjectStore) => void) => {
  const all = (await open()).transaction([VIDEOS, FILMS], 'readwrite')
  const { promise, resolve, reject } = Promise.withResolvers<void>()
  all.addEventListener('complete', () => resolve())
  // A full disk ends the whole of it, so there's never a video without its film.
  all.addEventListener('abort', () => reject(all.error))
  work(all.objectStore(VIDEOS), all.objectStore(FILMS))
  await promise
  changed()
}

export const keepVideo = (video: Video, film: Blob) =>
  change((videos, films) => {
    films.put(film, video.id)
    videos.put(video)
  })
/** Only one that is still there. Deleted in the meantime stays deleted. */
export const updateVideo = (video: Video) =>
  change((videos) => {
    const there = videos.getKey(video.id)
    there.addEventListener('success', () => there.result !== undefined && videos.put(video))
  })
export const removeVideo = (id: string) =>
  change((videos, films) => {
    videos.delete(id)
    films.delete(id)
  })
export const removeAllVideos = () =>
  change((videos, films) => {
    videos.clear()
    films.clear()
  })

/** Newest first. */
export const keptVideos = async (): Promise<Video[]> => (await answerOf((await open()).transaction(VIDEOS).objectStore(VIDEOS).index('at').getAll())).toReversed()

export async function keptVideo(id: string): Promise<{ video: Video; film: Blob } | undefined> {
  const both = (await open()).transaction([VIDEOS, FILMS])
  const [video, film] = await Promise.all([answerOf<Video | undefined>(both.objectStore(VIDEOS).get(id)), answerOf<Blob | undefined>(both.objectStore(FILMS).get(id))])
  return video && film && { video, film }
}
