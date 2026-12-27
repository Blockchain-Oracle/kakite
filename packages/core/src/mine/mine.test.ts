import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandIn, joinText, replaceLast, withoutLast } from './commands.ts'
import { mineFrom, NOTHING_YET, type Word } from './contract.ts'
import { factsLost } from './languages.ts'
import { joined, pack, unpack } from './move.ts'
import { isSaidAllDay, shortcutIn } from './shortcuts.ts'
import { correctionIn, hintOf, namesToSend, putRight, secondTime, withWord } from './words.ts'

const word = (text: string, ...misread: string[]): Word => ({ id: text, text, misread })

test('a corrected name is right from then on, everywhere it stands', () => {
  const words = [word('Okafor', 'Ocafor', 'Oak For'), word('Adaeze', 'a day')]
  assert.equal(putRight("Is Ocafor there? I am at Ocafor's house with Oak For.", words), "Is Okafor there? I am at Okafor's house with Okafor.")
  // Ordinary English is never swapped by rule, and neither is a part of a longer word.
  assert.equal(putRight('I need a day off. Ocaforson called.', words), 'I need a day off. Ocaforson called.')
  assert.equal(putRight('Tell Ana and Anna.', [word('Anna', 'Ana'), word('Ana', 'Anna')]), 'Tell Anna and Ana.')
  assert.equal(putRight('Nothing taught.', []), 'Nothing taught.')
  assert.equal(putRight('Is it C++ (Beta)?', [word('C# Beta', 'C++ (Beta')]), 'Is it C++ (Beta)?')
})

test('it asks to remember a name, and never a change of meaning', () => {
  const yes: [string, string, string, string][] = [
    ['Ask Ocafor to call me.', 'Ask Okafor to call me.', 'Ocafor', 'Okafor'],
    ['I am meeting oak for on Friday.', 'I am meeting Okafor on Friday.', 'oak for', 'Okafor'],
    ['We use cakite at work.', 'We use Kakite at work.', 'cakite', 'Kakite'],
    ["That is Prya's car.", "That is Priya's car.", 'Prya', 'Priya'],
    ['Prya is late.', 'Priya is late.', 'Prya', 'Priya'],
    ['Open the I phone box.', 'Open the iPhone box.', 'I phone', 'iPhone'],
  ]
  for (const [before, after, was, now] of yes) assert.deepEqual(correctionIn(before, after), { was, now }, after)
  const no: [string, string][] = [
    ['See you on Tuesday.', 'See you on Wednesday.'],
    ['I can come.', "I can't come."],
    ['Bring 12 eggs.', 'Bring 20 eggs.'],
    ['Tell Sam I will be late.', 'Tell Priya I will be late.'],
    ['Put it over their.', 'Put it over there.'],
    ['I will be late.', 'I will be there in ten minutes, please start without me.'],
    ['I will be late.', 'I will be late.'],
    ['I will be late.', ''],
    ['Tell Ocafor and Prya.', 'Tell Okafor and Adaeze and Priya and Sam.'],
  ]
  for (const [before, after] of no) assert.equal(correctionIn(before, after), undefined, after)
})

test('any word they put right twice is worth asking about, once is not', () => {
  const first = secondTime('I will be slow tonight.', 'I will be late tonight.', [])
  assert.equal(first.isAgain, undefined)
  assert.deepEqual(first.fixed, ['slow→late'])
  assert.deepEqual(secondTime('She was slow again.', 'She was late again.', first.fixed).isAgain, { was: 'slow', now: 'late' })
  for (const [before, after] of [['Put it over their.', 'Put it over there.'], ['See you on Tuesday.', 'See you on Friday.'], ['Fine.', 'Fine.']] as const) assert.deepEqual(secondTime(before, after, []).fixed, [])
})

test('the same word twice is one word, and a misreading belongs to one word', () => {
  let words = withWord([], 'Okafor', 'Ocafor')
  words = withWord(words, 'okafor', 'Okafer')
  assert.equal(words.length, 1)
  assert.deepEqual(words[0]?.misread, ['Ocafor', 'Okafer'])
  words = withWord(words, 'Ocampo', 'Ocafor')
  assert.deepEqual(words.map(({ text, misread }) => [text, misread]), [['okafor', ['Okafer']], ['Ocampo', ['Ocafor']]])
  const many = Array.from({ length: 400 }, (_, i) => `Name${i}`).reduce<Word[]>((all, name) => withWord(all, name), [])
  assert.equal(many.length, 300)
  assert.equal(namesToSend(many)[0]?.name, 'Name399')
  assert.ok((hintOf(many)?.length ?? 0) <= 500)
  assert.equal(hintOf([]), undefined)
})

test('a short cut opens on its own and is only offered inside a sentence', () => {
  const shortcuts = [
    { id: '1', sign: 'my address', writes: '12 Allen Avenue' },
    { id: '2', sign: 'my work address', writes: '1 Marina Road' },
  ]
  assert.deepEqual(shortcutIn('My address.', shortcuts), { shortcut: shortcuts[0] })
  assert.deepEqual(shortcutIn('Send it to my work address, please.', shortcuts), { shortcut: shortcuts[1], phrase: 'my work address' })
  assert.deepEqual(shortcutIn('Is that My Address?', shortcuts), { shortcut: shortcuts[0], phrase: 'My Address' })
  assert.equal(shortcutIn('Tommy address the class.', shortcuts), undefined)
  assert.equal(shortcutIn('...', shortcuts), undefined)
  assert.ok(isSaidAllDay('Thank you!'))
  assert.ok(!isSaidAllDay('my address'))
})

test('a signed command counts only when it is all that was signed', () => {
  assert.equal(commandIn('Delete that.'), 'delete')
  assert.equal(commandIn('New line'), 'new-line')
  assert.equal(commandIn('Please undo.'), 'undo')
  assert.equal(commandIn('Send it.'), 'send')
  for (const text of ['Send it to Priya.', 'Send it?', 'Delete that email from my boss.', 'Do not send it.', '']) assert.equal(commandIn(text), undefined, text)
})

test('the last sentence can be taken away, and a new line started', () => {
  assert.equal(withoutLast('Hi Sam. See you at 3:30. Bye!', 'See you at 3:30. Bye!'), 'Hi Sam.')
  assert.equal(withoutLast('Hi Sam. I will be late.'), 'Hi Sam.')
  assert.equal(withoutLast('Hi Sam,\nI will be late'), 'Hi Sam,')
  assert.equal(withoutLast('I will be late.'), '')
  assert.equal(joinText('Hi Sam,\n', 'I will be late.'), 'Hi Sam,\nI will be late.')
  assert.equal(joinText('Hi Sam. ', 'I will be late.'), 'Hi Sam. I will be late.')
  assert.equal(joinText('\n', 'Hi.'), 'Hi.')
  assert.equal(replaceLast('Yes. No. Yes.', 'Yes.', 'Maybe.'), 'Yes. No. Maybe.')
  assert.equal(replaceLast('Changed.', 'Yes.', 'Maybe.'), 'Changed.')
})

test('facts that a translation lost are named', () => {
  const kept: [string, string, Parameters<typeof factsLost>[2]][] = [
    ['Can we meet on Thursday at 3:30?', '¿Podemos vernos el jueves a las 3:30?', 'es'],
    ['Can we meet on Thursday at 3:30?', 'On se voit jeudi à 15 h 30 ?', 'fr'],
    ['Can we meet on Thursday at 3:30?', '木曜日の15時30分に会えますか？', 'ja'],
    ['Please send $2,400 to Priya Okafor by Friday.', 'Bitte senden Sie bis Freitag 2.400 $ an Priya Okafor.', 'de'],
    ['Please send $2,400 to Priya by Friday.', 'Veuillez envoyer 2 400 $ à Priya avant vendredi.', 'fr'],
    ['Is the bus at 6 in the evening?', 'Fährt der Bus um 18 Uhr?', 'de'],
    ['Call me at 555-0142 after 5 p.m.', 'اتصل بي على ٥٥٥-٠١٤٢ بعد ٥ مساءً', 'ar'],
  ]
  for (const [english, there, to] of kept) assert.deepEqual(factsLost(english, there, to), [], there)
  assert.deepEqual(factsLost('Can we meet at 3:30?', '¿Nos vemos a las 2:30?', 'es'), ['3:30'])
  assert.deepEqual(factsLost('See you on Friday.', 'Nos vemos el jueves.', 'es'), ['Friday'])
  assert.deepEqual(factsLost("I'm not coming tomorrow.", 'Ich komme morgen.', 'de'), ['not'])
  assert.deepEqual(factsLost("I can't hear.", 'J’entends bien.', 'fr'), ["can't"])
  assert.deepEqual(factsLost('I owe Priya 2,400.', 'Le debo 240 a Pria.', 'es'), ['Priya', '2,400'])
})

test('one file carries it all, adds, and never wipes', () => {
  const here = { words: [word('Okafor', 'Ocafor')], shortcuts: [{ id: 's', sign: 'my address', writes: 'Here' }], ways: [], fixed: [] }
  const there = { words: [word('Okafor', 'Okafer'), word('Kakite')], shortcuts: [{ id: 's', sign: 'My address', writes: 'There' }, { id: 's', sign: 'my bank', writes: '123' }], ways: [{ id: 'w', name: 'Boss', how: 'Short.' }], fixed: [] }
  const opened = unpack(pack(there, { level: 'polished' }))
  assert.ok(opened)
  assert.equal(opened.choices.level, 'polished')
  const { mine, added } = joined(here, opened.mine)
  assert.deepEqual(added, { words: 1, shortcuts: 1, ways: 1 })
  assert.deepEqual(mine.words.find(({ text }) => text === 'Okafor')?.misread, ['Ocafor', 'Okafer'])
  assert.equal(mine.shortcuts[0]?.writes, 'Here')
  assert.equal(new Set(mine.shortcuts.map(({ id }) => id)).size, 2)
  for (const bad of ['', 'not json', '{}', '{"kind":"signed-my-way","version":2,"mine":{}}', '[1,2]']) assert.equal(unpack(bad), undefined, bad)
})

test('one bad line never loses the rest', () => {
  assert.deepEqual(mineFrom('{"words":[{"id":"a","text":"Okafor","misread":[]},{"text":5}],"ways":"no"}'), { ...NOTHING_YET, words: [{ id: 'a', text: 'Okafor', misread: [] }] })
  assert.deepEqual(mineFrom('broken'), NOTHING_YET)
})
