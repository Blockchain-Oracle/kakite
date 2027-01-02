// “Sign it to me”, and what Kakite says itself. As long as one of these stands somewhere, "sign this to me" is about its words.
import { use, useEffect, useEffectEvent } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../parts/button.tsx'
import { useIsNotch } from '../parts/which-window.tsx'
import { useEngine } from '../use/provider.tsx'
import { SignsContext, useSignsHere } from '../use/signer.ts'
import { useSignerRoom } from '../use/signer-places.ts'
import { useSlots } from '../use/slots.ts'

/** As long as it's there, "sign this to me" is about these words. `isExact`: there's something to decide, so nothing of it is left out. */
export function SignIt({
  words,
  isOnPage = false,
  isExact = isOnPage,
  isOld = false,
  isMine = false,
  byRequest = false,
}: {
  words: string
  /** Still the target of “sign it to me” without a second button on the card. */ byRequest?: boolean
  /** Not in the black shape. */ isOnPage?: boolean
  isExact?: boolean
  /** There's something newer that "this" means. */ isOld?: boolean
  /** Their own words, before they go. */ isMine?: boolean
}) {
  const { signTo, means } = use(SignsContext),
    { acts } = useSignerRoom(),
    isSigned = useSignsHere()?.of === words,
    isNotch = useIsNotch(),
    /** A card at the notch is narrow. There they stand under it. */ hasRoom = !byRequest || (isOnPage && !isNotch)
  useEffect(
    () =>
      isOld
        ? undefined
        : means({
            words,
            ...(isMine ? { how: { isMine } } : isExact && !isOnPage && { how: { whole: true } }),
          }),
    [means, words, isMine, isExact, isOnPage, isOld],
  )
  // Stop, and then Again with the others, stand where it was pressed.
  if (isSigned && hasRoom)
    return (
      <span ref={acts} className="signer-acts" data-look={!isOnPage ? 'pills' : byRequest ? 'beside' : undefined} />
    )
  if (byRequest) return null
  const sign = () => void signTo(words, { isPressed: true, isMine, whole: isExact || isMine })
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

/** They asked for a letter to be signed, so they can have that again. On paper it stands in the row to sign on. */
export function SignItAgain({ words }: { words: string }) {
  const { signTo } = use(SignsContext),
    { starts } = useSlots()
  const isSigned = useSignsHere()?.of === words
  // Stop takes its place, and after it Again. In a paper's last row that's for the row itself to say.
  if (isSigned && !starts) return null
  const sign = () => void signTo(words, { isPressed: true })
  return starts ? (
    createPortal(
      <span className="told-acts signs-again">
        <Button look="main" onClick={sign}>
          Sign it to me
        </Button>
      </span>,
      starts,
    )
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
