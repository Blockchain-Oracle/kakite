// Somebody needs help now. It must never fail, so nothing here waits for a brain or for the internet. Kakite can't call there, and says so at once, with the number.
import { ONE_NUMBER, THREE_NUMBERS } from './danger-numbers.ts'

export type Helper = 'ambulance' | 'police' | 'fire'
/** `needs` stays empty when they only said it's an emergency. */
export type Danger = { needs?: Helper }

const WHO = '(?:i|we|he|she|they|you|somebody|someone|the baby|my [a-z]+|an? (?:man|woman|child|boy|girl))'
const HURRY = '(?:(?:please|quick|quickly|help|hurry|now|hey|oh|oh my god|emergency|its an emergency) )*'
const HELPER =
  '(ambulance|paramedics?|(?:the )?police|cops|fire (?:brigade|department|service|engine|truck)|fire ?fighters|emergency(?: (?:services|number))?|911|999|112|000|111|114)'
/** What may still come behind it. "Call the police station about my passport" isn't one. */
const REST =
  '(?: (?:(?:now|please|quick|quickly|fast|immediately|at once|right now|right away|asap|hurry|here|to (?:my|our|the) [a-z]+|for (?:me|us|him|her|them|my [a-z]+)))+| (?:i|we|he|she|they|my|theres?|there is|its|it is|somebody|someone|because) .*)*$'
const CALLS = new RegExp(
  `^${HURRY}(?:(?:can|could|will) (?:you|somebody|someone) )?(?:please )?(?:call|phone|ring|dial|get|text|contact|alert|send|bring) (?:(?:me|us|him|her|for) )?(?:(?:an?|the|some) )?${HELPER}${REST}`,
)
const NEEDS = new RegExp(`^${HURRY}${WHO} (?:really |urgently )?needs? (?:(?:an?|the|some) )?${HELPER}${REST}`)
/** One word is only one when nobody has asked them anything: "Who did you call?" "The police." */
const ALONE = new RegExp(`^${HURRY}(?:(?:an?|the|its an?|this is an?) )?${HELPER}(?: (?:please|now|quick|quickly))*$`)
const BODY = new RegExp(
  `^${HURRY}${WHO} (?:(?:cant|cannot|can not) breathe|(?:isnt|is not|am not|im not|arent|are not|stopped|has stopped) breathing|(?:is|am|are) (?:choking|unconscious|bleeding (?:a lot|badly|to death))|(?:is|am|are) having an? (?:heart attack|stroke|seizure)|had an? (?:heart attack|stroke|seizure)|wont wake up|(?:isnt|is not) waking up)${REST}`,
)
const BURNS = new RegExp(
  `^${HURRY}(?:fire(?: fire)*|theres a fire|there is a fire|(?:my|our|the) (?:house|flat|home|apartment|kitchen|building|car|room) is (?:on fire|burning))${REST}`,
)
const BREAKS_IN = new RegExp(
  `^${HURRY}(?:somebody|someone|a man|they|he|she) (?:is|are) (?:breaking in|breaking into (?:my|our|the) [a-z]+|attacking (?:me|us|him|her)|trying to kill (?:me|us|him|her))${REST}`,
)

const bare = (said: string) =>
  said
    .toLowerCase()
    .replaceAll(/[’']/g, '')
    .replaceAll(/\bim\b/g, 'i am')
    .replaceAll(/[^\p{L}\p{N} ]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
const helperOf = (name = ''): Helper | undefined =>
  /ambulance|paramedic/.test(name)
    ? 'ambulance'
    : /police|cops/.test(name)
      ? 'police'
      : name.startsWith('fire')
        ? 'fire'
        : undefined
const asDanger = (needs: Helper | undefined): Danger => (needs ? { needs } : {})

/** Whole sentences only, never a word inside one: "Tell Sam the ambulance came" is for Sam. `isAnswer`: I had asked them something. */
export function inDanger(said: string, isAnswer = false): Danger | undefined {
  const one = bare(said),
    called = CALLS.exec(one) ?? NEEDS.exec(one) ?? (isAnswer ? null : ALONE.exec(one))
  if (called) return asDanger(helperOf(called[1]))
  if (BODY.test(one)) return { needs: 'ambulance' }
  if (!isAnswer && BURNS.test(one)) return { needs: 'fire' }
  return BREAKS_IN.test(one) ? { needs: 'police' } : undefined
}

export type Numbers = Record<Helper, string>
export function numbersIn(country: string): Numbers | undefined {
  const [one] = Object.entries(ONE_NUMBER).find(([, all]) => all.split(' ').includes(country)) ?? [],
    [ambulance, police, fire] = one ? [one, one, one] : (THREE_NUMBERS[country]?.split(' ') ?? [])
  return ambulance && police && fire ? { ambulance, police, fire } : undefined
}
/** From the clock, because that needs nobody's yes. Nothing when it can't be known. */
export function countryOf(zone = new Intl.DateTimeFormat().resolvedOptions().timeZone): string | undefined {
  type Knows = Intl.Locale & { getTimeZones?: () => string[] | undefined; timeZones?: string[] }
  const all = [...Object.values(ONE_NUMBER).flatMap((some) => some.split(' ')), ...Object.keys(THREE_NUMBERS)]
  return all.find((country) => {
    try {
      const its = new Intl.Locale(`und-${country}`) as Knows
      return (its.getTimeZones?.() ?? its.timeZones ?? []).includes(zone)
    } catch {
      return false
    }
  })
}

/** Where everybody can text them, without signing up for it before: fcc.gov/consumers/guides/what-you-need-know-about-text-911, info.urgence114.fr. Read 29 December 2026. */
const TEXTS: Record<string, string> = { US: '911', FR: '114' }
/** What a mobile phone knows in most places, whatever country it's from. */
const ANYWHERE = '112'
const WANTS: Record<Helper, string> = { ambulance: 'an ambulance', police: 'the police', fire: 'the fire brigade' }

/** One line, with the number for where they are. No screen and no button for it, on purpose. */
export function whomToCall({ needs }: Danger, country = countryOf()): string {
  const numbers = country ? numbersIn(country) : undefined,
    text = country && TEXTS[country],
    cant = `I can’t call ${needs ? WANTS[needs] : 'for help'}.`
  if (!numbers) return `${cant} Call ${ANYWHERE} from your phone. It works in most countries.`
  const { ambulance, police, fire } = numbers,
    number = needs ? numbers[needs] : ambulance
  if (!needs && new Set([ambulance, police, fire]).size > 1)
    return `${cant} From your phone, call ${ambulance} for an ambulance, ${police} for the police, ${fire} for a fire.`
  const how = text === number ? `Call or text ${number}` : text ? `Call ${number} or text ${text}` : `Call ${number}`
  return `${cant} ${how} from your phone.`
}
