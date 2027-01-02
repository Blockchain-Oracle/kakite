// What's never kept, like a password, and what's only kept quietly: health, money, what's between two people.
import { cardsIn } from '../asking/seeing.ts'

/* ---------- what's never kept ---------- */

const A_SECRET =
  /\b(?:pass\s?(?:words?|codes?|phrases?)|(?:seed|recovery|secret) phrases?|private keys?|cvv2?|cvc2?)\b/i
const A_PIN = /\bPINs?\b|\bpin (?:code|number|is|for)\b/
const A_CODE =
  /\b(?:security|door|alarm|gate|entry|entrance|access|log-?\s?in|sign-?\s?in|one-?\s?time|verification|confirmation|recovery|backup|unlock|safe|locker|bank|card|wi-?fi|2fa|authenticator|phone|sim|lock|garage|building|voicemail)(?:['’]s)? (?:codes?|keys?|combinations?)\b/i
/** "My code is 4471." A postcode and a dress code are no secret. */
const MY_CODE = /\b(?:my|our) (?:code|combination) (?:is|for|to)\b/i
/** What a machine made up: long, and both letters and digits. An address of a page or of somebody isn't one. */
const MADE_UP = /(?<![\w@./-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{24,}(?![\w@./-])/i
/** Passwords, codes and the numbers of cards. Never, also when they ask. */
export const isSecret = (words: string) =>
  [A_SECRET, A_PIN, A_CODE, MY_CODE, MADE_UP].some((one) => one.test(words)) || cardsIn(words).length > 0
export const NO_SECRETS = 'I don’t keep passwords.'
/** What can stand behind "the password is" without being it: "is in my email", "is wrong". */
const NOT_IT = String.raw`(?!(?:in|on|at|with|under|behind|not|wrong|right|correct|(?:still )?the same|too|very|gone|lost|missing|expired|old|needed|required|written|coming|broken|what|where)\b)`,
  A_VALUE = String.raw`\s*(?:\bis\b(?: now| still| just)?|[:=])\s*${NOT_IT}\S`
const GIVES = new RegExp(
    String.raw`\b(?:pass\s?(?:word|code|phrase)|pin|code|combination|key)s?(?: (?:for|to|of|at|on) [\w'’ ]{1,24}?)?${A_VALUE}`,
    'i',
  ),
  /** "The code for the front door is 4471." `isSecret` only knows "door code". */
  OPENS_A_DOOR = new RegExp(
    String.raw`\b(?:code|combination|key)\b (?:for|to|of) (?:the |my |our )?[\w ]{0,20}\b(?:door|gate|house|building|garage|safe|alarm|locker|wi-?fi)\b[^.?!]{0,12}?${A_VALUE}`,
    'i',
  ),
  /** The code of a booking opens nothing. */
  OF_A_BOOKING =
    /\b(?:confirmation|booking|reservation) (?:codes?|numbers?)\b.*\b(?:hotel|flight|train|trip|stay|booking|reservation|tickets?|order|table)\b/i
/** It's about one, whether it stands there or not. */
export const isAboutSecret = (words: string) => isSecret(words) && !OF_A_BOOKING.test(words)
/** One stands in it: "The wifi password is sunflower." In a letter it's theirs to write, and it's kept nowhere (rule 28). */
export const givesSecret = (words: string) =>
  (isAboutSecret(words) && GIVES.test(words)) || OPENS_A_DOOR.test(words) || cardsIn(words).length > 0
/** "Your best friend" in the middle of a sentence. */
export const inside = (called: string) => called.replace(/^Your /, 'your ')

const HEALTH = new RegExp(
  String.raw`\b(?:${[
    'health',
    'ill(?:ness)?',
    'sick(?:ness)?',
    'disease',
    'disorder',
    'syndrome',
    'condition',
    'diagnos\\w*',
    'symptoms?',
    'allerg\\w*',
    'intoleran\\w*',
    'medic\\w*',
    'pills?',
    'tablets?',
    'insulin',
    'inhaler',
    'doses?',
    'treatment',
    'therap\\w*',
    'surger\\w*',
    'operation',
    'hospital',
    'clinic',
    'doctor',
    'nurse',
    'dentist',
    'diabet\\w*',
    'asthma\\w*',
    'cancer',
    'tumou?r',
    'epilep\\w*',
    'seizures?',
    'migraines?',
    'depress\\w*',
    'anxi\\w*',
    'panic',
    'autis\\w*',
    'adhd',
    'bipolar',
    'hiv',
    'aids',
    'hepatitis',
    'lupus',
    'arthritis',
    'dementia',
    'alzheimer\\w*',
    'parkinson\\w*',
    'stroke',
    'heart',
    'blood pressure',
    'cholesterol',
    'kidneys?',
    'liver',
    'lungs?',
    'thyroid',
    'pregnan\\w*',
    'miscarr\\w*',
    'period',
    'fertil\\w*',
    'ivf',
    'addict\\w*',
    'sober',
    'alcoholi\\w*',
    'pain',
    'hurts?',
    'injur\\w*',
    'disab\\w*',
    'wheelchair',
    'usher',
    'cochlear',
    'gluten',
    'lactose',
    'coeliac',
    'celiac',
    'nuts?',
    'peanuts?',
    'penicillin',
    "can(?:not|[’']?t) (?:eat|drink|have|take|digest)",
  ].join('|')})\b`,
  'i',
)
const MONEY =
  /\b(?:salary|wages?|income|earn(?:s|ings)?|debts?|owes?|loans?|mortgage|bank(?:rupt\w*)?|savings|rent|benefits|taxe?s?|broke|iban|account number|overdraft|credit)\b|[$€£₦]\s?\d/i
const INTIMATE =
  /\b(?:divorc\w*|affair|cheat\w*|gay|lesbian|bisexual|trans(?:gender)?|sex\w*|asylum|visa|undocumented|arrest\w*|prison|jail|court|police|lawsuit|abus\w*|secret(?:ly)?|surprise|confiden\w*|between us|nobody knows|don[’']?t tell)\b/i
/** "You have lupus", with nothing in front of it, is most often an illness that no list has. "You have a dog" isn't. */
const HAS_IT =
  /\byou(?:[’']ve got|[’']ve| have| suffer from| live with) (?!(?:a|an|the|your|two|three|four|five|six|\d+|many|some|no|lots|plenty|to|been|never|always)\b)[\p{L}-]+[.!]?$/iu
export const isHealth = (line: string) => HEALTH.test(line) || HAS_IT.test(line)
/** What somebody beside them shouldn't see by chance. These lists can only make Kakite more careful: a line that isn't on them is only shown where all the others are too. */
export const isClose = (line: string) => isHealth(line) || MONEY.test(line) || INTIMATE.test(line)

/** They said it's to be remembered. Health, money and what's between people is only kept then. */
export const SAYS_REMEMBER =
  /\b(?:remember|don[’']?t (?:ever )?forget|do not forget|never forget|keep in mind|for the future|from now on|write (?:it|that|this) down)\b/i
