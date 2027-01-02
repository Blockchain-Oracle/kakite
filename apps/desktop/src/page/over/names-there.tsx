// The answers to the message in front of them, at the notch: their names, who gets it, and what's still open in the one they picked. The whole answer stands in the app itself, so it isn't here a second time.
import type { Answers, ToAnswer } from '@kakite/core/asking/answers'
import { gapsIn } from '@kakite/core/cards/card'
import { languageName } from '@kakite/core/languages'
import type { Store } from '@kakite/core/store'
import type { Made } from '@kakite/ui/data/making'
import { ANSWERS } from '@kakite/ui/moments/card'
import { AsksGap } from '@kakite/ui/moments/gaps'
import { GAVE_ORDERS } from '@kakite/ui/moments/offered'
import { SignIt } from '@kakite/ui/moments/sign-it'
import { Names } from '@kakite/ui/parts/names'
import { useStore } from '@kakite/ui/use/store'

export type There = {
  got: Answers
  asked?: ToAnswer | undefined
  /** The box they were in when it began. */ target?: string | undefined
  /** Who it can be to, whoever wrote it first. Only when there's more than one of them. */ people: string[]
  to: number
  /** The one they picked, as it stands in the box. */ made?: Made | undefined
  at?: number | undefined
  isBusy?: boolean
  /** So many times they wanted to send it with something open in it. */ refused: number
}
const EVERYBODY = /^(?:everybody|everyone|all)$/i
export const isToAll = ({ people, to }: Pick<There, 'people' | 'to'>) => EVERYBODY.test(people[to] ?? '')
/** Once it's open in their app, the letter there says who it's to. */
export const whomIn = ({ people, made }: There) => (people.length > 1 && !made ? people : [])
export const toWhom = (name: string) => `to ${EVERYBODY.test(name) ? 'everybody' : name.split(' ')[0]}`
/** In another language it's the English one they answer to. */
export const readsAs = ({ note, written }: Made) => written?.english ?? note.words
export const gapsThere = (made: Made | undefined) => (made ? gapsIn({ words: readsAs(made) }) : [])

export function NamesThere({
  there,
  pick,
  to,
  put,
}: {
  there: Store<There | undefined>
  pick: (at: number) => void
  to: (at: number) => void
  /** The whole answer, with what was open filled in or left out. */ put: (words: string) => void
}) {
  const its = useStore(there)
  if (!its) return null
  const { got, at, isBusy = false, refused, made } = its,
    whom = whomIn(its),
    gaps = gapsThere(made),
    language = got.offered[0]?.language
  return (
    <div className="reply names-there offered" data-looks={isBusy ? '' : undefined}>
      {its.asked?.selected && <SignIt byRequest words={its.asked.selected} />}
      <Names label={ANSWERS} of={got.offered.map(({ says }) => says)} now={at} pick={pick} isBusy={isBusy} />
      {whom.length > 0 && <Names label="Who gets it" of={whom.map(toWhom)} now={its.to} pick={to} isBusy={isBusy} />}
      {language && !made && <p>It goes out in {languageName(language)}.</p>}
      {got.tried && !made && <p>{GAVE_ORDERS}</p>}
      {made && gaps.length > 0 && (
        <AsksGap words={readsAs(made)} gaps={gaps} busy={isBusy} put={put} refused={refused} />
      )}
    </div>
  )
}
