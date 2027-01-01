import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Change, newNote, nextOf } from '@kakite/core/kept/thing'
import { eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { people } from '../src/db/schema.ts'
import { setLimit, take } from '../src/limits.ts'
import { bringTogether, thingsOf } from '../src/things.ts'
import { person } from './setup.ts'

const fault = (code: string) => ({ name: 'Fault', code })
const wordsOf = async (id: string) => (await thingsOf(id).since(0)).things.map((thing) => thing.words)

test('no change is missed when many are saved at once', async () => {
  const { id } = await person(),
    mine = thingsOf(id),
    heard = new Set<string>(),
    saved = new AbortController()
  let after = 0
  const device = (async () => {
    while (!saved.signal.aborted || (await mine.since(after)).things.length)
      for (const thing of (await mine.since(after)).things) {
        assert.ok(thing.n === after + 1, `${thing.n} came after ${after}`)
        after = thing.n
        heard.add(thing.words)
      }
  })()
  await Promise.all(Array.from({ length: 40 }, (_, i) => mine.save([newNote(`note ${i}`)])))
  saved.abort()
  await device
  assert.equal(heard.size, 40)
})

test('nobody can see, change or delete what isn’t theirs', async () => {
  const [mine, theirs] = [await person(), await person()],
    note = newNote('only mine')
  await thingsOf(mine.id).save([note])
  assert.deepEqual(await wordsOf(theirs.id), [])
  await assert.rejects(thingsOf(theirs.id).save([{ ...note, words: 'taken over' }]), fault('not-yours'))
  await assert.rejects(thingsOf(theirs.id).save([{ ...note, gone: true }]), fault('not-yours'))
  assert.deepEqual(await wordsOf(mine.id), ['only mine'])
})

test('the same change sent twice is one thing', async () => {
  const { id } = await person(),
    note = newNote('once')
  await Promise.all([thingsOf(id).save([note]), thingsOf(id).save([note])])
  assert.deepEqual(await wordsOf(id), ['once'])
})

test('deleting takes the words away, and other devices hear of it', async () => {
  const { id } = await person(),
    note = newNote('a secret')
  const [saved] = await thingsOf(id).save([note])
  await thingsOf(id).save([nextOf(note, { gone: true })])
  const news = await thingsOf(id).since(saved!.n)
  assert.equal(news.things.length, 1)
  assert.deepEqual([news.things[0]!.gone, news.things[0]!.words], [true, ''])
})

test('a guest’s things all come along, behind what the account already had', async () => {
  const account = await person(),
    phone = await person({ guest: true }),
    mac = await person({ guest: true })
  await thingsOf(account.id).save([newNote('old')])
  await thingsOf(phone.id).save([newNote('phone 1')])
  await thingsOf(phone.id).save([newNote('phone 2')])
  await thingsOf(mac.id).save([newNote('mac')])
  const before = (await thingsOf(account.id).since(0)).n
  await Promise.all([bringTogether(phone.id, account.id), bringTogether(mac.id, account.id)])
  assert.deepEqual((await wordsOf(account.id)).toSorted(), ['mac', 'old', 'phone 1', 'phone 2'])
  assert.equal((await thingsOf(account.id).since(before)).things.length, 3)
  assert.deepEqual([...(await wordsOf(phone.id)), ...(await wordsOf(mac.id))], [])
})

test('moving to somebody who isn’t there loses nothing', async () => {
  const guest = await person({ guest: true })
  await thingsOf(guest.id).save([newNote('still here')])
  await assert.rejects(bringTogether(guest.id, '018f0000-0000-7000-8000-000000000000'), fault('who-is-this'))
  assert.deepEqual(await wordsOf(guest.id), ['still here'])
})

test('three are free, also when five are sent at once. Then changing and deleting still work', async () => {
  const guest = await person({ guest: true }),
    mine = thingsOf(guest.id),
    notes = Array.from({ length: 5 }, (_, i) => newNote(`${i}`))
  const answers = await Promise.allSettled(notes.map((note) => mine.save([note])))
  const kept = notes.filter((_, i) => answers[i]!.status === 'fulfilled')
  assert.equal(kept.length, 3)
  for (const answer of answers) if (answer.status === 'rejected') assert.equal(answer.reason.code, 'sign-in-first')
  const changed = nextOf(kept[0]!, { words: 'changed' })
  await mine.save([changed])
  await mine.save([nextOf(changed, { gone: true })])
  await assert.rejects(mine.save([newNote('a fourth')]), fault('sign-in-first'))
})

test('changed on two devices at once: both are kept, and sending it again doesn’t make a third', async () => {
  const { id } = await person(),
    mine = thingsOf(id),
    note = newNote('milk')
  await mine.save([note])
  const phone = nextOf(note, { words: 'milk and eggs' }),
    mac = nextOf(note, { words: 'milk and bread' })
  await mine.save([mac])
  await mine.save([phone])
  await mine.save([phone])
  assert.deepEqual((await wordsOf(id)).toSorted(), ['milk and bread', 'milk and eggs'])
})

test('a save that arrives late never undoes a newer one', async () => {
  const { id } = await person(),
    mine = thingsOf(id),
    first = newNote('first'),
    second = nextOf(first, { words: 'second' })
  await mine.save([first])
  await mine.save([second])
  await mine.save([first])
  assert.deepEqual(await wordsOf(id), ['second'])
})

test('deleted stays deleted when an old change comes in, and Undo still brings it back', async () => {
  const { id } = await person(),
    mine = thingsOf(id),
    note = newNote('a secret'),
    gone = nextOf(note, { gone: true })
  await mine.save([note])
  await mine.save([gone])
  await mine.save([note])
  await mine.save([nextOf(note, { words: 'a secret, changed offline' })])
  assert.deepEqual(await wordsOf(id), [''])
  await mine.save([nextOf(gone, { gone: false, words: 'a secret' })])
  assert.deepEqual(await wordsOf(id), ['a secret'])
})

test('deleting on one device doesn’t take what was just written on another', async () => {
  const { id } = await person(),
    mine = thingsOf(id),
    note = newNote('old words')
  await mine.save([note])
  await mine.save([nextOf(note, { words: 'new words' })])
  await mine.save([nextOf(note, { gone: true })])
  assert.deepEqual(await wordsOf(id), ['new words'])
})

test('a guest’s late save isn’t lost while they sign in, and their day comes along', async () => {
  const guest = await person({ guest: true }),
    account = await person(),
    late = newNote('just in time')
  await setLimit('signing-a-day', 100)
  await setLimit('signing-a-day-guest', 100)
  await take(guest, 'signing', 90)
  await bringTogether(guest.id, account.id)
  // It was on its way as the guest's. They're somebody with an account by now, so it's in there, and sent again it's still only one.
  await thingsOf(guest.id).save([late])
  await thingsOf(account.id).save([late])
  assert.deepEqual(await wordsOf(account.id), ['just in time'])
  await assert.rejects(take(account, 'signing', 20), { code: 'your-day-used' })
})

test('what the database can’t hold never gets that far', () => {
  assert.equal(newNote('a\0b').words, 'ab')
  assert.equal(Change.safeParse({ ...newNote('ab'), words: 'a\0b' }).success, false)
})

test('what you signed stays beside what was made of it, and goes when it’s deleted', async () => {
  const { id } = await person(),
    mine = thingsOf(id),
    note = newNote('I come two, sorry, three'),
    tidied = nextOf(note, { words: 'I’ll come at three.', body: { signed: note.words } })
  await mine.save([note])
  await mine.save([tidied])
  assert.deepEqual(
    (await mine.since(0)).things.map(({ words, body }) => [words, body]),
    [['I’ll come at three.', { signed: 'I come two, sorry, three' }]],
  )
  await mine.save([nextOf(tidied, { gone: true })])
  assert.deepEqual(
    (await mine.since(0)).things.map(({ words, body }) => [words, body]),
    [['', {}]],
  )
  assert.equal(Change.safeParse({ ...tidied, body: { signed: 'a\0b' } }).success, false)
})

test('something that was read wrong and went away again isn’t one of the three. Kept and changed, it is', async () => {
  const guest = await person({ guest: true }),
    mine = thingsOf(guest.id),
    worked = async () =>
      (await db().select({ worked: people.worked }).from(people).where(eq(people.id, guest.id)))[0]!.worked
  for (let i = 0; i < 4; i++) {
    const wrong = newNote('read wrong'),
      gone = nextOf(wrong, { gone: true })
    await mine.save([wrong])
    assert.equal(await worked(), 1)
    await mine.save([gone])
    await mine.save([gone])
    assert.equal(await worked(), 0)
  }
  const note = newNote('milk'),
    written = nextOf(note, { words: 'Milk.' })
  await mine.save([note])
  await mine.save([written, nextOf(written, { words: 'Oat milk.' })])
  assert.equal(await worked(), 1)
})
