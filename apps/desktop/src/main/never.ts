// Where Kakite never looks. What somebody adds is theirs, and only on this Mac: a list of banks and password apps says a lot about a person.
import { basename } from 'node:path'
import type { MaySee } from '@kakite/core/device'
import { dialog, nativeImage, type BrowserWindow } from 'electron'
import { keep, kept } from './kept.ts'
import { appAt } from './mac.ts'

export type Sees = MaySee
/** Looking is for what they sign about, and never by itself, unless they said yes to that (`offers`). */
export const USUAL_SEES: Sees = { when: 'always', apps: [], allowed: [] }

const PASSWORDS = {
  apps: [
    'com.1password.1password',
    'com.agilebits.onepassword7',
    'com.agilebits.onepassword-osx',
    'com.apple.Passwords',
    'com.apple.keychainaccess',
    'com.bitwarden.desktop',
    'com.dashlane.Dashlane',
    'com.lastpass.LastPass',
    'com.lastpass.lastpassmacdesktop',
    'org.keepassxc.keepassxc',
    'com.callpod.keepermac.lite',
    'com.markmcguill.strongbox',
    'com.markmcguill.strongbox.mac',
    'com.nordsec.nordpass',
    'in.sinew.Enpass-Desktop',
    'me.proton.pass.electron',
    'com.authy.authy-mac',
  ],
  sites: [
    '1password.com',
    'bitwarden.com',
    'lastpass.com',
    'dashlane.com',
    'passwords.google.com',
    'pass.proton.me',
    'keepersecurity.com',
    'keepersecurity.eu',
    'nordpass.com',
  ],
}
/** Most banks say so in their address. These are the big ones that don't. */
const BANKS = {
  words: [
    'bank',
    'banco',
    'banque',
    'banca',
    'banka',
    'sparkasse',
    'hsbc',
    'barclays',
    'santander',
    'natwest',
    'lloyds',
    'paypal',
    'revolut',
  ],
  sites: [
    'chase.com',
    'wellsfargo.com',
    'citi.com',
    'capitalone.com',
    'americanexpress.com',
    'ally.com',
    'chime.com',
    'sofi.com',
    'wise.com',
    'monzo.com',
    'n26.com',
    'halifax.co.uk',
    'nationwide.co.uk',
    'rbcroyalbank.com',
    'gtbank.com',
    'kuda.com',
    'opayweb.com',
    'palmpay.com',
    'moniepoint.com',
    'venmo.com',
    'cash.app',
    'fidelity.com',
    'schwab.com',
    'vanguard.com',
    'robinhood.com',
    'etrade.com',
    'coinbase.com',
    'binance.com',
    'kraken.com',
  ],
}
/** How the browsers name such a window. In English only: in another language it isn't recognised. */
const PRIVATE = ['(Incognito)', '[InPrivate]', '- InPrivate', 'Private Browsing', '(Private)', '— Private']

// Swift evaluates the protected places before returning any content.
// A historic exception must never bypass those checks. Apply personal
// exceptions only to the owner's own exclusions, never to the native rules.
function rules(theirs: string[], mac: string[]) {
  return {
    apps: [...theirs, ...PASSWORDS.apps, ...mac],
    sites: [...theirs, ...PASSWORDS.sites, ...BANKS.sites],
    siteWords: BANKS.words,
    windowWords: PRIVATE,
    money: true,
    allowed: [] as string[],
  }
}
const matches = (id: string, domain: string) => id === domain || id.endsWith(`.${domain}`)
export function never(once: string[] = []) {
  return rules(
    kept()
      .sees.apps.map((one) => one.id)
      .filter((id) => !once.includes(id)),
    [],
  )
}
export const neverPressed = (mac: string[]) =>
  rules(
    kept().sees.apps.map((one) => one.id),
    mac,
  )

export function theirExclusion(id: string, kind: 'app' | 'site' | 'window') {
  if (kind === 'window' || PASSWORDS.apps.includes(id)) return
  if (
    kind === 'site' &&
    (BANKS.words.some((word) => id.includes(word)) ||
      [...PASSWORDS.sites, ...BANKS.sites].some((site) => matches(id, site)))
  )
    return
  return kept().sees.apps.find((one) => (kind === 'site' ? matches(id, one.id) : one.id === id))
}

const without = (all: MaySee['apps'], id: string) => all.filter((one) => one.id !== id)
export const setSees = (change: Partial<Sees>) => {
  keep({ sees: { ...kept().sees, ...change } })
}
/** Remove an exclusion they added themselves. */
export function allow(id: string, name: string) {
  const { apps, allowed } = kept().sees
  if (!apps.some((one) => one.id === id)) return
  setSees({ apps: without(apps, id), allowed: [...without(allowed, id), { id, name }] })
}

const ICON = { width: 64, height: 64 }
/** They pick it like any file, because everybody knows how to do that. */
export async function addNever(over: BrowserWindow) {
  const { canceled, filePaths } = await dialog.showOpenDialog(over, {
    defaultPath: '/Applications',
    buttonLabel: 'Never look here',
    message: 'Which app shall I never look at?',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Apps', extensions: ['app'] }],
  })
  if (canceled) return
  const found = await Promise.all(
    filePaths.map(async (path) => {
      const icon = await nativeImage.createThumbnailFromPath(path, ICON).then(
        (one) => one.toDataURL(),
        () => '',
      )
      return { id: await appAt(path).catch(() => ''), name: basename(path, '.app'), ...(icon && { icon }) }
    }),
  )
  const { apps, allowed } = kept().sees,
    all = found.filter(({ id }) => id)
  setSees({
    apps: [...apps.filter(({ id }) => !all.some((one) => one.id === id)), ...all],
    allowed: allowed.filter(({ id }) => !all.some((one) => one.id === id)),
  })
}
