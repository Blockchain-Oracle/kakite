// Windows as the Mac hands them over: every piece in its order. Made up, and built like the real pages.
import type { Piece } from '../../../src/asking/seeing.ts'

/** Wednesday evening in Lagos. */
export const HERE = { now: Date.parse('2026-12-30T17:48:00Z'), zone: 'Africa/Lagos' }
const at: Piece['at'] = [300, 200, 500, 20]
export const text = (words: string): Piece => ({ words, at })
export const a = (is: string, words: string): Piece => ({ words, is, at })
export const unseen = (words: string): Piece => ({ words })

const MAIL = [a('button', 'Compose'), a('link', 'Inbox 12'), a('button', 'Archive'), text('3 of 1,204')]
/** `name`: as Gmail says it, in a heading with the address behind it. */
export const mail = (subject: string, name: string, stamp: string, ...words: string[]): Piece[] => [
  ...MAIL,
  a('heading', subject),
  a('button', 'Inbox'),
  a('heading', name),
  text(stamp),
  a('checkbox', 'Not starred'),
  a('button', 'Reply'),
  text('to me'),
  ...words.map(text),
  a('link', 'Reply'),
  a('link', 'Forward'),
]
export const GMAIL = mail(
  'Dinner on Saturday',
  'Daniel Weber <daniel@example.com>',
  'Mon, Dec 28, 7:20 PM (2 days ago)',
  'Hi!',
  'Dinner at mine on Saturday at 7! My brother is cooking, so come hungry. Who’s in?',
  'Daniel',
)
export const DISCORD = [
  a('link', 'Friends'),
  a('link', 'Daniel'),
  a('link', 'Maya'),
  a('heading', 'Daniel'),
  a('heading', 'Maya Okafor — Yesterday at 7:00 PM'),
  text('Did you get home all right?'),
  text('December 30, 2026'),
  a('heading', 'Daniel — Today at 4:02 PM'),
  text('Yes! That was fun.'),
  text('4:03 PM'),
  text('Dinner at mine on Saturday at 7?'),
  { ...a('box', 'Message @Daniel'), now: '' },
]
export const WHATSAPP = [
  text('Daniel'),
  text('16:55'),
  text('Dinner at mine on Saturday at 7?'),
  text('Maya'),
  text('Yesterday'),
  text('See you then'),
  a('button', 'Daniel'),
  text('online'),
  text('TUESDAY'),
  text('Are you back?'),
  text('21:40'),
  text('TODAY'),
  text('Yes, since noon'),
  text('12:31'),
  text('Dinner at mine on Saturday at 7?'),
  text('16:55'),
  { ...a('box', 'Type a message'), now: '' },
]
export const RENT = mail(
  'The rent for your garage',
  'Hartmann Properties <office@example.com>',
  'Tue, Dec 29, 9:02 AM (1 day ago)',
  'Dear tenant,',
  'Since you moved in, the rent for your garage has stayed the same. Meanwhile our own costs for the building, the insurance and the lighting in the yard have gone up a good deal.',
  'From the first of March the garage will therefore cost 85 euros a month instead of 70. Your flat is not affected, and nothing else in your contract changes.',
  'If you agree, you don’t have to do anything. If you would rather give the garage back, please let us know in writing by the end of January, and we will find a day to hand over the keys.',
  'Kind regards,',
  'Petra Hartmann',
)
export const ARTICLE = [
  a('link', 'The Harbour Post'),
  a('link', 'News'),
  a('link', 'Sport'),
  a('heading', 'Why the last bus goes earlier now'),
  text('By Ines Falk'),
  text('30 December 2026, 08:15'),
  text(
    'Since the beginning of the month the last bus out to the harbour has left at half past ten, and not at midnight as it had for twenty years. Many who work late only noticed when they stood at the stop.',
  ),
  text(
    'The company says that three drivers have retired and nobody has taken their place. Until it has found new ones, it would rather be on time during the day than late at night.',
  ),
  text(
    'At the shipyard they have found their own way: two vans, a list on the wall, and whoever finishes first drives. “It works,” says one of them, “but it isn’t what we pay our taxes for.”',
  ),
  a('heading', 'More from the harbour'),
  a('link', 'The swimming pool stays closed until spring'),
  a('link', 'A new bakery, and a queue around the corner already'),
  a('link', 'The ferry has a new captain, and she is twenty-six years old'),
]
