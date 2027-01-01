// What they say to an invitation: yes, no, maybe or another time. A rule reads it, and only when that's all they said.
import type { InviteSays, Thread, WhichLetter } from '../inbox/thread.ts'
import { bareName } from '../kept/thing.ts'

export const SAID_TO_IT: Record<InviteSays, string> = {
  yes: 'Yes, I’ll be there.',
  no: 'No, I can’t make it.',
  maybe: 'Maybe.',
}
const onlyOf = (means: readonly string[], around: readonly string[]) => {
  const its = new RegExp(`^(?:(?:${[...means, ...around].join('|')})(?: |$))+$`),
    one = new RegExp(`(?:^| )(?:${means.join('|')})(?: |$)`)
  return (said: string) => its.test(said) && one.test(said)
}
const FRIENDLY = ['please', 'thanks', 'thank you', 'great', 'perfect', 'lovely', 'nice'],
  COME = '(?:come|join(?: you)?|be there|make it|be coming)(?: then)?',
  IT = '(?: (?:it|that|this|them|the invitation|the invite))?',
  MEANS: readonly [InviteSays | 'other', (said: string) => boolean][] = [
    [
      'yes',
      onlyOf(
        [
          '(?:yes|yeah|yep|yup|sure|ok|okay|of course|absolutely|definitely|gladly|with pleasure)',
          `(?:ill|i will|i can) ${COME}`,
          '(?:im|i am) (?:coming|in|free(?: then)?)',
          '(?:id|i would) love to(?: come| join(?: you)?)?',
          `(?:i )?accept${IT}`,
          'count me in|say yes|that works(?: for me)?|works for me|see you (?:there|then)',
        ],
        FRIENDLY,
      ),
    ],
    [
      'no',
      onlyOf(
        [
          'no|nope|not this time|say no',
          `(?:i )?(?:cant|cannot|can not|wont|will not|wont be able to)(?: ${COME})?`,
          '(?:im|i am) (?:not (?:coming|free|available)|busy)(?: then)?',
          `(?:i )?decline${IT}`,
        ],
        [...FRIENDLY, '(?:im |i am )?(?:so )?sorry', 'unfortunately', 'but'],
      ),
    ],
    [
      'maybe',
      onlyOf(
        [
          'maybe|perhaps|possibly|say maybe|ill see|i will see',
          '(?:im|i am) not sure(?: yet)?|i dont know(?: yet)?',
          'i might(?: come| be there)?',
        ],
        FRIENDLY,
      ),
    ],
    [
      'other',
      onlyOf(
        [
          '(?:(?:can|could) we (?:do (?:it|that) |meet |find )?(?:at |on )?|(?:ask for|suggest) )?(?:another|a different|some other) (?:time|day)',
        ],
        [...FRIENDLY, '(?:im )?sorry', 'no', 'but'],
      ),
    ],
  ]
/** Nobody says only yes in more letters than that. */
const MOST = 90
/** Only when that's all they say. Anything more is for whoever asked them, in their own words. */
export const answersInvite = (said: string): InviteSays | 'other' | undefined => {
  const bare = bareName(said)
  return bare.length <= MOST ? MEANS.find(([, fits]) => fits(bare))?.[0] : undefined
}
/** What our server has to know of it. `start`: what they saw, so nobody says yes to another hour. */
export const whichInvite = ({ id, at, invites }: Thread, says?: InviteSays): WhichLetter => ({
  at,
  thread: id,
  ...(invites && {
    invite: {
      one: invites.id,
      start: invites.start,
      ...(invites.inside && { inside: invites.inside }),
      ...(says && { says }),
    },
  }),
})
