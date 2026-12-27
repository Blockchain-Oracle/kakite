import { CALL_HELP, HELP_FIXES, type HelpFix, SIGNING_HELP } from '@app/core/help/fixes'
import { pathTo, type Place } from '@app/core/constants/jobs'
import { type Language, tryPath } from '@app/core/i18n'
import { callWords } from '@app/core/i18n/calls'
import { signingWords } from '@app/core/i18n/signing'
import { type SiteWords, siteWords } from './words'

type DoId = keyof SiteWords['help']['do']
export type HelpItem = { id: string; ask: string; lines: readonly string[]; open?: string; /** The same in English, for a page in another language: what's signed comes out in English. */ english?: string }

/** The message that sends people to an answer. Undefined for the two that no message leads to. */
const messageFor = <T extends string>(help: Partial<Record<T, HelpFix>>, fix: HelpFix) => (Object.keys(help) as T[]).find((trouble) => help[trouble] === fix)

const WHERE: Record<DoId, Place | undefined> = { answer: 'sign', act: 'sign', apps: 'apps', read: 'read', captions: 'videos', calls: 'calls', language: 'sign', phone: undefined, keys: undefined, forget: 'kept' }

function itemsIn(language: Language, { help }: SiteWords) {
  const signing = signingWords(language)
  const calls = callWords(language)
  // Each answer stands under the very words the product says when it happens.
  const fix = HELP_FIXES.map((id): HelpItem => {
    if (id === 'mac-writes' || id === 'misread') return { id, ...help.fix[id] }
    const inSigning = messageFor(SIGNING_HELP, id)
    const inCall = messageFor(CALL_HELP, id)
    const said = inSigning ? signing.trouble[inSigning] : inCall && calls.trouble[inCall]
    return { id, ask: said?.what ?? id, lines: [...(said ? [said.fix] : []), ...help.fix[id]], ...(id === 'waiting' && { open: pathTo(language, 'status') }) }
  })
  const how = (Object.keys(help.do) as DoId[]).map((id): HelpItem => {
    const place = WHERE[id]
    return { id, ...help.do[id], ...(place && { open: place === 'sign' ? tryPath(language) : pathTo(language, place) }) }
  })
  return { fix, do: how }
}

const withEnglish = (list: HelpItem[], other: HelpItem[]) => list.map((item, i): HelpItem => ({ ...item, english: [other[i]?.ask, ...(other[i]?.lines ?? [])].join(' ') }))

export function helpItems(language: Language) {
  const mine = itemsIn(language, siteWords(language))
  if (language === 'en') return mine
  const english = itemsIn('en', siteWords('en'))
  return { fix: withEnglish(mine.fix, english.fix), do: withEnglish(mine.do, english.do) }
}
