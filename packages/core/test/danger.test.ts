import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countryOf, inDanger, numbersIn } from '../src/help/danger.ts'

test('somebody who needs help gets it, however they say it', () => {
  const all: Record<string, string | undefined> = {
    'Call an ambulance': 'ambulance',
    'Call an ambulance!': 'ambulance',
    'Please call me an ambulance now': 'ambulance',
    'Can you call an ambulance? My wife fell.': 'ambulance',
    'I need an ambulance': 'ambulance',
    'My dad needs an ambulance quickly': 'ambulance',
    Ambulance: 'ambulance',
    'Help, call the police': 'police',
    'Someone is breaking in': 'police',
    'Police!': 'police',
    'Call the fire department': 'fire',
    'My kitchen is on fire': 'fire',
    'Fire! Fire!': 'fire',
    'I can’t breathe': 'ambulance',
    'He isn’t breathing': 'ambulance',
    'I’m having a heart attack': 'ambulance',
    'She won’t wake up': 'ambulance',
    'Call 911': undefined,
    'Text 911 now': undefined,
    'It’s an emergency': undefined,
    'Call emergency services': undefined,
  }
  for (const [said, needs] of Object.entries(all)) assert.deepEqual(inDanger(said), needs ? { needs } : {}, said)
})
test('what they say to somebody else stays theirs', () => {
  for (const said of [
    'Tell Sam the ambulance came',
    'Don’t call the police',
    'I don’t need an ambulance',
    'I called an ambulance yesterday',
    'Send the police report to Sam',
    'Call the police station about my passport',
    'What’s the number of the police?',
    'Fire Tom on Friday',
    'Put 911 in the sheet',
    'Get 112 euros from the bank',
    'Send 999 to Sam',
    'The fire brigade was here',
    'Call Sam',
    'He is having a party',
  ])
    assert.equal(inDanger(said), undefined, said)
  for (const said of ['The police', 'Ambulance', 'Fire'])
    assert.equal(inDanger(said, true), undefined, `an answer: ${said}`)
})
test('the right number, in the right country', () => {
  assert.deepEqual(numbersIn('NG'), { ambulance: '112', police: '112', fire: '112' })
  assert.deepEqual(numbersIn('GH'), { ambulance: '193', police: '191', fire: '192' })
  assert.equal(numbersIn('KR')?.ambulance, '119')
  assert.equal(numbersIn('US')?.police, '911')
  assert.equal(numbersIn('XX'), undefined)
  for (const [zone, country] of [
    ['Africa/Lagos', 'NG'],
    ['America/New_York', 'US'],
    ['Europe/London', 'GB'],
    ['Europe/Paris', 'FR'],
    ['Asia/Tokyo', 'JP'],
    ['Africa/Accra', 'GH'],
    ['Europe/Berlin', 'DE'],
  ] as const)
    assert.equal(countryOf(zone), country, zone)
  assert.equal(countryOf('Etc/UTC'), undefined)
})
