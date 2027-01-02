// Several cards that wait for you at once, one under the other, with one yes. The same words to all of them are one letter.
import { gapsIn, isOld, isWaiting } from '@kakite/core/cards/card'
import { asCard, names, onDay, SENDS, standsLine, stateOf, titleOf } from '@kakite/core/cards/says'
import { isOneLetter } from '@kakite/core/cards/together'
import type { MyCard } from '@kakite/core/kept/kept'
import { Check, Trash2 } from 'lucide-react'
import { Button } from '../parts/button.tsx'
import { More } from '../parts/more.tsx'
import { Go } from '../parts/which-window.tsx'
import { CardMark, Marked, State, Undo } from './card-head.tsx'
import { CardRound } from './card-round.tsx'
import { DisputedWords } from './dispute.tsx'
import { SignIt } from './sign-it.tsx'
import { useSeveral } from './use-several.ts'

/** As soon as one of them goes another way, each stands there by itself. */
export const CardsOpen = ({ cards }: { cards: MyCard[] }) =>
  isOneLetter(cards) ? <CardRound cards={cards} /> : <Rows cards={cards} />

function Rows({ cards }: { cards: MyCard[] }) {
  const { does, now, off, turn, waits, picked, rests, isAsked, canUndo, doesWhat, press, state } = useSeveral(cards),
    { view } = does
  return (
    <article className="letter approval" data-pressed={view.pressed} aria-label={`${cards.length} at once`}>
      <ul className="several">
        {cards.map((card) => {
          const { id } = card,
            waiting = isWaiting(card),
            gaps = waiting ? gapsIn(card) : [],
            isPicked = !off.includes(id) && !gaps.length,
            whose = names(card) || titleOf(card)
          return (
            <li key={id} data-on={isPicked || !waiting ? '' : undefined}>
              <CardMark card={card} />
              <div className="whose">
                <b dir="auto">{whose}</b>
                {does.question && does.question === card.doubt ? (
                  <span className="exact" dir="auto">
                    <DisputedWords words={card.words} choice={card.doubt} />
                  </span>
                ) : (
                  // Its own card has the address, and there it can be changed.
                  <Go className="exact" to={['home', id, 'only']} aria-label={`Open the one for ${whose}`}>
                    <Marked card={card} gaps={gaps} now={now} left={view.left} swap={does.swap} />
                  </Go>
                )}
                {card.more && <More more={card.more} />}
                {gaps.length > 0 && <small>Something’s missing in it. Press the words.</small>}
                {(!waiting || card.stands === 'not-sent') && card.stands !== 'counting' && (
                  <small>{card.stands === 'sent' ? stateOf(card, now) : standsLine(card, now)}</small>
                )}
                {waiting && isOld(card, now) && <small>You wrote this {onDay(card.changedAt)}.</small>}
                {does.ask(card)}
              </div>
              {waiting && (
                <input
                  type="checkbox"
                  aria-label={`${card.does} to ${whose}`}
                  checked={isPicked}
                  disabled={gaps.length > 0}
                  onChange={() => turn(id)}
                />
              )}
            </li>
          )
        })}
      </ul>
      <State status={state} reading={view.reading} />
      {canUndo && <Undo back={() => void does.back()} />}
      {isAsked && (
        <div className="gap approval-actions">
          <Button busy={does.busy} disabled={rests || !picked.length} onClick={press}>
            {doesWhat !== SENDS && <Check size={19} aria-hidden />}
            {doesWhat}
            {picked.length > 0 && ` ${picked.length}`}
          </Button>
          {picked.length > 0 && (
            <SignIt
              words={picked.map(asCard).join('\n')}
              isOnPage
              byRequest
              mine={{ id: picked.map(({ id, print }) => `${id} ${print}`).join(), isFixed: true }}
            />
          )}
          <Button
            look="round"
            aria-label="Throw all of them away"
            title="Throw all of them away"
            disabled={does.busy}
            onClick={() => void does.drop(...waits)}
          >
            <Trash2 size={20} aria-hidden />
          </Button>
        </div>
      )}
    </article>
  )
}
