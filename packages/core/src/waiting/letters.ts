// Which of the newest messages are from a person, and what's new in them. Worked out on the device, before anything is sent.
import { LONGEST_LETTER, MOST_LETTERS } from '../constants/waiting.ts'

/** As a mail app gives it. */
export type Envelope = { id: number; at: number; sender: string; subject: string; /** What a newsletter or a machine says about itself. */ marks: readonly string[] }
type FromSomeone = { id: number; at: number; from: string; address: string; subject: string }

/** “"Rivera, Sam" <sam@example.com>” is Sam Rivera. */
export function whoIn(sender: string) {
  const [, quoted = '', address = ''] = /^\s*(.*?)\s*<([^<>]*)>\s*$/s.exec(sender) ?? [undefined, '', sender]
  const name = quoted.replaceAll(/^["']+|["']+$/g, '').replaceAll(/\s+/g, ' ').trim()
  const [last, first, ...more] = name.split(', ')
  return { name: first && more.length === 0 ? `${first} ${last}` : name, address: address.trim().toLowerCase() }
}

const MACHINES = /^(?:no-?_?\.?reply|do-?not-?reply|notif(?:y|ications?)|news(?:letter)?|mailer-daemon|postmaster|bounces?|alerts?|updates?|marketing|promo(?:tion)?s?|receipts?|billing|invoices?|automated|info-?noreply)\b/i
/** "Re: Fwd: RE: Lunch" is still about lunch. */
const about = (subject: string) => subject.replace(/^(?:\s*(?:re|fwd?|aw|wg|sv|tr|rv|enc|res)(?:\[\d+\])?\s*:)+/i, '').trim().toLowerCase()

/** From people, one for each conversation, the newest first. */
export function fromPeople(envelopes: readonly Envelope[], mine: readonly string[]): FromSomeone[] {
  const own = new Set(mine.map((address) => address.trim().toLowerCase()))
  const seen = new Set<string>()
  return envelopes
    .toSorted((a, b) => b.at - a.at)
    .flatMap(({ id, at, sender, subject, marks }) => {
      const { name, address } = whoIn(sender)
      if (marks.length > 0 || own.has(address) || MACHINES.test(address)) return []
      const talk = `${address} ${about(subject)}`
      if (seen.has(talk)) return []
      seen.add(talk)
      return [{ id, at, from: (name || address).slice(0, 120), address, subject: subject.trim().slice(0, 300) }]
    })
    .slice(0, MOST_LETTERS)
}

/** Where the message they answered begins, in the languages people here write in. */
const OLDER = [
  /^\s*>/m,
  /^-{2,}\s*(?:original message|forwarded message|mensaje original|message d'origine|mensagem original)/im,
  /^_{10,}\s*$/m,
  /^(?:on|el|le|em|am)\b[^\n]{4,200}(?:\n[^\n]{0,200})?(?:wrote|escribi[oó]|a [ée]crit|escreveu|schrieb)[^\n]{0,60}:\s*$/im,
  /^from: [^\n]+\n(?:sent|date|to): /im,
]
/** Only what this message adds. */
export function newestIn(text: string) {
  const plain = text.replaceAll('\r\n', '\n').replaceAll('\r', '\n').replaceAll('\uFFFC', '')
  const ends = OLDER.flatMap((older) => older.exec(plain)?.index ?? []).filter((at) => plain.slice(0, at).trim() !== '')
  return plain
    .slice(0, Math.min(plain.length, ...ends))
    .replaceAll(/[ \t\u00A0]+/g, ' ')
    .replaceAll(/ ?\n ?/g, '\n')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, LONGEST_LETTER)
}
