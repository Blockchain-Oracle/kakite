// Whoever signs to you while you are in a call, and where they stand beside it.
import { saidBy, SOMEONE } from '@kakite/core/talk/people'
import type { TalkNow, Theirs } from '@kakite/core/talk/talk'
import type { Size } from '@kakite/ui/engine/signs'
import { useSigner } from '@kakite/ui/frame/in-the-way'
import { HOW } from '@kakite/ui/frame/talk-people'
import { Stand } from '@kakite/ui/moments/stand'
import { useTalks } from '@kakite/ui/use/room'
import { useStands } from '@kakite/ui/use/signs'
import { useEffect, useEffectEvent, useState } from 'react'

/* ---------- beside the call ---------- */

/** As in over.css. */
const WIDE: Record<Size, number> = { small: 230, middle: 290, big: 420 },
  FROM_BELOW = 18
/** In the middle of the free room, on the side that has more of it. Where neither has enough, they stand in the corner, and can be dragged. */
function roomFor(wide: number, { left, right }: { left: number; right: number }) {
  const room = Math.max(left, right)
  if (room < wide) return 'nowhere' as const
  const aside = (room - wide) / 2
  return { right: right >= left ? aside : innerWidth - wide - aside, bottom: FROM_BELOW }
}

/** Nobody has said anything for so long, and it's all been signed. They stand there only while they're needed. */
const LEAVES_AFTER_MS = 10_000
/** "Sign it shorter" says several sentences at once. The words above the newest one stay few. */
const MOST_ABOVE = 1
/** `beside`: how much is free next to the app's own window. `isRead`: nobody signs it, so there are only the words. */
export function CallSigner({
  talkNow: now,
  beside: freeOf,
  close,
  isPlayed = false,
  isRead = false,
  isHidden,
  stands,
}: {
  talkNow: TalkNow | undefined
  beside: () => Promise<{ left: number; right: number } | null>
  close: () => void
  /** A video, so one voice alone needs no name. */ isPlayed?: boolean
  isRead?: boolean
  /** Kakite signs something of its own. There's room for one. */ isHidden: boolean
  stands: (is: boolean) => void
}) {
  const { how } = useTalks(),
    signer = now?.signer,
    its = useSigner(signer)
  const theirs = (now?.lines ?? []).filter((one): one is Theirs => one.by === 'them'),
    newest = theirs.at(-1),
    isThere = Boolean(its?.isThere && its.phase !== 'done' && its.phase !== 'words')
  const isNamed = !isPlayed || (now?.people.length ?? 0) > 1
  // What's written last isn't always what's being signed. Then both are there.
  const signed =
      isThere && its ? theirs.filter((one) => one.signed && one.signed.from <= its.at && its.at < one.signed.to) : [],
    shown = newest ? [...signed.filter((one) => one !== newest).slice(-MOST_ABOVE), newest] : []
  const [leftAt, setLeftAt] = useState<string>(),
    last = newest && `${newest.id} ${newest.words}`,
    isResting = !isThere && its?.phase !== 'coming' && !newest?.isDraft
  useEffect(() => {
    if (!isResting || !last) return
    const timer = setTimeout(() => setLeftAt(last), LEAVES_AFTER_MS)
    return () => clearTimeout(timer)
  }, [isResting, last])
  const isHere = !isHidden && shown.length > 0 && (leftAt !== last || !isResting)
  useEffect(() => {
    stands(isHere)
    return () => stands(false)
  }, [stands, isHere])
  // Off the app's own window, if there's room for them.
  const look = useEffectEvent(() => freeOf()),
    { size } = useStands(),
    [beside, setBeside] = useState<{ right: number; bottom: number } | 'nowhere'>()
  useEffect(() => {
    if (!isHere) return
    let isStill = true
    void look()
      .catch(() => null)
      .then((free) => {
        if (isStill) setBeside(free ? roomFor(WIDE[size], free) : 'nowhere')
      })
    return () => {
      isStill = false
      setBeside(undefined)
    }
  }, [isHere, size])
  if (!isHere || !beside) return null
  return (
    <Stand
      isInCall
      beside={beside === 'nowhere' ? undefined : beside}
      signer={signer}
      isComing={!isRead && its?.phase !== 'words'}
      isThere={isThere}
      close={close}
      says={
        <div className="call-says" role="log" aria-label="What they say">
          {shown.map((one) => {
            const by = now && saidBy(now, one),
              who = [isNamed && (by?.name ?? SOMEONE), how && one.how && HOW[one.how]].filter(Boolean).join(', ')
            return (
              <p key={one.id} data-draft={one.isDraft ? '' : undefined} dir="auto">
                {who && (
                  <>
                    <strong>
                      {who[0]!.toUpperCase()}
                      {who.slice(1)}:
                    </strong>{' '}
                  </>
                )}
                {one.english ?? one.words}
              </p>
            )
          })}
        </div>
      }
    />
  )
}
