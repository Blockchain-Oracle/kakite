// The browser gives an app its own sign-in. See core/hand-over.ts for why nobody can use somebody else's link.
import { createHash } from 'node:crypto'
import type { BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthEndpoint, sessionMiddleware } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import { generateRandomString } from 'better-auth/crypto'
import { z } from 'zod'
import type { FaultCode } from '@kakite/core/faults'
import { LOOKS_LIKE_A_LOCK, PASS_LASTS_MIN } from '@kakite/core/device/hand-over'

export const MAKE_PASS = '/app/pass'
/** The library moves a guest's things along for every address that begins with "/sign-in". */
export const USE_PASS = '/sign-in/app'

const LETTERS = 40
const lockOf = (secret: string) => createHash('sha256').update(secret).digest('base64url')
/** Only this is kept, so reading our database lets nobody in. */
const kept = (pass: string) => `app-pass:${lockOf(pass)}`
const no = (status: 'BAD_REQUEST' | 'FORBIDDEN' | 'CONFLICT', code: FaultCode) =>
  new APIError(status, { code, message: code })

export const handOver = () =>
  ({
    id: 'hand-over',
    endpoints: {
      /** In the browser: whoever is signed in there pressed "Open Kakite". */
      makeAppPass: createAuthEndpoint(
        MAKE_PASS,
        {
          method: 'POST',
          use: [sessionMiddleware],
          body: z.object({ lock: z.string().regex(LOOKS_LIKE_A_LOCK), person: z.string().max(200) }),
        },
        async (asked) => {
          const { user, session } = asked.context.session
          if ('isAnonymous' in user && user.isAnonymous) throw no('FORBIDDEN', 'sign-in-first')
          // They pressed it under a name. In another tab somebody else may have signed in since.
          if (user.id !== asked.body.person) throw no('CONFLICT', 'somebody-else')
          const pass = generateRandomString(LETTERS)
          await asked.context.internalAdapter.createVerificationValue({
            identifier: kept(pass),
            value: JSON.stringify({ from: session.token, lock: asked.body.lock }),
            expiresAt: new Date(Date.now() + PASS_LASTS_MIN * 60_000),
          })
          return asked.json({ pass })
        },
      ),
      /** In the app. It gets a sign-in of its own, so leaving the browser doesn't end it. */
      useAppPass: createAuthEndpoint(
        USE_PASS,
        { method: 'POST', body: z.object({ pass: z.string().max(200), secret: z.string().max(200) }) },
        async (asked) => {
          const { pass, secret } = asked.body,
            { internalAdapter } = asked.context
          // Used up even when the secret is wrong: one pass, one try.
          const found = await internalAdapter.consumeVerificationValue(kept(pass))
          const { from, lock } = found ? (JSON.parse(found.value) as { from: string; lock: string }) : {}
          // That browser may have been signed out in the meantime. Then what it gave away doesn't count either.
          const there = from && lock === lockOf(secret) ? await internalAdapter.findSession(from) : null
          if (!there || there.session.expiresAt < new Date()) throw no('BAD_REQUEST', 'pass-too-old')
          const { user } = there
          await setSessionCookie(asked, { session: await internalAdapter.createSession(user.id), user })
          return asked.json({ signedIn: true })
        },
      ),
    },
  }) satisfies BetterAuthPlugin
