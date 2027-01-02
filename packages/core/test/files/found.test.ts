// Which file somebody means by its name (rule 13).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CANT_LOOK,
  asTheySayIt,
  fileAbout,
  filesMeant,
  saysNoFile,
  saysWhere,
  saysWhichFile,
  tellApart,
  wordsIn,
  type Candidate,
  type ToFind,
} from '../../src/files/found.ts'

const NOW = new Date('2026-12-30T17:48:00'),
  file = (
    name: string,
    folder = 'Downloads',
    at = '2026-12-03T10:00:00',
    more: Partial<Candidate> = {},
  ): Candidate => ({
    id: `${folder}/${name}`,
    name,
    kind: 'pdf',
    folder,
    at,
    ...more,
  }),
  names = (all: readonly { name: string }[]) => all.map(({ name }) => name),
  meant = (name: string, all: Candidate[], more: Partial<ToFind> = {}) =>
    names(filesMeant(all, { name, newest: false, fits: 'any', ...more }))

test('the words in a name, however somebody wrote it', () => {
  for (const name of ['Mom’s card', 'Moms_card', 'momsCard', "mom's-card"])
    assert.deepEqual(wordsIn(name), ['moms', 'card'])
  assert.deepEqual(wordsIn('CV2026final'), ['cv', '2026', 'final'])
  assert.deepEqual(wordsIn('Übersicht Café'), ['ubersicht', 'cafe'])
})

test('all the words they said are in it, whole ones', () => {
  const all = ['Contract Sam 2026', 'Contracts', 'Contractor list', 'Sam'].map((name) => file(name))
  assert.deepEqual(meant('contract', all), ['Contracts'])
  assert.deepEqual(meant('contract with Sam', all), ['Contract Sam 2026'])
  assert.deepEqual(meant('cont', all), [])
  // What stands behind the dot can be said too.
  assert.deepEqual(meant('contract pdf', all), ['Contracts'])
  assert.deepEqual(meant('Contracts.pdf', all), ['Contracts'])
  assert.deepEqual(meant('shopping list', [file('shoppinglist')]), ['shoppinglist'])
})

test('one that’s called exactly that comes before all that only have it in their name, and a copy of it counts', () => {
  const all = ['CV', 'CV (1)', 'CV copy', 'CV of Maya'].map((name) => file(name))
  assert.deepEqual(meant('CV', all), ['CV', 'CV (1)', 'CV copy'])
  // Nobody said that it's a file.
  assert.deepEqual(meant('CV', [file('CV of Maya')], { fits: 'whole' }), [])
})

test('with a name alone a few can be meant, and with many it’s something else', () => {
  const few = ['Mom card blue', 'Mom card red'].map((name) => file(name)),
    many = [...few, file('Mom card old'), file('Mom card new')]
  assert.deepEqual(meant('Mom card', few, { fits: 'close' }), ['Mom card blue', 'Mom card red'])
  assert.deepEqual(meant('Mom card', many, { fits: 'close' }), [])
  assert.equal(meant('Mom card', many).length, 4)
  // Unless they're all called exactly that.
  assert.equal(
    meant(
      'CV',
      ['a', 'b', 'c', 'd'].map((folder) => file('CV', folder)),
      { fits: 'close' },
    ).length,
    4,
  )
})

test('the newest first, and of “my latest screenshot” only that one', () => {
  const old = file('Screenshot 1', 'Desktop', '2026-12-01T09:00:00'),
    fresh = file('Screenshot 2', 'Desktop', '2026-12-30T09:00:00')
  assert.deepEqual(meant('', [old, fresh], { newest: true }), ['Screenshot 2'])
  assert.deepEqual(meant('screenshot', [old, fresh]), ['Screenshot 2', 'Screenshot 1'])
})

test('what belongs to something they program only counts when there’s nothing else', () => {
  const work = file('Card', 'src', '2026-12-30T09:00:00', { isWork: true })
  assert.deepEqual(
    filesMeant([work, file('Card')], { name: 'card', newest: false, fits: 'any' })[0]?.folder,
    'Downloads',
  )
  assert.deepEqual(filesMeant([work], { name: 'card', newest: false, fits: 'any' }), [
    { id: 'src/Card', name: 'Card', kind: 'pdf', folder: 'src', at: '2026-12-30T09:00:00' },
  ])
})

test('two of one name are told apart by their folder, others by their name', () => {
  const same = [file('Card', 'Desktop', '2026-12-30T11:37:00', { isChanged: true }), file('Card')]
  assert.deepEqual(names(tellApart(same, NOW)), ['Desktop', 'Downloads'])
  // As it stands in the prototype.
  assert.equal(tellApart(same, NOW)[0]!.when, 'Today, you changed it')
  assert.deepEqual(names(tellApart([file('CV 2025'), file('CV 2026')], NOW)), ['CV 2025', 'CV 2026'])
  assert.match(tellApart([file('CV 2025'), file('CV 2026')], NOW)[0]!.when, /^Downloads, /)
  const twice = [
    file('Logo', 'assets', undefined, { inside: 'Bakery' }),
    file('Logo', 'assets', undefined, { inside: 'Shop' }),
  ]
  assert.deepEqual(names(tellApart(twice, NOW)), ['assets in Bakery', 'assets in Shop'])
})

test('it’s asked in their words', () => {
  assert.equal(saysWhichFile(asTheySayIt('Open Mom’s card.', 'Mom’s card'), true), 'Which one is Mom’s card now?')
  assert.equal(saysWhichFile(asTheySayIt('Open my CV', 'CV')), 'Which one is your CV?')
  assert.equal(saysWhichFile(asTheySayIt('Where’s the contract?', 'contract')), 'Which one is the contract?')
  assert.equal(saysWhichFile(asTheySayIt('Open the file called contract', 'contract')), 'Which one is “contract”?')
})

test('where it lies, and that there’s none, in words', () => {
  assert.equal(saysWhere({ name: 'CV', kind: 'pdf', folder: 'Downloads' }), '“CV.pdf” is in Downloads.')
  assert.equal(
    saysWhere({ name: 'CV', kind: 'pdf', folder: 'Jobs', inside: 'Documents' }),
    '“CV.pdf” is in Jobs, in Documents.',
  )
  assert.equal(saysWhere({ name: 'Tax 2.0', kind: '', folder: 'Desktop' }), '“Tax 2.0” is on your desktop.')
  assert.equal(saysNoFile({ name: 'CV', kind: 'any' }), 'There’s no file called “CV” on this computer.')
  assert.equal(saysNoFile({ name: '', kind: 'screenshot' }), 'There’s no screenshot on this computer.')
  assert.equal(
    saysNoFile({ name: 'contract', kind: 'pdf', in: 'downloads' }),
    'There’s no PDF called “contract” in your downloads.',
  )
  assert.equal(CANT_LOOK, 'I can’t look on your desktop, in your documents or in your downloads yet.')
})

test('and answered by signing: a number, the folder, a word of its name, the newest or the old one', () => {
  const all = [file('Card blue', 'Desktop', '2026-12-30T11:00:00'), file('Card red')],
    picks = (said: string) => fileAbout(said, all)?.name
  for (const said of [
    'The first one',
    'The one on my desktop',
    'Desktop',
    'The blue one',
    'The newest one',
    'The last one',
  ])
    assert.equal(picks(said), 'Card blue', said)
  for (const said of ['The second one', 'In Downloads', 'Red', 'The old one', 'Open the one in my downloads'])
    assert.equal(picks(said), 'Card red', said)
  for (const said of ['Card', 'The green one', 'No', 'Open Slack']) assert.equal(picks(said), undefined, said)
})
