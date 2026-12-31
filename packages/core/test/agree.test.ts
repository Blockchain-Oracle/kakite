import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agrees } from '../src/signing/agree.ts'

test('two readings agree only when nothing that matters is different', () => {
  for (const [one, other] of [
    ['Tell Maya I’ll be late.', 'Tell Maya I will be late'],
    ['Send Daniel the photo tomorrow at 7.', 'Send Daniel the photos tomorrow at 7'],
    ['Don’t come on Friday, Sam.', 'Sam, don’t come on Friday.'],
  ] as const)
    assert.equal(agrees(one, other), true, `${one} / ${other}`)
  for (const [one, other] of [
    ['Tell her I’m coming.', 'Tell her I’m not coming.'],
    ['Don’t send it to Maya.', 'I’ll send it to Maya.'],
    ['Tell Maya hi.', 'Tell Mia hi.'],
    ['Maya, I’m late.', 'Mia, I’m late.'],
    ['Dinner at 7.', 'Dinner at 8.'],
    ['See you on Tuesday.', 'See you on Thursday.'],
    ['I need two.', 'I need ten.'],
    ['Tell Maya hello.', ''],
    ['Tell Maya the train is here.', 'Tell Maya your dog ate cake again.'],
  ] as const)
    assert.equal(agrees(one, other), false, `${one} / ${other}`)
})
