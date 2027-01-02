// "What did Tola attach?": the right email, only what a person attached, and one file however often they ask.
import { haveThem, pretend } from './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ToPapers } from '@kakite/core/inbox/papers'
import { eq } from 'drizzle-orm'
import { connectedOf } from '../src/apps/connected.ts'
import { db } from '../src/db/index.ts'
import { files } from '../src/db/schema.ts'
import { filesOf } from '../src/files.ts'
import { paperFor, papersFor } from '../src/inbox/papers.ts'
import { named } from '../src/taken-out.ts'
import { person } from './setup.ts'

type Part = Record<string, unknown>
const DAY = 86_400_000,
  PDF = Buffer.from('%PDF-1.7 the rent'),
  piece = (partId: string, mimeType: string, filename: string, size = 20_000, cid = ''): Part => ({
    partId,
    mimeType,
    filename,
    headers: cid ? [{ name: 'Content-ID', value: cid }] : [],
    body: { attachmentId: `id-${partId}-${Math.random()}`, size },
  }),
  group = (kind: string, ...parts: Part[]): Part => ({
    partId: '',
    mimeType: `multipart/${kind}`,
    filename: '',
    body: { size: 0 },
    parts,
  }),
  WORDS: Part = { partId: '0', mimeType: 'text/plain', filename: '', body: { size: 90, data: 'SGk' } },
  LOGO = piece('1.1', 'image/png', 'embed0', 5_000, '<logo>'),
  mail = (messageId: string, days: number, payload: Part, labelIds = ['INBOX']) => ({
    messageId,
    threadId: `t-${messageId}`,
    sender: 'Tola Ade <tola@example.com>',
    messageTimestamp: new Date(Date.now() - days * DAY).toISOString(),
    labelIds,
    payload,
  })
let box: ReturnType<typeof mail>[] = [],
  lies = ''
const { did } = pretend({
    GMAIL_FETCH_EMAILS: {
      is: 'reads',
      takes: { query: {}, max_results: {}, include_payload: {} },
      does: () => ({ messages: box }),
    },
    GMAIL_FETCH_MESSAGE_BY_THREAD_ID: { is: 'reads', takes: { thread_id: {} }, does: () => ({ messages: box }) },
    GMAIL_GET_ATTACHMENT: {
      is: 'reads',
      takes: { message_id: {}, attachment_id: {}, file_name: {} },
      does: ({ file_name: name }) =>
        lies ? { file: { s3url: lies, name, mimetype: 'application/octet-stream' } } : { file: {} },
    },
  }),
  asked = (name: string) => did.filter((one) => one.name === name).map(({ args }) => args)
async function somebody(more: Parameters<typeof haveThem>[1] = {}) {
  const { id: who } = await person()
  await haveThem(who, more)
  const [one] = await connectedOf(who)
  did.length = 0
  return {
    who,
    at: one!.id,
    looks: (of: ToPapers['of'], kind: ToPapers['kind'] = 'any') =>
      papersFor(who, { do: 'papers', at: one!.id, kind, of }),
  }
}
const TOLA = { addresses: ['tola@example.com'] },
  names = (all: { all: { name: string; kind: string }[] } | null) => all?.all.map(({ name, kind }) => `${name}.${kind}`)

void test('the newest email from them that has something a person attached', async () => {
  const { looks } = await somebody()
  box = [
    // A newsletter's logo is no attachment to anybody.
    mail('logo', 1, group('alternative', WORDS, group('related', { ...WORDS, mimeType: 'text/html' }, LOGO))),
    mail('old', 9, group('mixed', WORDS, piece('1', 'application/pdf', 'Old.pdf'))),
    mail(
      'rent',
      2,
      group(
        'mixed',
        group('related', WORDS, LOGO),
        piece('2', 'application/pdf', 'Rent for 2027.pdf'),
        piece('3', 'text/calendar', 'invite.ics'),
        piece('4', 'application/pgp-signature', 'signature.asc'),
      ),
    ),
    mail('mine', 0, group('mixed', WORDS, piece('1', 'application/pdf', 'Mine.pdf')), ['SENT']),
  ]
  const found = await looks(TOLA)
  assert.deepEqual(names(found), ['Rent for 2027.pdf'])
  assert.equal(found!.by.name, 'Tola Ade')
  assert.match(found!.link!, /t-rent$/)
  assert.equal(asked('GMAIL_FETCH_EMAILS')[0]!.query, '{from:tola@example.com} has:attachment')
})
void test('a photo in the middle of what they wrote counts when there’s nothing else, and a logo never does', async () => {
  const { looks } = await somebody(),
    photo = piece('1.2', 'image/jpeg', 'IMG_1.jpg', 900_000, '<photo>')
  box = [mail('photo', 1, group('related', WORDS, LOGO, photo))]
  assert.deepEqual(names(await looks(TOLA)), ['IMG_1.jpg'])
  box = [mail('both', 1, group('mixed', group('related', WORDS, photo), piece('2', 'application/pdf', 'Plan.pdf')))]
  assert.deepEqual(names(await looks(TOLA)), ['Plan.pdf'])
  box = [mail('logo', 1, group('related', WORDS, LOGO))]
  assert.equal(await looks(TOLA), null)
})
void test('only the kind they asked for, and a name goes to Gmail as a name', async () => {
  const { looks } = await somebody()
  box = [
    mail(
      'both',
      1,
      group(
        'mixed',
        WORDS,
        piece('1', 'application/pdf', 'Plan.PDF'),
        piece('2', 'image/heic', 'IMG_2.HEIC'),
        piece('3', 'image/jpeg', ''),
      ),
    ),
  ]
  assert.deepEqual(names(await looks({ name: 'Tola" OR in:sent "' }, 'picture')), ['IMG_2.heic', 'File.jpg'])
  assert.match(
    String(asked('GMAIL_FETCH_EMAILS')[0]!.query),
    /^from:"Tola {2}OR in:sent" has:attachment \{filename:jpg /,
  )
  assert.deepEqual(names(await looks(TOLA, 'pdf')), ['Plan.pdf'])
  // Nothing that isn't an address gets into the question.
  assert.equal(await looks({ addresses: ['a b@example.com'] }), null)
})
void test('the email that lies open is the one that’s looked through', async () => {
  const { looks } = await somebody()
  box = [mail('open', 3, group('mixed', WORDS, piece('1', 'application/pdf', 'Open.pdf')))]
  assert.deepEqual(names(await looks({ thread: 't-open' })), ['Open.pdf'])
  assert.deepEqual(asked('GMAIL_FETCH_MESSAGE_BY_THREAD_ID'), [{ thread_id: 't-open' }])
})

void test('it comes here once, stays for a day, and asked again that day begins anew', async () => {
  const { who, at } = await somebody(),
    takes = {
      do: 'paper' as const,
      at,
      message: 'rent',
      part: '2',
      id: 'a-very-long-one',
      name: 'Rent for 2027.pdf',
      asked: 'What did Tola attach?',
    }
  lies = `data:application/pdf;base64,${PDF.toString('base64')}`
  const first = await paperFor(who, takes)
  assert.deepEqual([first.name, first.kind, first.outOf, first.size], ['Rent for 2027', 'pdf', 'gmail', PDF.length])
  assert.ok(Date.parse(first.until!) > Date.now() + DAY - 60_000)
  await db()
    .update(files)
    .set({ until: new Date(Date.now() + 1_000) })
    .where(eq(files.id, first.id))
  const again = await paperFor(who, { ...takes, id: 'another-one' })
  assert.equal(again.id, first.id)
  assert.ok(Date.parse(again.until!) > Date.now() + DAY - 60_000)
  assert.equal(asked('GMAIL_GET_ATTACHMENT').length, 1)
  // Kept, it stays kept.
  await filesOf(who).do({ do: 'keep', id: first.id })
  assert.equal((await paperFor(who, takes)).until, undefined)
})
void test('how it looks is drawn on their own device, once, and only a real picture counts', async () => {
  const { who, at } = await somebody(),
    { id: other } = await person(),
    JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 2, 88, 4, 176, 1, 1, 17, 0, 0, 0])
  lies = `data:application/pdf;base64,${PDF.toString('base64')}`
  const { id } = await paperFor(who, {
    do: 'paper',
    at,
    message: 'rent',
    part: '2',
    id: 'x',
    name: 'Rent.pdf',
    asked: '',
  })
  await assert.rejects(filesOf(other).drawn(id, { picture: JPEG, pages: 2 }), { code: 'not-yours' })
  const [no] = await filesOf(who).drawn(id, { picture: Buffer.from('<svg onload=alert(1)>'), pages: 2 })
  assert.deepEqual([no!.pages, no!.picture], [2, undefined])
  const [its] = await filesOf(who).drawn(id, { picture: JPEG, pages: 9 })
  assert.deepEqual([its!.pages, its!.picture], [2, { wide: 1_200, high: 600 }])
  assert.equal((await filesOf(who).part(id, 'picture')).bytes.length, JPEG.length)
})
void test('when Gmail gives nothing, or may not be looked into, nothing is kept', async () => {
  const { who, at } = await somebody(),
    takes = { do: 'paper' as const, at, message: 'm', part: '1', id: 'x', name: 'a.pdf', asked: '' }
  lies = ''
  await assert.rejects(paperFor(who, takes), { code: 'apps-down' })
  const { id: other } = await person()
  await assert.rejects(paperFor(other, takes), { code: 'not-yours' })
  const shut = await somebody({ may: { reads: 'ask', mine: 'ask', others: 'ask', gone: 'ask' } as never })
  await assert.rejects(shut.looks(TOLA), { code: 'not-yours' })
  assert.equal((await db().select().from(files).where(eq(files.owner, who))).length, 0)
})
void test('a letter from Word is one, although it’s a zip from inside', () => {
  const ZIP = Buffer.from('PK\u0003\u0004 and more', 'latin1'),
    WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  assert.deepEqual(named({ name: 'ألوان الحفلة.docx' }, ZIP), { name: 'ألوان الحفلة', kind: 'docx' })
  assert.equal(named({ name: 'Colours', mimetype: WORD }, ZIP).kind, 'docx')
  assert.equal(named({ name: 'Colours', mimetype: 'application/octet-stream' }, ZIP).kind, 'zip')
  // What an app says about it never turns a PDF into something else.
  assert.equal(named({ name: 'Colours', mimetype: WORD }, PDF).kind, 'pdf')
})
