// What someone shares to the app from their phone. The page's own worker (apps/web/public/sw.js) puts it in here
// on the way in, under these same names, so it never leaves the phone.
import { type SharedText, wordsIn } from './words'

const BOX = 'shared'
const ABOUT = '/shared/about'
const FILE = '/shared/file'

type About = SharedText & { name?: string; many?: number }
export type Shared = { file?: File; words: string; isOnlyLink: boolean; /** They shared several files and this is the first. */ isFirst: boolean }

/** Takes it out of there. The second time there's nothing left. */
export async function takeShared(): Promise<Shared | undefined> {
  try {
    const [about, held] = await Promise.all([ABOUT, FILE].map((name) => caches.match(name, { cacheName: BOX })))
    if (!about) return undefined
    const { name = '', many = 0, ...text } = (await about.json()) as About
    const film = await held?.blob()
    await caches.delete(BOX)
    return { ...wordsIn(text), ...(film && { file: new File([film], name, { type: film.type }) }), isFirst: many > 1 }
  } catch {
    // Storage is switched off, or was cleared in between.
    return undefined
  }
}
