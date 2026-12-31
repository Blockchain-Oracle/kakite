import { isOwn, permissions, type Allows, type App, type Sort } from '@kakite/core/apps'
import { asFault } from '@kakite/core/faults'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { nameOf, useToApps } from '../data/apps.ts'
import { setWays, useWays } from '../data/me.ts'
import { useThings } from '../data/things.ts'
import { useNote } from '../frame/note.tsx'
import { Go } from '../frame/where.tsx'
import { dayOf } from '../parts/when.ts'

const choices: [Allows, string][] = [
  ['always', 'right away'],
  ['ask', 'after your yes'],
  ['never', 'never'],
]
const kinds: Sort[] = ['reads', 'others', 'mine', 'gone']
const titles = { reads: 'Look things up', others: 'Send or share', mine: 'Change what only you see', gone: 'Delete' }
const specific = (app: App) => Object.keys(app.may).length > 0

/** The server merges per-app changes. Inheriting clears all overrides, so
 * future changes to the shared choice reach this account too. */
export function AppRules({ app }: { app?: App }) {
  const client = useQueryClient(),
    toApps = useToApps(),
    tell = useNote()
  const { apps, stale, fault } = useThings(),
    defaults = permissions(useWays().apps)
  const [all, every] = useState(!app),
    [saving, save] = useState(false)
  const one = all ? undefined : app
  const custom = one && isOwn(one)
  const now = permissions({ ...defaults, ...one?.may })
  const exceptions = apps.filter((item) => item.stands === 'works' && specific(item))
  const change = async (sort?: Sort, to?: Allows) => {
    if (saving || stale || fault) return
    save(true)
    try {
      if (one) {
        if (sort && to) await toApps({ do: 'set', id: one.id, may: { [sort]: to } })
        else await toApps({ do: 'inherit', id: one.id })
      } else if (sort && to) await setWays(client, { apps: { ...defaults, [sort]: to } })
    } catch (error) {
      tell({ words: asFault(error).says })
    } finally {
      save(false)
    }
  }
  return (
    <fieldset className="app-rules" disabled={saving || stale || !!fault} aria-busy={saving}>
      <legend className="sr">What I may do</legend>
      {app && (
        <label className="rule-scope">
          This counts for
          <select value={all ? 'all' : 'one'} onChange={(e) => every(e.target.value === 'all')}>
            <option value="one">{nameOf(app)}</option>
            <option value="all">Every app</option>
          </select>
        </label>
      )}
      {kinds.map((sort) => {
        const manual = sort === 'gone' || (custom && sort !== 'reads')
        const allowed = manual ? choices.slice(1) : choices
        return (
          <label key={sort}>
            {titles[sort]}
            <select
              value={manual && now[sort] === 'always' ? 'ask' : now[sort]}
              onChange={(e) => void change(sort, e.target.value as Allows)}
            >
              {allowed.map(([value, label]) => (
                <option key={value} value={value}>
                  {sort === 'reads' && value === 'always' ? 'when you ask' : label}
                </option>
              ))}
            </select>
          </label>
        )
      })}
      <div>
        Money, passwords and codes <span>always yours</span>
      </div>
      {now.others === 'always' && !custom && (
        <p>You have five seconds to stop it. After I read somebody else’s words, I still ask first.</p>
      )}
      {one && specific(one) && (
        <p>
          {nameOf(one)} has its own settings.{' '}
          <button className="link" onClick={() => void change()}>
            Make it like the others
          </button>
        </p>
      )}
      {all && exceptions.length > 0 && (
        <p>
          Set differently here:{' '}
          {exceptions.map((item, i) => (
            <span key={item.id}>
              {i > 0 && ', '}
              <Go
                className="link"
                to={['apps', item.id, 'permissions']}
                onClick={() => {
                  if (app) every(false)
                }}
              >
                {nameOf(item)}
              </Go>
            </span>
          ))}
        </p>
      )}
      {one?.ends && (
        <p>
          {one.name} asks you to sign in again on {dayOf(one.ends)}.
        </p>
      )}
    </fieldset>
  )
}
