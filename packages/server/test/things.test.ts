import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newNote } from '@kakite/core/things'
import { moveThings, thingsOf } from '../src/things.ts'
import { person } from './setup.ts'

const fault = (code: string) => ({ name: 'Fault', code })
const wordsOf = async (id: string) => (await thingsOf(id).since(0)).things.map((thing) => thing.words)

test('no change is missed when many are saved at once', async () => {
  const { id } = await person(), mine = thingsOf(id), heard = new Set<string>()
  let after = 0, saving = true
  const device = (async () => {
    while (saving || (await mine.since(after)).things.length) for (const thing of (await mine.since(after)).things) { assert.ok(thing.n === after + 1, `${thing.n} came after ${after}`); after = thing.n; heard.add(thing.words) }
  })()
  await Promise.all(Array.from({ length: 40 }, (_, i) => mine.save([newNote(`note ${i}`)])))
  saving = false
  await device
  assert.equal(heard.size, 40)
})

test('nobody can see, change or delete what isn’t theirs', async () => {
  const [mine, theirs] = [await person(), await person()], note = newNote('only mine')
  await thingsOf(mine.id).save([note])
  assert.deepEqual(await wordsOf(theirs.id), [])
  await assert.rejects(thingsOf(theirs.id).save([{ ...note, words: 'taken over' }]), fault('not-yours'))
  await assert.rejects(thingsOf(theirs.id).save([{ ...note, gone: true }]), fault('not-yours'))
  assert.deepEqual(await wordsOf(mine.id), ['only mine'])
})

test('the same change sent twice is one thing', async () => {
  const { id } = await person(), note = newNote('once')
  await Promise.all([thingsOf(id).save([note]), thingsOf(id).save([note])])
  assert.deepEqual(await wordsOf(id), ['once'])
})

test('deleting takes the words away, and other devices hear of it', async () => {
  const { id } = await person(), note = newNote('a secret')
  const [saved] = await thingsOf(id).save([note])
  await thingsOf(id).save([{ ...note, gone: true }])
  const news = await thingsOf(id).since(saved!.n)
  assert.equal(news.things.length, 1)
  assert.deepEqual([news.things[0]!.gone, news.things[0]!.words], [true, ''])
})

test('a guest’s things all come along, behind what the account already had', async () => {
  const account = await person(), phone = await person({ guest: true }), mac = await person({ guest: true })
  await thingsOf(account.id).save([newNote('old')])
  await thingsOf(phone.id).save([newNote('phone 1')])
  await thingsOf(phone.id).save([newNote('phone 2')])
  await thingsOf(mac.id).save([newNote('mac')])
  const before = (await thingsOf(account.id).since(0)).n
  await Promise.all([moveThings(phone.id, account.id), moveThings(mac.id, account.id)])
  assert.deepEqual((await wordsOf(account.id)).toSorted(), ['mac', 'old', 'phone 1', 'phone 2'])
  assert.equal((await thingsOf(account.id).since(before)).things.length, 3)
  assert.deepEqual([...(await wordsOf(phone.id)), ...(await wordsOf(mac.id))], [])
})

test('moving to somebody who isn’t there loses nothing', async () => {
  const guest = await person({ guest: true })
  await thingsOf(guest.id).save([newNote('still here')])
  await assert.rejects(moveThings(guest.id, '018f0000-0000-7000-8000-000000000000'), fault('who-is-this'))
  assert.deepEqual(await wordsOf(guest.id), ['still here'])
})

test('three are free, also when five are sent at once. Then changing and deleting still work', async () => {
  const guest = await person({ guest: true }), mine = thingsOf(guest.id), notes = Array.from({ length: 5 }, (_, i) => newNote(`${i}`))
  const answers = await Promise.allSettled(notes.map((note) => mine.save([note])))
  const kept = notes.filter((_, i) => answers[i]!.status === 'fulfilled')
  assert.equal(kept.length, 3)
  for (const answer of answers) if (answer.status === 'rejected') assert.equal(answer.reason.code, 'sign-in-first')
  await mine.save([{ ...kept[0]!, words: 'changed' }, { ...kept[1]!, gone: true }])
  await assert.rejects(mine.save([newNote('a fourth')]), fault('sign-in-first'))
})
