import { session, systemPreferences } from 'electron'
import { isOurs } from './origin'

const REFUSED = new Set(['denied', 'restricted'])
type Asked = 'camera' | 'microphone'

/** macOS asks the person, the first time only. Asked again after a yes, it can answer no. */
async function mayUse(what: Asked) {
  const status = systemPreferences.getMediaAccessStatus(what)
  return status === 'not-determined' ? systemPreferences.askForMediaAccess(what) : !REFUSED.has(status)
}
export const mayFilm = () => mayUse('camera')

const KIND = { video: 'camera', audio: 'microphone' } as const

// Electron allows everything by default. We allow the camera, the microphone and the Mac's own sound, for our own screens only.
export function lockPermissions() {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, decide, details) => {
    const page = 'requestingUrl' in details ? details.requestingUrl : ''
    if (!isOurs(page)) return decide(false)
    // Which sound it gets is decided below.
    if (permission === 'display-capture') return decide(true)
    // Never both at once: nothing of ours films somebody and listens to them.
    const [kind, ...more] = permission === 'media' && 'mediaTypes' in details ? (details.mediaTypes ?? []) : []
    if (!kind || more.length > 0) return decide(false)
    void mayUse(KIND[kind]).then(decide, () => decide(false))
  })
  session.defaultSession.setPermissionCheckHandler((_contents, permission, origin, details) => {
    if (permission !== 'media' || !isOurs(origin)) return false
    // Some checks for the camera don't say which kind they are. The microphone always does.
    return !REFUSED.has(systemPreferences.getMediaAccessStatus(details.mediaType === 'audio' ? 'microphone' : 'camera'))
  })
  // Sound can't be had without a picture, so the page gets a picture of itself. The screen is never seen, and macOS never has to ask for it.
  session.defaultSession.setDisplayMediaRequestHandler(({ frame, securityOrigin, audioRequested }, give) => {
    const isAllowed = frame !== null && audioRequested && isOurs(securityOrigin)
    give(isAllowed ? { video: frame, audio: 'loopback' } : null)
  })
}
