import { FIRST_APPS } from '@kakite/core/apps/app'
import { useState } from 'react'
import type { Sentence } from '../data/app-examples.ts'
import { Face } from './face.tsx'

/** They come with Kakite, so they're there without a connection too. `webp`: a picture of a Mac's own app, as large as its tile. */
const DRAWN = new Set([
    ...FIRST_APPS.map(({ app }) => app),
    'discord',
    'googlemeet',
    'whatsapp',
    'telegram',
    'instagram',
    'facebook',
  ]),
  ITS_OWN = new Set(['notes', 'messages', 'facetime'])
const picture = (app: string) =>
  ITS_OWN.has(app)
    ? '/desk/apps/' + app + '.webp'
    : DRAWN.has(app)
      ? '/desk/apps/' + app + '.svg'
      : '/api/apps/logo/' + encodeURIComponent(app)
const badge = 18,
  full = 28

/** The first row works offline. For the rest only our server contacts the provider. */
export function AppMark({ app, name, small }: { app?: string | undefined; name: string; small?: boolean }) {
  return <Mark key={app} app={app} name={name} small={small} />
}

// A failed image in one live result cannot hide the next result's icon.
function Mark({ app, name, small }: { app: string | undefined; name: string; small: boolean | undefined }) {
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const size = small ? badge : full
  const logo = app && state !== 'missing' && (
    <img
      className={small ? 'app-small' : undefined}
      src={picture(app)}
      alt=""
      width={size}
      height={size}
      loading={small ? 'eager' : 'lazy'}
      onLoad={() => setState('ready')}
      onError={() => setState('missing')}
    />
  )
  if (small) return logo || null
  return (
    <span className="mark app" data-whole={app && ITS_OWN.has(app) ? '' : undefined} aria-hidden>
      {state !== 'ready' && <span className="app-initial">{[...name.trim()][0]?.toUpperCase()}</span>}
      {logo}
    </span>
  )
}

export function AppName({
  logo,
  name,
  punctuation,
}: {
  logo?: string | undefined
  name: string
  punctuation?: string
}) {
  return (
    <bdi className="app-name">
      {logo && <AppMark small app={logo} name={name} />}
      {name}
      {punctuation}
    </bdi>
  )
}

export const AppSentence = ({ parts }: { parts: Sentence }) =>
  parts.map((part, i) => (typeof part === 'string' ? part : <AppName key={part.logo + i} {...part} />))

export function PersonMark({ name, logo }: { name: string; logo?: string | undefined }) {
  return (
    <span className="card-recipient">
      <Face name={name} />
      {logo && <AppMark small app={logo} name="" />}
    </span>
  )
}
