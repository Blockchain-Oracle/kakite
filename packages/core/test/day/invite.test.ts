import assert from 'node:assert/strict'
import { fitsIn } from '../../src/day/strip.ts'
import { test } from 'node:test'
import { besideInvite, besideOther, besideYes, otherSays, otherTime } from '../../src/day/beside-invite.ts'
import type { Event } from '../../src/day/event.ts'
import { invitesIn, invitesSays, withoutMails } from '../../src/day/invite.ts'
import { answersInvite, whichInvite } from '../../src/day/invite-answers.ts'
import { clockOf } from '../../src/day/says.ts'
import { saysNobody, sinceIn } from '../../src/inbox/says.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'
import { waitsCalled } from '../../src/inbox/which-inbox.ts'
import { waitingIn } from '../../src/inbox/who-waits.ts'
import { orderIn } from '../../src/sentence/order-in.ts'

const ZONE = 'Africa/Lagos',
  // A Wednesday, a quarter to six.
  NOW = Date.parse('2026-12-30T16:48:00Z'),
  HERE = { now: NOW, zone: ZONE },
  PRIYA = { name: 'Priya Nair', address: 'priya@example.com' },
  SAM = { name: 'Sam', address: 'sam@example.com' }
const event = (id: string, title: string, start: string, end: string, more: Partial<Event> = {}): Event => ({
    id,
    at: 'cal',
    app: 'googlecalendar',
    inside: 'me@example.com',
    ...(title && { title }),
    start: start.includes('T') ? `${start}:00+01:00` : start,
    end: end.includes('T') ? `${end}:00+01:00` : end,
    ...more,
  }),
  asks = (id: string, title: string, start: string, end: string, more: Partial<Event> = {}) =>
    event(id, title, start, end, { from: PRIYA, who: [PRIYA], says: 'waits', ...more }),
  LUNCH = asks('lunch', 'Lunch with the whole team', '2027-01-05T12:30', '2027-01-05T14:00', {
    askedAt: '2026-12-29T09:00:00Z',
  }),
  said = (events: Event[]) => invitesIn(events, HERE).map(({ id, said: [one] }) => [id, one!.words])
const TUESDAY = [
  event('dentist', 'Dentist', '2027-01-05T09:00', '2027-01-05T11:30'),
  event('drawing', 'Drawing', '2027-01-05T15:00', '2027-01-05T18:00'),
]

test('whoever asks them to come is somebody who waits, with what and when as their words', () => {
  const [thread, ...more] = invitesIn(
    [
      LUNCH,
      event('mine', 'Yoga', '2027-01-05T18:00', '2027-01-05T19:00'),
      asks('maybe', 'Maybe', '2027-01-05T18:00', '2027-01-05T19:00', { says: 'maybe' }),
      asks('over', 'Over', '2026-12-30T10:00', '2026-12-30T11:00'),
      { ...LUNCH, inside: 'another@group.calendar.google.com' },
    ],
    HERE,
  )
  assert.equal(more.length, 0)
  assert.equal(thread!.said[0]!.words, 'Lunch with the whole team, Tuesday at half past twelve.')
  assert.deepEqual([thread!.said[0]!.by, thread!.said[0]!.at], [PRIYA, LUNCH.askedAt])
  assert.equal(sinceIn(thread!), 'invites you')
  assert.deepEqual(
    said([
      asks('a', 'Tea?', '2026-12-31T16:00', '2026-12-31T17:00'),
      asks('b', '', '2027-01-15T09:00', '2027-01-15T10:00'),
      asks('c', 'Team trip', '2027-01-05', '2027-01-08'),
      asks('d', 'Off', '2027-01-05', '2027-01-06'),
      asks('e', 'Away', '2026-12-31', '2027-01-03'),
      asks('f', 'Camp', '2027-01-30', '2027-02-02'),
    ]),
    [
      ['e', 'Away, tomorrow to Saturday.'],
      ['a', 'Tea? Tomorrow at four.'],
      ['c', 'Team trip, 5 to 7 January.'],
      ['d', 'Off, Tuesday.'],
      ['b', '15 January at nine.'],
      ['f', 'Camp, 30 January to 1 February.'],
    ],
  )
})

test('one that comes again and again is one question, and one of it that’s left open is only that one', () => {
  const weekly = [5, 12, 19].map((day) =>
      asks(
        `w${day}`,
        'Stand-up',
        `2027-01-${String(day).padStart(2, '0')}T09:00`,
        `2027-01-${String(day).padStart(2, '0')}T09:15`,
        { series: 'w' },
      ),
    ),
    daily = [4, 5, 6, 7, 8, 11, 12].map((day) =>
      asks(
        `d${day}`,
        'Coffee',
        `2027-01-${String(day).padStart(2, '0')}T10:00`,
        `2027-01-${String(day).padStart(2, '0')}T10:15`,
        { series: 'd' },
      ),
    )
  assert.deepEqual(said(weekly), [['w', 'Stand-up, every Tuesday at nine.']])
  assert.deepEqual(said(daily), [['d', 'Coffee, every weekday at ten.']])
  assert.deepEqual(said([weekly[0]!, weekly[2]!]), [['w', 'Stand-up, Tuesday at nine, and again after that.']])
  assert.deepEqual(said([{ ...weekly[0]!, says: 'maybe' }, weekly[1]!]), [['w12', 'Stand-up, 12 January at nine.']])
  const [thread] = invitesIn(weekly, HERE)
  assert.deepEqual(whichInvite(thread!, 'yes'), {
    at: 'cal',
    thread: 'w',
    invite: { one: 'w5', start: weekly[0]!.start, inside: 'me@example.com', says: 'yes' },
  })
})

const small = (more: Partial<Event>) => invitesSays({ ...LUNCH, ...more })
test('who else comes and where it is stands in the small line, as long as that’s short', () => {
  assert.equal(
    small({ who: [PRIYA, SAM], where: 'Café Neo, 12 Allen Avenue, Ikeja' }),
    'invites you and Sam · Café Neo',
  )
  assert.equal(small({ who: [PRIYA, SAM, { name: 'Maya Cole' }] }), 'invites you, Sam and Maya')
  assert.equal(
    small({ who: [PRIYA, { name: 'x@example.com', address: 'x@example.com' }] }),
    'invites you and one other',
  )
  assert.equal(
    small({ who: [PRIYA, SAM, SAM, SAM], where: 'https://meet.example.com/abc' }),
    'invites you and three others',
  )
})

const message = (more: Partial<Message> = {}): Message => ({
    id: 'm',
    by: SAM,
    at: '2026-12-20T09:00:00Z',
    words: 'The icons are ready.',
    ...more,
  }),
  mail = (id: string, more?: Partial<Message>): Thread => ({ id, at: 'mail', app: 'gmail', said: [message(more)] })
test('an invitation comes before who only tells something, and its email isn’t a second one', () => {
  const all = [
    mail('tells'),
    mail('copy', { isInvite: 'asks' }),
    mail('accepted', { isInvite: 'tells' }),
    mail('spring', { isInvite: 'asks', inviteDay: '2027-04-08', by: PRIYA }),
    ...invitesIn([LUNCH], HERE),
  ]
  assert.deepEqual(
    waitingIn(all).map(({ id }) => id),
    ['lunch', 'tells', 'copy', 'spring'],
  )
  assert.deepEqual(
    withoutMails(all, (at) => at === 'mail', HERE.now).map(({ id }) => id),
    // Nobody looked that far ahead, so its email stays.
    ['tells', 'spring', 'lunch'],
  )
  assert.equal(withoutMails(all, () => false, HERE.now).length, 5)
})

const means = (words: string) => answersInvite(words) ?? 'words'
test('a yes, a no, a maybe or another time, and only when that’s all they said', () => {
  for (const [is, all] of Object.entries({
    yes: [
      'Yes.',
      'Yes, I’ll be there.',
      'Sure, thank you!',
      'I’ll come',
      'Count me in',
      'Okay',
      'That works for me.',
      'Yes please',
      'I’d love to come',
    ],
    no: [
      'No.',
      'No, I can’t make it.',
      'Sorry, I can’t.',
      'I won’t come',
      'I’m not coming',
      'No thanks',
      'Unfortunately I’m busy then.',
    ],
    maybe: ['Maybe.', 'I’m not sure yet', 'I don’t know'],
    other: ['Another time', 'Can we do it another time?', 'No, another time please'],
    words: [
      'Yes, but can we do it at two?',
      'Yes, and I’ll bring cake.',
      'I can’t on Tuesday, is Friday okay?',
      'No problem, who else is coming?',
      'Maybe another time.',
      'Yes no',
      'Thanks',
      'Where is it?',
    ],
  }))
    for (const words of all) assert.equal(means(words), is, words)
})

test('their day lies under it, the invitation itself is never in its own way, and another time is the next free one', () => {
  const all = [...TUESDAY, LUNCH],
    sure = { ...HERE, isSure: true },
    free = besideInvite(LUNCH, all, sure)
  assert.deepEqual([free.about, free.isFree], ['You’re free then', true])
  assert.deepEqual(
    free.strip.bars.map(({ name }) => name),
    ['Dentist', 'Drawing'],
  )
  assert.equal(besideInvite(LUNCH, all, { ...HERE, isSure: false }).about, 'I see nothing then')
  const busy = [...all, event('call', 'Call', '2027-01-05T13:30', '2027-01-05T14:30')]
  assert.equal(besideInvite(LUNCH, busy, sure).about, 'You have Call then')
  assert.equal(
    besideInvite(LUNCH, [...all, event('trip', 'Trip', '2027-01-04', '2027-01-07')], sure).about,
    'You have Trip all day',
  )

  const time = otherTime(LUNCH, all, sure)!
  assert.deepEqual(
    [clockOf(time.from, ZONE), clockOf(time.until, ZONE)],
    [clockOf(Date.parse('2027-01-05T14:00+01:00'), ZONE), clockOf(Date.parse('2027-01-05T15:00+01:00'), ZONE)],
  )
  assert.equal(otherSays(time, ZONE), 'Can we do it at two?')
  assert.equal(besideOther(LUNCH, time, all, sure).about, 'You’re free at two')
  // From half past two to three there isn't an hour, and after Drawing nobody has lunch any more.
  assert.equal(otherTime(LUNCH, busy, sure), undefined)
  assert.equal(otherTime(LUNCH, all, { ...HERE, isSure: false }), undefined)
  assert.equal(otherSays(undefined, ZONE), 'Can we do it another time?')
})

test('after the yes it has its short name', () => {
  const yes = (title: string) => besideYes({ ...LUNCH, title }, TUESDAY, { ...HERE, isSure: true })
  assert.equal(yes('Lunch with the whole team').about, `Lunch, ${clockOf(Date.parse(LUNCH.start), ZONE)}`)
  assert.equal(yes('Lunch with Priya').put, '')
  assert.equal(
    besideYes({ ...LUNCH, end: '2027-01-05T16:00:00+01:00' }, TUESDAY, { ...HERE, isSure: true }).put,
    'Lunch',
  )
  assert.equal(yes('Working with clay').about, `Working with clay, ${clockOf(Date.parse(LUNCH.start), ZONE)}`)
})

const asked = (words: string, mine: object[]) => orderIn(words, { ...HERE, mine: mine as never })?.with
test('“Who’s waiting for me?” looks in the calendar too, “Do I have any invitations?” only there', () => {
  const MAIL = { id: '11111111-1111-4111-8111-111111111111', app: 'gmail', name: 'Gmail', mayRead: true },
    CALENDAR = {
      id: '22222222-2222-4222-8222-222222222222',
      app: 'googlecalendar',
      name: 'Google Calendar',
      mayRead: true,
    }
  assert.deepEqual(asked('Who’s still waiting for me?', [MAIL, CALENDAR]), {
    asks: 'waits',
    in: [MAIL.id, CALENDAR.id],
  })
  assert.deepEqual(asked('Who’s waiting for me in Gmail?', [MAIL, CALENDAR]), { asks: 'waits', in: [MAIL.id] })
  assert.deepEqual(asked('Did anybody write to me?', [MAIL, CALENDAR]), { asks: 'new', in: [MAIL.id] })
  // Where they want to be asked first, it isn't looked at, and the rest is.
  assert.deepEqual(asked('Who’s waiting for me?', [MAIL, { ...CALENDAR, mayRead: false }]), {
    asks: 'waits',
    in: [MAIL.id],
  })
  for (const words of [
    'Do I have any invitations?',
    'Who invited me?',
    'Show me my invitations.',
    'What am I invited to?',
  ])
    assert.deepEqual(asked(words, [MAIL, CALENDAR]), { asks: 'waits', in: [CALENDAR.id] }, words)
  assert.deepEqual(asked('Do I have any invitations?', [MAIL]), { asks: 'waits', in: 'googlecalendar' })
  assert.deepEqual(waitsCalled('me', [CALENDAR]), [CALENDAR.id])
  assert.equal(
    saysNobody({ asks: 'waits', fine: ['Google Calendar'], cannot: [], isInvites: true }).says,
    'No invitations.',
  )
})

const hours = (many: number) => ({ width: many / 15 })
test('a name stands in its box only when it fits', () => {
  assert.ok(fitsIn('Dentist', hours(2.5)))
  assert.ok(!fitsIn('Meeting', hours(2.5)))
  assert.ok(fitsIn('Yoga', hours(2)))
  assert.ok(!fitsIn('Lunch with Maya', hours(4)))
  // Theirs are as wide as they're high.
  assert.ok(!fitsIn('昼ごはん', hours(2.5)))
})
