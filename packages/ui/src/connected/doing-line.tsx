import type { Doing } from '@app/core/agent/contract'
import type { Language } from '@app/core/i18n'
import { connectedWords } from '@app/core/i18n/connected'
import { doingWords } from '@app/core/i18n/doing'
import type { AppShown } from '@app/core/mind/contract'
import { AppLogo } from './app-logo'

/** What it's doing this very moment, with the app it's looking in. */
export function DoingLine({ doing: { doing, app }, language }: { doing: Doing; language: Language }) {
  const { turn } = connectedWords(language)
  return (
    <span className="inline-flex min-h-7 items-center gap-2">
      {app && <AppLogo key={app.slug} slug={app.slug} name={app.name} className="size-6 animate-arrive" />}
      <span className="animate-pulse motion-reduce:animate-none">{doing === 'looking' && app ? turn.looking(app.name) : turn[doing === 'looking' ? 'finding' : doing]}</span>
    </span>
  )
}

/** Where an answer was found. */
export const LookedIn = ({ apps, language }: { apps: readonly AppShown[]; language: Language }) => (
  <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body text-ink-quiet">
    {connectedWords(language).turn.lookedIn}
    {apps.map(({ slug, name }) => (
      <span key={slug} className="inline-flex items-center gap-1.5 text-ink">
        <AppLogo slug={slug} name={name} className="size-6" /> {name}
      </span>
    ))}
  </p>
)

/** They asked for something to be done, and it's being worked out. */
export const Working = ({ doing, language, className }: { doing?: Doing; language: Language; className: string }) => (
  <output className={`${className} block min-h-7 text-body text-ink-quiet`}>{doing ? <DoingLine doing={doing} language={language} /> : <span className="animate-pulse motion-reduce:animate-none">{doingWords(language).working}</span>}</output>
)
