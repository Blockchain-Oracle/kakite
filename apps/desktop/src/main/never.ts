// Where Kakite never looks. What somebody adds is theirs, and only on this Mac: a list of banks and password apps says a lot about a person.
import { basename } from 'node:path'
import type { MaySee } from '@kakite/core/device'
import { dialog, nativeImage, type BrowserWindow } from 'electron'
import { keep, kept } from './kept.ts'
import { appAt } from './mac.ts'

export type Sees = Pick<MaySee, 'when' | 'passwords' | 'banks' | 'privates' | 'apps' | 'allowed' | 'offers'>
/** Looking is for what they sign about, and never by itself, unless they said yes to that (`offers`). */
export const USUAL_SEES: Sees = { when: 'always', passwords: true, banks: true, privates: true, apps: [], allowed: [] }

const PASSWORDS = {
  apps: ['com.1password.1password', 'com.agilebits.onepassword7', 'com.agilebits.onepassword-osx', 'com.apple.Passwords', 'com.apple.keychainaccess', 'com.bitwarden.desktop', 'com.dashlane.Dashlane', 'com.lastpass.LastPass', 'com.lastpass.lastpassmacdesktop', 'org.keepassxc.keepassxc', 'com.callpod.keepermac.lite', 'com.markmcguill.strongbox', 'com.markmcguill.strongbox.mac', 'com.nordsec.nordpass', 'in.sinew.Enpass-Desktop', 'me.proton.pass.electron', 'com.authy.authy-mac'],
  sites: ['1password.com', 'bitwarden.com', 'lastpass.com', 'dashlane.com', 'passwords.google.com', 'pass.proton.me', 'keepersecurity.com', 'keepersecurity.eu', 'nordpass.com'],
}
/** Most banks say so in their address. These are the big ones that don't. */
const BANKS = {
  words: ['bank', 'banco', 'banque', 'banca', 'banka', 'sparkasse', 'hsbc', 'barclays', 'santander', 'natwest', 'lloyds', 'paypal', 'revolut'],
  sites: ['chase.com', 'wellsfargo.com', 'citi.com', 'capitalone.com', 'americanexpress.com', 'ally.com', 'chime.com', 'sofi.com', 'wise.com', 'monzo.com', 'n26.com', 'halifax.co.uk', 'nationwide.co.uk', 'rbcroyalbank.com', 'gtbank.com', 'kuda.com', 'opayweb.com', 'palmpay.com', 'moniepoint.com', 'venmo.com', 'cash.app', 'fidelity.com', 'schwab.com', 'vanguard.com', 'robinhood.com', 'etrade.com', 'coinbase.com', 'binance.com', 'kraken.com'],
}
/** How the browsers name such a window. In English only: in another language it isn't recognised. */
const PRIVATE = ['(Incognito)', '[InPrivate]', '- InPrivate', 'Private Browsing', '(Private)', '— Private']

/** For the Swift part, which decides before anything is read. `once` is what they said I may look at for this one question. */
export function never(once: string[] = []) {
  const { passwords, banks, privates, apps, allowed } = kept().sees
  return {
    apps: [...apps.map(({ id }) => id), ...(passwords ? PASSWORDS.apps : [])],
    sites: [...apps.map(({ id }) => id), ...(passwords ? PASSWORDS.sites : []), ...(banks ? BANKS.sites : [])], siteWords: banks ? BANKS.words : [],
    windowWords: privates ? PRIVATE.filter((words) => !once.includes(words)) : [], money: banks, allowed: [...allowed.map(({ id }) => id), ...once],
  }
}
/** Where nothing is ever pressed or written: the same places, whatever they let me look at. `mac`: the Mac's own questions. */
export function neverPressed(mac: string[]) {
  const { apps, privates } = kept().sees, theirs = apps.map(({ id }) => id)
  return { apps: [...theirs, ...PASSWORDS.apps, ...mac], sites: [...theirs, ...PASSWORDS.sites, ...BANKS.sites], siteWords: BANKS.words, windowWords: privates ? PRIVATE : [], money: true, allowed: [] }
}
/** They told it so themselves, and it wasn't left out from the start. */
export const isTheirs = (id: string) => kept().sees.apps.some((one) => id === one.id || id.endsWith(`.${one.id}`))

const without = (all: MaySee['apps'], id: string) => all.filter((one) => one.id !== id)
export const setSees = (change: Partial<Sees>) => { keep({ sees: { ...kept().sees, ...change } }) }
/** From now on, though it looks like a bank. */
export function allow(id: string, name: string) {
  const { apps, allowed } = kept().sees
  setSees({ apps: without(apps, id), allowed: [...without(allowed, id), { id, name }] })
}

const ICON = { width: 64, height: 64 }
/** They pick it like any file, because everybody knows how to do that. */
export async function addNever(over: BrowserWindow) {
  const { canceled, filePaths } = await dialog.showOpenDialog(over, { defaultPath: '/Applications', buttonLabel: 'Never look here', message: 'Which app shall I never look at?', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Apps', extensions: ['app'] }] })
  if (canceled) return
  const found = await Promise.all(filePaths.map(async (path) => { const icon = await nativeImage.createThumbnailFromPath(path, ICON).then((one) => one.toDataURL(), () => ''); return { id: await appAt(path).catch(() => ''), name: basename(path, '.app'), ...(icon && { icon }) } }))
  const { apps, allowed } = kept().sees, all = found.filter(({ id }) => id)
  setSees({ apps: [...apps.filter(({ id }) => !all.some((one) => one.id === id)), ...all], allowed: allowed.filter(({ id }) => !all.some((one) => one.id === id)) })
}
