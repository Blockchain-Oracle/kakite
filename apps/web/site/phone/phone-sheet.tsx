import { ChevronDown, ChevronRight, Ellipsis, EllipsisVertical, type LucideIcon, Share, SquarePlus } from 'lucide-react'
import type { PhoneWords } from '@app/core/i18n/phone'
import { Mark } from '@app/ui/components/mark'
import type { How } from './how'

type Press = { id: keyof PhoneWords['presses']; Icon?: LucideIcon; /** The button has no words on it. */ isBare?: boolean }

/** What to press on the phone, in order. Drawn as a trail to follow, never as buttons of ours. */
const PRESSES: Record<'safari' | 'share' | 'menu', Press[]> = {
  safari: [{ id: 'dots', Icon: Ellipsis, isBare: true }, { id: 'share', Icon: Share }, { id: 'more', Icon: ChevronDown }, { id: 'plus', Icon: SquarePlus }, { id: 'add' }],
  share: [{ id: 'share', Icon: Share, isBare: true }, { id: 'plus', Icon: SquarePlus }, { id: 'add' }],
  menu: [{ id: 'dots', Icon: EllipsisVertical, isBare: true }, { id: 'install' }, { id: 'add' }],
}

/** A home screen, faint, and our icon landing on it. */
const HomePicture = ({ name }: { name: string }) => (
  <div aria-hidden className="phone-home">
    {Array.from({ length: 8 }, (_, place) => (
      <span key={place} className="phone-app" data-ours={place === 5 || undefined}>
        {place === 5 && (
          <>
            <span className="phone-icon">
              <Mark className="size-[60%]" />
            </span>
            {name}
          </>
        )}
      </span>
    ))}
  </div>
)

/** Opened by a press, the reading goes on here. Offered by itself, it never takes them away from what they're doing. */
const focusNow = (sheet: HTMLElement | null) => sheet?.focus({ preventScroll: true })

type PhoneSheetProps = { how: How; name: string; words: PhoneWords; isAsked: boolean; onAdd: () => void; onClose: () => void }

/** Hangs from the notch, at the top, because a phone's own menus come up from the bottom: the steps stay in sight while they're followed. */
export function PhoneSheet({ how, name, words, isAsked, onAdd, onClose }: PhoneSheetProps) {
  const presses = how === 'asks' || how === 'elsewhere' ? undefined : PRESSES[how]
  const browser = /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 'Safari' : 'Chrome'
  return (
    <section ref={isAsked ? focusNow : undefined} tabIndex={-1} aria-label={words.title} className="phone-sheet">
      <HomePicture name={name} />
      <h2>{words.title}</h2>
      <p>{how === 'asks' ? words.share : how === 'elsewhere' ? words.elsewhere(browser) : how === 'menu' ? words.body : words.fresh}</p>
      {presses && (
        <ol aria-label={words.how} className="phone-presses">
          {presses.map(({ id, Icon, isBare }, at) => (
            <li key={id}>
              {Icon && (
                <span className="phone-press">
                  <Icon aria-hidden />
                </span>
              )}
              <span className={isBare ? 'sr-only' : undefined}>{words.presses[id]}</span>
              {at < presses.length - 1 && <ChevronRight aria-hidden className="phone-then" />}
            </li>
          ))}
        </ol>
      )}
      <div className="phone-keys">
        <button type="button" onClick={onClose} className={how === 'asks' ? 'phone-later' : 'notch-start'}>
          {how === 'asks' ? words.later : words.close}
        </button>
        {how === 'asks' && (
          <button type="button" onClick={onAdd} className="notch-start">
            {words.add}
          </button>
        )}
      </div>
    </section>
  )
}
