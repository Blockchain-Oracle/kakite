// Mail and Calendar on this Mac, once someone has turned them on. Looking is all that happens here by itself.
// Answering opens Mail's own window: they write in it, and they press Send.
import { LETTER_DAYS, MOST_LETTERS_SEEN } from '@app/core/constants/waiting'
import type { LettersNow, Permissions, TurnedOn } from '@app/core/mac/contract'
import { dayAfter, type Days } from '@app/core/memory/days'
import type { Planned } from '@app/core/waiting/contract'
import { fromPeople, newestIn } from '@app/core/waiting/letters'
import { onItsDays } from '@app/core/waiting/planned'
import type { App } from '@app/core/waiting/questions'
import { press } from './keys'
import { answerMail, frontApp, mailTexts, mayReadCalendar, mayReadMail, newestMail, openMail, plannedBetween, startMail } from './mac'
import { changeSettings, settings } from './settings'

const MAIL = 'com.apple.mail'
const DAY_MS = 86_400_000
const LOOKS_EVERY_MS = 250
/** Mail takes a moment to open, and one more to bring its answer window up. */
const OPENS_WITHIN_MS = 12_000
const COMES_WITHIN_MS = 4_000

async function until(is: () => Promise<boolean>, within: number) {
  const ends = Date.now() + within
  while (!(await is())) {
    if (Date.now() > ends) return false
    await new Promise((resolve) => setTimeout(resolve, LOOKS_EVERY_MS))
  }
  return true
}

/** It can only be asked anything while it's open. */
const mailIsOpen = async () => (await mayReadMail()) !== 'closed'
const openedMail = async () => (await mailIsOpen()) || ((await startMail()) && (await until(mailIsOpen, OPENS_WITHIN_MS)))

/** One look for everybody who asks at the same time. Mail answers one question at a time anyway. */
let looking: Promise<LettersNow> | undefined
export async function letters(isAsked: boolean): Promise<LettersNow> {
  if (!settings().looksInMail) return { how: 'off', letters: [] }
  const found = await (looking ??= look(isAsked).finally(() => (looking = undefined)))
  // The one that was already going on wouldn't open it.
  return isAsked && found.how === 'closed' ? look(true) : found
}

async function look(isAsked: boolean): Promise<LettersNow> {
  if (isAsked && !(await openedMail())) return { how: 'closed', letters: [] }
  const { how, messages, mine } = await newestMail(Date.now() - LETTER_DAYS * DAY_MS, MOST_LETTERS_SEEN)
  if (how !== 'read') return { how, letters: [] }
  const people = fromPeople(messages, mine)
  const texts = new Map((await mailTexts(people.map(({ id }) => id))).map(({ id, text }) => [id, newestIn(text)]))
  // Without its text, nobody can say what somebody wants.
  if (people.length > 0 && texts.size === 0) return { how: 'slow', letters: [] }
  return { how, letters: people.flatMap(({ id, from, subject, at }) => (texts.has(id) ? [{ id: String(id), from, subject, text: texts.get(id) ?? '', at }] : [])) }
}

export async function answerLetter(id: string) {
  const which = Number(id)
  if (!settings().looksInMail || !(await openedMail())) return false
  const [letter] = await mailTexts([which])
  if (!letter || !(await answerMail(which))) return false
  if (!(await until(async () => (await frontApp())?.bundleId === MAIL, COMES_WITHIN_MS))) return false
  // Now that Mail is in front, that's where the words go.
  await press('sign', { about: newestIn(letter.text) || undefined })
  return true
}
export const openLetter = async (id: string) => settings().looksInMail && (await openedMail()) && openMail(Number(id))

export async function planned(days: Days): Promise<Planned[] | null> {
  if (!settings().looksInCalendar) return null
  const events = await plannedBetween(Date.parse(`${days.from}T00:00:00`), Date.parse(`${dayAfter(days.to, 1)}T00:00:00`))
  return events && onItsDays(events, days)
}

/** macOS asks the first time. It's only on once that worked, so a switch never says more than there is. */
export async function turnOnApp(app: App): Promise<TurnedOn> {
  if (app === 'calendar') {
    if ((await mayReadCalendar(true)) !== 'yes') return 'refused'
    changeSettings({ looksInCalendar: true })
    return 'on'
  }
  if (!(await openedMail())) return 'failed'
  const allowed = await mayReadMail(true)
  if (allowed !== 'yes') return allowed === 'closed' ? 'failed' : 'refused'
  const { how } = await newestMail(Date.now(), 0)
  if (how === 'empty' || how === 'notAllowed') return how === 'empty' ? 'empty' : 'refused'
  changeSettings({ looksInMail: true })
  return 'on'
}

const asPermission = (may: Awaited<ReturnType<typeof mayReadMail>> | false) => (may && may !== 'closed' ? may : 'unasked')
export async function allowedApps(): Promise<Pick<Permissions, 'mail' | 'calendar'>> {
  const { looksInMail, looksInCalendar } = settings()
  const [mail, calendar] = await Promise.all([looksInMail && mayReadMail(), looksInCalendar && mayReadCalendar()])
  return { mail: asPermission(mail), calendar: asPermission(calendar) }
}
