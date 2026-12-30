// What gets in the way of a talk, one thing at a time: the same with somebody in front of you, and in a call.
import type { OpenSigner } from '@kakite/core/signing/signer'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { Clock, Ear, Hand, Languages, Users, Volume2, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'

export type InTheWay = { Icon: LucideIcon; says: ReactNode; acts?: [string, () => void][] }
const about = (seconds: number) => Math.max(5, Math.round(seconds / 5) * 5)

/** `pick`: which language they speak. `isPlayed`: a video, so there's nobody to ask. */
export function inTheWay(talk: Talk, { lines, hard, behind }: TalkNow, signs: OpenSigner['now'] | undefined, pick: () => void, isPlayed = false): InTheWay | undefined {
  const theirs = lines.findLast((one) => one.by === 'them'), which = theirs?.unsure.find((one) => one.or)
  if (theirs && which) return { Icon: Ear, says: `${which.word} or ${which.or}? I’m not sure I heard it right.`, acts: isPlayed ? [['I see', () => talk.sure(theirs.id)]] : [['Ask them', () => talk.ask(theirs.id, which)], [`It’s ${which.word}`, () => talk.sure(theirs.id)]] }
  if (hard === 'noise') return { Icon: Volume2, says: 'It’s loud here. They need to come closer.', acts: [['Tell them', talk.closer], ['It’s fine', talk.fine]] }
  if (hard === 'together') return { Icon: Users, says: 'They’re all talking at once.', acts: isPlayed ? [['It’s fine', talk.fine]] : [['Ask for one at a time', talk.oneAtATime], ['It’s fine', talk.fine]] }
  if (hard === 'foreign') return { Icon: Languages, says: 'Is this another language?', acts: [['Which one', pick], ['No', talk.fine]] }
  if (signs?.phase === 'words') return { Icon: Hand, says: `${signs.fault?.says ?? ''} Their words still come at once.`, ...(signs.fault?.again && { acts: [['Try again', talk.tryAgain]] }) }
  if (behind) return { Icon: Clock, says: `Signing is about ${about(behind)} seconds behind.`, acts: [['Skip to now', talk.skip]] }
  if (signs?.isLate && signs.phase !== 'done') return { Icon: Clock, says: 'Signing is a little behind right now. Their words still come at once.' }
  return undefined
}
const never = () => () => {}
export const useSigner = (signer: OpenSigner | undefined) => useSyncExternalStore(signer?.listen ?? never, () => signer?.now, () => undefined)

const BARS = [0.5, 0.8, 1, 0.8, 0.5], LOOKS_EVERY_MS = 80
/** How loud they are. It moves, so it can be seen that somebody is heard. */
export function Loud({ talk, isOn }: { talk: Talk; isOn: boolean }) {
  const bars = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!isOn) return
    const beat = setInterval(() => bars.current?.style.setProperty('--loud', (talk.level() ?? 0).toFixed(2)), LOOKS_EVERY_MS)
    return () => clearInterval(beat)
  }, [talk, isOn])
  return <span className="talk-loud" ref={bars} aria-hidden data-off={isOn ? undefined : ''}>{BARS.map((is, i) => <i key={i} style={{ '--is': is } as CSSProperties} />)}</span>
}
