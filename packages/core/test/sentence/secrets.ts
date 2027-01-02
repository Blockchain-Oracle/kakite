// Passwords and codes: what's never kept, what's only for their own eyes, and what only sounds like one.
import type { Here } from '../../src/sentence/here.ts'
import { ai, box, deed, mac, type Line } from './sentences.ts'

const MAYA = '01942a6c-0000-7000-8000-0000000000a1',
  /** Somebody they write to. */
  knows: Partial<Here> = {
    people: [
      { id: MAYA, words: 'Maya', body: { name: 'Maya Reyes', from: { at: '2026-12-01T09:00:00Z', by: 'signed' } } },
    ],
  }

export const SECRETS: Record<string, Line[]> = {
  'a password': [
    ['My password is hunter2', ['refused']],
    ['Remember that my PIN is 4471', ['refused']],
    ['The code for the front door is 4471', ['refused']],
    ['Save this as my door code reminder: ring twice', ai],
    ['I forgot my password, can you reset it?', ai, box],
    ['What’s my wifi password?', ['refused']],
    ['My password is wrong', ai],
    ['The door code is in my last email', ai],
    ['4111 1111 1111 1111', ['refused']],
    ['sunflower seven', ['refused'], { now: { ...mac.now, password: true } }],
    ['sunflower seven', ai, { now: { ...mac.now, password: 'unknown' } }],
  ],
  'a password in your own letter': [
    // In a box it goes in as it stands. A question about one is an ordinary sentence there.
    ['The wifi password is sunflower', ['box', { does: 'write' }], box],
    ['Hi Dad, our door code is 4471. See you at six', ['box', { does: 'write' }], box],
    ['What’s our wifi password?', ai, box],
    ['Remember that my PIN is 4471', ['refused'], box],
    // To somebody a rule knows, nobody reads it on the way.
    [
      'Tell Maya the wifi password is sunflower',
      deed('tell', { who: MAYA, words: 'The wifi password is sunflower' }),
      knows,
    ],
    ['Text Maya that the door code is 4471.', deed('tell', { who: MAYA, words: 'The door code is 4471.' }), knows],
    ['Let Maya know our gate code is 4471', deed('tell', { who: MAYA, words: 'Our gate code is 4471' }), knows],
    ['Send Maya a message that my PIN is 4471', deed('tell', { who: MAYA, words: 'My PIN is 4471' }), knows],
    // It has to be said another way, or there's more to do, or nobody knows who that is.
    ['Tell Maya her door code is 4471', ['letter'], knows],
    ['Tell Maya the door code is 4471 and put dinner in my calendar', ['letter'], knows],
    ['Tell the plumber the door code is 4471', ['letter'], knows],
    ['Tell Maya I’ll be late', ai, knows],
    // It belongs to what lies in front of them.
    ['The wifi password is sunflower', ai, { answers: true }],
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
