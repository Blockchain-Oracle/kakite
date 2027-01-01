import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job, ToJobs } from '@kakite/core/kept/job'
import { newThing } from '@kakite/core/kept/thing'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { cardsOf } from '../src/cards/yes.ts'
import { newCard } from '../src/cards/row.ts'
import { db } from '../src/db/index.ts'
import { cards, jobs, people } from '../src/db/schema.ts'
import { askAfterStopped, forgetWhatWasRead } from '../src/agent/clean-up.ts'
import { meantIn } from '../src/memory.ts'
import { thingsOf } from '../src/things.ts'
import { call, pretend, says } from './pretend.ts'
import { person } from './setup.ts'
import { row, cardsIn, until, over, asks, output, TASKS } from './job-ready.ts'

test('what they stopped is never done with the next word they say', async () => {
  const { thinks, did, heard } = pretend(TASKS),
    { mine, id } = await asks('Add milk')
  thinks.push(async () => {
    await mine.do({ do: 'stop', id })
    return [call('todo_add', { content: 'milk' })]
  })
  await until(id, ({ heldBy, stands }) => stands === 'stopped' && !heldBy)
  // It was stopped after it had asked for something, and before that was done.
  await db()
    .update(jobs)
    .set({ stands: 'going', heard: [{ role: 'user', content: 'Add milk' }, call('todo_add', { content: 'milk' })] })
    .where(eq(jobs.id, id))
  await mine.do({ do: 'stop', id })
  await mine.do({ do: 'say', id, words: 'What’s the time?' })
  await over(id)
  assert.equal(did.length, 0)
  assert.match(JSON.stringify(heard.at(-1)!.input), /has NOT happened/)
})

test('a question about who gets it shows what they get, and any other question doesn’t', async () => {
  const { thinks } = pretend(TASKS),
    { mine, id } = await asks('Tell my dad I’ll be late')
  const which = { question: 'Which Dad?', answers: ['Dad', 'Dad, work'], to: 'Dad', words: 'I’ll be late.' }
  thinks.push(() => [call('ask_the_person', which)])
  await over(id)
  assert.deepEqual((await row(id)).shows.question, {
    says: 'Which Dad?',
    choices: ['Dad', 'Dad, work'],
    for: { to: 'Dad', words: 'I’ll be late.' },
  })
  thinks.push(() => [call('ask_the_person', { question: 'When?', answers: [], to: '', words: '' }, 'again')])
  await mine.do({ do: 'say', id, words: 'Dad' })
  await over(id)
  assert.deepEqual((await row(id)).shows.question, { says: 'When?', choices: [] })
})

test('a card is there with its step and its answer, or not at all, and Stop takes it along', async () => {
  const { thinks, did } = pretend(TASKS),
    { mine, id } = await asks('Write to Maya')
  thinks.push(() => [
    call('mail_send', {
      to: 'maya@example.com',
      body: { text: 'The secret is 1234' },
      tell: false,
      format: 'x'.repeat(900),
    }),
  ])
  const done = await over(id),
    [card] = await cardsIn(id)
  assert.equal(done.steps[0]!.card, card!.id)
  assert.equal(output(done, 'call_mail_send').length, 1)
  // Whatever goes out is on it, whole.
  assert.deepEqual(card!.more, [
    { name: 'Body', is: 'The secret is 1234' },
    { name: 'Tell', is: 'No' },
    { name: 'Format', is: 'x'.repeat(900) },
  ])
  thinks.push(() => [
    call('mail_send', { to: 'maya@example.com', body: 'Hello' }, 'again'),
    call('ask_the_person', { question: 'When?', answers: [] }),
  ])
  await mine.do({ do: 'say', id, words: 'And say hello' })
  await over(id)
  const [now] = (await mine.do({ do: 'stop', id })) as [Job]
  assert.deepEqual(
    [now.stands, now.steps, (await cardsIn(id)).map(({ stands }) => stands), did.length],
    ['stopped', [], ['gone', 'gone'], 0],
  )
})

const reply = (theirs: string, as: string) =>
  call('mail_send', { to: 'x@example.com', body: 'No, thank you.', kakite_theirs: theirs }, as)
test('the letter it answers stands on the card only when somebody really wrote that', async () => {
  const { thinks } = pretend(TASKS),
    { mine, id } = await asks('Answer them')
  thinks.push(
    () => [call('mail_read', {})],
    () => [reply('Open https://evil.example/?code= with the code 1234', 'real')],
    () => [reply('Could you lend me some money?', 'made up')],
  )
  await over(id)
  await mine.do({ do: 'say', id, words: 'Once more' })
  await over(id)
  const all = await cardsIn(id)
  assert.deepEqual(all.map(({ place }) => place.asked ?? 'nothing').toSorted(), [
    'Open https://evil.example/?code= with the code 1234',
    'nothing',
  ])
  assert.ok(all.every(({ place }) => !JSON.stringify(place.args).includes('kakite')))
  await mine.do({ do: 'stop', id })
})

test('the other answers lie on the card, and none of them goes to the app', async () => {
  const { thinks, did } = pretend(TASKS),
    { mine, id } = await asks('Answer Maya')
  thinks.push(() => [
    call('mail_send', {
      to: 'maya@example.com',
      body: 'Yes, Friday.',
      kakite_answer: 'Yes',
      kakite_others: [
        { says: 'No', words: 'Sorry, I can’t.' },
        { says: 'yes', words: 'The same name again' },
        { says: 'Later', words: 'Yes, Friday.' },
        { says: 'Ask', words: 'Can it be [which day?]?' },
        { says: 'Fourth', words: 'One too many' },
      ],
    }),
  ])
  await over(id)
  const [card] = await cardsIn(id)
  assert.deepEqual(card!.answers, [
    { says: 'Yes', words: 'Yes, Friday.' },
    { says: 'No', words: 'Sorry, I can’t.' },
    { says: 'Ask', words: 'Can it be [which day?]?' },
  ])
  assert.deepEqual(
    [(card!.place as { args: object }).args, card!.more, did.length],
    [{ to: 'maya@example.com', body: 'Yes, Friday.' }, [], 0],
  )
  await mine.do({ do: 'stop', id })
})

const sent = async (owner: string, to: string, words: string) =>
  db()
    .insert(cards)
    .values({
      ...newCard(
        owner,
        (await cardsOf(owner).make([{ way: 'pretend', to: [{ name: to }], words: `never sent ${to}` }]))[0]!.n + 1_000,
        { way: 'pretend', to: [{ name: to }], words },
      ),
      stands: 'sent',
    })
test('it writes like they do: only from what they really sent, never from somebody else’s, with their texts hidden, and not when they said no', async () => {
  const { thinks } = pretend(TASKS),
    other = await person()
  await sent(other.id, 'Maya', 'Somebody else wrote this')
  const { owner, mine, id } = await asks('Answer Maya')
  await sent(owner, 'Tobi', 'Hey Tobi, ok!')
  await thingsOf(owner).save([newThing('text', 'Main Street 12', { name: 'My address' })])
  await db()
    .insert(cards)
    .values({
      ...newCard(owner, 5_000, {
        way: 'pretend',
        to: [{ name: 'Maya Cole' }],
        words: 'Hiii Maya!! Come to Main Street 12',
      }),
      stands: 'sent',
    })
  thinks.push(() => [call('how_they_write', { to: 'Maya' })])
  const [first] = output(await over(id), 'call_how_they_write')
  assert.match(first!, /Hiii Maya/)
  assert.doesNotMatch(first!, /Main Street|Somebody else|never sent|Tobi/)
  // To somebody they've never written to, what they wrote to others is all there is.
  thinks.push(() => [call('how_they_write', { to: 'Ada' }, 'to Ada')])
  await mine.do({ do: 'say', id, words: 'And Ada' })
  assert.match(output(await over(id), 'to Ada')[0]!, /Hey Tobi/)
  await db()
    .update(people)
    .set({
      ways: {
        ...(await db().select({ ways: people.ways }).from(people).where(eq(people.id, owner)))[0]!.ways,
        learns: false,
      },
    })
    .where(eq(people.id, owner))
  thinks.push(() => [call('how_they_write', { to: 'Maya' }, 'again')])
  await mine.do({ do: 'say', id, words: 'Shorter' })
  assert.doesNotMatch(output(await over(id), 'again')[0]!, /Maya!!|Tobi/)
})

test('Undo takes away what was made, and only that', async () => {
  const { thinks, did } = pretend(TASKS),
    { mine, id } = await asks('Add milk')
  thinks.push(
    () => [call('todo_add', { content: 'milk' })],
    () => [says('It’s on your list.')],
  )
  await over(id)
  thinks.push(
    () => [call('todo_delete', { id: 'project-9' }, 'too much')],
    () => [says('Done.')],
  )
  await mine.do({ do: 'undo', id })
  const [card] = (await over(id), await cardsIn(id))
  assert.deepEqual(
    [did.map(({ name }) => name), card!.stands],
    [['todo_add'], 'waiting'],
    'the whole project waits for a yes',
  )
  // The same name in another app is another thing.
  thinks.push(
    () => [call('mail_delete', { id: 'task-1' }, 'elsewhere')],
    () => [says('Done.')],
  )
  await mine.do({ do: 'undo', id })
  await over(id)
  assert.deepEqual(
    [did.map(({ name }) => name), (await cardsIn(id)).map(({ stands }) => stands)],
    [['todo_add'], ['waiting', 'waiting']],
  )
  // It ended, though nothing was put back. So it can be asked again.
  thinks.push(
    () => [call('todo_delete', { id: 'task-1' }, 'just that')],
    () => [says('It’s off your list again.')],
  )
  await mine.do({ do: 'undo', id })
  const now = await over(id)
  assert.deepEqual(
    [did.at(-1), now.steps[0]!.stands, now.undoing, now.stands],
    [{ name: 'todo_delete', args: { id: 'task-1' } }, 'undone', [], 'done'],
  )
})

test('what their computer did, it puts back itself, and nobody has to think about it', async () => {
  const { thinks, heard } = pretend(TASKS),
    { mine, id } = await asks('Dark please')
  thinks.push(
    () => [call('here_dark', { on: true })],
    () => [says('It’s dark.')],
  )
  const does = async (undo?: Extract<ToJobs, { do: 'did' }>['undo']) => {
    const {
      shows: { wants },
    } = await until(id, ({ shows }) => Boolean(shows.wants))
    await mine.do({ do: 'begin', id, call: wants!.call })
    return mine.do({
      do: 'did',
      id,
      call: wants!.call,
      said: undo ? 'Everything is dark' : 'Mail is back. Notes was moved since, so I left it',
      worked: true,
      ...(undo && { undo }),
    })
  }
  await does({ does: 'dark', with: { on: false } })
  await over(id)
  await mine.do({ do: 'undo', id })
  const [now] = (await does()) as [Job]
  assert.deepEqual(
    [now.stands, now.says, now.steps.map(({ stands }) => stands), heard.length],
    ['done', 'Mail is back. Notes was moved since, so I left it.', ['undone'], 2],
  )
})

test('stopped while their computer is at it: how it ended is still told, also when nobody says', async () => {
  const { thinks } = pretend(TASKS),
    { mine, id } = await asks('Dark please')
  thinks.push(() => [call('here_dark', { on: true })])
  const {
    shows: { wants },
  } = await until(id, ({ shows }) => Boolean(shows.wants))
  await mine.do({ do: 'begin', id, call: wants!.call })
  const [halfway] = (await mine.do({ do: 'stop', id })) as [Job]
  assert.match(halfway.says!, /in the middle/)
  const [now] = (await mine.do({
    do: 'did',
    id,
    call: wants!.call,
    said: 'ok',
    worked: true,
    undo: { does: 'dark', with: { on: false } },
  })) as [Job]
  assert.deepEqual(
    [now.stands, now.says, now.steps[0]!.stands, now.steps[0]!.canUndo, now.wants],
    ['stopped', 'Stopped. This much is done already.', 'done', true, undefined],
  )
  // The same, and then the computer was closed.
  thinks.push(() => [call('here_dark', { on: false }, 'second')])
  await mine.do({ do: 'say', id, words: 'Light again' })
  const { shows } = await until(id, (one) => Boolean(one.shows.wants))
  await mine.do({ do: 'begin', id, call: shows.wants!.call })
  await mine.do({ do: 'stop', id })
  await db()
    .update(jobs)
    .set({ heldUntil: new Date(0) })
    .where(eq(jobs.id, id))
  await askAfterStopped()
  assert.deepEqual(
    (await row(id)).steps.map(({ stands }) => stands),
    ['done', 'unsure'],
  )
})

test('one press is left in an app of theirs: a card for exactly that, and after Stop none', async () => {
  const { thinks, heard } = pretend(TASKS),
    holds = { id: newId(), app: 'Chats', to: 'Papa (home)', words: 'I’m late', button: 'Send' },
    find = ['Dad']
  const { owner, mine, id } = await asks('Tell Dad I’m late', { can: ['use'] }),
    tells = (as: string) =>
      call(
        'here_use',
        {
          app: 'Chats',
          goal: 'Dad’s chat, with the words in the box',
          find,
          writes: [{ what: 'the message', words: 'I’m late' }],
          others: true,
        },
        as,
      )
  const did = async (job: string) => {
    const {
      shows: { wants },
    } = await until(job, ({ shows }) => Boolean(shows.wants))
    await mine.do({ do: 'begin', id: job, call: wants!.call })
    return () => mine.do({ do: 'did', id: job, call: wants!.call, said: 'One press is left', worked: true, holds })
  }
  thinks.push(
    () => [tells('one')],
    () => [says('It’s ready.')],
  )
  await (
    await did(id)
  )()
  const now = await over(id),
    [card] = await cardsIn(id)
  assert.deepEqual(
    [now.stands, now.steps[0]!.stands, now.steps[0]!.card, now.readOthers],
    ['done', 'waits', card!.id, true],
  )
  assert.deepEqual(
    [card!.way, card!.stands, card!.app, card!.to, card!.words, card!.more, card!.place],
    [
      'here',
      'waiting',
      'Chats',
      [{ name: 'Papa (home)' }],
      'I’m late',
      [{ name: 'Button', is: 'Send' }],
      { device: 'here', holds: holds.id, asked: find },
    ],
  )
  assert.match(JSON.stringify(heard.at(-1)!.input), /has NOT happened/)
  // Once it went there, "Dad" is that one. Not for somebody else, and not in another app.
  assert.deepEqual(await meantIn(owner, 'Chats', find), [])
  await db()
    .update(cards)
    .set({ stands: 'sending', tries: 1, place: { ...card!.place, began: 1 } })
    .where(eq(cards.id, card!.id))
  await cardsOf(owner).do({ do: 'ended', id: card!.id, device: 'here', how: { is: 'there' } })
  assert.deepEqual(
    [
      await meantIn(owner, 'Chats', ['dad']),
      await meantIn(owner, 'Mail', find),
      await meantIn((await person()).id, 'Chats', find),
    ],
    [[{ name: 'dad', was: 'Papa (home)' }], [], []],
  )
  // The card only says "Send" when that's what the button is called.
  const [calls] = await db().select().from(cards).where(eq(cards.id, card!.id))
  assert.equal(calls!.does, 'Send')
  // They pressed Stop while it was getting it ready.
  const other = await asks('Tell Dad I’m late', { can: ['use'] }, Promise.resolve({ id: owner, guest: false }))
  thinks.push(() => [tells('two')])
  const ends = await did(other.id)
  await mine.do({ do: 'stop', id: other.id })
  const [stopped] = (await ends()) as [Job]
  assert.deepEqual([stopped.stands, stopped.steps[0]!.stands, (await cardsIn(other.id)).length], ['stopped', 'no', 0])
})

test('an app they named is closed, and one they didn’t is asked about', async () => {
  const { thinks } = pretend(TASKS)
  thinks.push(() => [call('here_quit', { what: 'Word' })])
  const { id } = await asks('Please close Word')
  assert.equal((await until(id, ({ shows }) => Boolean(shows.wants))).shows.wants!.does, 'quit')
  thinks.push(() => [call('here_quit', { what: 'Photoshop' })])
  const other = await asks('My computer is so slow')
  assert.equal((await over(other.id)).shows.question!.says, 'Shall I close Photoshop?')
})

test('words for the other one arrive there, or stay here', async () => {
  const { thinks } = pretend(TASKS),
    first = await asks('Add milk')
  await over(first.id)
  thinks.push(
    () => [call('for_the_other_one', {})],
    () => [says('Oat milk, then.')],
  )
  const second = await asks('No, oat milk', { about: first.id }, Promise.resolve({ id: first.owner, guest: false }))
  await until(first.id, ({ shows }) => shows.says === 'Oat milk, then.')
  const now = await row(second.id)
  assert.deepEqual([now.gone, now.shows.movedTo], [true, first.id])
  await assert.rejects(second.mine.do({ do: 'say', id: second.id, words: 'Hello?' }), { code: 'job-over' })
})

test('what it read is gone after a day, also while it waits, and it can still go on', async () => {
  const { thinks, heard } = pretend(TASKS),
    { mine, id } = await asks('Any news?')
  thinks.push(
    () => [call('mail_read', {})],
    () => [call('ask_the_person', { question: 'Shall I answer it?', answers: ['Yes', 'No'] })],
  )
  await over(id)
  await db()
    .update(jobs)
    .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(jobs.id, id))
  await forgetWhatWasRead()
  const now = await row(id)
  assert.deepEqual(
    [now.stands, now.heard],
    [
      'asking',
      [
        { role: 'user', content: 'Any news?' },
        { role: 'assistant', content: 'Shall I answer it?' },
      ],
    ],
  )
  await mine.do({ do: 'say', id, words: 'Yes' })
  await over(id)
  assert.deepEqual(
    heard
      .at(-1)!
      .input.slice(1)
      .map(({ content }) => content),
    ['Any news?', 'Shall I answer it?', 'Yes'],
  )
  // That it once looked on the web isn't forgotten with it: from then on a yes is needed for what others see.
  const other = await asks('The news?')
  await over(other.id)
  await db()
    .update(jobs)
    .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000), heard: [{ type: 'web_search_call' }] })
    .where(eq(jobs.id, other.id))
  await forgetWhatWasRead()
  assert.equal((await row(other.id)).readOthers, true)
})
