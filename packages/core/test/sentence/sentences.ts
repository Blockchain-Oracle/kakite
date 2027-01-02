// What people sign, what lies there at that moment, and what has to come of it. The apps and the people are made up.
import type { AppRef } from '../../src/apps/reach.ts'
import type { DeedName } from '../../src/deeds/index.ts'
import type { Here, Running, Sentence, Taken } from '../../src/sentence/here.ts'

/** Thursday, three in the afternoon, in Lisbon. */
export const AT = Date.parse('2026-12-31T15:00:00Z')
const APPS =
  'Discord,Slack,Spotify,Google Chrome,Google Drive,Safari,Microsoft Word,Notes,Calendar,Mail,WhatsApp,Zoom,Figma,Reminders,Clock,Messages,Photos,Maps,Music,Books,Home,Preview,Contacts,Numbers,Pages'.split(
    ',',
  )
const onMac: AppRef[] = APPS.map((name) => ({ id: name, name, installed: true }))
const quiet = { password: false, online: true } as const
export const mac: Here = {
  now: { front: { app: 'Safari', box: 'none' }, ...quiet },
  isHeard: false,
  device: {
    does: ['open', 'quit', 'sound', 'dark', 'beside', 'hide', 'show', 'as_before', 'go', 'look', 'clock'],
    presses: true,
    macWould: false,
  },
  apps: onMac,
  at: AT,
  zone: 'Europe/Lisbon',
  running: [],
  taught: [],
  knows: ['Dad', 'Ben'],
}
const at = (front: Here['now']['front'], more: Partial<Here> = {}): Partial<Here> => ({
  now: { front, ...quiet },
  ...more,
})
const box = at({ app: 'Notes', box: 'text' }),
  /** Words of their own lie in it, or the ones Kakite wrote a moment ago. */
  filled = { ...box, box: { isOurs: false } },
  written = { ...box, box: { isOurs: true } },
  meeting = at({ app: 'Zoom', box: 'none' }, { isHeard: true }),
  web = at('unknown', {
    device: { does: ['go', 'look', 'clock'], presses: false, macWould: true },
    apps: [
      { id: 'slack', name: 'Slack', connected: { can: ['write', 'look up'] }, site: 'https://slack.com' },
      { id: 'discord', name: 'Discord', connectable: { can: ['look up'] }, site: 'https://discord.com' },
    ],
  }),
  phone: Partial<Here> = { ...web, device: { does: ['go', 'look', 'clock'], presses: false, macWould: false } }
const run = (id: string, is: Running['is'], ago: number, can: Running['can'], called?: string[]): Running => ({
  id,
  is,
  at: AT - ago * 1_000,
  can,
  ...(called && { called }),
})
const signer = run('signer', 'signer', 2, ['stop', 'again', 'slower', 'back']),
  job = run('job', 'job', 60, ['stop']),
  egg = run('egg', 'due', 5, ['tell'], ['timer', 'egg timer', 'egg']),
  dinner = run('dinner', 'round', 4, ['tell']),
  moms: Running = { ...run('moms', 'job', 60, ['stop', 'tell']), asked: 'Make a birthday card for my mom.' },
  house: Running = { ...run('house', 'job', 20, ['stop', 'tell']), asked: 'Where is the video about my house?' },
  opened = run('opened Discord', 'deed', 10, ['undo']),
  wrote = run('the text', 'text', 3, ['undo'])
const GMAIL = '01942a6c-0000-7000-8000-000000000001',
  AT_WORK = '01942a6c-0000-7000-8000-000000000002',
  IN_SLACK = '01942a6c-0000-7000-8000-000000000003',
  DRAFTS = 'https://mail.google.com/mail/u/?authuser=me%40example.com#drafts',
  mail: Partial<Here> = {
    mine: [
      { id: GMAIL, app: 'gmail', who: 'me@example.com', mayRead: true },
      { app: 'googlecalendar', who: 'me@example.com', mayRead: true },
    ],
  },
  two: Partial<Here> = {
    mine: [
      { id: AT_WORK, app: 'gmail', who: 'me@work.example.com', called: 'Work', mayRead: true },
      { id: GMAIL, app: 'gmail', who: 'me@example.com', mayRead: true },
    ],
  },
  /** One of them can't be read by a rule yet, or they want to be asked first. */
  andOutlook: Partial<Here> = { mine: [...mail.mine!, { id: AT_WORK, app: 'outlook', mayRead: true }] },
  andSlack: Partial<Here> = { mine: [...mail.mine!, { id: IN_SLACK, app: 'slack', mayRead: true }] },
  asksFirst: Partial<Here> = { mine: [{ id: GMAIL, app: 'gmail', mayRead: false }] }
const which: Partial<Here> = { question: { id: 'q', wants: 'one', choices: ['Google Chrome', 'Google Drive'] } },
  closes: Partial<Here> = { question: { id: 'close', wants: 'yes' } },
  fromAi: Partial<Here> = {
    question: { id: 'job', wants: 'one', choices: ['Maya Lin', 'Maya Ortiz'], isFromAi: true },
  },
  free: Partial<Here> = { question: { id: 'gap', wants: 'words' } },
  card: Partial<Here> = { card: { id: 'c', to: ['Dad'] } },
  made: Partial<Here> = { ...box, made: { id: 'm' }, running: [run('m', 'text', 3, ['undo'])] },
  poster: Partial<Here> = { file: 'poster' },
  letter: Partial<Here> = { answers: true },
  finds: Partial<Here> = { finds: { id: 'library' }, running: [signer] }

/** The kind, and what has to be in it. */
type Want = [Taken['is'], Record<string, unknown>?]
type Line = [says: string, want: Want, here?: Partial<Here>, to?: Sentence['to']]
const deed = (name: DeedName, what: Record<string, unknown> = {}): Want => ['deed', { it: { deed: name, with: what } }],
  several = (...all: [words?: string, it?: Record<string, unknown>][]): Want => [
    'several',
    {
      all: Object.fromEntries(
        all.map(([words, it], i) => [i, { ...(words && { words }), ...(it && { way: { is: 'deed', it } }) }]),
      ),
    },
  ],
  ai: Want = ['ai'],
  today = (time: string) => `2026-12-31T${time}:00.000Z`,
  tomorrow = (time: string) => `2027-01-01T${time}:00.000Z`

export const SENTENCES: Record<string, Line[]> = {
  'what still goes on': [
    ['Make a birthday card for my mom.', ['goes-on', { id: 'moms', why: 'twice' }], { running: [moms, egg] }],
    ['make a birthday card for my mom', ['goes-on', { why: 'twice' }], { ...box, running: [moms] }],
    ['Make a birthday card for my dad.', ai, { running: [moms] }],
    ['Make a birthday card for my mom.', ai, { running: [{ ...moms, can: ['undo'] }] }],
    ['How far is the card?', ['goes-on', { id: 'moms', why: 'how far' }], { running: [moms, house] }],
    ['Is Mom’s card ready yet?', ['goes-on', { id: 'moms' }], { running: [moms, house] }],
    ['How far are you with the card?', ['goes-on', { id: 'moms' }], { running: [moms, house] }],
    ['How far are you?', ['goes-on', { id: 'house', why: 'all' }], { running: [moms, house] }],
    ['What are you doing?', ['goes-on', { why: 'all' }], { running: [moms, house, egg] }],
    ['What are you doing?', ['goes-on', { id: 'house', why: 'how far' }], { running: [house] }],
    ['How far is it?', ['goes-on', { id: 'house', why: 'how far' }], { running: [moms, house] }],
    ['How far are you?', ['nothing-runs', { wanted: 'how far' }]],
    // Nobody is at work there, so a town or a letter isn't taken for it.
    ['What are you doing?', ['goes-on', { id: 'dinner', why: 'how far' }], { running: [dinner] }],
    ['How far is it?', ['ai'], { running: [dinner] }],
    ['How far is it?', ['goes-on', { id: 'house', why: 'how far' }], { running: [house, dinner] }],
    ['How long does the egg need?', ['goes-on', { id: 'egg', why: 'how far' }], { running: [egg, house] }],
    ['How much time is left?', ['goes-on', { id: 'egg' }], { running: [egg, house] }],
    ['When is the egg done?', ['goes-on', { id: 'egg' }], { running: [egg] }],
    ['Is the egg ready?', ['goes-on', { id: 'egg' }], { running: [egg] }],
    // About the world, or to somebody else.
    ['How far is Lisbon?', ai, { running: [moms, egg] }],
    ['How far is it?', ai],
    ['How long is the film?', ai, { running: [egg] }],
    ['Is the shop ready?', ai, { running: [moms] }],
    ['How far are you?', ai, { ...box, running: [moms] }],
    ['How far are you?', ['said'], { ...meeting, running: [moms] }, 'people'],
  ],
  'plain orders': [
    ['Open Discord', deed('open', { what: 'Discord' })],
    ['Can you open Slack, please?', deed('open', { what: 'Slack' })],
    ['Kakite, open Word', deed('open', { what: 'Microsoft Word' })],
    ['Go to Notes', deed('open', { what: 'Notes' })],
    [
      'Open Google',
      [
        'asks',
        { it: { deed: 'open' }, which: { key: 'what', of: { 0: { is: 'Google Chrome' }, 1: { is: 'Google Drive' } } } },
      ],
    ],
    ['Close Spotify', deed('quit', { what: 'Spotify' })],
    ['Louder', deed('sound', { by: 15 })],
    ['Turn it down', deed('sound', { by: -15 })],
    ['Set the volume to 40', deed('sound', { to: 40 })],
    ['Mute', deed('sound', { off: true })],
    ['Make it dark', deed('dark', { on: true })],
    ['Turn off dark mode', deed('dark', { on: false })],
    ['Put Slack and Notes side by side', deed('beside', { left: 'Slack', right: 'Notes' })],
    ['Hide Slack and Notes', deed('hide', { these: { 0: 'Slack', 1: 'Notes' } })],
    ['Close everything but Slack.', deed('hide', { all_but: { 0: 'Slack' } })],
    ['Hide all my apps except Slack and Notes', deed('hide', { all_but: { 0: 'Slack', 1: 'Notes' } })],
    ['Show me only Slack', deed('hide', { all_but: { 0: 'Slack' } })],
    ['Close everything but the door', ai],
    ['Close everything but Slack.', ['not-here', { onTheMac: true }], web],
  ],
  'a place inside an app': [
    ['Show me my drafts.', deed('open', { what: DRAFTS }), mail],
    ['Open my Gmail drafts', deed('open', { what: DRAFTS }), mail],
    ['Can you take me to my drafts in Gmail?', deed('open', { what: DRAFTS }), mail],
    ['Show me my drafts.', ['not-here', { to: DRAFTS }], { ...web, ...mail }],
    [
      'Open my calendar',
      deed('open', { what: 'https://calendar.google.com/calendar/r/day?authuser=me%40example.com' }),
      mail,
    ],
    [
      'Open my drafts',
      deed('open', { what: 'https://outlook.live.com/mail/0/drafts' }),
      { mine: [{ app: 'outlook', who: 'me@hotmail.com' }] },
    ],
    // Two of them, or nobody knows which: then they say it.
    [
      'Show me my drafts.',
      ['asks', { which: { of: { 0: { says: 'Gmail, Work' }, 1: { says: 'Gmail, me@example.com' } } } }],
      two,
    ],
    ['Show me my drafts.', ['asks', { which: { of: { 0: { says: 'Gmail' }, 1: { says: 'Outlook' } } } }]],
    // What's in there, Kakite says itself. “Show me my inbox” stands below.
    ['Show me my calendar', ai, mail],
    ['Show me my drafts of the letter to Dad', ai, mail],
    ['Show me my friends', ai, mail],
  ],
  'a timer, an alarm, a reminder': [
    ['Set a timer for 3 minutes', deed('timer', { seconds: 180 })],
    ['Set a timer for half an hour', deed('timer', { seconds: 1_800 })],
    ['Set a timer for ten minutes for the pasta', deed('timer', { seconds: 600, name: 'pasta' })],
    ['Set a pasta timer for 9 minutes', deed('timer', { seconds: 540, name: 'pasta' })],
    ['Set an alarm in 3 minutes', deed('alarm', { at: today('15:03') })],
    ['Set an alarm for seven tomorrow', deed('alarm', { at: tomorrow('07:00') })],
    ['Set an alarm for 4:30 pm', deed('alarm', { at: today('16:30') })],
    [
      'Wake me up at half past six',
      [
        'asks',
        {
          it: { deed: 'alarm' },
          which: { key: 'at', of: { 0: { is: today('18:30') }, 1: { is: tomorrow('06:30') } } },
        },
      ],
    ],
    ['Remind me to call Mum at five', deed('reminder', { what: 'call Mum', at: today('17:00') })],
    [
      'Remind me in ten minutes to take the pasta off',
      deed('reminder', { what: 'take the pasta off', at: today('15:10') }),
    ],
    ['Remind me tomorrow to buy two tickets', deed('reminder', { what: 'buy two tickets', at: tomorrow('09:00') })],
    ['Remind me at 5 to call Maya at 6', deed('reminder', { what: 'call Maya at 6', at: today('17:00') })],
    ['Remind me to call Mum', ai],
  ],
  'a note to yourself': [
    ['Note to self: the blue one.', deed('note', { words: 'The blue one.' })],
    [
      'Make a note: two onions, one hour. And no salt, please',
      deed('note', { words: 'Two onions, one hour. And no salt, please' }),
    ],
    [
      'Please take a note that the key is under the shoes now.',
      deed('note', { words: 'The key is under the shoes now.' }),
    ],
    ['Write a note to Maya that I’ll be late', ai],
    ['Take a note', ai],
  ],
  'Kakite itself': [
    ['Open my library', deed('go', { page: 'library' })],
    ['Show me my apps', deed('go', { page: 'apps' })],
    ['Make the letters bigger', deed('look', { letters: 'bigger' })],
    ['Make Kakite dark', deed('look', { theme: 'dark' })],
    ['What time is it?', deed('clock', { asks: 'time' })],
    ['Open Home', deed('open', { what: 'Home' })],
  ],
  'about what Kakite made': [
    ['Make it dark', ai, poster],
    ['Make the letters bigger', ai, poster],
    ['Make Kakite dark', deed('look', { theme: 'dark' }), poster],
    ['Turn on dark mode', deed('dark', { on: true }), poster],
    ['Open Discord', deed('open'), poster],
  ],
  'in a text box': [
    ['Open Discord', deed('open'), box],
    ['Note to self: the blue one.', ai, box],
    ['Louder', deed('sound'), box],
    ['Make it dark', deed('dark'), box],
    ['Set a timer for 5 minutes', deed('timer', { seconds: 300 }), box],
    ['Volume 2', ai, box],
    ['Volume 2', deed('sound', { to: 2 })],
    ['Alarm at seven tomorrow', ai, box],
    ['See you at seven', ai, box],
    ['I’ll open Discord later', ai, box],
    ['Undo', ['running', { id: 'the text' }], { ...box, running: [opened, wrote] }],
    ['Stop', ai, box],
  ],
  'to people': [
    ['Open Discord', ['said'], meeting, 'people'],
    ['Louder', ['said'], meeting, 'people'],
    ['Stop', ['said'], { ...meeting, running: [signer, job] }, 'people'],
    ['Undo', ['said'], { ...meeting, running: [opened] }, 'people'],
    ['Set a timer for 3 minutes', ['said'], meeting, 'people'],
    ['The second one', ['said'], { ...meeting, ...which }, 'people'],
    ['Send it', ['said'], { ...meeting, ...card }, 'people'],
    ['The password is sunflower', ['said'], meeting, 'people'],
    ['Open Discord', ['stands'], web, 'people'],
    ['Stop', ['stands'], { ...web, running: [signer] }, 'people'],
  ],
  'a private question in a meeting': [
    ['What did she mean by runway?', ai, meeting],
    ['Open Slack', deed('open', { what: 'Slack' }), meeting],
    ['Stop', ['running', { id: 'signer', does: 'stop' }], { ...meeting, running: [signer] }],
    ['What’s my wifi password?', ['refused'], meeting],
  ],
  'stop, again, slower, undo': [
    ['Stop', ['running', { id: 'signer', does: 'stop' }], { running: [job, signer] }],
    ['Stop', ['running', { id: 'job', does: 'stop' }], { running: [job, egg] }],
    ['Stop', ['nothing-runs', { wanted: 'stop' }], { running: [egg] }],
    ['Stop the timer', ['running', { id: 'egg', does: 'stop' }], { running: [egg] }],
    ['Stop', ['nothing-runs', { wanted: 'stop' }]],
    ['Again', ['running', { id: 'signer', does: 'again' }], { running: [signer, job] }],
    ['Slower', ['running', { id: 'signer', does: 'slower' }], { running: [signer] }],
    ['Undo', ['running', { id: 'opened Discord', does: 'undo' }], { running: [opened] }],
    ['Undo that', ['running', { id: 'the text' }], { running: [wrote, opened] }],
    ['Undo', ['nothing-runs', { wanted: 'undo' }]],
  ],
  'an open question': [
    ['The second one', ['answered', { with: 1 }], which],
    ['Google Drive', ['answered', { with: 1 }], which],
    ['The second one', ai],
    ['Yes', ['answered', { with: true }], closes],
    ['No', ['answered', { with: false }], closes],
    ['Open Slack', deed('open', { what: 'Slack' }), which],
    ['Neither, the one from work', ['answered', { with: 'Neither, the one from work' }], fromAi],
    ['Open at seven', ['answered', { with: 'Open at seven' }], free],
    ['Stop', ['running', { id: 'signer' }], { ...free, running: [signer] }],
  ],
  'a password': [
    ['My password is hunter2', ['refused']],
    ['Remember that my PIN is 4471', ['refused']],
    ['The code for the front door is 4471', ['refused']],
    ['Save this as my door code reminder: ring twice', ai],
    ['I forgot my password, can you reset it?', ai, box],
    ['sunflower seven', ['refused'], { now: { ...mac.now, password: true } }],
    ['sunflower seven', ai, { now: { ...mac.now, password: 'unknown' } }],
  ],
  'a card, a text, memory': [
    ['Send it', ['card', { does: 'send' }], card],
    ['Not Dad, Ben', ['card', { does: 'to', not: 'Dad', but: 'Ben' }], card],
    ['Shorter', ['rewrite', { id: 'c' }], card],
    ['Yes, that’s fine.', ['card', { does: 'nod' }], card],
    ['Looks good', ['card', { does: 'nod' }], card],
    ['Yes, send it', ['card', { does: 'send' }], card],
    ['Good morning Dad', ai, card],
    ['Yes, that’s fine.', ai],
    ['Send it', ['box', { does: 'send' }], filled],
    ['Send.', ['box', { does: 'send' }], written],
    ['Send him now.', ['box', { does: 'send' }], written],
    ['Send him now.', ai, filled],
    ['Don’t send it', ai, written],
    ['Send it', ['card', { does: 'send' }], { ...written, ...card }],
    ['Send it', ai, box],
    ['Yes, that’s fine.', ai, written],
    ['A bit warmer', ['rewrite', { id: 'm' }], made],
    ['Make it softer', ['rewrite', { id: 'm' }], made],
    ['Make it louder', deed('sound'), made],
    ['Back', ['made', { does: 'back' }], made],
    ['Work mode', ['taught', { id: 't' }], { taught: [{ id: 't', name: 'work mode' }] }],
    ['Remember that I’m vegetarian', ['memory']],
  ],
  'danger, a search, a page in a browser, a phone': [
    ['Call an ambulance', ['danger']],
    ['Call an ambulance', ['danger'], finds],
    ['The ambulance came late', ai, box],
    ['Letters to Dad', ['finds', { words: 'Letters to Dad' }], finds],
    ['Slower', ['running', { id: 'signer' }], finds],
    ['Open Slack', deed('open', { what: 'Slack' }), finds],
    ['Louder', ['not-here', { onTheMac: true }], web],
    ['Louder', ['not-here', { onTheMac: undefined }], phone],
    ['Open Discord', ['not-here', { to: 'https://discord.com' }], web],
    ['Set a timer for 3 minutes', deed('timer'), web],
    ['Make it dark', deed('look', { theme: 'dark' }), web],
  ],
  'the same again and again': [
    [
      'Every morning at eight, show me what’s on.',
      deed('routine', { what: 'Show me what’s on.', at: { at: '08:00' } }),
    ],
    ['Can you show me what’s on every morning at 8?', deed('routine', { what: 'Show me what’s on' })],
    ['Every morning, what’s on today?', deed('routine', { what: 'What’s on today?', at: { at: '09:00' } })],
    ['Every Monday, Wednesday and Friday at 9, send Maya my notes.', deed('routine', { at: { at: '09:00' } })],
    ['Every evening at 7, make it dark', deed('routine', { what: 'Make it dark', at: { at: '19:00' } })],
    ['Open Slack every morning at nine.', deed('routine', { what: 'Open Slack' })],
    ['Wake me at seven every weekday.', deed('alarm', { at: { at: '07:00' } })],
    ['Every morning at 6:30, wake me up.', deed('alarm', { at: { at: '06:30' } })],
    ['Set an alarm for 7 every day', deed('alarm', { at: { at: '07:00' } })],
    ['Remind me every Monday to put the bins out.', deed('reminder', { what: 'put the bins out' })],
    ['Remind me to take my pills every morning at 8.', deed('reminder', { what: 'take my pills' })],
    ['On the first of every month, remind me to pay the rent.', deed('reminder', { at: { at: '09:00', date: 1 } })],
    // Which seven, and at what hour at all, is asked.
    ['Every day at 7, check my email.', ['asks', { it: { deed: 'routine' } }]],
    ['Wake me up every morning.', ['asks', { it: { deed: 'alarm' } }]],
    // In a text box it's a sentence for somebody.
    ['Every morning at eight, show me what’s on.', ai, box],
    ...'Every other week, send me the news|Every ten minutes, check my mail|Check my mail twice a day|I go running every morning|Every morning I feel tired|See you every Monday|What do people eat every morning?|Tell me why I’m tired every morning|Do people shower every day?|Every year on 5 May, tell me it’s Mom’s birthday'
      .split('|')
      .map((says): Line => [says, ai]),
  ],
  'several orders in one sentence': [
    [
      'Open my calendar and Slack.',
      several(
        ['Open my calendar', { deed: 'open', with: { what: 'Calendar' } }],
        ['and Slack', { with: { what: 'Slack' } }],
      ),
    ],
    [
      'Open my calendar and Slack.',
      several(
        [undefined, { with: { what: 'https://calendar.google.com/calendar/r/day?authuser=me%40example.com' } }],
        [],
      ),
      mail,
    ],
    [
      'Can you open Slack, Notes and Spotify, please?',
      several([undefined, { with: { what: 'Slack' } }], ['Notes'], ['and Spotify', { with: { what: 'Spotify' } }]),
    ],
    [
      'Open Slack and make it dark',
      several(['Open Slack', { deed: 'open' }], ['and make it dark', { deed: 'dark', with: { on: true } }]),
    ],
    [
      'Set a timer for ten minutes for the pasta, and remind me to call Mum at five.',
      several(
        [undefined, { deed: 'timer', with: { name: 'pasta' } }],
        [undefined, { deed: 'reminder', with: { what: 'call Mum' } }],
      ),
    ],
    ['Open Slack and Discord.', ['several', { all: { 0: { way: { is: 'not-here', to: 'https://slack.com' } } } }], web],
    ['Open Slack and Notes side by side', deed('beside', { left: 'Slack', right: 'Notes' })],
    // One of them needs somebody who reads it, or can't be done here. Then all of it does.
    ...'Open Slack and the door|Open Slack and tell me what’s new|Open Google and Slack|Open Slack and don’t make it dark|Close Slack and the deal|Open Slack, no, Notes|Open Slack and wake me up when Maya comes'
      .split('|')
      .map((says): Line => [says, ai]),
    ['Open Slack and make it louder', ai, web],
    ['Make it dark and make the letters bigger', ai, poster],
  ],
  'what people wrote to them': [
    ...'Check my Gmail.|Check my email|Can you check my inbox, please?|Look in my inbox|Show me my inbox.|Show me what’s in my inbox|Do I have any new emails?|Did I get any mail?|Any new mail?|Anything new in my inbox?|What’s new in Gmail?|Who wrote to me?|Did anybody email me?|Has anyone written to me?|Read me my new emails|Check if I have any new mail|Check the emails in Gmail'
      .split('|')
      .map((says): Line => [says, deed('inbox', { asks: 'new', in: { 0: GMAIL } }), mail]),
    ['Check my email', deed('inbox', { in: { 0: AT_WORK, 1: GMAIL } }), two],
    ['Check my work email', deed('inbox', { in: { 0: AT_WORK, length: 1 } }), two],
    ['Check my Gmail', deed('inbox', { in: { 0: GMAIL, length: 1 } }), andOutlook],
    // With nothing connected it says so, and what could be.
    ['Check my Gmail', deed('inbox', { in: 'gmail' })],
    ['Do I have any new emails?', deed('inbox', { in: 'gmail' }), web],
    ...'Who’s still waiting for me?|Who is waiting for me|Is anybody waiting for me?|Show me who’s still waiting for me|Who do I still have to answer?|Who do I need to get back to|What do I have to answer?|Who’s waiting for an answer?|Who’s waiting for me in Gmail?'
      .split('|')
      .map((says): Line => [says, deed('inbox', { asks: 'waits', in: { 0: GMAIL } }), mail]),
    ...'Who never answered me?|Who hasn’t answered me yet?|Who didn’t reply to me?|Who has not got back to me?|Who owes me an answer?|Who am I still waiting for?|Who hasn’t replied?|Who never answered me in Gmail?'
      .split('|')
      .map((says): Line => [says, deed('inbox', { asks: 'never', in: { 0: GMAIL } }), mail]),
    ['Any new messages?', deed('inbox', { asks: 'new', in: { 0: GMAIL, 1: IN_SLACK } }), andSlack],
    ['Who’s still waiting for me?', deed('inbox', { asks: 'waits', in: { 0: GMAIL, 1: IN_SLACK } }), andSlack],
    ['Who’s waiting for me in Slack?', deed('inbox', { in: { 0: IN_SLACK, length: 1 } }), andSlack],
    ['Check my Slack', deed('inbox', { asks: 'new', in: { 0: IN_SLACK, length: 1 } }), andSlack],
    ['Check my email', deed('inbox', { in: { 0: GMAIL, length: 1 } }), andSlack],
    ['Who’s still waiting for me?', deed('inbox', { asks: 'waits', in: 'gmail' })],
    ...'Who’s waiting for the bus?|Who’s waiting for Maya?|Who never answered Maya?|Who hasn’t paid me yet?|Who am I?|What am I waiting for?'
      .split('|')
      .map((says): Line => [says, ai, mail]),
    ['Who’s still waiting for me?', ai, { ...box, ...mail }],
    // No rule can look there yet, they want to be asked, or it's about more than what's new.
    ['Check my email', ai, andOutlook],
    ['Who wrote to me?', ai, andOutlook],
    ['Check my Outlook', ai, mail],
    ['Check my Gmail', ai, asksFirst],
    ...'Check my Gmail for the invoice|Check the email from Maya|Check my email and open Slack|Check my bank|Who wrote to Maya?|Who wrote Hamlet?|Did I get the job?|Is there any milk?|Check my email every morning, or twice'
      .split('|')
      .map((says): Line => [says, ai, mail]),
    // In a text box a question is for somebody, and an order isn't.
    ['Did I get any mail?', ai, { ...box, ...mail }],
    ['Check the mail', ai, { ...box, ...mail }],
    ['Check my Gmail', deed('inbox'), { ...box, ...mail }],
    ['Open my inbox', deed('open'), mail],
  ],
  // It's for whoever wrote it. Only an order that can't be meant for a person is still one.
  'somebody’s letter lies open': [
    ...'Yes, Friday is good.|No.|No, Tuesday is better.|Yes|Good morning!|Call me at five.|Find me there.|Did you get any mail?|What time?|How far is it?|I’ll remind Sam.|Put it on the table.|Remember to bring the cake.|Thank you, I’ll be there.'
      .split('|')
      .map((says): Line => [says, ai, { ...letter, ...mail, taught: [{ id: 't', name: 'Good morning' }] }]),
    ['Open Slack.', deed('open', { what: 'Slack' }), letter],
    ['Check my Gmail.', deed('inbox'), { ...letter, ...mail }],
    ['Set a timer for five minutes.', deed('timer'), letter],
    ['Undo', ['running', { id: 'opened Discord', does: 'undo' }], { ...letter, running: [opened] }],
  ],
  'a name of their own': [
    [
      'When I sign good morning, open my calendar and Slack.',
      deed('teach', { name: 'good morning', does: 'Open my calendar and Slack.' }),
    ],
    [
      'From now on, when I say “Pasta”, set a timer for eight minutes.',
      deed('teach', { does: 'Set a timer for eight minutes.' }),
    ],
    [
      'whenever I sign good night close everything but Spotify',
      deed('teach', { name: 'good night', does: 'Close everything but Spotify' }),
    ],
    [
      'When I say good morning, tell me the weather and my day.',
      deed('teach', { name: 'good morning', does: 'Tell me the weather and my day.' }),
    ],
    ['Good morning!', ['taught', { id: 't' }], { taught: [{ id: 't', name: 'Good morning' }] }],
    // In a text box it may be for somebody.
    ['Good morning!', ai, { ...box, taught: [{ id: 't', name: 'Good morning' }] }],
    ['When I sign good morning, open my calendar and Slack.', ai, box],
    ['Good morning Dad', ai, { taught: [{ id: 't', name: 'Good morning' }] }],
    ...'When I sign the contract, send it to Dad|When I sign in, open Slack|When I say hello, he looks away|When I get home, remind me to eat|When I sign my letters, remind me to scan them|When I said good morning, she opened the door'
      .split('|')
      .map((says): Line => [says, ai]),
  ],
  'sounds like an order, and isn’t':
    `Open to ideas|I closed the deal on Friday|Open the door please|Close to the station|We open at seven|Open Discord and tell Sam I’m late|Open Discord, no, Slack|He said open Discord|Don’t open Discord|Open Slack when you get a chance|Close the Spotify account|Close your eyes|Start without me|Start the music at eight|Go to sleep|Go to the bank before noon|Dark chocolate please|It’s getting dark|Make it shorter|The volume was too loud|Turn it over|Turn left at the lights|Louder than last time|Ten minutes|Ten minutes for the bus|Wake me up when Maya comes|Set an alarm|I set an alarm for seven|Did you set a timer?|Set the table for seven|Set an alarm for the house|Put Maya and Ben next to each other|Stop calling me|Stop by at six|Undo the top button|Mute him|Slower than I thought|Open Slack if Maya writes|Books and music|Home at seven|Notes from yesterday|Open the books|My library card is in the car|What time is it in Lagos when you land?`
      .split('|')
      .map((says): Line => [says, ai, box]),
}
