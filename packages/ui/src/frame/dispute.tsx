import { question, type Dispute } from '@kakite/core/signing/disputes'
import { useEffect, useRef, useState } from 'react'
import { useAudience } from '../look/audience.ts'
import type { Choice } from '@kakite/core/signing/disputes'

const REPLAY_SPEED = 0.7

/** This is the signer's original message, never the film of the yes. */
function Replay({ choice }: { choice: Choice }) {
  const player = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = player.current
    if (!video) return
    const url = URL.createObjectURL(choice.film)
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const { start = 0, end } = choice.range ?? {}
    const play = () => {
      if (motion.matches || document.hidden) {
        video.pause()
        return
      }
      void video.play().catch(() => {})
    }
    const begin = () => {
      video.playbackRate = REPLAY_SPEED
      video.currentTime = start
      play()
    }
    const loop = () => {
      if (end !== undefined && video.currentTime >= end) video.currentTime = start
    }
    video.addEventListener('loadedmetadata', begin)
    video.addEventListener('timeupdate', loop)
    video.addEventListener('ended', begin)
    motion.addEventListener('change', play)
    document.addEventListener('visibilitychange', play)
    video.src = url
    return () => {
      document.removeEventListener('visibilitychange', play)
      motion.removeEventListener('change', play)
      video.removeEventListener('loadedmetadata', begin)
      video.removeEventListener('timeupdate', loop)
      video.removeEventListener('ended', begin)
      video.pause()
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    }
  }, [choice])
  return (
    <video ref={player} muted playsInline preload="auto" disablePictureInPicture aria-label="Your own sign for it" />
  )
}

// Keep only the text for this transition. Neither the film nor the old
// reading belongs in the new letter's selectable or accessible text.
type Swap = { id: string; words: string; from: number; was: string; now: string }

export function useWordChange() {
  const [swap, setSwap] = useState<Swap>()
  const begin = (id: string, words: string, { first, other, from, whole }: Dispute) => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSwap({ id, words, from, was: whole ? '' : first, now: other })
    }
  }
  const show = (card: { id: string; words: string }) => {
    if (!swap || swap.id !== card.id || swap.words !== card.words) return null
    const { words, from, was, now } = swap
    return (
      <>
        {words.slice(0, from)}
        <span className="word-change">
          {was && <span aria-hidden="true" data-was={was} />}
          <span
            className="replacement"
            onAnimationEnd={() => setSwap((current) => (current === swap ? undefined : current))}
          >
            {now}
          </span>
        </span>
        {words.slice(from + now.length)}
      </>
    )
  }
  return { begin, show }
}

export function DisputedWords({
  words,
  choice,
  changed,
}: {
  words: string
  choice?: Dispute | undefined
  changed?: string | undefined
}) {
  if (choice?.whole) return null
  if (!choice && !changed) return words
  const from = choice?.from ?? words.indexOf(changed!),
    first = choice?.first ?? changed!
  if (from < 0 || words.slice(from, from + first.length) !== first) return words
  return (
    <span className={choice ? 'disputed' : 'corrected'}>
      {words.slice(0, from)}
      <u>{first}</u>
      {words.slice(from + first.length)}
    </span>
  )
}

export function Disagreement({
  choice,
  press,
  sent,
  disabled,
  nudge,
}: {
  choice: Choice
  press: (other: boolean) => void
  sent: boolean
  disabled: boolean
  nudge: number
}) {
  const { sharing } = useAudience()
  const preview = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (nudge && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      preview.current?.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(-5px)' }, { transform: 'translateY(0)' }],
        { duration: 340, easing: 'ease-out' },
      )
  }, [nudge])
  return (
    <section className="disagreement" data-whole={choice.whole || undefined} aria-label="Check your signing">
      {!sharing && (
        <div ref={preview} className="replay">
          <Replay choice={choice} />
        </div>
      )}
      <div className="answers">
        {sent && <small>I may have read that wrong.</small>}
        <p aria-live="polite">{question(choice)}</p>
        <div className="reading-options">
          <button type="button" disabled={disabled} onClick={() => press(false)}>
            {choice.first}
          </button>
          <button type="button" disabled={disabled} onClick={() => press(true)}>
            {choice.other}
          </button>
        </div>
      </div>
    </section>
  )
}
