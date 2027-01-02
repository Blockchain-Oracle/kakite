// "Answer Maya.": what's a name, and what somebody has to look at.
import type { Here } from '../../src/sentence/here.ts'
import { ai, box, deed, type Line } from './sentences.ts'

const GMAIL = '01942a6c-0000-7000-8000-000000000001',
  mail: Partial<Here> = { mine: [{ id: GMAIL, app: 'gmail', who: 'me@example.com', mayRead: true }] },
  each = (all: string, is: Line[1], here: Partial<Here> = mail) => all.split('|').map((says): Line => [says, is, here])

export const TO_ANSWER: Record<string, Line[]> = {
  'somebody who wrote': [
    ...each(
      'Answer Maya.|Reply to Maya|Write back to Maya|I want to answer Maya|Get back to Maya|Answer the email from Maya|Can I answer Maya?',
      deed('answer', { to: 'Maya', offers: false, in: { 0: GMAIL } }),
    ),
    ...each(
      'What should I say to Maya?|What could I answer Maya?|How should I respond to Maya?|Help me answer Maya|What do I write back to Maya?|Give me a few answers for Maya',
      deed('answer', { to: 'Maya', offers: true, in: { 0: GMAIL } }),
    ),
    ['Please reply to Maya’s email', deed('answer', { to: 'Maya’s', offers: false }), mail],
    ['Answer Maya Cole', deed('answer', { to: 'Maya Cole' }), mail],
    ['Reply to my landlord', deed('answer', { to: 'my landlord' }), mail],
    // That's no name, or somebody has to think about it.
    ...each(
      'Answer yes|Reply all|Answer the phone|Answer him|Reply to this|What should I say?|What should I say to him?|Answer Maya that I’m coming|Reply to Maya with yes|Answer Maya and Sam|Tell Maya I’m coming|What should I write in my letter to the bank?|What should I say at the interview?',
      ai,
    ),
    // Her message can stand in front of them, and nothing else is there to look in.
    ['Answer Maya', ai],
    // In a chat those could be words for somebody, and in the list of what came she's one of those.
    ['Answer Maya', ai, { ...mail, ...box }],
    ['Answer Maya', ai, { ...mail, letters: true }],
  ],
}
