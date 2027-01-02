import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ITS_PLACE, withoutCodes } from '../../src/inbox/codes.ts'

/** What they wrote, and what the email was about. */
type Said = readonly [words: string, about?: string]
const HAS_ONE: Said[] = [
  ['Your verification code is 482913. It expires in 10 minutes.'],
  ['Use 482 913 to finish signing in.', 'Your sign-in code'],
  ['482913', 'Your Kakite code'],
  ['G-482913 is your Google verification code.'],
  ['Your login code:\n\nK7QP2M\n\nDon’t share it with anybody.'],
  ['Your verification code is wtfs26.'],
  ['Your OTP for a payment of NGN 5,000.00 is 482913. Do not share.'],
  ['<td>Your code is</td><td><b>4</b><b>8</b><b>2</b><b>9</b><b>1</b><b>3</b></td>', 'Your login code'],
  ['Your one-time code is 48\u200B29\u200B13'],
  ['Tu código de verificación es 482913. No lo compartas.'],
  ['Votre code de vérification est : 482 913'],
  ['Ihr Bestätigungscode lautet 482913'],
  ['您的验证码是482913,5分钟内有效'],
  ['認証コード：482913'],
  ['인증번호 482913 를 입력하세요'],
  ['Ваш код подтверждения: 482913'],
  ['رمز التحقق الخاص بك هو 482913'],
]
const HAS_NONE: Said[] = [
  ['Lunch on Friday? It’s at 1204 River Street, call me on 0803 555 1234.'],
  ['Your order 482913 is on its way.', 'Your order'],
  ['Your discount code is SPRING25, and it ends on Sunday.'],
  ['Use code FREESHIP51 at checkout.', 'Sign in and save'],
  ['Booking reference: RDFQN7. Flight BA2490 on 18 December 2026.', 'Your booking is confirmed'],
  ['Your flight code is BA2490.'],
  ['The source code is ready, have a look at PR 482913.'],
  ['We sent a verification code by SMS to the mobile ending in 555.'],
  ['Your password was changed on 18 December 2026. If this wasn’t you, quote case 44319649.'],
  ['Meeting ID: 286 9240 4515, passcode below. Join the Zoom meeting at 2.'],
  ['Rent is 54000 from March. My new number is 08035551234.', 'Your account'],
  ['Click https://example.test/verify/449132?token=a30f7b352cb6 to sign in.', 'Your sign-in link'],
  ['Come in with the code 4471, we’re in the garden.'],
  ['The dress code is black tie. We’re at table 4512.'],
]

test('rule 28: a code to sign in is taken out, in whatever language and however it’s written', () => {
  for (const [words, about] of HAS_ONE) {
    const left = withoutCodes(words, about)
    assert.ok(left.includes(ITS_PLACE), words)
    assert.doesNotMatch(left.replaceAll(/<[^>]*>|[\s\u200B]/g, ''), /482913|K7QP2M|wtfs26/, words)
  }
})
test('a number of anything else stays, or nobody could help with it', () => {
  for (const [words, about] of HAS_NONE) assert.equal(withoutCodes(words, about), words)
})
test('only the code goes, and the rest stays as they wrote it', () =>
  assert.equal(
    withoutCodes('<p>Hi Abena,</p><p>Your verification code is <b>482913</b>.</p>'),
    `<p>Hi Abena,</p><p>Your verification code is <b>${ITS_PLACE}</b>.</p>`,
  ))
test('a whole book of them takes no time', () => {
  const since = performance.now()
  for (const book of [
    'Your login code of conduct has 12345 pages, and more. '.repeat(20_000),
    `${'<'.repeat(200_000)} your code 123456`,
    `your ${'a b-'.repeat(60_000)} verification code 1`,
  ])
    withoutCodes(book)
  assert.ok(performance.now() - since < 5_000)
})
