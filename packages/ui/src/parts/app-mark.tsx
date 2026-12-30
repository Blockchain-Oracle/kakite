import { FIRST_APPS } from '@kakite/core/apps'
import { useState } from 'react'

const local = new Set(FIRST_APPS.map(({ app }) => app))
const picture = (app: string) => local.has(app) ? '/desk/apps/' + app + '.svg' : '/api/apps/logo/' + encodeURIComponent(app)
const badge = 18, full = 28

/** The first row works offline. For the rest only our server contacts the provider. */
export function AppMark({ app, name, small }: { app?: string | undefined; name: string; small?: boolean }) {
  const [missing, failed] = useState<string>()
  const [loaded, ready] = useState<string>()
  const size = small ? badge : full
  const logo = app && missing !== app && <img className={small ? 'app-small' : undefined} src={picture(app)} alt="" width={size} height={size} loading="lazy" onLoad={() => ready(app)} onError={() => failed(app)} />
  if (small) return logo || null
  return <span className="mark app" aria-hidden>
    {(!logo || loaded !== app) && <span className="app-initial">{name.slice(0, 1).toUpperCase()}</span>}{logo}
  </span>
}
