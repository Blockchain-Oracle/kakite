import type { SigningWords } from '@app/core/i18n/signing'
import type { Waiting } from '@app/core/signing/waiting'

const ON = new Set<Waiting>(['opening', 'watching', 'seen', 'dark'])

/** What the camera is waiting for, or what it needs. */
export function saysWaiting(state: Waiting, words: SigningWords, isMore = false) {
  const { wave } = words
  if (state === 'watching') return isMore ? wave.more : wave.watching
  if (state === 'opening' || state === 'seen' || state === 'dark' || state === 'failed') return wave[state]
  return words.trouble[state].what
}

type WaitingLineProps = { state: Waiting; isMore: boolean; words: SigningWords; onOff: () => void }

/** Over the picture for as long as the camera is on, with one press to turn it off. */
export const WaitingLine = ({ state, isMore, words, onOff }: WaitingLineProps) => {
  const says = saysWaiting(state, words, isMore)
  return (
    <div className="absolute inset-x-4 top-3 flex justify-center">
      <div className="flex min-h-11 animate-arrive items-center gap-2.5 rounded-[1.375rem] bg-white pr-2 pl-5 text-body leading-snug font-semibold shadow-float">
        {(state === 'watching' || state === 'seen') && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-accent" />}
        <output key={says}>{says}</output>
        <button type="button" onClick={onOff} className="min-h-11 cursor-pointer rounded-full px-3 whitespace-nowrap text-ink-quiet underline underline-offset-4 hover:text-ink">
          {ON.has(state) ? words.wave.off : words.close}
        </button>
      </div>
    </div>
  )
}
