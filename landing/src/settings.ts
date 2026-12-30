// The one place that reads settings.
const get = (name: string) => process.env[name]?.trim() || undefined

export const settings = {
  port: Number(get('PORT') ?? 3492),
  /** Where people open the page. Links in the email start with it. */
  address: get('ADDRESS') ?? 'http://127.0.0.1:3492',
  get database() {
    const url = get('DATABASE_URL')
    if (!url) throw new Error('DATABASE_URL isn’t set')
    return url
  },
  /** Only where WELCOME=on, so a trial on our own computers never writes to anybody. Until then people are saved, and get their welcome once it's on. */
  resend: get('WELCOME') === 'on' ? get('RESEND_API_KEY') : undefined,
  from: get('EMAIL_FROM') ?? 'Kakite <hello@getkakite.xyz>',
  /** Resend's free plan stops at 100 emails a day, for everything on the account. Whoever is over it gets theirs the next day. */
  welcomesADay: Number(get('WELCOMES_A_DAY') ?? 80),
  release: get('APP_COMMIT') ?? 'here',
}
