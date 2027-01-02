// "Sign this to me", and "show me how to sign library": what it's about, and where somebody else in front of you sees it too.
import { addressOf, whereIs } from '@kakite/core/places'
import { PLACES_SAY } from '@kakite/core/signing/own'
import { asksForAll } from '@kakite/core/signing/to-sign'
import { asksToShow, withName } from '@kakite/core/kept/phrase'
import { type ReactNode } from 'react'
import { type Signs } from '../engine/signer.ts'
import { Own } from '../moments/sign-it.tsx'
import { Reply } from '../parts/reply.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useNote } from '../use/note.ts'
import { lesson } from '../use/phrases.ts'
import { useEngine } from '../use/provider.tsx'
import { ALL_IT_SAYS, WHAT_IT_SAYS, type Meant } from '../use/signer.ts'
import type { Selecting } from './about.tsx'
import { Give } from './seen.tsx'
import type { Keep } from './shape-context.ts'
import type { Showing } from './showing.tsx'

/** With nothing on it that could be meant, it's what the page is for. */
const THE_PAGE = /\b(?:page|place|screen)\b/i

export function useSignsTo({
  path,
  showing,
  about,
  signs,
  say,
  show,
  keep,
}: {
  path: string
  showing: Showing
  about: Selecting
  signs: Signs & { meant: () => Meant | undefined }
  say: (answer: ReactNode) => void
  show: (answer: ReactNode) => void
  keep: Keep
}) {
  const engine = useEngine(),
    tell = useNote(),
    { go } = useWhere()
  /** What they selected, or else what lies there: an answer, a letter, a card. A picture is read first, and what it says is signed. */
  const signIt = (words: string) => {
    const picture = showing.forQuestion(),
      selected = about.now?.words,
      it: Meant | undefined = picture ? undefined : selected ? { words: selected } : signs.meant()
    if (picture) {
      const isAll = asksForAll(words)
      signs.wants(isAll)
      return void keep(isAll ? ALL_IT_SAYS : WHAT_IT_SAYS, { typed: true })
    }
    if (it) return it.reads ? it.reads() : void signs.signTo(it.words, it.how)
    if (THE_PAGE.test(words)) return void signs.signTo(PLACES_SAY[whereIs(path)?.place ?? 'home'])
    showing.stopWaiting()
    show(
      <Reply
        small={words}
        done={() => {
          showing.stopWaiting()
          say(null)
        }}
        more={
          <div className="gap">
            <Give />
          </div>
        }
      >
        <Own>Show me what, and I’ll sign it.</Own>
      </Reply>,
    )
    showing.waitFor(() => signIt(words))
  }

  /** "Show me how to sign library", and "show them how to sign thank you". */
  const showThem = ({ who, words }: NonNullable<ReturnType<typeof asksToShow>>) => {
    const its = withName(words, engine.me.name())
    if (who === 'me') return void signs.signTo(its)
    if (engine.link.isWithGuests()) return tell({ words: 'That works when they sit in front of you.' })
    if (engine.room.isTalking()) lesson.set(its)
    else go(addressOf('in-person', 'show', its))
  }

  return { signIt, showThem }
}
