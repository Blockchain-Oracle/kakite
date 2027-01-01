// Our sign-in with a browser that keeps its cookie, and the codes it would have sent, for every test about who somebody is.
import assert from 'node:assert/strict'
import { openAuth, whoIs } from '../src/people.ts'

export const HOME = 'http://localhost:3400'
export const sent = new Map<string, string>()
export const inDays = (days: number) => new Date(Date.now() + days * 24 * 3_600_000)
export const NO_SUCH_ADDRESS = 'nobody@example.com'
export const auth = openAuth({
  sendCode: async (to, code) => {
    if (to === NO_SUCH_ADDRESS) throw new Error('no such address')
    sent.set(to, code)
  },
})

/** A browser: it keeps its cookie, and asks the way a page would. */
export function browser() {
  const cookies = new Map<string, string>()
  const headers = () =>
    new Headers({
      origin: HOME,
      'content-type': 'application/json',
      cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    })
  return {
    who: () => whoIs(auth, headers()),
    async ask(path: string, body: object = {}) {
      const answer = await auth.handler(
        new Request(`${HOME}/api/auth${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }),
      )
      for (const cookie of answer.headers.getSetCookie()) {
        const [name, value] = cookie.split(';')[0]!.split(/=(.*)/s)
        if (value) cookies.set(name!, value)
        else cookies.delete(name!)
      }
      return answer.status
    },
    async signIn(email: string) {
      assert.equal(await this.ask('/email-otp/send-verification-otp', { email, type: 'sign-in' }), 200)
      return this.ask('/sign-in/email-otp', { email, otp: sent.get(email) })
    },
  }
}
