// "What did Tola attach?": which sentences mean it, what stands beside a paper, and what somebody else has to read.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { whoseAre } from '../../src/inbox/papers-of.ts'
import { asksAttached, paperCalled, saysNoPaper, saysPaper, saysPapers, tellsPapers } from '../../src/inbox/papers.ts'
import { orderIn } from '../../src/sentence/order-in.ts'

const GMAIL = '11111111-1111-4111-8111-111111111111',
  SLACK = '33333333-3333-4333-8333-333333333333',
  one = (id: string, app: string) => ({ id, app, mayRead: true }),
  here = (mine = [one(GMAIL, 'gmail')], more = {}) => ({
    now: Date.parse('2026-12-30T16:48:00Z'),
    zone: 'Africa/Lagos',
    apps: ['Notes', 'Files'],
    people: [],
    mine,
    ...more,
  }),
  means = (said: string, mine?: ReturnType<typeof one>[], more?: object) => orderIn(said, here(mine, more))

void test('whoever attached something, in the words people have for that', () => {
  for (const [said, from] of [
    ['What did Tola attach?', 'Tola'],
    ['What did Tola attach to the email?', 'Tola'],
    ['what has Tola attached', 'Tola'],
    ['Kakite, what did the landlord attach to his last email?', 'the landlord'],
    ['What did my landlord attach?', 'my landlord'],
    ['Did Tola Ade attach anything?', 'Tola Ade'],
    ['Did Tola attach a file?', 'Tola'],
    ['Which file did Tola attach?', 'Tola'],
    ['Show me what Tola attached.', 'Tola'],
    ['Can you show me the attachment from Tola?', 'Tola'],
    ['Open the attachment from Greenfield School', 'Greenfield School'],
    ['Show me the files Tola attached.', 'Tola'],
    ['Show me all the attachments from Tola', 'Tola'],
    ['Show me the document in the email from Tola.', 'Tola'],
    ['What’s attached to the last email from Tola?', 'Tola'],
    ['What’s in the attachment from Tola?', 'Tola'],
  ] as const)
    assert.deepEqual(means(said), { deed: 'attached', with: { kind: 'any', from, in: [GMAIL] } }, said)
})
void test('only the photos, or only the PDF', () => {
  for (const said of [
    'Which photos did Mum attach?',
    'Show me the pictures in the email from Mum.',
    'Did Mum attach any pictures?',
  ])
    assert.deepEqual(means(said)?.with, { kind: 'picture', from: 'Mum', in: [GMAIL] }, said)
  for (const said of [
    'Open the PDF Mum attached',
    'Show me the pdf attachment from Mum',
    'Show me the PDF from the last email from Mum',
  ])
    assert.deepEqual(means(said)?.with, { kind: 'pdf', from: 'Mum', in: [GMAIL] }, said)
})
void test('a file can lie anywhere, and whoever isn’t named has to be found out', () => {
  for (const said of [
    'Show me the file from Tola.',
    'Show me the photos from Tola.',
    'What did Tola send me?',
    'What did she attach?',
    'What did Tola and Maya attach?',
    'What did Tola attach if it’s about the rent?',
    'Show me the contract Tola attached.',
    'Attach the rent to my answer.',
    'What did I attach?',
    'Send Tola the attachment from Maya.',
  ])
    assert.equal(means(said), undefined, said)
  // In a chat it can be a question to the other person.
  assert.equal(means('What did Tola attach?', undefined, { isInBox: true }), undefined)
})
void test('only where emails come. With nothing connected it says what’s missing', () => {
  assert.equal(means('What did Tola attach?', [])?.with.in, 'gmail')
  assert.deepEqual(means('What did Tola attach?', [one(GMAIL, 'gmail'), one(SLACK, 'slack')])?.with.in, [GMAIL])
})

void test('with the email open nobody has to be named', () => {
  for (const said of [
    'What’s attached?',
    'What did she attach?',
    'What did he attach to it?',
    'Show me the attachment.',
    'Open the file she sent me',
    'Is anything attached?',
    'What’s in the attachment?',
    'Show me what they attached.',
  ])
    assert.equal(asksAttached(said), 'any', said)
  assert.equal(asksAttached('Show me the photos.'), 'picture')
  assert.equal(asksAttached('Open the PDF, please.'), 'pdf')
  // These are an answer to whoever wrote.
  for (const said of [
    'I can’t open the attachment.',
    'What did you attach?',
    'The attachment is empty.',
    'Show me tomorrow.',
    'Thanks for the photos!',
  ])
    assert.equal(asksAttached(said), undefined, said)
})

void test('what stands beside it says who it’s from and how long it is', () => {
  assert.equal(saysPaper('Tola', { kind: 'pdf', pages: 2 }), 'From Tola, two pages.')
  assert.equal(saysPaper('Tola', { kind: 'pdf', pages: 1 }), 'From Tola, one page.')
  assert.equal(saysPaper('your landlord', { kind: 'pdf', pages: 40 }), 'From your landlord, 40 pages.')
  assert.equal(saysPaper('Tola', { kind: 'pdf' }), 'From Tola, a PDF.')
  assert.equal(saysPaper('Tola', { kind: 'xlsx' }), 'From Tola, an Excel sheet.')
  assert.equal(saysPaper('Mum', { kind: 'heic' }), 'From Mum, a picture.')
  assert.equal(saysPapers('Mum', [{ kind: 'jpg' }, { kind: 'png' }]), 'Two pictures from Mum')
  assert.equal(saysPapers('Sam', [{ kind: 'pdf' }, { kind: 'xlsx' }, { kind: 'png' }]), 'Three files from Sam')
})
void test('when there’s nothing it says where somebody looked', () => {
  assert.deepEqual(saysNoPaper('any', 'Tola', ['Gmail']), {
    says: 'I found nothing attached from Tola.',
    small: 'I looked in your Gmail.',
  })
  assert.equal(saysNoPaper('pdf', 'Tola', ['Gmail']).says, 'I found no PDF from Tola.')
  assert.deepEqual(saysNoPaper('any', undefined, ['Gmail']), { says: 'Nothing’s attached to it.' })
})
void test('one of several by its place or its name', () => {
  const names = ['Rent for 2027', 'Floor plan', 'Floor plan']
  assert.equal(paperCalled('The second one.', names), 1)
  assert.equal(paperCalled('Open the rent for 2027', names), 0)
  assert.equal(paperCalled('Floor plan', names), undefined)
  assert.equal(paperCalled('How much is it?', names), undefined)
})
void test('whoever thinks hears what lies there, and nothing of what’s in it', () => {
  assert.equal(
    tellsPapers('Two files from Sam', [
      { name: 'Invoice', kind: 'pdf' },
      { name: 'Hours', kind: 'xlsx' },
    ]),
    'Showed them what was attached: Two files from Sam. Invoice.pdf, Hours.xlsx. They see them in front of them and haven’t opened one.',
  )
})

const person = (words: string, at: { app: string; address?: string }[] = [], name?: string) => ({
  id: words,
  words,
  body: { at, ...(name && { name }) },
})
void test('whoever they know is looked for by the address, and a name nobody has by the name', () => {
  const people = [
    person('Tola', [
      { app: 'Gmail', address: 'Tola@example.com' },
      { app: 'Outlook', address: 'tola@work.example' },
    ]),
    person('Your landlord', [{ app: 'Gmail', address: 'house@example.com' }], 'Ben Ade'),
    person('Mum', [{ app: 'WhatsApp' }]),
    person('Sam', [{ app: 'Slack' }], 'Sam Okoro'),
    person('Maya Cole', [{ app: 'Gmail', address: 'maya@example.com' }]),
    person('Maya Ade', [{ app: 'Gmail', address: 'other@example.com' }]),
  ] as unknown as Parameters<typeof whoseAre>[1]
  assert.deepEqual(whoseAre('tola', people), {
    of: { addresses: ['tola@example.com', 'tola@work.example'] },
    by: 'Tola',
  })
  for (const said of ['my landlord', 'the landlord', 'Ben Ade'])
    assert.deepEqual(whoseAre(said, people), { of: { addresses: ['house@example.com'] }, by: 'your landlord' }, said)
  assert.deepEqual(whoseAre('Sam', people), { of: { name: 'Sam Okoro' }, by: 'Sam' })
  assert.deepEqual(whoseAre('Greenfield School', people), { of: { name: 'Greenfield School' } })
  assert.deepEqual(whoseAre('The New York Times', people), { of: { name: 'The New York Times' } })
  // Somebody has to find out: two of them, one without an address, and words that are nobody's name.
  for (const said of ['Maya', 'Mum', 'my boss', 'the school', 'my bank'])
    assert.equal(whoseAre(said, people), undefined, said)
})
