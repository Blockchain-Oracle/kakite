// How your side of a meeting can look at the camera: your picture large with the words under it, or a card beside your small picture. And what stands there when something is in the way.
import type { Trouble } from '@kakite/core/talk/trouble'
import type { InApp } from '@kakite/core/talk/ways/app'
import type { ReactNode } from 'react'
import { useAudience } from '../look/audience.ts'
import { AppIcon } from '../moments/app-icon.tsx'
import { Shown } from '../moments/lid.tsx'
import { useEngine } from '../use/provider.tsx'
import type { OnStage } from './on-stage.ts'
import { You } from './you.tsx'

export type Press = readonly [says: ReactNode, does: () => void]
type Its = {
  on: OnStage
  /** In your own letters. */ yours?: ReactNode
  /** How many letters that is, when it isn't just words. */ long?: number
  says?: string | undefined
  more?: string | undefined
  acts?: readonly Press[] | undefined
  /** The first one is the way on. Of two that are worth the same neither is. */ isMainFirst?: boolean
}
/** More than that, and the letters get smaller. */
const SHORT = 44

const Yours = ({ yours, long }: Pick<Its, 'yours' | 'long'>) => (
  <p
    className="there-yours"
    dir="auto"
    data-long={(long ?? (typeof yours === 'string' ? yours.length : 0)) > SHORT ? '' : undefined}
  >
    {yours}
  </p>
)
const Acts = ({ acts, isMainFirst }: Pick<Its, 'acts' | 'isMainFirst'>) =>
  acts && acts.length > 0 ? (
    <div className="there-acts">
      {acts.map(([says, does], i) => (
        <button key={i} type="button" data-main={isMainFirst && !i ? '' : undefined} onClick={does}>
          {says}
        </button>
      ))}
    </div>
  ) : null

/** Your hands are wanted, or up. Without a camera, when you typed it, it's a card. */
export function Large({ on, foot, ...its }: Its & { foot?: ReactNode }) {
  const { yours, long, says, more, acts } = its
  if (!on.hands || on.turn?.phase === 'failed')
    return (
      <Card on={on} {...its}>
        {foot}
      </Card>
    )
  return (
    <div className="there" data-look="large">
      <div className="there-picture">
        <You on={on} isCorner={false} />
      </div>
      {yours !== undefined && <Yours yours={yours} {...(long !== undefined && { long })} />}
      {says && <h2>{says}</h2>}
      {more && (
        <p className="there-more" role="status">
          {more}
        </p>
      )}
      <Acts acts={acts} />
      {foot && <div className="there-foot">{foot}</div>}
    </div>
  )
}

export function Card({
  on,
  yours,
  long,
  says,
  more,
  acts,
  isMainFirst = false,
  children,
}: Its & { children?: ReactNode }) {
  const { sharing } = useAudience(),
    { turn, label, whose } = on,
    picture = sharing ? undefined : turn?.picture
  return (
    <div className="there" data-look="card" data-seen={picture ? '' : undefined} role="status">
      {picture && (
        <span className="there-small">
          <Shown picture={picture} />
          <span className="there-gets" data-gets={whose}>
            {label}
          </span>
        </span>
      )}
      <div>
        {says && <h2>{says}</h2>}
        {yours !== undefined && <Yours yours={yours} {...(long !== undefined && { long })} />}
        {more && <p className="there-more">{more}</p>}
        <Acts acts={acts} isMainFirst={isMainFirst} />
        {children && <div className="there-foot">{children}</div>}
      </div>
    </div>
  )
}

/** First what it is, then what to press. Nothing of it goes by itself: as long as it's there, they don't hear you. */
export function InTheWay({ on, it, trouble }: { on: OnStage; it: InApp; trouble: Trouble }) {
  const { is, says, more, yours, acts } = trouble
  if (is === 'who') return <WhoHears it={it} says={says} more={more} />
  // It's about what you're signing right now, so that stays where it is.
  if (is === 'muted')
    return (
      <Large
        on={on}
        yours={
          yours ??
          (on.stands.is === 'signs' ? on.stands.words : on.stands.is === 'yours' ? on.stands.line.words : undefined)
        }
        says={says}
        acts={acts}
        isMainFirst
      />
    )
  return <Card on={on} yours={yours} says={says} more={more} acts={acts} isMainFirst />
}

type OneApp = { id: string; name: string; logo?: string | undefined; does: () => void }
/** One of two apps, and you know them by how they look. */
export const WhichApp = ({
  says,
  more,
  of,
  both,
}: {
  says: string
  more?: string | undefined
  of: readonly OneApp[]
  both?: () => void
}) => (
  <div className="there" data-look="who" data-three={both ? '' : undefined} role="status">
    <h2>{says}</h2>
    {more && <p className="there-more">{more}</p>}
    <div className="there-which">
      {of.map(({ does, ...app }) => (
        <button key={app.id} type="button" onClick={does}>
          <AppIcon {...app} />
          {app.name}
        </button>
      ))}
      {both && (
        <button type="button" onClick={both}>
          <span>
            {of.map(({ does: _, ...app }) => (
              <AppIcon key={app.id} {...app} />
            ))}
          </span>
          Both
        </button>
      )}
    </div>
  </div>
)
/** Two of them listen to Kakite at the same time. */
function WhoHears({ it: { call }, says, more }: { it: InApp; says: string; more: string | undefined }) {
  const engine = useEngine(),
    hears = (who: string) => () => engine.inApp.hears(who),
    { also } = call
  return (
    <WhichApp
      says={says}
      more={more}
      of={[
        { id: call.id, name: call.name, logo: call.logo, does: hears(call.id) },
        ...(also ? [{ ...also, does: hears(also.id) }] : []),
      ]}
      both={hears('both')}
    />
  )
}
