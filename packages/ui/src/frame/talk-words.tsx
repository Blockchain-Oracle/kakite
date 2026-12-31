// What's said in a talk, who signs it, and whose turn it is: the same with somebody in front of you and with people who opened a link.
import { isBefore } from '@kakite/core/talk/keeping'
import { signedOf, nameOf, saidBy } from '@kakite/core/talk/people'
import type { OpenSigner } from '@kakite/core/signing/signer'
import type { Lost, Talk as Talking, TalkNow, Theirs, Yours } from '@kakite/core/talk/talk'
import { Hand, Maximize2, Volume2 } from 'lucide-react'
import {
  Fragment,
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react'
import { big } from '../data/phrases.ts'
import { useTalks } from '../data/talk.ts'
import { Loud } from './in-the-way.tsx'
import { colourOf, isGoingOn, SaidBy, type AsksWho } from './talk-people.tsx'

/* ---------- whose turn it is ---------- */

const TURNS: Record<TalkNow['turn'], string> = {
  listening: 'Listening',
  talking: 'They’re talking',
  signing: 'Still being signed',
  you: 'Signing',
  reading: 'Reading the signs',
  saying: 'Saying it',
}
export const turnSays = (now: TalkNow, name = '') => {
  const { phase, turn, deaf, sound, people } = now,
    last = now.lines.findLast((one): one is Theirs => one.by === 'them'),
    who = turn === 'talking' && last?.isDraft && people.length > 1 ? saidBy(now, last)?.person : undefined
  return sound && turn !== 'you' && turn !== 'saying'
    ? `${people.length > 1 ? 'Somebody’s' : 'They’re'} ${sound}`
    : who
      ? `${nameOf(who)} is talking`
      : turnOf({ phase, turn, deaf }, name)
}
const turnOf = ({ phase, turn, deaf }: Pick<TalkNow, 'phase' | 'turn' | 'deaf'>, name: string) =>
  phase === 'opening'
    ? 'One moment'
    : turn === 'listening' && deaf
      ? 'Not listening'
      : turn === 'you' && name
        ? `${name} is signing`
        : TURNS[turn]
export const Turn = ({ talk, now, name }: { talk: Talking; now: TalkNow; name: string | undefined }) => (
  <p className="talk-turn" data-turn={now.turn}>
    <Loud talk={talk} isOn={!now.deaf} />
    <span role="status">{turnSays(now, name)}</span>
  </p>
)

/* ---------- the words ---------- */

const NEAR_THE_END = 60
type AskWho = ((who: AsksWho) => void) | undefined
export function Words({
  talk,
  now: { lines, language, people, who, isForgetting },
  isOver,
  canKeep,
  ask,
  children,
}: {
  talk: Talking
  now: TalkNow
  isOver: boolean
  canKeep: boolean
  /** Who said this, when that can be put right. */ ask: AskWho
  children: ReactNode
}) {
  const { how } = useTalks(),
    box = useRef<HTMLDivElement>(null),
    isAtEnd = useRef(true),
    isUnkept = isForgetting || lines.some(talk.isUnkept)
  useNotTaken(box, isUnkept)
  // Whoever has gone back to read something isn't pulled away from it.
  useLayoutEffect(() => {
    if (box.current && isAtEnd.current) box.current.scrollTop = box.current.scrollHeight
  })
  return (
    <div
      className="talk-words"
      ref={box}
      data-unkept={isForgetting ? '' : undefined}
      role="log"
      aria-label="What was said"
      onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
        isAtEnd.current = scrollHeight - scrollTop - clientHeight < NEAR_THE_END
      }}
    >
      {children}
      <ol>
        {lines.map((line, i) =>
          line.by === 'them' ? (
            <Their
              key={line.id}
              isUnkept={talk.isUnkept(line)}
              line={line}
              talk={talk}
              isLast={!isOver && i === lines.length - 1}
              canPress={!isOver && canKeep}
              language={language}
              people={people}
              who={who}
              ask={ask}
              showsHow={how}
              goesOn={(people.length > 1 || Boolean(line.name)) && isGoingOn(line, lines[i - 1])}
            />
          ) : (
            <Your
              key={line.id}
              line={line}
              talk={talk}
              isLast={!isOver && i === lines.length - 1}
              canPress={!isOver && canKeep}
            />
          ),
        )}
      </ol>
    </div>
  )
}

/** Somebody asked for some of it not to be kept, and what was selected until then may be theirs. */
export function useNotTaken(box: RefObject<HTMLElement | null>, isUnkept: boolean) {
  useEffect(() => {
    const now = getSelection()
    if (isUnkept && box.current && now?.containsNode(box.current, true)) now.removeAllRanges()
  }, [box, isUnkept])
}

export const LOST: Record<Lost, string> = {
  not: 'There’s a “not” in it, and maybe not in this.',
  number: 'A number may be wrong in this.',
}
const NOT_SAID = 'They haven’t heard this one.',
  STOPPED = 'You stopped it here. They didn’t hear the rest.'
/** The words that weren't clear, with a line under them. */
export function Unsure({ words, unsure }: { words: string; unsure: readonly { word: string }[] }) {
  if (!unsure.length) return words
  // "15," is still 15.
  return words.split(/(\s+)/).map((piece, i) => {
    const its = piece.replace(/[.,!?;:]+$/, '')
    return unsure.some(({ word }) => word.toLowerCase() === its.toLowerCase()) ? (
      <Fragment key={i}>
        <u>{its}</u>
        {piece.slice(its.length)}
      </Fragment>
    ) : (
      piece
    )
  })
}
type Shows<T> = { line: T; talk: Talking; isLast: boolean; canPress: boolean }
const Their = memo(function Their({
  line,
  isUnkept,
  talk,
  isLast,
  canPress,
  language,
  people,
  who,
  ask,
  showsHow,
  goesOn,
}: Shows<Theirs> &
  Pick<TalkNow, 'language' | 'people' | 'who'> & {
    ask: AskWho
    /** Then it can't be taken along from here either. */ isUnkept: boolean
    showsHow: boolean
    goesOn: boolean
  }) {
  const { id, words, isDraft, unsure, english, why, lost, isSure, isPutRight } = line
  return (
    <li
      className="theirs"
      data-last={isLast ? '' : undefined}
      data-draft={isDraft ? '' : undefined}
      data-on={goesOn ? '' : undefined}
      data-unkept={isUnkept ? '' : undefined}
    >
      {!goesOn && (
        <SaidBy
          talk={talk}
          now={{ people, who }}
          line={line}
          ask={talk.canFix(id) ? ask : undefined}
          showsHow={showsHow}
        />
      )}
      <p dir="auto" lang={language}>
        <span className="sr">They: </span>
        <Unsure words={words} unsure={unsure} />
      </p>
      {english && <p className="english">{english}</p>}
      {(why ?? lost) && (
        <small>
          {why
            ? `${why.says} So this one isn’t signed.`
            : `${LOST[lost!]}${isSure || isBefore(id) ? '' : ' So this one isn’t signed.'}`}
        </small>
      )}
      {isPutRight && <small>I heard it wrong at first. This is right.</small>}
      {canPress && !isDraft && !why && (
        <button
          type="button"
          aria-label="Sign it to me again"
          title="Sign it to me again"
          onClick={() => talk.signAgain(id)}
        >
          <Hand size={20} aria-hidden />
        </button>
      )}
    </li>
  )
})
const Your = memo(function Your({
  line: { id, words, theirs, is, isCut, upTo, lost, why },
  talk,
  isLast,
  canPress,
}: Shows<Yours>) {
  const all = theirs ?? words,
    isSaying = is === 'saying',
    to = isSaying || isCut ? upTo + (/^[^\s]*/.exec(all.slice(upTo))?.[0].length ?? 0) : 0
  return (
    <li className="yours" data-last={isLast ? '' : undefined} data-is={is}>
      <p dir="auto">
        <span className="sr">You: </span>
        {isSaying ? (
          <>
            <mark>{all.slice(0, to)}</mark>
            {all.slice(to)}
          </>
        ) : isCut ? (
          <>
            {all.slice(0, to)}
            <s>{all.slice(to)}</s>
          </>
        ) : (
          all
        )}
      </p>
      {theirs && <small>{words}</small>}
      {(why ?? lost) && <small>{why ? why.says : `${LOST[lost!]}${is === 'doubt' ? ` ${NOT_SAID}` : ''}`}</small>}
      {isCut && to < all.length && <small>{STOPPED}</small>}
      {canPress && is === 'said' && (
        <button type="button" aria-label="Say it again" title="Say it again" onClick={() => talk.sayAgain(id)}>
          <Volume2 size={20} aria-hidden />
        </button>
      )}
      {isLast && is !== 'held' && is !== 'waits' && is !== 'doubt' && !isSaying && (
        <button
          type="button"
          className="bigger"
          aria-label="Show it big"
          title="Show it big"
          onClick={() => big.set({ words: all, again: () => talk.sayAgain(id) })}
        >
          <Maximize2 size={20} aria-hidden />
        </button>
      )}
    </li>
  )
})

/* ---------- somebody signs it ---------- */

export function Stands({ signer, now }: { signer: OpenSigner; now: TalkNow }) {
  const { lines, people } = now
  const { phase, at, isThere } = useSyncExternalStore(
      signer.listen,
      () => signer.now,
      () => signer.now,
    ),
    room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    room.current?.replaceChildren(signer.canvas)
  }, [signer])
  const isHere = isThere && phase !== 'done' && phase !== 'words',
    newest = (lines.findLast((one) => one.by === 'them' && one.signed) as Theirs | undefined)?.signed
  // What's written last isn't what's signed right now, so they say which one it is.
  const isBehind = isHere && newest && at < newest.from,
    by = isHere && people.length > 1 ? signedOf(now, at)?.by : undefined
  return (
    <div className="talk-signer" data-there={isHere ? '' : undefined} data-none={phase === 'words' ? '' : undefined}>
      <div ref={room} aria-hidden />
      {(isBehind || by) && (
        <p>
          {by && <b style={colourOf(by.person)}>{by.name}</b>}
          {isBehind && signer.parts[at]?.says}
        </p>
      )}
      {phase === 'coming' && !isThere && <p>The signer is coming</p>}
    </div>
  )
}
