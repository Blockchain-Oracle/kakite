// "Sign it to me", and what Kakite says itself. As long as one of these stands somewhere, "sign this to me" is about its words.
import { use, useEffect, useEffectEvent } from 'react'
import { type Mine } from '../engine/signer.ts'
import { Button } from '../parts/button.tsx'
import { useEngine } from '../use/provider.tsx'
import { SignsContext } from '../use/signer.ts'

/** As long as it's there, "sign this to me" is about these words. `isExact`: there's something to decide, so nothing of it is left out. */
export function SignIt({
  words,
  isOnPage = false,
  isExact = isOnPage,
  isOld = false,
  mine,
  byRequest = false,
}: {
  words: string
  /** Still the target of “sign it to me” without a second button on the card. */ byRequest?: boolean
  /** Not in the black shape. */ isOnPage?: boolean
  isExact?: boolean
  /** There's something newer that "this" means. */ isOld?: boolean
  mine?: Mine
}) {
  const { signTo, means } = use(SignsContext),
    isMine = Boolean(mine),
    { id, to, sends, isFixed } = mine ?? {}
  useEffect(
    () =>
      isOld
        ? undefined
        : means({
            words,
            ...(isMine
              ? { how: { mine: { id, to, sends, isFixed } } }
              : isExact && !isOnPage && { how: { whole: true } }),
          }),
    [means, words, isMine, id, to, sends, isFixed, isExact, isOnPage, isOld],
  )
  if (byRequest) return null
  const sign = () => void signTo(words, { isPressed: true, mine, whole: isExact || isMine })
  return isOnPage ? (
    <Button look="plain" onClick={sign}>
      Sign it to me
    </Button>
  ) : (
    <button type="button" className="dark" onClick={sign}>
      Sign it to me
    </button>
  )
}

/** Kakite says this to them, so it signs it too, once, when that's their way. `asks`: there's something to press beside it, so what's written stays in sight then. */
export function SignsItself({
  id,
  words,
  asks = false,
  isExact = false,
  isPressed = false,
}: {
  id: string
  words: string
  /** They've pressed for it a moment ago, when these words weren't there yet. */ isPressed?: boolean
  /** `now`: it waits for them, so on a phone what can be pressed stays under the signer. */ asks?: boolean | 'now'
  isExact?: boolean
}) {
  const { signTo } = use(SignsContext),
    { said } = useEngine().signer
  const begin = useEffectEvent((it: string) => {
    if (said.has(it)) return
    said.add(it)
    void signTo(words, { ...(isPressed ? { isPressed } : { byItself: true }), ...(isExact && { whole: true }) })
  })
  useEffect(() => begin(`${id} ${words}`), [id, words])
  return asks ? <i hidden data-asks={asks === 'now' ? 'now' : ''} /> : null
}
/** Kakite's own words, where they stand on the screen. As long as they're there, "sign this to me" is about them, and a line that has a film is signed by itself. */
export const Own = ({ children: words }: { children: string }) => (
  <>
    {words}
    <OwnSays words={words} />
  </>
)
/** The same for several lines that belong together. There's always something to press beside them, so what's written stays in sight. */
export function OwnSays({ words }: { words: string }) {
  const { own, means } = use(SignsContext)
  useEffect(() => means({ words, isOwn: true }), [means, words])
  const says = useEffectEvent((it: string) => {
    own(it)
  })
  useEffect(() => says(words), [words])
  return <i hidden data-asks="now" />
}
