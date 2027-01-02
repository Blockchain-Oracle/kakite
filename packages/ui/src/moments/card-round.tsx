// “Ask Daniel, Maya and Sam which evening they can come.” The same words to each of them on their own, so it's read once, and one yes sends all of them.
import { gapsIn, isOld, isOver, isWaiting, saidToGap } from '@kakite/core/cards/card'
import { asCard, calledOn, onDay, stateOf } from '@kakite/core/cards/says'
import { everybodyIn, firstTimes, whereEach } from '@kakite/core/cards/together'
import type { MyCard } from '@kakite/core/kept/kept'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../parts/button.tsx'
import { Faces } from '../parts/faces.tsx'
import { LetterWords } from '../parts/letter-words.tsx'
import { useNote } from '../use/note.ts'
import { Marked, State, Undo } from './card-head.tsx'
import { AsksGap } from './gaps.tsx'
import { SignIt } from './sign-it.tsx'
import { useSeveral } from './use-several.ts'

export function CardRound({ cards }: { cards: MyCard[] }) {
  const first = cards[0]!,
    { words } = first,
    tell = useNote(),
    [typed, setTyped] = useState<string>(),
    [mine, setMine] = useState<string>(),
    /** So many times it didn't go because something's open in it. */ [refused, setRefused] = useState(0)
  const change = async (to: string) => {
    setMine(to)
    does.approval.stop()
    const [one, ...also] = waits.map(({ id, print }) => ({ id, print }))
    return one && does.act({ do: 'change', ...one, words: to, also })
  }
  const keep = async () => {
    const to = typed?.trim(),
      its = to && to !== words ? await change(to) : waits
    if (its) setTyped(undefined)
    return its
  }
  const gaps = cards.filter(isWaiting).flatMap(gapsIn),
    [gap] = gaps
  const several = useSeveral(cards, {
      isOne: true,
      mine,
      keep: typed === undefined ? undefined : keep,
      card: {
        id: first.id,
        words,
        change: async (to) => {
          if (!(await change(to))) throw new Error('not changed')
        },
      },
      open: gap
        ? {
            refuse: () => setRefused((times) => times + 1),
            heard(said) {
              const to = saidToGap(words, gap, said)
              if (to?.words) void change(to.words)
              return to?.words ? '' : to?.says
            },
          }
        : undefined,
    }),
    { does, now, waits, isAsked, canUndo } = several,
    names = cards.map(({ to }) => calledOn(to[0]!)),
    last = cards.toSorted((a, b) => b.stoodAt.localeCompare(a.stoodAt))[0]!,
    status = several.state ?? (cards.every(isOver) ? stateOf(last, now) : undefined),
    isBefore = waits.some((one) => isOld(one, now))
  return (
    <article
      className="letter approval round"
      data-single
      data-pressed={does.view.pressed}
      data-undo={canUndo || undefined}
      aria-label={`To ${everybodyIn(cards)}`}
    >
      <div className="who" data-checking={Boolean(status) || undefined}>
        <Faces
          names={names}
          opens={cards.map(({ id }, i) => ({ to: ['home', id, 'only'], says: `Only the one to ${names[i]}` }))}
        />
        <span>
          <b>{everybodyIn(cards)}</b>
          <small>{whereEach(cards)}</small>
          {waits.length > 0 && firstTimes(waits).map((who) => <small key={who}>{who}</small>)}
        </span>
        <State status={status} reading={does.view.reading} />
      </div>
      {first.about && <h2 className="about-line">{first.about}</h2>}
      {isAsked && isBefore && <p className="to-know">You wrote this {onDay(first.changedAt)}.</p>}
      <div className="approval-copy">
        <LetterWords
          words={words}
          typed={typed}
          type={(to) => {
            if (typed === undefined) does.approval.stop()
            setTyped(to)
          }}
          keep={() => void keep()}
          enters={several.press}
          isFixed={!waits.length || Boolean(first.fixed)}
          isBusy={does.busy}
        >
          {typed === undefined && (
            <Marked
              card={cards.find(({ stands }) => stands === 'counting') ?? first}
              gaps={gaps}
              now={now}
              left={does.view.left}
              swap={does.swap}
            />
          )}
        </LetterWords>
        {canUndo && <Undo back={() => void does.back()} />}
      </div>
      {isAsked && typed === undefined && (
        <AsksGap words={words} gaps={gaps} busy={does.busy} put={(to) => void change(to)} refused={refused} />
      )}
      {waits.length > 0 && !canUndo && (
        // A press here doesn't end the typing first, so the button never moves away under it.
        <div className="gap approval-actions" onPointerDown={(press) => typed !== undefined && press.preventDefault()}>
          <Button
            busy={does.busy}
            disabled={several.rests}
            onClick={() => {
              tell()
              several.press()
            }}
          >
            {several.doesWhat} {waits.length}
          </Button>
          <SignIt
            words={asCard({ ...first, to: cards.flatMap(({ to }) => to) })}
            isOnPage
            byRequest
            mine={{ id: waits.map(({ id, print }) => `${id} ${print}`).join(), isFixed: true }}
          />
          <Button
            look="round"
            aria-label="Throw it away"
            title="Throw it away"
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
