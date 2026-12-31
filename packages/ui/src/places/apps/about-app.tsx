// What there is to say about a connected app, wherever it stands: its name, how it is, and which of two sign-ins is meant.
import { isOwn, needsThem, type App } from '@kakite/core/apps'
import { asFault } from '@kakite/core/faults'
import { addressOf } from '@kakite/core/places'
import { useState } from 'react'
import { usable } from '../../data/app-examples.ts'
import { goThere, useToApps } from '../../data/apps.ts'
import { useNote } from '../../frame/note.tsx'
import { CONNECT } from '../../frame/connect.tsx'
import { dayOf } from '../../parts/when.ts'
import { useWhere } from '../../parts/which-window.tsx'
import { Word } from '../../parts/word.tsx'

/** What there is to say about it, under its name. */
export const under = (app: App) =>
  app.stands === 'broken'
    ? `Signed you out ${since(app.stoodAt)}`
    : app.stands === 'off'
      ? 'Not connected any more'
      : needsThem(app) && !usable(app)
        ? 'Sign in again'
        : needsThem(app)
          ? `Signs you out on ${dayOf(app.ends!)}`
          : [app.called, app.who ?? app.host].filter(Boolean).join(', ') || 'Connected'
const since = (at: string) => {
  const day = dayOf(at)
  return ['Today', 'Yesterday'].includes(day) ? day.toLowerCase() : `on ${day}`
}
export const markOf = (app: Pick<App, 'app' | 'host'>) => (isOwn(app) ? undefined : app.app)
export const again = (app: App): [string, string] => (isOwn(app) ? [app.id, ''] : [CONNECT, app.app])

/** An app they added has no sheet of its own, so signing in again starts right here. */
export function useOwnAgain(app: App) {
  const toApps = useToApps(),
    tell = useNote(),
    [busy, setBusy] = useState(false)
  const goes = async () => {
    setBusy(true)
    try {
      const { to, asks } = await toApps({ do: 'connect', id: app.id, app: app.app })
      if (to) goThere(to, app.id)
      else if (asks) tell({ words: 'It wants a new key. Take it off here, and add it again with the key.' })
      else await toApps({ do: 'keep', id: app.id })
    } catch (error) {
      tell({ words: asFault(error).says })
    }
    setBusy(false)
  }
  return { goes, busy }
}

/** Apps connected by address are each their own, even if two of them chose the same name. */
export const groupOf = (app: App) => (isOwn(app) ? app.id : app.app)
export const accountName = (app: App) => [app.called, app.who].filter(Boolean).join(', ') || app.host || app.name
export function Accounts({ app, accounts }: { app: App; accounts: App[] }) {
  const {
    go,
    inside: [open, section],
  } = useWhere()
  if (accounts.length < 2)
    return (
      <span dir="auto">
        {app.called || app.who || app.host ? accountName(app) : app.stands === 'works' ? 'Connected' : 'Disconnected'}
      </span>
    )
  const isTwice = (one: App) => accounts.some((a) => a.id !== one.id && accountName(a) === accountName(one))
  return (
    <Word
      name={`${app.name} account`}
      is={app.id}
      of={accounts.map((one, i) => ({
        id: one.id,
        says: isTwice(one) ? `${accountName(one)} (${i + 1})` : accountName(one),
      }))}
      pick={(id) => go(addressOf('apps', id, section === 'history' ? 'history' : 'permissions'), Boolean(open))}
    />
  )
}
