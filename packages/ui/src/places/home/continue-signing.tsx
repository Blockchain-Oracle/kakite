import { TYPING } from '@kakite/core/now/offers'
import { cameraAllowed, canFilm, inLocalPractice, PHONE_CAMERA } from '@kakite/core/signing/camera'
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import { useSuggestions } from '../../use/offers.ts'
import { useCard } from '../../use/now.ts'
import { useEngine } from '../../use/provider.tsx'
import { useCameraNow } from '../../use/phone-camera.ts'
import { isUsedUp } from '../../engine/signing.ts'
import { useSecondsLeft } from '../../use/signing.ts'
import { useCamera } from '../../use/camera.ts'
import { device } from '../../engine/device.ts'
import { useDesk, useDeskDraft } from '../../frame/desk.tsx'
import { useShape } from '../../frame/shape-context.ts'

const count = (words: string) => words.match(/\S+/gu)?.length ?? 0

// Never open a stream to decide whether to show the hint.
async function available(phone: boolean) {
  if (inLocalPractice()) return false
  if (phone) return true
  if (!canFilm() || (await cameraAllowed()) === 'denied') return false
  try {
    return (await navigator.mediaDevices.enumerateDevices()).some((d) => d.kind === 'videoinput')
  } catch {
    return false
  }
}

export function useContinueSigning(ready: boolean) {
  const { offers } = useEngine()
  const { value, typing, guardEdit, change } = useDeskDraft()
  const { hold, start, active, onPaper } = useDesk()
  const { sign } = useShape()
  const isAlone = !device().over
  const phone = useCameraNow() === PHONE_CAMERA
  const { yes } = useCamera(),
    usedUp = isUsedUp(useSecondsLeft())
  const mayOffer = useSuggestions() && isAlone && ready && !onPaper && !active && yes && !usedUp
  /** They've paused after many words, so it would fit now. Which pause it was, or nothing. */
  const [asks, ask] = useState<number>(),
    stands = useCard(
      mayOffer && asks !== undefined ? { id: `typing:${asks}`, why: 'offer', offer: { kind: 'typing' } } : undefined,
    ),
    hint = stands === 'has'
  const input = useRef<HTMLTextAreaElement>(null),
    button = useRef<HTMLButtonElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    round = useRef(0)
  const stop = useCallback(() => {
    ++round.current
    clearTimeout(timer.current)
    ask(undefined)
  }, [])
  const isShown = useEffectEvent(() => {
    offers.note({ kind: 'typing' }, 'shown')
    typing.current.mark()
  })
  useEffect(() => {
    if (hint) isShown()
  }, [hint])
  useEffect(() => {
    if (!mayOffer) return
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    window.addEventListener('storage', stop)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
      window.removeEventListener('storage', stop)
      stop()
    }
  }, [mayOffer, stop])

  const write = (event: ChangeEvent<HTMLTextAreaElement>) => {
    stop()
    hold()
    const field = event.currentTarget,
      next = field.value,
      native = event.nativeEvent
    change(next)
    if (!isAlone || !next.trim() || typing.current.seen) return
    const draft = typing.current,
      words = count(next)
    // Count only words added by hand at the end. Never count a restored draft,
    // a paste, a replacement, an intermediate composition or a deletion.
    const added = words - count(value)
    if (added < 0) {
      draft.add(added)
      return
    }
    if (
      !(native instanceof InputEvent) ||
      native.inputType !== 'insertText' ||
      native.isComposing ||
      !next.startsWith(value) ||
      field.selectionEnd !== next.length ||
      added > 1
    )
      return
    if (draft.add(added) < TYPING.words || !mayOffer) return
    const at = round.current
    const here = () => round.current === at && !document.hidden && field === document.activeElement
    timer.current = setTimeout(async () => {
      if (here() && (await available(phone)) && here()) ask(at)
    }, TYPING.pauseMs)
  }

  // Only this button continues the draft. Keep shortcuts and spoken commands
  // in their normal context, including while reviewing an earlier answer.
  const begin = () => {
    stop()
    const field = input.current
    if (!isAlone || !value.trim() || !field) return start()
    hold()
    const unchanged = guardEdit()
    const focus = () => {
      field.focus()
      field.setSelectionRange(field.value.length, field.value.length)
    }
    const offered = hint
    typing.current.mark()
    sign({
      continuesDraft: true,
      says: 'Sign more words',
      typeInstead: focus,
      got(words) {
        if (!field.isConnected || !unchanged() || !words.trim()) return
        if (offered) offers.note({ kind: 'typing' }, 'used')
        change(value + (/\s$/u.test(value) ? '' : ' ') + words.trim())
        requestAnimationFrame(() => {
          if (field.isConnected) focus()
        })
      },
    })
  }
  return { input, button, write, begin, stop, hint }
}

export function SignLabel({ hint }: { hint: boolean }) {
  const label = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = label.current,
      word = el?.children[hint ? 1 : 0]
    if (!el || !word) return
    const measure = () => {
      el.style.width = Math.ceil(word.getBoundingClientRect().width) + 'px'
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(word)
    return () => observer.disconnect()
  }, [hint])
  return (
    <span className="sheet-sign-label" ref={label}>
      <span aria-hidden={hint}>Sign</span>
      <span aria-hidden={!hint}>Go on by signing</span>
    </span>
  )
}
