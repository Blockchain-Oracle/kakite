// Your words, as big as the screen, and said aloud. For somebody in front of you, who has a second and no idea what this is.
import { ENGLISH } from '@kakite/core/languages'
import { Dialog } from '@base-ui/react/dialog'
import { Keyboard, MessagesSquare, Plus, RotateCcw, Volume2, X } from 'lucide-react'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { staysAwake } from '../data/awake.ts'
import { big, usePhrases } from '../data/phrases.ts'
import { Button } from '../parts/button.tsx'
import { useComeBack } from '../parts/focus.ts'
import { useWhere } from './where.tsx'

const shut = () => big.set(undefined)

export function BigWords() {
  const it = big.useNow(),
    comeBack = useComeBack()
  return (
    <Dialog.Root
      open={Boolean(it)}
      onOpenChange={(is) => {
        if (!is) shut()
      }}
    >
      <Dialog.Portal>
        {it && (
          <Dialog.Popup className="big-page" aria-label="Your words, big" {...comeBack}>
            <Shown key={it.words} {...it} />
          </Dialog.Popup>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** As big as they'll go, and no word is broken for it. When even the smallest is too big, it's broken where it has to be, and the page scrolls. */
const LETTERS = { least: 26, most: 240 }
function useFills() {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const its = box.current,
      text = its?.firstElementChild
    if (!its || !(text instanceof HTMLElement)) return
    const fits = (size: number) => {
      text.style.fontSize = `${size}px`
      return text.scrollHeight <= its.clientHeight && text.scrollWidth <= its.clientWidth
    }
    const fill = () => {
      text.style.overflowWrap = 'normal'
      let [least, most] = [LETTERS.least, LETTERS.most]
      while (most - least > 1) {
        const size = (least + most) >> 1
        if (fits(size)) least = size
        else most = size
      }
      if (!fits(least)) text.style.overflowWrap = 'anywhere'
    }
    const seen = new ResizeObserver(fill)
    seen.observe(its)
    return () => seen.disconnect()
  }, [])
  return box
}

type Says = 'saying' | 'said' | 'waits' | 'cannot'
function Shown({ words, voice, again, writes }: NonNullable<ReturnType<typeof big.now>>) {
  const { add, isThere } = usePhrases(),
    { place, inside, go } = useWhere(),
    box = useFills(),
    [isRound, setIsRound] = useState(false),
    [says, setSays] = useState<Says>(voice ? 'saying' : 'said')
  useEffect(() => staysAwake(), [])
  const speak = () =>
    voice
      ?.say(words, ENGLISH, { begins: () => {}, upTo: () => {}, turned: () => {} })
      .catch(() => 'cannot' as const)
      .then((is) => {
        if (is !== 'stopped') setSays(is === 'said' ? 'said' : is === 'press' ? 'waits' : 'cannot')
      })
  const say = () => {
    if (!voice) return again?.()
    setSays('saying')
    void speak()
  }
  // Once, as soon as it's there.
  const begins = useEffectEvent(() => void speak())
  useEffect(() => {
    if (!voice) return
    begins()
    return () => voice.close()
  }, [voice])
  const isInTalk = place === 'talk' && inside[0] !== 'phrases' && inside[0] !== 'plays'
  return (
    <>
      <div className="big-words" ref={box} data-round={isRound ? '' : undefined}>
        <p dir="auto">{words}</p>
      </div>
      <div className="big-foot">
        {says === 'cannot' && <p role="status">I have no voice here right now. They can read it.</p>}
        <div className="gap">
          {(voice ?? again) && (
            <Button disabled={says === 'saying'} onClick={say}>
              <Volume2 size={20} aria-hidden />
              {says === 'saying' ? 'Saying it' : says === 'waits' ? 'Say it' : 'Say it again'}
            </Button>
          )}
          <Button look="plain" onClick={() => setIsRound(!isRound)}>
            <RotateCcw size={20} aria-hidden />
            Turn it round
          </Button>
          {!isInTalk && (
            <Button
              look="plain"
              onClick={() => {
                shut()
                go(writes ? '/talk/write' : '/talk')
              }}
            >
              {writes ? (
                <>
                  <Keyboard size={20} aria-hidden />
                  They type here
                </>
              ) : (
                <>
                  <MessagesSquare size={20} aria-hidden />
                  Talk with them
                </>
              )}
            </Button>
          )}
          {!isThere(words) && (
            <Button look="plain" onClick={() => add(words)}>
              <Plus size={20} aria-hidden />
              Keep it as a phrase
            </Button>
          )}
        </div>
      </div>
      <Dialog.Close className="shut" aria-label="Close">
        <X size={26} aria-hidden />
      </Dialog.Close>
    </>
  )
}
