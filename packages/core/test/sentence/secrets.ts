// Passwords and codes: what's never kept, what's only for their own eyes, and what only sounds like one.
import { ai, box, deed, mac, type Line } from './sentences.ts'

export const SECRETS: Record<string, Line[]> = {
  'a password': [
    ['My password is hunter2', ['refused']],
    ['Remember that my PIN is 4471', ['refused']],
    ['The code for the front door is 4471', ['refused']],
    ['Save this as my door code reminder: ring twice', ai],
    ['I forgot my password, can you reset it?', ai, box],
    ['sunflower seven', ['refused'], { now: { ...mac.now, password: true } }],
    ['sunflower seven', ai, { now: { ...mac.now, password: 'unknown' } }],
  ],
  'a code to sign in': [
    ['What’s my sign-in code?', deed('code', { in: 'mail' })],
    ['What’s the code Google sent me?', deed('code', { in: 'mail' })],
    ['Show me the verification code from Google.', deed('code', { in: 'mail', from: 'Google' })],
    ['Copy the 6-digit code from my Gmail.', deed('code', { in: 'gmail' })],
    ['Has my verification code come yet?', deed('code', { in: 'mail' })],
    ['What’s the code they texted me?', deed('code', { in: 'texts' })],
    ['My login code is 4471', ['refused']],
    ['What’s the code for the front door?', ai],
    ['Show me the code', ai],
    ['Show me the code Sam sent me', ai],
    ['What’s the confirmation code of my hotel?', ai],
    ['What’s the discount code in my email?', ai],
    ['Did I get a code in my email?', ai, box],
  ],
}
