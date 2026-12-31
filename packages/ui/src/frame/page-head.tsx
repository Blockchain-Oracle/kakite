// The name of a place, with a small hand beside it: press it, and it's signed what the place is for.
import type { Place } from '@kakite/core/places'
import { PLACES_SAY } from '@kakite/core/signing/own'
import { Hand } from 'lucide-react'
import { use, type ReactNode } from 'react'
import { useIsOnFilm } from '../data/own-films.ts'
import { SignsContext } from './signer.tsx'

export function PageHead({
  place,
  name,
  isPhoneOnly = false,
  children,
}: {
  place: Place
  name: string
  isPhoneOnly?: boolean
  children?: ReactNode
}) {
  const { signTo } = use(SignsContext),
    says = PLACES_SAY[place],
    isOnFilm = useIsOnFilm(says)
  return (
    <header className={isPhoneOnly ? 'head phone-only' : 'head'}>
      <h1>{children ?? name}</h1>
      {isOnFilm && (
        <button
          type="button"
          className="signs-page"
          aria-label={`Sign to me what ${name} is for`}
          title="Sign this page to me"
          onClick={() => void signTo(says)}
        >
          <Hand size={20} aria-hidden />
        </button>
      )}
    </header>
  )
}
