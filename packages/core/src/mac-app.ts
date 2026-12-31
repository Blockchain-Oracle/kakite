// The Mac app as people get it. The same names are used by the script that makes it, the server that gives it out, and the app that keeps itself new.

/** The one that lies on the server for people to download now. */
export type MacApp = {
  version: string
  /** When it was made. */ at: string
  /** Of the download. */ bytes: number
  /** Of what the app fetches for itself: its size, and its fingerprint. */ zip: { bytes: number; sha256: string }
}

/** The page that finds out which computer this is, and gives the right one. */
export const GET_IT = '/get'
/** Always the newest: this address never changes. */
export const MAC_DOWNLOAD = '/mac/Kakite.dmg'
/** Where the app looks if there's a newer one. */
export const MAC_NEWS = '/mac/releases.json'
/** Says which version is given out. It's written last, so nobody is told about one that isn't whole yet. */
export const NEWEST = 'newest.json'
export const VERSION = /^\d+\.\d+\.\d+$/
/** `dmg` is what people download, and `zip` is what the app fetches for itself. */
export const fileOf = (version: string, kind: 'dmg' | 'zip') => `Kakite-${version}.${kind}`

/** The Mac it needs. Older ones can't show it a window they pick. */
export const OLDEST_MAC = { big: 14, small: 2 }

/** What's new, told once after it updated itself. A version with nothing to see in it has no line here. `to` is where it can be looked at. */
export const WHATS_NEW: Partial<Record<string, { says: string; to: string }>> = {
  '0.2.0': { says: 'I can see your screen now. Ask me about it', to: '/you/sees' },
}
