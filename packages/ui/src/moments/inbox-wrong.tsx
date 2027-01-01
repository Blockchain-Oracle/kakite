// One place where nothing came from: it doesn't answer, or they're signed out there.
import type { Place } from '../engine/inbox.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { Line } from './line.tsx'
import { toConnect } from './not-connected.tsx'

export function Wrong({
  place: { at, app, name, label, is, why },
  again,
  small,
  isBeside,
  gone,
}: {
  place: Place
  again: (at: string) => void
  small?: string | undefined
  isBeside?: boolean
  gone?: () => void
}) {
  const { go } = useWhere(),
    logo = <AppMark small app={app} name={name} />
  return is === 'out' ? (
    <Line
      says={`${label} wants you to sign in again.`}
      small={small}
      logo={logo}
      isBeside={Boolean(isBeside)}
      stays="waits"
      gone={gone}
      acts={[{ says: 'Sign in', isMain: true, does: () => go(`/${toConnect({ app, id: at, name }).join('/')}`) }]}
    />
  ) : (
    <Line
      says={why ?? `${label} doesn’t answer.`}
      small={small}
      logo={logo}
      isBeside={Boolean(isBeside)}
      stays="waits"
      gone={gone}
      again={() => again(at)}
    />
  )
}
