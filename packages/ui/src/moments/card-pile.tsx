// Several cards that wait for you at once.
import { gapsIn, isGoing, isOld, isOver, isWaiting } from '@kakite/core/cards/card'
import type { MyCard } from '@kakite/core/kept/kept'
import { Check, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CardMark, Marked, State, Undo } from './card-head.tsx'
import { RESTS_MS, useCardKeys, useDoes, useCardClock } from './use-card.tsx'
import {
  asCard,
  isOnlyPressed,
  isSend,
  names,
  onDay,
  SENDS,
  standsLine,
  stateOf,
  titleOf,
  whyNot,
  howItGoes,
} from '@kakite/core/cards/says'
import { DisputedWords } from './dispute.tsx'
import { useInFront, useSaysHow } from '../frame/shape-context.ts'
import { Button } from '../parts/button.tsx'
import { More } from '../parts/more.tsx'
import { Go } from '../parts/which-window.tsx'
import { selection } from '../engine/leaves.ts'
import { useLeft, useMe } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'
import { CHANGED } from '../use/signer.ts'
import { SignIt } from './sign-it.tsx'

/* ---------- several things of one job, with one yes ---------- */

export function CardsOpen({ cards }: { cards: MyCard[] }) {
  const counting = cards.filter(({ stands }) => stands === 'counting'),
    now = useCardClock(cards.some(isGoing))
  // Only exclusions survive opening one member and coming back. Neither
  // the yes nor its countdown can be reconstructed from this session key.
  const engine = useEngine(),
    group = cards[0]!.group ?? cards[0]!.id
  const excluded = ['excluded', useLeft(), useMe().data?.person?.id, group] as const
  const [off, changeOff] = useState(() => engine.asks.getQueryData<string[]>(excluded) ?? [])
  const setOff = (list: string[]) => {
    engine.asks.setQueryData(excluded, list)
    changeOff(list)
  }
  const waits = cards.filter(isWaiting),
    picked = waits.filter((card) => !off.includes(card.id) && !gapsIn(card).length)
  const key = selection(picked),
    does = useDoes(cards, key, picked),
    { view, approval } = does
  const prints = selection(waits),
    [saw, setSaw] = useState(prints),
    [rests, setRests] = useState(false)
  if (saw !== prints) {
    setSaw(prints)
    setRests(true)
  }
  useEffect(() => {
    if (!rests) return
    const timer = setTimeout(() => setRests(false), RESTS_MS)
    return () => clearTimeout(timer)
  }, [rests])
  const yes = (which = picked) => {
    if (which.length && !rests && !does.busy)
      void does.yes(which, does.isFromBefore || which.some((card) => isOld(card, now)))
  }
  /** What the word "send" covers, signed or typed. The others wait for the button. */
  const letters = picked.filter(isSend)
  const isGoingOut = cards.some(isGoing),
    isAsked = waits.length > 0 && !counting.length,
    [first = waits[0]] = picked,
    doesWhat = picked.every((card) => card.does === first?.does) ? (first?.does ?? SENDS) : 'Do all'
  const canUndo = counting.some((c) => c.until === undefined || c.until > now) && !view.finishing
  const press = () => {
    if (!rests && !does.busy) void does.pressed(picked, yes)
  }
  useCardKeys(
    canUndo || Boolean(view.reading || view.paused || view.pressed),
    () => void does.back(),
    isAsked && picked.length ? press : undefined,
  )
  useSaysHow(isAsked && doesWhat === SENDS)
  useInFront({
    hands: does.hands,
    ...(isAsked && {
      confirm(intent, signed) {
        if (intent === 'drop') {
          does.hold()
          return
        }
        if (!rests && !does.busy && letters.length) approval.check(key, intent, signed, () => yes(letters))
      },
    }),
    ...(isAsked && first && { nods: (isSigned: boolean) => approval.stop(howItGoes(first, isSigned)) }),
    said(what) {
      if (what === 'hold') {
        does.hold()
        return undefined
      }
      if (what === 'back' && (canUndo || approval.busy())) {
        void does.back()
        return ''
      }
      if (!isAsked || (what === 'back' && isGoingOut)) return whyNot(cards)
      if (what === 'back') return 'Nothing’s going out.'
      if (what === 'drop') return 'Open the one you mean first.'
      if (rests) return CHANGED
      yes(letters)
      return letters.length
        ? ''
        : first && picked.length
          ? isOnlyPressed({ does: doesWhat })
          : 'You’ve ticked none of them.'
    },
    ...(cards.every(isOver) && { over: true }),
    ...((canUndo || view.reading || view.paused || view.pressed) && { counts: true }),
    ...(isAsked && { seen: key }),
    ...(isAsked && letters.length > 0 && { sends: selection(letters) }),
    ...does.decide(),
  })
  const state = canUndo
    ? view.paused
      ? (view.status ?? 'Waiting for you')
      : view.left
        ? 'Sending'
        : 'Waiting for confirmation'
    : view.status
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
                  onChange={() => {
                    approval.stop()
                    setOff(isPicked ? [...off, id] : off.filter((one) => one !== id))
                  }}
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
