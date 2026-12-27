// What sort of app someone is writing in. An email and a chat don't sound the same, so each remembers its own way.
const EMAIL = ['com.apple.mail', 'com.microsoft.Outlook', 'com.readdle.smartemail-Mac', 'com.readdle.SparkDesktop', 'it.bloop.airmail2', 'org.mozilla.thunderbird', 'com.superhuman.electron', 'com.mimestream.Mimestream']
const CHAT = ['com.tinyspeck.slackmacgap', 'com.apple.MobileSMS', 'net.whatsapp.WhatsApp', 'com.hnc.Discord', 'ru.keepcoder.Telegram', 'org.telegram.desktop', 'com.microsoft.teams2', 'org.whispersystems.signal-desktop', 'com.facebook.archon']

export const KINDS = ['email', 'chat'] as const
export type Kind = (typeof KINDS)[number]

export const kindOf = (bundleId = ''): Kind | undefined => (EMAIL.includes(bundleId) ? 'email' : CHAT.includes(bundleId) ? 'chat' : undefined)

/** Where the way they last picked is kept. Everywhere else shares one. */
export const levelKey = (kind?: Kind) => (kind ? (`level-${kind}` as const) : 'level')

/** The key that sends, only in apps where we know it. A wrong guess would send too early, or do something else. */
const SENDS: Record<string, 'return' | 'command-return' | 'command-shift-d'> = {
  'com.tinyspeck.slackmacgap': 'return',
  'com.apple.MobileSMS': 'return',
  'net.whatsapp.WhatsApp': 'return',
  'com.hnc.Discord': 'return',
  'ru.keepcoder.Telegram': 'return',
  'org.telegram.desktop': 'return',
  'com.microsoft.teams2': 'return',
  'org.whispersystems.signal-desktop': 'return',
  'com.apple.mail': 'command-shift-d',
  'com.microsoft.Outlook': 'command-return',
}
export type SendKey = (typeof SENDS)[string]
export const sendKeyOf = (bundleId = ''): SendKey | undefined => SENDS[bundleId]
