import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksToShow, isSamePhrase, phrasesOf, readyFor, saidPhrase } from '../src/kept/phrase.ts'
import { howClose } from '../src/signing/tries.ts'

test('what they want to have ready when they’re out', () => {
  for (const [said, is] of [
    ['Keep this for when I’m out: one flat white, please.', 'one flat white, please.'],
    ['Keep this for when I’m out. One flat white, please.', 'One flat white, please.'],
    ['One flat white, please. Keep that for when I am out.', 'One flat white, please.'],
    ['Please save this as a phrase: Where is the toilet?', 'Where is the toilet?'],
    ['Add “I have a nut allergy” to my phrases', 'I have a nut allergy'],
    ['Add I have a nut allergy to my phrases.', 'I have a nut allergy'],
    ['Keep this for when I’m out.', ''],
    ['Save it to my phrases', ''],
    ['Keep this for when I’m out, please.', ''],
    ['Can you keep this for when I’m out?', ''],
    ['Save this as a phrase, thank you', ''],
    ['One coffee. Keep that for when I’m out, please.', 'One coffee.'],
    ['Keep this for when I’m out: please wait.', 'please wait.'],
    ['Remember to buy milk for when I’m away.', undefined],
    ['Keep the milk for when I’m out.', undefined],
    ['Save that as my address', undefined],
    ['I’ll keep it for you', undefined],
    ['Keep this', undefined],
  ] as const)
    assert.equal(saidPhrase(said), is, said)
})
test('somebody wants to sign something themselves', () => {
  for (const [said, is] of [
    ['Show them how to sign thank you.', { who: 'them', words: 'Thank you' }],
    ['Show my mum how to sign “nice to meet you”', { who: 'them', words: 'Nice to meet you' }],
    ['teach him to sign good morning please', { who: 'them', words: 'Good morning' }],
    ['Can you show her the sign for coffee?', { who: 'them', words: 'Coffee' }],
    ['Show them a sign', { who: 'them', words: '' }],
    ['Show them how to sign it', { who: 'them', words: '' }],
    ['Show me how to sign library', { who: 'me', words: 'Library' }],
    ['Show me a sign', undefined],
    ['Sign this to me', undefined],
    ['Show them the picture', undefined],
    ['Tell her I signed the letter', undefined],
    ['Tell him to sign the contract', undefined],
    ['Show her how to sign in', undefined],
    ['Show them how to sign the lease', undefined],
    ['Show them how to sign up for it', undefined],
    ['Show them how to sign how are you?', { who: 'them', words: 'How are you?' }],
    ['Show him how to sign the word “home”', { who: 'them', words: 'Home' }],
    ['Show them how to sign my name', { who: 'them', words: 'My name' }],
    ['Show them how to sign my contract', undefined],
    ['Show them a sign of respect', undefined],
    ['Show them how to sign for the parcel', undefined],
    ['Show them the sign for the bathroom', { who: 'them', words: 'Bathroom' }],
    ['Show them how to sign: my mother is Deaf', { who: 'them', words: 'My mother is Deaf' }],
  ] as const)
    assert.deepEqual(asksToShow(said), is, said)
})
test('a try is only called right when it was', () => {
  for (const [shown, read, is] of [
    ['Thank you.', 'Thank you.', 'same'],
    ['Thank you.', 'Thanks!', 'same'],
    ['Nice to meet you.', 'It’s nice meeting you.', 'same'],
    ['How are you?', 'How are you doing?', 'same'],
    ['Thank you.', 'You.', 'else'],
    ['Thank you.', 'Good morning.', 'else'],
    ['I love you.', 'I don’t love you.', 'nearly'],
    ['See you soon.', 'See you tomorrow.', 'nearly'],
    ['It is.', 'You are.', 'else'],
    ['I have a nut allergy.', 'I have no nut allergy.', 'nearly'],
    ['The bus leaves at 3.', 'The bus leaves at 4.', 'nearly'],
    ['Three coffees.', '3 coffees', 'same'],
    ['I love you.', 'You love me.', 'nearly'],
    ['I love you.', 'Love you.', 'same'],
    ['See you soon.', 'I’ll see you soon.', 'same'],
  ] as const)
    assert.equal(howClose(shown, read), is, `${shown} ${read}`)
})
test('the ones from the start stand first, changed or not, and are gone when they’re thrown out', () => {
  const at = '2026-12-30T10:00:00.000Z',
    own = { id: 'b', words: 'One flat white, please.', body: {}, madeAt: at }
  assert.deepEqual(
    phrasesOf([own]).map(({ words }) => words),
    ['Please face me.', 'Could you write it down?', 'One moment, please.', 'One flat white, please.'],
  )
  assert.deepEqual(
    phrasesOf([
      own,
      { id: 'a', words: '', body: { starter: 'write' }, madeAt: at },
      { id: 'c', words: 'I’m Deaf.', body: { starter: 'face' }, madeAt: at },
    ]).map(({ words }) => words),
    ['I’m Deaf.', 'One moment, please.', 'One flat white, please.'],
  )
})
const second = (n: number) => `2026-12-30T10:00:0${n}.000Z`
const one = (id: string, words: string, n: number) => ({
  id,
  words,
  body: { starter: 'write' as const },
  madeAt: second(n),
})
test('nothing somebody wrote is hidden by another device, and other words are another phrase', () => {
  const said = (...kept: ReturnType<typeof one>[]) => phrasesOf(kept).map(({ words }) => words)
  assert.deepEqual(said(one('a', 'Please write it here.', 1), one('b', '', 2)), [
    'Please face me.',
    'Please write it here.',
    'One moment, please.',
  ])
  assert.deepEqual(said(one('a', 'Please write it here.', 1), one('b', 'Write, please.', 2)), [
    'Please face me.',
    'Please write it here.',
    'One moment, please.',
    'Write, please.',
  ])
  assert.deepEqual(
    ['It is $1.50', 'It is $150', 'it’s  here', 'Here?'].map((words, i) =>
      isSamePhrase(words, ['It is $150', 'It is $150.', "It's here.", 'Here.'][i]!),
    ),
    [false, true, true, false],
  )
})
test('“Please face me.” is for somebody in front of you, and not for a meeting', () => {
  const all = [...phrasesOf([]), { id: 'x', words: 'I’m Deaf.' }]
  assert.deepEqual(readyFor(all, true, 3), ['Please face me.', 'Could you write it down?', 'One moment, please.'])
  assert.deepEqual(readyFor(all, false, 3), ['Yes, that’s fine.', 'One moment, please.', 'I’m Deaf.'])
})
