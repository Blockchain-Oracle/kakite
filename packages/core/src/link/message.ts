/** A preview can be fetched by a chat without the recipient ever opening the link.
 * Neither the introduction nor the content belongs in its title, picture or description. */
export type LinkKind = 'letter' | 'talk'

export function linkName(kind: LinkKind, name?: string) {
  const label = name?.trim()
  if (!label || label.includes('@')) return undefined
  return kind === 'talk' ? label.split(/\s+/)[0] : label
}

export function linkPreview(kind: LinkKind, name?: string) {
  const who = linkName(kind, name) ?? 'Somebody'
  return kind === 'talk'
    ? { title: who + ' wants to talk with you', description: 'Just talk. No app, no account.' }
    : {
        title: who + ' sent you this, signed',
        description: 'Somebody signs it, with the words beside it. You need no account.',
      }
}

export const introduction = {
  letter: 'Open this to see my message in signs or read the words.',
  talk: 'Open this and we can talk. I sign, you just speak.',
}

/** One text item, including for share targets that discard a separate URL field. */
export const linkMessage = (kind: LinkKind, words: string, address: string) =>
  (words.trim() || introduction[kind]) + '\n' + address
