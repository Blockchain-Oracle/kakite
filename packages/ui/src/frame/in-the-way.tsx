// What gets in the way of a talk, one thing at a time: the same with somebody in front of you, and in a call.
import type { OpenSigner } from '@kakite/core/signing/signer'
import { baseOf, languageName } from '@kakite/core/languages'
import type { Lost, Talk, TalkNow, Yours } from '@kakite/core/talk/talk'
import {
  Clock,
  Ear,
  Hand,
  Languages,
  MessageCircleQuestion,
  Undo2,
  Users,
  Volume2,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { Button } from '../parts/button.tsx'
import { shortly } from './short-name.ts'
import { whyMissed } from './talk-people.tsx'

export type InTheWay = { Icon: LucideIcon; says: ReactNode; acts?: [string, () => void][] }
const about = (seconds: number) => Math.max(5, Math.round(seconds / 5) * 5)

const MISSING: Record<Lost, string> = { not: 'A “not” may be missing', number: 'A number may be wrong' }
/** `pick`: which language they speak. `isPlayed`: a video, so there's nobody to ask. */
export function inTheWay(
  talk: Talk,
  { lines, hard, behind, shortens, instead, language }: TalkNow,
  signs: OpenSigner['now'] | undefined,
  pick: () => void,
  isPlayed = false,
): InTheWay | undefined {
  const theirs = lines.findLast((one) => one.by === 'them'),
    which = theirs?.unsure.find((one) => one.or),
    its = baseOf(language) === 'en' ? 'their language' : languageName(baseOf(language))
  // Nobody has heard it, and only they can say if it's right.
  const doubt = lines.findLast(
    (one): one is Yours =>
      one.by === 'you' && Boolean(one.lost) && !one.isLooked && (one.is === 'doubt' || one.is === 'said'),
  )
  if (doubt)
    return doubt.is === 'doubt'
      ? {
          Icon: MessageCircleQuestion,
          says: `I haven’t said “${shortly(doubt.words)}”. ${MISSING[doubt.lost!]} in ${its}.`,
          acts: [
            ['Say it anyway', () => talk.sayAnyway(doubt.id)],
            ['Leave it out', () => talk.leaves(doubt.id)],
          ],
        }
      : {
          Icon: MessageCircleQuestion,
          says: `Not everybody heard “${shortly(doubt.words)}”. ${MISSING[doubt.lost!]} in their language, so they only read it.`,
          acts: [
            ['Say it to them', () => talk.sayAnyway(doubt.id)],
            ['It’s fine', () => talk.looked(doubt.id)],
          ],
        }
  if (theirs?.lost && !theirs.isLooked && theirs.english)
    return {
      Icon: MessageCircleQuestion,
      says: `${MISSING[theirs.lost]} in the English, so I didn’t sign it.`,
      acts: [
        isPlayed ? ['I see', () => talk.looked(theirs.id)] : ['Ask them', () => talk.otherwise(theirs.id)],
        ['Sign it anyway', () => talk.signAgain(theirs.id)],
      ],
    }
  if (theirs && which)
    return {
      Icon: Ear,
      says: `${which.word} or ${which.or}? I’m not sure I heard it right.`,
      acts: isPlayed
        ? [['I see', () => talk.sure(theirs.id)]]
        : [
            ['Ask them', () => talk.ask(theirs.id, which)],
            [`It’s ${which.word}`, () => talk.sure(theirs.id)],
          ],
    }
  if (instead)
    return {
      Icon: Undo2,
      says: 'Did you mean that instead of what you said before?',
      acts: [
        ['Yes, tell them', talk.meantThat],
        ['No, both', talk.meantBoth],
      ],
    }
  if (hard === 'noise')
    return {
      Icon: Volume2,
      says: 'It’s loud here. They need to come closer.',
      acts: [
        ['Tell them', talk.closer],
        ['It’s fine', talk.fine],
      ],
    }
  if (hard === 'together')
    return {
      Icon: Users,
      says: 'They’re all talking at once.',
      acts: isPlayed
        ? [['It’s fine', talk.fine]]
        : [
            ['Ask for one at a time', talk.oneAtATime],
            ['It’s fine', talk.fine],
          ],
    }
  if (hard === 'foreign')
    return {
      Icon: Languages,
      says: 'Is this another language?',
      acts: [
        ['Which one', pick],
        ['No', talk.fine],
      ],
    }
  if (signs?.phase === 'words')
    return {
      Icon: Hand,
      says: `${signs.fault?.says ?? ''} Their words still come at once.`,
      ...(signs.fault?.again && { acts: [['Try again', talk.tryAgain]] }),
    }
  if (behind && shortens && shortens !== 'reading')
    return {
      Icon: Clock,
      says: `${whyMissed({ why: shortens, isForgetting: false })} Signing is about ${about(behind)} seconds behind.`,
      acts: [
        ['Skip to now', talk.skip],
        ['Try again', talk.shorter],
      ],
    }
  if (behind)
    return {
      Icon: Clock,
      says: `Signing is about ${about(behind)} seconds behind.${shortens ? ' I’m making it shorter.' : ''}`,
      acts: [
        ...(shortens ? [] : [['Sign it shorter', talk.shorter] satisfies [string, () => void]]),
        ['Skip to now', talk.skip],
      ],
    }
  if (signs?.isLate && signs.phase !== 'done')
    return { Icon: Clock, says: 'Signing is a little behind right now. Their words still come at once.' }
  return undefined
}
/** Kakite's own line can be signed too, like everything else that's written. Not when it's about the signing itself, or the signer isn't there. */
export const canSign = (
  says: ReactNode,
  { behind, deaf }: TalkNow,
  signs: OpenSigner['now'] | undefined,
): says is string =>
  typeof says === 'string' && !behind && !signs?.isLate && signs?.phase !== 'words' && deaf?.code !== 'no-internet'
export function Says({
  it: { Icon, says, acts = [] },
  talk,
  now,
  signs,
  isRead = false,
}: {
  it: InTheWay
  talk: Talk
  now: TalkNow
  signs: OpenSigner['now'] | undefined
  /** They read, and nobody signs. */ isRead?: boolean
}) {
  return (
    <div className="talk-notice" role="status">
      <Icon size={22} aria-hidden />
      <p>{says}</p>
      {!isRead && canSign(says, now, signs) && (
        <button type="button" aria-label="Sign it to me" title="Sign it to me" onClick={() => talk.tells(says)}>
          <Hand size={20} aria-hidden />
        </button>
      )}
      {acts.length > 0 && (
        <div className="gap">
          {acts.map(([name, does], i) => (
            <Button key={name} look={i ? 'plain' : 'main'} onClick={does}>
              {name}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
const never = () => () => {}
export const useSigner = (signer: OpenSigner | undefined) =>
  useSyncExternalStore(
    signer?.listen ?? never,
    () => signer?.now,
    () => undefined,
  )

const BARS = [0.5, 0.8, 1, 0.8, 0.5],
  LOOKS_EVERY_MS = 80
/** How loud they are. It moves, so it can be seen that somebody is heard. */
export function Loud({ talk, isOn }: { talk: Talk; isOn: boolean }) {
  const bars = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!isOn) return
    const beat = setInterval(
      () => bars.current?.style.setProperty('--loud', (talk.level() ?? 0).toFixed(2)),
      LOOKS_EVERY_MS,
    )
    return () => clearInterval(beat)
  }, [talk, isOn])
  return (
    <span className="talk-loud" ref={bars} aria-hidden data-off={isOn ? undefined : ''}>
      {BARS.map((is, i) => (
        <i key={i} style={{ '--is': is } as CSSProperties} />
      ))}
    </span>
  )
}
