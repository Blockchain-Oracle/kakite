import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LINK } from '@kakite/core/link/numbers'
import { isTalkCode } from '@kakite/core/link/says'
import { eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { people, talkLinks } from '../src/db/schema.ts'
import { hearingPassOf } from '../src/live-pass.ts'
import {
  behindTalk,
  endTalkLink,
  findTalk,
  forgetTalkLinks,
  makeTalkLink,
  paysForHearing,
  talkLinkOf,
} from '../src/talk-link.ts'
import { whereFrom } from '../src/where-from.ts'
import { person } from './setup.ts'

const DAY_MS = 86_400_000

test('one link at a time, also when it’s asked for many times at once, and only its owner ends it', async () => {
  const mine = (await person()).id,
    theirs = (await person()).id
  const all = await Promise.all(Array.from({ length: 6 }, () => makeTalkLink(mine))),
    [link] = all
  assert.equal(new Set(all.map(({ code }) => code)).size, 1)
  assert.ok(isTalkCode(link!.code) && link!.address.endsWith(`/t/${link!.code}`))
  assert.equal((await behindTalk(link!.code))?.owner, mine)
  assert.equal(await behindTalk('never-was-there'), undefined)

  await endTalkLink(theirs, link!.code)
  assert.equal((await behindTalk(link!.code))?.isOver, false)
  await endTalkLink(mine, link!.code)
  await endTalkLink(mine, link!.code)
  assert.equal((await behindTalk(link!.code))?.isOver, true)
  assert.equal(await talkLinkOf(mine), undefined)
  // The next talk has its own, so whoever has the old one can't come in.
  assert.notEqual((await makeTalkLink(mine)).code, link!.code)
})

test('only the first name goes along, and none of a guest', async () => {
  const kemi = (await person()).id,
    guest = (await person({ guest: true })).id
  await db().update(people).set({ name: 'Kemi Adeyemi' }).where(eq(people.id, kemi))
  assert.equal((await behindTalk((await makeTalkLink(kemi)).code))?.from, 'Kemi')
  assert.equal((await behindTalk((await makeTalkLink(guest)).code))?.from, undefined)
})

test('a link nobody ended is over after a month, its page says so for a while, and then it’s gone', async () => {
  const mine = (await person()).id,
    { code } = await makeTalkLink(mine),
    now = Date.now(),
    later = (days: number) => new Date(now + days * DAY_MS)
  await forgetTalkLinks(later(LINK.lastsDays - 1))
  assert.equal((await behindTalk(code))?.isOver, false)
  await forgetTalkLinks(later(LINK.lastsDays + 1))
  assert.equal((await behindTalk(code))?.isOver, true)
  await forgetTalkLinks(later(LINK.lastsDays + LINK.saysSoDays + 2))
  assert.equal(await behindTalk(code), undefined)
  // Whoever deletes themselves takes it along.
  const next = await makeTalkLink(mine)
  await db().delete(people).where(eq(people.id, mine))
  assert.equal((await db().select().from(talkLinks).where(eq(talkLinks.code, next.code))).length, 0)
})

test('after too many wrong guesses from one place, a right one says nothing either', async () => {
  const { code } = await makeTalkLink((await person()).id),
    here = `here ${code}`
  assert.notEqual(await findTalk(code, here), 'wait')
  let wrong = 0
  while (wrong < 200 && (await findTalk('never-was-there', here)) === undefined) wrong += 1
  assert.equal(wrong, 60)
  assert.equal(await findTalk(code, here), 'wait')
  assert.notEqual(await findTalk(code, `somewhere else ${code}`), 'wait')
  // What somebody writes in front of their own address changes nothing.
  assert.deepEqual(
    [whereFrom('1.1.1.1, 9.9.9.9'), whereFrom(['1.1.1.1', '9.9.9.9']), whereFrom(null), whereFrom('', '::1')],
    ['9.9.9.9', '9.9.9.9', 'nobody knows', '::1'],
  )
})

test('a sentence of somebody who was let in is heard again on the owner’s account, and of nobody else (rule 19)', async () => {
  const mine = await person({ guest: true }),
    link = await makeTalkLink(mine.id),
    other = await makeTalkLink((await person()).id)
  assert.equal(link.pass, hearingPassOf(link.code))
  assert.deepEqual(await paysForHearing(link.code, link.pass), { id: mine.id, guest: true })
  for (const [code, pass] of [
    [link.code, ''],
    [link.code, other.pass],
    ['never-was-there', hearingPassOf('never-was-there')],
  ] as const)
    await assert.rejects(paysForHearing(code, pass), { code: 'not-yours' })
  await endTalkLink(mine.id, link.code)
  await assert.rejects(paysForHearing(link.code, link.pass), { code: 'not-yours' })
})
