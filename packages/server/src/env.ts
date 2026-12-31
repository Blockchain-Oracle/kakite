// The one place that reads settings. Nothing here ever reaches a page or an app.
const get = (name: string) => process.env[name]?.trim() || undefined
const need = (name: string) => {
  const value = get(name)
  if (!value) throw new Error(`${name} isn’t set`)
  return value
}

export const env = {
  get database() {
    return need('DATABASE_URL')
  },
  /** Signs sessions. */
  get secret() {
    return need('AUTH_SECRET')
  },
  /** Signs the short passes that open the live line. */
  get liveSecret() {
    return need('LIVE_SECRET')
  },
  /** Locks the keys to apps that people added themselves. */
  get keySecret() {
    return need('KEY_SECRET')
  },
  get address() {
    return get('KAKITE_ADDRESS') ?? 'http://localhost:3400'
  },
  get liveAddress() {
    return get('LIVE_ADDRESS') ?? 'ws://localhost:3401'
  },
  get release() {
    return get('APP_COMMIT') ?? 'here'
  },
  /** The folder with the Mac app in it, for the live program. */
  get downloads() {
    return get('DOWNLOADS')
  },
  /** Where people's computers fetch it from. */
  get downloadsAddress() {
    return get('DOWNLOADS_ADDRESS') ?? `${this.liveAddress.replace(/^ws/, 'http')}/mac`
  },
  get google() {
    return pair('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET')
  },
  get apple() {
    return pair('APPLE_CLIENT_ID', 'APPLE_CLIENT_SECRET')
  },
  get resend() {
    return get('RESEND_API_KEY')
  },
  get from() {
    return get('EMAIL_FROM') ?? 'Kakite <hello@getkakite.xyz>'
  },
  /** Who runs Kakite: the only ones who see its page, and who hear when something breaks. */
  get runners() {
    return (get('RUNNERS') ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  },
  /** On our own computers everything signed is a test: counted apart, on its own key, and stopped first. */
  get testing() {
    return get('SIGNING_IS_A_TEST') === '1'
  },
  get signSpeak() {
    return need(this.testing ? 'SIGN_SPEAK_KEY_DEV' : 'SIGN_SPEAK_KEY_PUBLIC')
  },
  get openai() {
    return need('OPENAI_API_KEY')
  },
  /** Where the copies of the database lie, away from our server. `lock` only closes them: what opens them isn't here. */
  get outside() {
    const id = get('R2_ACCESS_KEY_ID'),
      secret = get('R2_SECRET_ACCESS_KEY'),
      account = get('CLOUDFLARE_ACCOUNT_ID'),
      lock = get('COPY_LOCK'),
      address = get('R2_ADDRESS') ?? (account && `https://${account}.r2.cloudflarestorage.com`)
    return id && secret && lock && address
      ? { id, secret, lock, address, box: get('R2_BOX') ?? 'kakite-copies' }
      : undefined
  },
  key: get,
}

function pair(id: string, secret: string) {
  const clientId = get(id),
    clientSecret = get(secret)
  return clientId && clientSecret ? { clientId, clientSecret } : undefined
}
