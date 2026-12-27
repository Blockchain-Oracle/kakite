// The languages it can write besides English. Measured on 2026-12-26 with 12 sentences full of facts
// (context/product-fidelity/integrations/sign-speak.md). Swahili told the wrong hour, Tagalog and Hausa lost who and
// when, and Hindi took a doctor's appointment for a job, so they aren't here.
import { factsIn, isFactWord, isNotWord } from '../signing/compare.ts'

export const WRITTEN = ['en', 'es', 'fr', 'pt', 'de', 'it', 'ar', 'zh', 'ja', 'ko', 'vi', 'ru'] as const
export type Written = (typeof WRITTEN)[number]
export const isWritten = (id: string): id is Written => (WRITTEN as readonly string[]).includes(id)
/** Each in its own words, for whoever reads it. */
export const WRITTEN_NAMES: Record<Written, string> = { en: 'English', es: 'Español', fr: 'Français', pt: 'Português', de: 'Deutsch', it: 'Italiano', ar: 'العربية', zh: '中文', ja: '日本語', ko: '한국어', vi: 'Tiếng Việt', ru: 'Русский' }
export const isRightToLeft = (id: Written) => id === 'ar'
/** Their letters let a name stand as it's spelled in English. */
const KEEPS_NAMES = new Set<Written>(['es', 'fr', 'pt', 'de', 'it', 'vi'])

/** Written with a capital in English, and translated like any other word. */
const HAS_ITS_OWN_WORD = new Set(['Deaf', 'ASL', 'English', 'Spanish', 'French', 'American', 'Mexican', 'African', 'Christmas', 'Easter', 'God', 'Mom', 'Dad', 'Internet'])

const NOON = 12
const digitsOf = (text: string) => text.normalize('NFKC').replaceAll(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
/** "2,400", "2.400" and "2 400" are the same amount. */
const joinThousands = (text: string) => text.replaceAll(/(?<=\d)[.,٬\s\u00a0\u202f](?=\d{3}(?!\d))/g, '')
/** "15:30", "15 h 30", "15時30分" and "3:30" are all half past three. */
const clocksIn = (text: string) =>
  [...text.matchAll(/(\d{1,2})\s*(?::|h|時|点|點|시|\.)\s*(\d{2})(?!\d)/gu)].map(([, hour, minute]) => `${Number(hour) % NOON}:${minute}`)
const numbersIn = (text: string) => (text.match(/\d+/g) ?? []).map(Number)

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const DAY_MS = 86_400_000
/** A Sunday, in January. */
const FROM = Date.UTC(2023, 0, 1)
/** Enough of a name to know it by. Its end changes with the sentence in some languages. */
const KNOWN_BY = 4

/** How a day or month is written in that language, or nothing if the word is neither. */
function writtenIn(word: string, to: Written) {
  const [day, month] = [DAYS.indexOf(word), MONTHS.indexOf(word)]
  if (day < 0 && month < 0) return undefined
  const at = day >= 0 ? FROM + day * DAY_MS : Date.UTC(2023, month, 15)
  const name = (style: 'long' | 'short') => new Intl.DateTimeFormat(to, { ...(day >= 0 ? { weekday: style } : { month: style }), timeZone: 'UTC' }).format(at).toLocaleLowerCase(to)
  if (to === 'zh') return day >= 0 ? ['星期', '周', '週', '礼拜'].map((week) => week + ('日一二三四五六'[day] ?? '')) : [`${month + 1}月`]
  if (to === 'ja') return [name('long').replace(/日$/, '')]
  if (to === 'ar') return [name('long').replace(/^ال/, '')]
  return [name('long').slice(0, to === 'vi' || to === 'ko' ? undefined : KNOWN_BY)]
}

/** The ways each language says "not". Without one of them, a "no" has become a "yes". */
const NOT_THERE: Record<Exclude<Written, 'en'>, RegExp> = {
  es: /(?<!\p{L})(?:no|nunca|jamás|nadie|nada|ningun[oa]?|ningún|ni|sin|tampoco)(?!\p{L})/iu,
  fr: /(?<!\p{L})(?:ne|non|pas|jamais|personne|rien|aucune?|sans|ni)(?!\p{L})|(?<!\p{L})n['’]/iu,
  pt: /(?<!\p{L})(?:não|nunca|jamais|ninguém|nada|nenhuma?|nem|sem)(?!\p{L})/iu,
  de: /(?<!\p{L})(?:nicht|nein|nie|niemals|niemand\p{L}*|nichts|kein\p{L}*|ohne|weder)(?!\p{L})/iu,
  it: /(?<!\p{L})(?:non|no|mai|nessun[oa]?|niente|nulla|né|senza)(?!\p{L})/iu,
  ar: /(?<!\p{L})(?:و|ف)?(?:لا|لن|لم|ليس\p{L}*|لست|ما|غير|دون|بدون|كلا)(?!\p{L})/u,
  zh: /[不没沒无無未别別勿莫]/u,
  ja: /ない|なく|なか|ません|ぬ|無|いいえ|いや|なし/u,
  ko: /안|않|못|없|아니|아닙|말고|마세요|모르/u,
  vi: /(?<!\p{L})(?:không|chưa|chẳng|đừng|chả|vô)(?!\p{L})/iu,
  ru: /(?<!\p{L})(?:не|нет|ни|никогда|никто|никого|ничего|без|нельзя)(?!\p{L})/iu,
}

/** The facts of the English that can't be found in the translation, as the English has them. Said on screen, so somebody looks. */
export function factsLost(english: string, translated: string, to: Written): string[] {
  if (to === 'en') return []
  const there = joinThousands(digitsOf(translated))
  const low = there.toLocaleLowerCase(to)
  const [clocks, numbers] = [new Set(clocksIn(there)), new Set(numbersIn(there))]
  const isThere = (fact: string) => {
    const [, hour, minute] = fact.match(/^(\d{1,2}):(\d{2})$/) ?? []
    if (hour) return clocks.has(`${Number(hour) % NOON}:${minute}`) || (minute === '00' && [Number(hour), Number(hour) + NOON].some((one) => numbers.has(one)))
    const digits = numbersIn(joinThousands(fact))
    // "6 in the evening" may become 18.
    if (digits.length > 0) return digits.every((one) => numbers.has(one) || (one <= NOON && numbers.has(one + NOON)))
    const names = writtenIn(fact.toLowerCase(), to)
    if (names) return names.some((name) => low.includes(name))
    if (isNotWord(fact)) return NOT_THERE[to].test(there)
    if (isFactWord(fact) || HAS_ITS_OWN_WORD.has(fact) || !KEEPS_NAMES.has(to)) return true
    return translated.includes(fact)
  }
  return factsIn(english).filter((fact) => !isThere(fact))
}
