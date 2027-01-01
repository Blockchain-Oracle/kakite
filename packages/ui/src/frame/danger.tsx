// "Call an ambulance." It comes at once, without the internet and without a question. Kakite never speaks there itself: it opens the phone's own way, or shows the number and the words for somebody nearby.
import { countryOf, nameOf, numbersIn, TEXTS, toShow, toText, type Danger, type Helper } from '@kakite/core/help/danger'
import { Copy } from '../parts/copy.tsx'
import { Reply } from '../parts/reply.tsx'

const CALLED: Record<Helper, string> = { ambulance: 'Ambulance', police: 'Police', fire: 'Fire brigade' }
const ALL = ['ambulance', 'police', 'fire'] as const
/** What a mobile phone knows in most places, whatever country it's from. */
const ANYWHERE = '112'

function waysTo(danger: Danger) {
  const country = countryOf(),
    numbers = country ? numbersIn(country) : undefined,
    isOne = numbers && new Set(Object.values(numbers)).size === 1
  const call = !numbers
    ? [{ number: ANYWHERE, name: '' }]
    : danger.needs
      ? [{ number: numbers[danger.needs], name: CALLED[danger.needs] }]
      : isOne
        ? [{ number: numbers.ambulance, name: '' }]
        : ALL.map((helper) => ({ number: numbers[helper], name: CALLED[helper] }))
  return {
    call,
    place: numbers && country ? nameOf(country) : undefined,
    text: numbers && country ? TEXTS[country] : undefined,
  }
}
const callTo = (number: string) => `tel:${number}`
/** iPhones and Android each want this written another way, and both take this one. */
const textTo = (number: string, danger: Danger) => `sms:${number}?&body=${encodeURIComponent(toText(danger))}`

/** On a phone, where a text surely has a way to them it's a text. Anywhere else it's the call. Both are only opened: the last press is theirs. With three numbers to choose from, nobody guesses. */
export function openPhone(danger: Danger) {
  const {
    call: [first, another],
    text,
  } = waysTo(danger)
  if (text && !text.first) location.href = textTo(text.to, danger)
  else if (first && !another) location.href = callTo(first.number)
}

export function InDanger({
  danger,
  isPhone,
  notIt,
  done,
}: {
  danger: Danger
  isPhone: boolean
  /** It was read wrong, or meant for somebody else. */ notIt: () => void
  done: () => void
}) {
  const { call, place, text } = waysTo(danger),
    isTextFirst = Boolean(text && !text.first)
  const texts = isPhone && text && (
    <a className={isTextFirst ? 'dark white' : 'dark'} href={textTo(text.to, danger)}>
      <small>Text</small>
      {text.to}
    </a>
  )
  return (
    <Reply
      small={
        place
          ? `Emergency number${call.length > 1 ? 's' : ''}, ${place}`
          : 'I don’t know which country you’re in. This works on most mobile phones'
      }
      done={done}
      more={
        <>
          <p className="aloud">{toShow(danger)}</p>
          <div className="gap">
            <Copy className="dark" words={toShow(danger)} />
            <button type="button" className="dark" onClick={notIt}>
              That’s not it
            </button>
          </div>
          <p className="fine">
            {isPhone
              ? 'Can’t talk? Show this to somebody near you.'
              : 'I can’t call from a computer. Use a phone, or show this to somebody near you.'}{' '}
            {!text
              ? 'I don’t know if a text reaches them.'
              : isPhone
                ? text.says
                : `Or text ${text.to} from your phone. ${text.says}`}
          </p>
        </>
      }
    >
      <span className="sos">
        {isTextFirst && texts}
        {call.map(({ number, name }) =>
          isPhone ? (
            <a key={name} className={isTextFirst ? 'dark' : 'dark white'} href={callTo(number)}>
              <small>{name || 'Call'}</small>
              {number}
            </a>
          ) : (
            <span key={name}>
              {name && <small>{name}</small>}
              {number}
            </span>
          ),
        )}
        {!isTextFirst && texts}
      </span>
    </Reply>
  )
}
