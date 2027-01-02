// Filling in a form: what goes into which box, what's left to them, and which window isn't one. Labels as real pages write them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Piece } from '../../src/asking/seeing.ts'
import { houseIn, partsOf } from '../../src/forms/address.ts'
import { formIn, isToOffer, mayPress, newIn, planOf, saysYours } from '../../src/forms/form.ts'
import type { Known } from '../../src/forms/known.ts'
import { kindOf } from '../../src/forms/labels.ts'

const OLA: Known = {
  name: 'Ola Martins',
  email: 'ola@example.com',
  saved: [
    { name: 'my address', words: '12 Harbor Street\nHalifax\nHX1 4QP' },
    { name: 'phone number', words: '07700 900 142' },
    { name: 'My library number', words: 'L-20418' },
    { name: 'work address', words: '1 Office Road, Leeds LS1 1AA' },
  ],
}
type Short = string | [is: string, words: string, now?: string]
const window = (all: Short[]): Piece[] =>
  all.map((one) =>
    typeof one === 'string'
      ? { words: one, is: 'box', now: '' }
      : one[0] === 'text'
        ? { words: one[1] }
        : { words: one[1], is: one[0], ...(one[2] !== undefined ? { now: one[2] } : {}) },
  )
/** What stands in each box afterwards, by its label. What's theirs has a number. */
function filled(all: Short[], known = OLA) {
  const pieces = window(all),
    form = formIn({ pieces })
  assert(form, 'It’s a form')
  const { fills, yours } = planOf(form, known)
  return Object.fromEntries([
    ...fills.map(({ piece, words }) => [pieces[piece]!.words, words]),
    ...yours.map(([piece], i) => [pieces[piece!]!.words, i + 1]),
  ]) as Record<string, string | number>
}
const LIBRARY: Short[] = [
  ['heading', 'Harbor Library'],
  ['heading', 'Get a library card'],
  'Name',
  'Street',
  'Postcode',
  'Date of birth',
  'Phone',
  ['checkbox', 'I’ve read the rules', 'off'],
  ['button', 'Get my card'],
]

test('The library card: four are filled in, the birthday and the promise are theirs, and then there’s one button', () => {
  assert.deepEqual(filled(LIBRARY), {
    Name: 'Ola Martins',
    Street: '12 Harbor Street',
    Postcode: 'HX1 4QP',
    Phone: '07700 900 142',
    'Date of birth': 1,
    'I’ve read the rules': 2,
  })
  const form = formIn({ pieces: window(LIBRARY) })!
  assert.equal(form.title, 'Get a library card')
  assert.deepEqual(form.button, { piece: 8, name: 'Get my card' })
  assert(isToOffer(form))
  assert.equal(saysYours(2), 'Two are yours.')
  assert.equal(saysYours(1), 'One is yours.')
})

test('What a label means, as pages in several languages write it', () => {
  const ALL: [string, ReturnType<typeof kindOf>][] = [
    ['* First Name:', 'given'],
    ['ZIP / POSTAL CODE *', 'postcode'],
    ['Country/Region', 'country'],
    ['City, town or village', 'city'],
    ['Straße und Hausnummer*', 'street'],
    ['PLZ', 'postcode'],
    ['Code postal', 'postcode'],
    ['Numéro de téléphone', 'phone'],
    ['Correo electrónico', 'email'],
    ['Confirm your email address', 'email'],
    ['Date of birth (DD/MM/YYYY)', 'birthday'],
    ['Apt, suite, etc. (optional)', 'line2'],
    // None of these is somebody's own name, number or address.
    ['Name on card', undefined],
    ['Emergency contact name', undefined],
    ['Pet’s name', undefined],
    ['Username', undefined],
    ['Card number', undefined],
    ['IP address', undefined],
    ['Model Number', undefined],
    ['Place of birth', undefined],
  ]
  for (const [label, is] of ALL) assert.equal(kindOf(label), is, label)
})

test('What else stands there says what a box means: a first name, only the street, a number of its own', () => {
  assert.deepEqual(filled(['Name', 'Surname', 'Email']), { Name: 'Ola', Surname: 'Martins', Email: 'ola@example.com' })
  assert.deepEqual(filled(['Nome', 'Email']), { Nome: 'Ola Martins', Email: 'ola@example.com' })
  assert.deepEqual(filled(['Address', 'City', 'Postcode']), {
    Address: '12 Harbor Street',
    City: 'Halifax',
    Postcode: 'HX1 4QP',
  })
  assert.deepEqual(filled(['Name', 'Address']), { Name: 'Ola Martins', Address: '12 Harbor Street, Halifax, HX1 4QP' })
  assert.deepEqual(filled(['Street', 'House number', 'City']), {
    Street: 'Harbor Street',
    'House number': '12',
    City: 'Halifax',
  })
  // Saved under the very same name, whatever it is.
  assert.deepEqual(filled(['Name', 'Library number']), { Name: 'Ola Martins', 'Library number': 'L-20418' })
})

test('Three names: nobody can say where the last name begins, so both are left to them', () => {
  const ana = { ...OLA, name: 'Ana Lima Santos' }
  assert.deepEqual(filled(['First name', 'Last name'], ana), { 'First name': 1, 'Last name': 2 })
  assert.deepEqual(filled(['Full name'], ana), { 'Full name': 'Ana Lima Santos' })
  const said = {
    ...ana,
    saved: [
      { name: 'first name', words: 'Ana' },
      { name: 'last name', words: 'Lima Santos' },
    ],
  }
  assert.deepEqual(filled(['First name', 'Last name'], said), { 'First name': 'Ana', 'Last name': 'Lima Santos' })
})

test('What stands in a box stays, and what nobody needs gets no ring', () => {
  assert.deepEqual(filled([['box', 'Name', 'Olamide'], 'Phone, if you like', 'Company', 'Middle name', 'Email']), {
    'Phone, if you like': '07700 900 142',
    Email: 'ola@example.com',
  })
  // The page says itself what it needs. So the rest is nobody's business.
  assert.deepEqual(filled(['Name *', 'Job title', 'How did you hear about us?', 'Date of birth *']), {
    'Name *': 'Ola Martins',
    'Date of birth *': 1,
  })
  assert.deepEqual(
    filled([
      'Name',
      ['checkbox', 'Yes, send me news and offers', 'off'],
      ['checkbox', 'Save this as my address', 'off'],
    ]),
    {
      Name: 'Ola Martins',
    },
  )
})

test('Passwords, cards and codes are always theirs', () => {
  assert.deepEqual(
    filled(['Email', ['password box', 'Password'], 'Card number', 'Security code', 'Social Security Number'], {
      ...OLA,
      saved: [...OLA.saved, { name: 'card number', words: '4111' }],
    }),
    { Email: 'ola@example.com', Password: 1, 'Card number': 2, 'Security code': 3, 'Social Security Number': 4 },
  )
})

test('Under “Emergency contact” stands somebody else, and the newsletter at the foot isn’t part of it', () => {
  assert.deepEqual(
    filled([['heading', 'About you'], 'Name', 'Phone', ['heading', 'Emergency contact'], 'Name ', 'Phone ']),
    { Name: 'Ola Martins', Phone: '07700 900 142', 'Name ': 1, 'Phone ': 2 },
  )
  const shop: Short[] = [
    'Full name',
    'Email',
    ['button', 'Cancel'],
    ['button', 'Continue'],
    'Email address',
    ['button', 'Sign up'],
  ]
  assert.deepEqual(filled(shop), { 'Full name': 'Ola Martins', Email: 'ola@example.com' })
  assert.equal(formIn({ pieces: window(shop) })?.button?.name, 'Continue')
  // Asked for twice on purpose, it goes in twice.
  assert.deepEqual(filled(['Email', 'Confirm email']), { Email: 'ola@example.com', 'Confirm email': 'ola@example.com' })
})

test('One question with several answers gets one ring, and one that’s answered gets none', () => {
  const size: Short[] = [
    ['option', 'Small', 'off'],
    ['option', 'Medium', 'off'],
    ['option', 'Large', 'off'],
  ]
  const plan = (all: Short[]) => planOf(formIn({ pieces: window(all) })!, OLA)
  assert.deepEqual(plan(['Name', ...size]).yours, [[1, 2, 3]])
  assert.deepEqual(plan(['Name', ['option', 'Small', 'off'], ['option', 'Medium', 'on']]).yours, [])
  assert.deepEqual(plan(['Name', ['choice', 'Title', 'Please select']]).yours, [])
  assert.deepEqual(plan(['Name', ['choice', 'Country', 'Select a country'], ['choice', 'Month', 'May']]).yours, [[1]])
})

const born = (words: string) => ({ ...OLA, saved: [{ name: 'birthday', words }] })
test('A date goes in only when it’s written the way the page wants it', () => {
  assert.deepEqual(filled(['Date of birth'], born('21 March 1995')), { 'Date of birth': '21 March 1995' })
  assert.deepEqual(filled(['Birthday DD/MM/YYYY'], born('21/03/1995')), { 'Birthday DD/MM/YYYY': '21/03/1995' })
  assert.deepEqual(filled(['Birthday MM/DD/YYYY'], born('21/03/1995')), { 'Birthday MM/DD/YYYY': 1 })
  // The third of May, or the fifth of March?
  assert.deepEqual(filled(['Birthday DD/MM/YYYY'], born('03/05/1995')), { 'Birthday DD/MM/YYYY': 1 })
})

test('An address in its parts, and nothing that isn’t certain', () => {
  assert.deepEqual(partsOf('12 Marina Road, Lagos 101241, Nigeria'), {
    street: '12 Marina Road',
    postcode: '101241',
    city: 'Lagos',
    country: 'Nigeria',
  })
  assert.deepEqual(partsOf('500 Main St, Apt 4\nAustin, TX 78701'), {
    street: '500 Main St, Apt 4',
    postcode: '78701',
    city: 'Austin',
    region: 'TX',
  })
  assert.deepEqual(partsOf('Lindenstraße 7\n10115 Berlin'), {
    street: 'Lindenstraße 7',
    postcode: '10115',
    city: 'Berlin',
  })
  assert.deepEqual(partsOf('12 Marina Road, Lagos'), { street: '12 Marina Road', city: 'Lagos' })
  // No code, and three names: one of them is the city, and nobody knows which.
  assert.deepEqual(partsOf('3 Palm Close\nIkeja\nLagos State'), { street: '3 Palm Close' })
  assert.deepEqual(houseIn('Lindenstraße 7'), { street: 'Lindenstraße', house: '7' })
  assert.equal(houseIn('Flat 3, 12 Marina Road'), undefined)
})

test('No form to offer: a chat, a new contact, a page to pay or to sign in on', () => {
  const offers = (all: Short[], title?: string) => {
    const form = formIn({ pieces: window(all), title })
    return Boolean(form && isToOffer(form))
  }
  const FOUR: Short[] = ['Name', 'Email', 'Phone', 'Street']
  assert(offers(FOUR, 'Join the club'))
  assert(!offers(['Message @Daniel']))
  assert(!offers(FOUR.slice(1)))
  assert(!offers(FOUR, 'New contact'))
  assert(!offers([['heading', 'Invite a guest'], ...FOUR]))
  assert(!offers([...FOUR, 'Card number']))
  assert(!offers(['Title', 'Width', 'Height', 'Depth', 'Weight']))
  // Somebody filled it in already.
  assert(!offers(FOUR.map((one) => ['box', one as string, 'x'])))
})

test('“Pay now” is never pressed, and what the page says afterwards is found', () => {
  assert(mayPress('Get my card'))
  assert(mayPress('Submit'))
  assert(!mayPress('Pay £20'))
  assert(!mayPress('I agree'))
  const before = window(LIBRARY)
  assert.equal(
    newIn(before, [...before.slice(0, 2), { words: 'We’ll write to you.' }, { words: 'On its way.', is: 'heading' }]),
    'On its way.',
  )
  assert.equal(newIn(before, before), undefined)
})
