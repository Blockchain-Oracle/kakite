'use client'

import { Check, Hand, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { signedText } from '@app/core/constants/agreements'
import { SIGNED_PAGES } from '@app/core/constants/signed-pages'
import { TextButton } from '@app/ui/components/button'
import { useTeller } from '@app/ui/hooks/use-teller'
import { Signing } from '@app/ui/reading/signing'
import { Marked } from '../landing/desk'
import { PEOPLE } from '../landing/films'
import { LESS_MOVEMENT, useInView, useMedia } from '../landing/show'
import { PlusMark } from '../plus-mark'
import type { SiteWords } from './words'

const GUIDES = ['far', 'light', 'height', 'done', 'check', 'limits'] as const
type GuideId = (typeof GUIDES)[number]
/** The three you can see at a glance: the picture starts wrong, and then she puts it right. */
const SHOWN = new Set<GuideId>(['far', 'light', 'height'])
const WRONG_MS = 1_900
const RIGHT_MS = 3_200

/** Twice is enough to see it. Then the right picture stays. */
const TIMES = 2

/** While nobody has asked for less movement: the wrong way, then the right one, and once more. */
function SitPicture({ guide, moves }: { guide: GuideId; moves: boolean }) {
  const [isWrong, setIsWrong] = useState(false)
  useEffect(() => {
    if (!moves) return
    let times = 0
    let timer = setTimeout(function turn(wrong: boolean) {
      setIsWrong(wrong)
      if (!wrong && ++times === TIMES) return
      timer = setTimeout(turn, wrong ? WRONG_MS : RIGHT_MS, !wrong)
    }, 400, true)
    return () => {
      clearTimeout(timer)
      setIsWrong(false)
    }
  }, [moves])
  return (
    <div className="sit-picture studio" data-guide={guide} data-wrong={isWrong} aria-hidden>
      <i className="sit-lamp" />
      <img src={PEOPLE.you.still} alt="" width={700} height={720} loading="lazy" />
      {guide !== 'limits' && guide !== 'done' && (
        <p className="sit-line">
          <span>{guide === 'check' ? <span lang="en" className="contents"><Marked text="See you on [Thursday] at [3:30], [Priya]." /></span> : isWrong ? <X /> : <Check />}</span>
        </p>
      )}
    </div>
  )
}

/** How to be read right. Pick one, see it, or have it signed to you. */
export function HowToSit({ words, signed }: { words: SiteWords['help']['read']; signed: SiteWords['signed'] }) {
  const [guide, setGuide] = useState<GuideId>('far')
  const [box, isInView] = useInView(0.4)
  const wantsLess = useMedia(LESS_MOVEMENT)
  const teller = useTeller()
  const { view, isOn } = teller

  const pick = (next: GuideId) => {
    teller.stop()
    setGuide(next)
  }

  const tell = (id: Exclude<GuideId, 'limits'>) => {
    teller.tell(signedText(SIGNED_PAGES[id]))
    // The lower answers are a screen away from her on a phone.
    const here = document.querySelector('.sit')
    if (here && here.getBoundingClientRect().top < 0) here.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  return (
    <div className="sit" ref={box}>
      {isOn ? (
        <Signing film={view.film} take={view.take} isPlaying={view.phase === 'signing'} label={signed.signer} onEnded={teller.ended} className="aspect-4/3" />
      ) : (
        <SitPicture key={guide} guide={guide} moves={isInView && !wantsLess && SHOWN.has(guide)} />
      )}
      <ul className="sit-guides">
        {GUIDES.map((id) => (
          <li key={id} className="group" data-open={guide === id || undefined}>
            <button type="button" aria-expanded={guide === id} onClick={() => pick(id)}>
              <strong>{words[id].ask}</strong>
              <PlusMark />
            </button>
            {guide === id && (
              <div className="grid animate-arrive justify-items-start gap-2 pb-5">
                {words[id].lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
                {id !== 'limits' && (
                  <TextButton onClick={() => (isOn ? teller.stop() : tell(id))} className="-ml-2">
                    <Hand aria-hidden className="size-5" /> {isOn ? signed.stop : signed.play}
                  </TextButton>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
