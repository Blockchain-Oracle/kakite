// Signing in to an app through the browser, where Google and Apple work and where somebody may be signed in already.
// The app makes a secret and sends only its lock along. What comes back opens with that secret, so a link somebody else made does nothing.

/** The page in the browser that asks "Open Kakite as you?". */
export const OPEN_APP = '/open'
/** The app is opened with this address, and the pass and its lock at the end. */
export const COMES_BACK = 'kakite://in'
export const PASS = 'pass',
  LOCK = 'lock'
/** Long enough to sign in with a code by email on the way. */
export const SECRET_LASTS_MIN = 15
export const PASS_LASTS_MIN = 2
/** Both are SHA-256, written in base64 for addresses. */
export const LOOKS_LIKE_A_LOCK = /^[\w-]{43}$/

export type Pass = { pass: string; secret: string }
