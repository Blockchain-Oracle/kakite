// "Sign me the letter from Harbor Garages.": whose letter, whether it's signed, and what isn't one.
import type { Here } from '../../src/sentence/here.ts'
import { ai, box, deed, type Line } from './sentences.ts'

const GMAIL = '01942a6c-0000-7000-8000-000000000001',
  mail: Partial<Here> = { mine: [{ id: GMAIL, app: 'gmail', who: 'me@example.com', mayRead: true }] },
  each = (all: string, is: Line[1], here: Partial<Here> = mail) => all.split('|').map((says): Line => [says, is, here]),
  garages = { from: 'Harbor Garages', newest: false, in: { 0: GMAIL } },
  maya = { from: 'Maya’s', whose: true, in: { 0: GMAIL } }

export const LETTERS: Record<string, Line[]> = {
  'a letter from somebody': [
    ...each(
      'Sign me the letter from Harbor Garages.|Sign me the email from Harbor Garages|Sign the letter from Harbor Garages to me|What does the letter from Harbor Garages say?|What’s in the email from Harbor Garages?|Can you sign me the letter from Harbor Garages, please?',
      deed('letter', { ...garages, signs: true }),
    ),
    ...each(
      'Show me the letter from Harbor Garages|Open the email from Harbor Garages|Find the letter from Harbor Garages',
      deed('letter', { ...garages, signs: false }),
    ),
    ...each(
      'Sign me the last letter from Harbor Garages|What does the newest email from Harbor Garages say?',
      deed('letter', { ...garages, signs: true, newest: true }),
    ),
    ...each(
      'Sign me Maya’s email|What does Maya’s email say?',
      deed('letter', { ...maya, signs: true, newest: false }),
    ),
    ['Open Maya’s last email', deed('letter', { ...maya, signs: false, newest: true }), mail],
    ['Sign me the letter from my landlord', deed('letter', { from: 'my landlord', signs: true }), mail],
    // "Sign me" can only be for Kakite. The others could be words for whoever they write to.
    ['Sign me the letter from Harbor Garages', deed('letter', garages), { ...mail, ...box }],
    ['Open the email from Maya', ai, { ...mail, ...box }],
    // Their name goes under that one.
    ['Sign the letter from Harbor Garages', ai, mail],
    // That's no name, no letter, or somebody has to think about it.
    ...each(
      'Sign me the last email|Show me the file from Maya|What did Maya write?|Sign me the letter about the rent|Sign me the letter from Maya and Sam|Sign me the letter from Maya about the rent|Write a letter to Harbor Garages|What does the letter say?',
      ai,
    ),
  ],
}
