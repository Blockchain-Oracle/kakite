// The talk itself, the same with somebody in front of you and with a link. There's one place under the camera, and both of you use it in turn:
// their words with somebody signing them, or the black, which is you. The paper below is the table, and what's been said lies on it.
import type { Talk } from '@kakite/core/talk/talk'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { lesson } from '../data/phrases.ts'
import { useHands } from '../data/talk-hands.ts'
import { speaks, useNow, useTalks } from '../data/talk.ts'
import { namesNow } from '../data/things.ts'
import { takesNames, typesName, useTable } from '../data/who-sits.ts'
import { useSigner } from '../frame/in-the-way.tsx'
import { Lesson } from '../frame/lesson.tsx'
import { Pick } from '../places/languages.tsx'
import { Window } from '../parts/window.tsx'
import { besideOf, onTable } from './beside.ts'
import { Foot } from './foot.tsx'
import { useNoHands } from './no-hands.tsx'
import { Note } from './note.tsx'
import { Hello, Listening } from './opening.tsx'
import { RoomLine } from './room-line.tsx'
import { Said } from './said.tsx'
import { Seats } from './seats.tsx'
import { Stand } from './stand.tsx'
import { Missed, Table } from './table.tsx'
import { TheyType } from './they-type.tsx'
import { useTrouble } from './trouble.ts'
import { useYours, Yours } from './yours.tsx'

export function Stage({
  talk,
  tabs,
  isBegun,
  theyWrite = false,
  end,
}: {
  talk: Talk
  /** The other ways to talk, as long as this one hasn't begun. */ tabs?: ReactNode
  isBegun: boolean
  /** They were asked to write it down. */ theyWrite?: boolean
  end: () => void
}) {
  const now = useNow(talk),
    { how } = useTalks(),
    { seats, isNaming } = useTable(talk),
    { hands } = useHands() ?? {},
    signs = useSigner(now.signer),
    names = namesNow(useQueryClient()),
    shows = lesson.useNow()
  const [typing, setTyping] = useState<'words' | 'name'>(),
    [theyType, setTheyType] = useState(theyWrite),
    [picks, setPicks] = useState(false),
    isTheirTurn = useTheirSign(talk)
  // What's typed is a name while they say who's there, and words for them after that. The one doesn't stay open for the other.
  const types = isNaming ? 'name' : 'words',
    isTyping = typing === types,
    stopsTyping = () => setTyping(undefined),
    yours = useYours({
      talk,
      now,
      hands,
      isTyping,
      stopsTyping,
      isTheirTurn: isTheirTurn.is,
      types: isNaming ? { says: 'A name', takes: (name) => typesName(talk, name) } : undefined,
    }),
    // Both of you use one place in turn. When it's yours, all they've said lies on the table.
    isCovered = yours.isDown
  const trouble = useTrouble(talk, now, { type: () => setTyping('words'), pick: () => setPicks(true) }),
    signsAt = signs && signs.phase !== 'done' ? signs.at : undefined,
    beside = isNaming || isCovered ? [] : besideOf(now.lines, signsAt, Boolean(trouble)),
    laid = onTable(now.lines, beside),
    type = () => setTyping(isTyping ? undefined : types),
    noHands = useNoHands(talk, () => setTyping('words')),
    isOpening = !isBegun && !isNaming
  const { lines, people } = now
  useEffect(() => takesNames(talk, { lines, people }), [talk, lines, people])

  return (
    <section
      className="talk-desk"
      data-opening={isOpening ? '' : undefined}
      data-seated={seats.length || isNaming ? '' : undefined}
    >
      {isOpening && !isCovered && tabs}
      <div className="behind-table">
        {/* Nothing is signed before it's clear which language it is. */}
        <Stand signer={now.signer} isCovered={isCovered || now.hard === 'foreign'} />
      </div>
      {isCovered ? null : isOpening ? (
        <Listening talk={talk} trouble={trouble} />
      ) : isNaming ? (
        <div className="said-beside">
          <div>
            <h2>{seats.length ? 'Who’s next?' : 'Who’s at the table?'}</h2>
            <p>Everybody says their name, starting on your left.</p>
          </div>
        </div>
      ) : beside.length || trouble ? (
        <Said now={now} beside={beside} showsHow={how}>
          {trouble && <Note talk={talk} it={trouble} />}
        </Said>
      ) : (
        <RoomLine talk={talk} className="ears" />
      )}
      <Seats talk={talk} now={now} seats={seats} isNaming={isNaming} names={names} />
      <div className="talk-board">
        {shows !== undefined ? (
          <Lesson talk={talk} signer={now.signer} words={shows} isFlat={false} />
        ) : isOpening ? (
          <Hello talk={talk} now={now} signs={!noHands} />
        ) : now.missed ? (
          <Missed talk={talk} now={now} />
        ) : (
          <Table talk={talk} now={now} laid={laid} />
        )}
        {theyType && <TheyType talk={talk} close={() => setTheyType(false)} />}
        <Foot
          talk={talk}
          now={now}
          isOpening={isOpening}
          isNaming={isNaming}
          isTyping={isTyping}
          isSeveral={seats.length > 1}
          noHands={noHands}
          does={{
            type,
            pick: () => setPicks(true),
            theySign: isTheirTurn.begins,
            theyType: () => setTheyType(true),
            signsLine: trouble?.isSigned ? () => talk.tells(trouble.says as string) : undefined,
            end,
          }}
        />
      </div>
      <Yours its={yours} />
      <Window title="Which language is this?" open={picks} close={() => setPicks(false)}>
        <Pick
          // It may be the one it was all along, and I only thought it wasn't.
          has={now.hard === 'foreign' ? [] : [now.language]}
          pick={(one) => {
            speaks(one)
            setPicks(false)
          }}
        />
      </Window>
    </section>
  )
}

/** Somebody who talks shows a sign, or signs a little too. It's read once, and stands there as theirs. */
function useTheirSign(talk: Talk) {
  const [is, setIs] = useState(false),
    got = useEffectEvent((words: string) => {
      setIs(false)
      talk.typed(words)
    })
  useEffect(() => (is ? talk.tries(got) : undefined), [talk, is])
  return { is, begins: () => setIs(true) }
}
