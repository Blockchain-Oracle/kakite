// "Send", and the words are in a box of the app right in front of them. So the card only says who gets them, and counts. The line runs over the words where they stand, and the button it will press has a ring.
import { isGoing, LEAVES_AFTER_MS } from '@kakite/core/cards/card'
import { goesNow, names, stateOf } from '@kakite/core/cards/says'
import { getsItToo } from '@kakite/core/deeds/joined'
import type { HowItIs } from '@kakite/core/deeds/pressing'
import type { MyCard } from '@kakite/core/kept/kept'
import { useEffect, useEffectEvent, useState, type CSSProperties } from 'react'
import { device } from '../engine/device.ts'
import { seeHere } from '../engine/jobs.ts'
import { selection } from '../engine/leaves.ts'
import { useInFront } from '../frame/shape-context.ts'
import { usePasses } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useThings } from '../use/things.ts'
import { CardHead, Undo } from './card-head.tsx'
import { Line } from './line.tsx'
import { useCardClock, useCardKeys, useDoes } from './use-card.tsx'

/** So often somebody looks whether it's still the same chat, with the same words in it. */
const LOOKS_MS = 700,
  /** "Sent" can be read in that time, and the message stands in the chat already. */ SENT_MS = 1_500

const whoJoined = (now: HowItIs) => (now.is === 'changed' && now.joined.length ? getsItToo(now.joined) : undefined)

/** `first`: the card that was made for it. After “You changed it.” there's a new one, for the new words. */
export function InTheBox({ first, done }: { first: string; done: () => void }) {
  const engine = useEngine(),
    { cards } = useThings(),
    [id, setId] = useState(first),
    [isLost, setIsLost] = useState(false),
    card = cards.find((one) => one.id === id)
  /** They pressed it, and that's the yes. */
  const anew = async () => {
    const found = await engine.box.ready({})
    if (found && found !== 'nothing') setId(found.card)
    else setIsLost(true)
  }
  if (isLost) return <Line says="I can’t find “Send” there. That press is yours." stays="long" gone={done} />
  return (
    card && (
      <Going
        key={id}
        card={card}
        anew={() => void anew()}
        back={() =>
          void engine.box.back(names(card)).then(
            (isThere) => (isThere ? anew() : setIsLost(true)),
            () => setIsLost(true),
          )
        }
        done={done}
      />
    )
  )
}

function Going({ card, anew, back, done }: { card: MyCard; anew: () => void; back: () => void; done: () => void }) {
  const engine = useEngine(),
    { presses } = device(),
    { id, here, stands } = card,
    does = useDoes([card], selection([card])),
    { approval, view } = does,
    now = useCardClock(isGoing(card)),
    [other, setOther] = useState<HowItIs>()
  const waits = stands === 'waiting' || stands === 'counting',
    isCounting = stands === 'counting' && view.left !== undefined && !view.finishing,
    isBusy = Boolean(view.reading || view.pressed || view.paused || view.finishing) || stands === 'counting'

  const begin = useEffectEvent(() => {
    const yes = () => void does.yes([card], false),
      said = engine.box.yesFor(id)
    if (said === 'pressed') yes()
    else if (said) approval.check(selection([card]), 'send', said, yes)
    return engine.box.shows(id)
  })
  useEffect(() => begin(), [])

  /** They can press it themselves, write on, or open another chat. */
  const look = useEffectEvent(async () => {
    const how = here && (await presses?.how(here.holds))
    if (!how || how.is === 'ready' || how.is === 'else') return
    approval.stop()
    if (how.is === 'there') void seeHere(engine, card)
    else setOther(how)
  })
  const isWatched = waits && !view.finishing && !other
  useEffect(() => {
    if (!isWatched) return
    const timer = setInterval(() => void look(), LOOKS_MS)
    return () => clearInterval(timer)
  }, [isWatched])

  const isStill = Boolean(view.paused),
    [isMarked, setIsMarked] = useState(false)
  const mark = useEffectEvent((stays: boolean) => {
    const since = Date.now() - LEAVES_AFTER_MS + (view.left ?? LEAVES_AFTER_MS)
    if (here) void presses?.leaves(here.holds, { since, isStill: stays }).then(setIsMarked, () => {})
  })
  useEffect(() => {
    if (isCounting) mark(isStill)
  }, [isCounting, isStill])
  const unmark = useEffectEvent(() => {
    if (here) void presses?.leaves(here.holds, null)
  })
  useEffect(() => {
    if (isCounting) return () => unmark()
  }, [isCounting])

  const takeBack = () => {
    void does.back()
    done()
  }
  usePasses(stands === 'sent' ? SENT_MS : undefined, done)
  useCardKeys(isBusy, takeBack)
  /** Why it isn't going any more, and a press is all it takes. */
  const why = other ? whoJoined(other) : stands === 'waiting' && !isBusy ? view.status : undefined,
    isAsking = waits && Boolean(other || why)
  useInFront(
    isAsking
      ? undefined
      : {
          hands: does.hands,
          seen: id,
          ...(isBusy && { counts: true }),
          ...(stands === 'sent' && { over: true }),
          said(what) {
            if (what === 'hold') {
              does.hold()
              return undefined
            }
            if (what === 'send') return 'It’s on its way already.'
            if (isBusy) takeBack()
            return ''
          },
        },
  )
  if (isAsking)
    return other?.is === 'another' ? (
      <Line
        says={`This is for ${names(card)}.`}
        acts={[{ says: 'Go back', does: back, isMain: true }]}
        stays="long"
        gone={done}
      />
    ) : (
      <Line
        says={why ?? 'You changed it.'}
        acts={[{ says: 'Send', does: anew, isMain: true }]}
        stays="long"
        gone={done}
      />
    )
  const left = (view.left ?? LEAVES_AFTER_MS) / LEAVES_AFTER_MS
  return (
    <div className="reply hangs">
      <article
        className="letter approval"
        data-slim
        data-line={(isCounting && !isMarked) || undefined}
        style={{ '--remaining': `${left * 100}%` } as CSSProperties}
      >
        <CardHead
          card={card}
          status={
            view.paused
              ? (view.status ?? 'Waiting for you')
              : (view.status ?? (waits ? goesNow(card) : stateOf(card, now)))
          }
          reading={view.reading}
        />
        {(isCounting || view.pressed) && <Undo back={takeBack} />}
      </article>
    </div>
  )
}
