// Where somebody they know is written to. The rule in core decides it, and the brain is only told (rules 21, 73 and 75).
import { FIRST_APPS, isMail, TO_PEOPLE } from '@kakite/core/apps/app'
import type { AppRef } from '@kakite/core/apps/reach'
import type { Place } from '@kakite/core/kept/thing'
import { whereTo, type WhereTo } from '@kakite/core/sentence/which'
import type { Connected } from '../apps/connected.ts'

const WRITES = { can: ['write'] } as const
/** Nobody can connect these. A Mac writes there by itself, and it's where most people write to each other. */
const ON_A_MAC: readonly AppRef[] = [
  { id: 'whatsapp', name: 'WhatsApp', installed: true },
  { id: 'messages', name: 'Messages', installed: true },
]

/** `can`: what the device they asked on does by itself. Only a Mac presses in other apps, and then an app it was sent from before is there. */
export function whereFor(apps: readonly Connected[], can: readonly string[]) {
  const presses = can.includes('use'),
    theirs: AppRef[] = apps.filter(({ works }) => works).map(({ app, name }) => ({ id: app, name, connected: WRITES })),
    others: AppRef[] = FIRST_APPS.filter(
      ({ app }) => TO_PEOPLE.includes(app) && !theirs.some(({ id }) => id === app),
    ).map(({ app, name }) => ({ id: app, name, connectable: WRITES })),
    toPeople = theirs.filter(({ id }) => TO_PEOPLE.includes(id)),
    // Then their mail, because everybody has one.
    mailFirst = toPeople.toSorted((a, b) => Number(isMail(b.id)) - Number(isMail(a.id)))
  return (at: readonly Place[] = []): WhereTo => {
    const onTheirMac: AppRef[] = presses
      ? at
          .filter(({ app, key }) => !theirs.some(({ id, name }) => id === key || name === app))
          .map(({ app, key }) => ({ id: key ?? app, name: app, installed: true }))
      : []
    const known = whereTo(at, {
      apps: [...onTheirMac, ...theirs],
      now: { front: 'unknown', online: true },
      device: { does: [], presses, macWould: false },
    })
    // What's offered are only apps to write to people in. Nobody wants to write to Dad in Notion.
    return 'is' in known
      ? known
      : whereTo(undefined, {
          apps: presses ? [...ON_A_MAC, ...mailFirst, ...others] : [...toPeople, ...others],
          now: { front: 'unknown', online: true },
          device: { does: [], presses, macWould: false },
        })
  }
}
