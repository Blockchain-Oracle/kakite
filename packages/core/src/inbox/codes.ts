// A code to sign in that came in an email or a message. It's only for their own eyes (rule 28), so it's taken out before anybody who thinks reads what an app gave. Then nobody can talk it out of Kakite either, not even the email itself.
// How one is recognised: something shaped like one, close behind words like "verification code", or right before them. Android hides them from other apps the same way (NotificationOtpDetectionHelper). Measured with the 981 emails of saphid/otpsieve.

const SAFE = [
    'verification',
    'verify',
    'security',
    'confirmation',
    'authentication',
    'authorization',
    'sign[- ]?in',
    'log[- ]?in',
    'login',
    'access',
    'one[- ]?time',
    'single[- ]use',
    'temporary',
    'two[- ]?(?:factor|step)',
    '[2m]fa',
    'sms',
    'account',
    'activation',
    'unlock',
    'recovery',
    'reset',
    'pairing',
  ].join('|'),
  A_CODE = '(?:pass ?|pin ?)?(?:codes?|pins?|passwords?)'
/** In the languages most such emails come in. */
const ELSEWHERE = [
  String.raw`c[oó]d(?:igo|ice) (?:de |di )?(?:verifica\p{L}*|seguridad|seguran[cç]a|sicurezza|acces+o|acesso|confirma\p{L}*|inicio|uso)`,
  String.raw`code (?:de |d[’'])(?:v[eé]rification|s[eé]curit[eé]|connexion|confirmation|acc[eè]s|validation)`,
  String.raw`(?:best[aä]tigungs|sicherheits|verifizierungs|anmelde|zugangs|einmal|freischalt)-?(?:code|passwort|kennwort)`,
  String.raw`(?:verificatie|beveiligings|toegangs|inlog)code`,
  String.raw`kod(?:e|u)? (?:verifikasi|keamanan|weryfikacyjny|dost[eę]pu)|do[gğ]rulama kodu`,
  '验证码|驗證碼|校验码|認証コード|確認コード|ワンタイム|인증 ?(?:번호|코드)',
  String.raw`код (?:подтверждения|безопасности|доступа|для входа)|رمز (?:التحقق|الأمان|الدخول)|mã (?:xác|otp)`,
].join('|')
const SAYS = new RegExp(
  [
    String.raw`\b(?:${SAFE}) ${A_CODE}`,
    String.raw`\b(?:passcodes?|otps?|[2m]fa)\b`,
    String.raw`\b(?:code|pin|token) (?:to|for) (?:you to )?(?:sign|log|verify|verifying|confirm|finish|complete|access|reset|continue|authenticate|signing|logging)\b`,
    String.raw`\b(?:enter|use|type|using|entering) (?:the |this |that )?(?:following |below )?(?:[\w-]+ )?(?:code|pin|token)\b`,
    String.raw`\b(?:is|as) your [\w'’.& -]{0,40}?\b(?:code|pin|password)\b`,
    String.raw`\b(?:verify|confirm) (?:that )?(?:your|it[’']s|this is) [\w ]{0,20}?(?:e-?mail|identity|account|device|log-?in|sign[- ]?in|you)\b`,
    String.raw`\byour [\w'’.& -]{0,40}?\bcode\b`,
    String.raw`\bcode you (?:requested|asked for)\b`,
    String.raw`\b(?:this|the) code (?:and [a-z]+ )?(?:expires?|will expire|is valid|is only)\b`,
    String.raw`\b(?:share|forward) (?:this|the|your) (?:[\w-]+ )?code\b`,
    String.raw`\bto finish (?:signing|logging) in\b`,
    ELSEWHERE,
  ].join('|'),
  'giu',
)
/** Other numbers and codes that stand in the same emails: to buy something with, to join a talk, or of an order. */
const OF_SOMETHING_ELSE =
  /\b(?:promo\w*|vouchers?|discounts?|coupons?|gift|referral|checkout|rewards?|treat|redeem|reservation|booking|itinerary|check-?in|(?:zoom|teams|google) (?:meeting|meet)|meeting id|conference|webinar|dial-?in|call-?in|join by phone|interview|biller|door|gate|alarm|wi-?fi|area code|zip code|postcode|(?:source|error|qr|flight|product|dress|class|order|tracking|student|staff|tax|postal|country|project|dial(?:l?ing)?|building) code)\b|\b\d+ ?% off\b/iu
/** Right before it stands what it's the number of. */
const ITS_NAME =
    /(?:\b(?:orders?|invoice|(?<!your )account|customer|ticket|case|reference|refs?|tracking|booking|request|session|support|member|company|licen[cs]e|abn|bsb|iban|issue|build|pipeline|version|release|commit|receipt|visa|card|ending|ends|phone|mobile|tel|fax|call|gate|row|seats?|flight|id)\b[\s:.#]*(?:(?:id|no|number|nr|in|with|on|is)\b[\s:.#]*){0,2}|\b(?:over|for|in) |[$€£¥₦₹+]\s?|#|\) ?|\b(?:usd|eur|gbp|aud|ngn)\s?|\d[.,:/ -])$/iu,
  ITS_UNIT =
    /^(?:\s?(?:%|[ap]m\b|px\b|[kmg]b\b|kg\b|min|hour|day|second|week|month|year|people|readers|teams|accounts|users|dollars|euros|points)|[.:/-]\d|,\d{3}\b| ?[#)] ?\d| \d| (?:[A-Z][a-z]+ )?(?:street|road|avenue|ave|st|park|parkway|square|lane|drive|way|place|plaza|floor)\b)/iu

const ENDS = '(?:(?![A-Za-z0-9@]|_[A-Za-z0-9]|-[A-Za-z0-9])'
/** Shaped like one: 4 to 8 digits, also in two halves, "G-123456", or capitals with a digit in them. Words can stick to it when a page lost its lines. */
const SHAPED = new RegExp(
  String.raw`(?<![A-Za-z0-9@/&=?-]|[A-Za-z0-9]_|\d\.)(?:` +
    [
      String.raw`[A-Z]{1,3}-\d{4,8}${ENDS})`,
      String.raw`(?:\d{3}[ -]\d{3}|\d{4}[ -]\d{4}|\d{2}(?: \d{2}){2,3}|\d(?: \d){3,7}|\d{4,10})${ENDS}|(?=[A-Z][a-z]))`,
      String.raw`(?=[A-Za-z-]{0,8}\d)[A-Za-z0-9]{2,6}-[A-Za-z0-9]{2,6}${ENDS})`,
      String.raw`(?=[A-Za-z]{0,9}\d)[A-Za-z0-9]{5,10}${ENDS})`,
      String.raw`[a-z]{2,6}(?:-[a-z]{2,6}){2,4}${ENDS})`,
      String.raw`[A-Z]{2,5}-[A-Z]{2,5}${ENDS})`,
      String.raw`[A-Za-z]{5,10}${ENDS})`,
    ].join('|') +
    String.raw`)|(?<=\bcode)\d{4,8}`,
  'g',
)
/** Only letters: that's a word, unless nobody could say it and it stands right where the code has to be. */
const IS_A_WORD = /^[A-Za-z-]+$/,
  CANT_BE_SAID = /[bcdfghjklmnpqrstvwxz]{4}|^[^aeiouy]+$/i,
  HAS_SMALL = /^[a-z]+\d{1,2}$/,
  A_YEAR = /^(?:19|20)\d\d$/
const RIGHT_BEHIND = /(?:\b(?:is|are|code|pin|passcode|password|otp|token|enter|use)\b|[:：=是])[\s*"“'>(#_-]*$/iu,
  IS_TOLD = /(?:\bis|[:：=])[\s*"“'>(#_-]*$/iu,
  ITS_LABEL = /\b(?:code|pin|passcode|otp)\s?[:=][\s*"“'>(#_-]*$/iu,
  SIGNS_IN = /\b(?:sign|log)(?:ing)? in to\b|\bverify\b/iu,
  A_LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w.+-]{1,64}@[\w.-]{1,200}/giu
/** Nearly all of them. In the short look at an email its lines are gone, and then it stands in the middle of the words. */
const IS_SIX = /^(?:\d{6}|\d{3}[ -]\d{3})$/
const STARTS_A_LINE = /(?:^|\n)[\s*"“'>#_-]*$/
const FAR = 160,
  BEFORE_IT = 60,
  CLOSE = 90
/** What stands there instead. Whoever thinks reads it and says the same. */
export const ITS_PLACE = '(a code to sign in, hidden: only they may look at it)'

const IS_A_BOX = /^<\/?(?:p|div|td|tr|br|h\d|li|table|center)\b/i,
  NOT_SEEN = /[\u034F\u00AD\u200B-\u200D\u2060\uFEFF]/
/** The letters somebody sees, and where each of them stands. Tags and letters nobody sees can lie in the middle of a code. */
function seen(text: string) {
  const at: number[] = [],
    all: string[] = []
  for (let i = 0; i < text.length; i += 1) {
    const one = text[i]!,
      last = all.at(-1)
    if (one === '<' && /[a-z/!]/i.test(text[i + 1] ?? '')) {
      const end = text.indexOf('>', i)
      if (end !== -1) {
        // Whatever stands in the next box of a page isn't the same word any more.
        if (IS_A_BOX.test(text.slice(i, i + 8)) && last !== '\n') {
          all.push('\n')
          at.push(i)
        }
        i = end
        continue
      }
    }
    if (NOT_SEEN.test(one)) continue
    // Long empty stretches say nothing about how far apart two words are.
    if (/\s/.test(one) && last !== undefined && /\s/.test(last)) {
      if (one === '\n') all[all.length - 1] = one
      continue
    }
    all.push(one)
    at.push(i)
  }
  return { all: all.join(''), at }
}

/** Says something about a code to sign in. Its number can stand in another line, or beside it in the same answer. */
export const saysCode = (text: string) => !OF_SOMETHING_ELSE.test(text) && text.search(SAYS) !== -1

/** The same words, without the code. `beside`: what stands next to it in the same answer, like what an email is about. */
export function withoutCodes(text: string, beside = ''): string {
  if (!/\d|[A-Za-z]{5}/.test(text)) return text
  const { all, at } = seen(text),
    says = [...all.matchAll(SAYS)].map(({ index, 0: { length } }) => ({ from: index, to: index + length })),
    isNear = saysCode(beside),
    signsIn = SIGNS_IN.test(all) || SIGNS_IN.test(beside)
  if (!says.length && !isNear && !signsIn) return text
  const links = [...all.matchAll(A_LINK)].map(({ index, 0: { length } }) => ({ from: index, to: index + length }))
  // They come one after the other, so nobody looks through all of them each time.
  let said = 0,
    link = 0
  const isOne = (code: string, from: number) => {
    const to = from + code.length,
      before = all.slice(Math.max(0, from - CLOSE), from),
      after = all.slice(to, to + CLOSE),
      [line = ''] = after.split('\n')
    while (said < says.length && says[said]!.to <= from) said += 1
    while (link < links.length && links[link]!.to <= from) link += 1
    if (links[link] && links[link]!.from < to) return false
    const behind = said > 0 && from - says[said - 1]!.to <= FAR,
      next = says.slice(said, said + 3).find((one) => one.from >= to),
      ahead = next && next.from - to <= BEFORE_IT && !/[.!?\n]/.test(all.slice(to, next.from).trimEnd()),
      isRight = RIGHT_BEHIND.test(before),
      isLast = to + line.length === all.length,
      // A line with nothing else in it, or the last thing that's said.
      isAlone = /^[\s*"”'<.#_-]*$/.test(line) && (isLast || STARTS_A_LINE.test(before))
    if (
      !behind &&
      !ahead &&
      !(isNear && (isAlone || isRight || !before.trim() || IS_SIX.test(code))) &&
      !(signsIn && ITS_LABEL.test(before))
    )
      return false
    if (ITS_NAME.test(before) || ITS_UNIT.test(after)) return false
    if (OF_SOMETHING_ELSE.test(before + code + line.split(/[.!?]/)[0])) return false
    if (A_YEAR.test(code)) return isRight || isAlone
    if (IS_A_WORD.test(code))
      return (
        (IS_TOLD.test(before) || isAlone || Boolean(ahead)) &&
        (CANT_BE_SAID.test(code) || /^[A-Z]+$/.test(code) || (code.includes('-') && isAlone))
      )
    return !HAS_SMALL.test(code) || isRight || isAlone
  }
  let out = '',
    done = 0
  for (const { index, 0: code } of all.matchAll(SHAPED)) {
    if (!isOne(code, index)) continue
    const from = at[index]!,
      to = at[index + code.length - 1]! + 1
    out += text.slice(done, from) + ITS_PLACE
    done = to
  }
  return out + text.slice(done)
}
