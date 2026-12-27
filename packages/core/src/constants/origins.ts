export const SIGN_API = 'https://api.sign-speak.com'

/** Where our own server is, for the Mac app. */
export const SERVER = 'https://kakite.84.46.247.92.sslip.io'

export const APP_SCHEME = 'app'
export const APP_HOST = 'bundle'
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`

/** What the Mac app's screens call our server by. The app itself passes each request on. */
export const API_SCHEME = 'api'
export const API_ORIGIN = `${API_SCHEME}://server`

/** The newest Mac app, whatever its number: `/mac/Kakite.dmg` for Apple chips. Its updates come from the same place. */
export const MAC_DOWNLOADS = { arm64: 'Kakite.dmg', x64: 'Kakite-Intel.dmg' } as const
