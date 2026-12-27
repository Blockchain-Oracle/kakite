import type { WayToRewrite } from '../../rewriting/contract'

/** Changing a text that's already there, with what it was still in sight. */
export const en = {
  open: 'Rewrite',
  title: 'Make it',
  ways: { shorter: 'Shorter', simpler: 'Simpler', friendlier: 'Friendlier', formal: 'Formal' } satisfies Record<WayToRewrite, string>,
  sign: 'Sign the change',
  hint: 'Sign what should change. For example: “Say Friday, not Thursday.”',
  working: 'Rewriting',
  signed: 'You signed',
  now: 'Now',
  before: 'Before',
  same: 'Nothing changed. Try another way.',
  lost: (facts: string) => `It no longer says ${facts}.`,
  added: (facts: string) => `It now says ${facts}. It didn’t before.`,
  use: 'Use this',
  back: 'Undo',
  leave: 'Leave it as it was',
  did: 'Rewritten.',
  trouble: {
    failed: 'That didn’t go through. Your text is still as you see it. Try again.',
    offline: 'You’re offline. Your text is still as you see it. Try again when you’re back.',
    tooLong: 'That’s too long to rewrite at once. Pick a part of it.',
    used: 'That’s all the writing for today. Your text is still as you see it.',
  },
}
