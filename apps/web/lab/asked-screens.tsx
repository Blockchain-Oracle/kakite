'use client'

import type { Language } from '@app/core/i18n'
import { memoryWords } from '@app/core/i18n/memory'
import type { Asked } from '@app/ui/hooks/use-ask'
import { useTeller } from '@app/ui/hooks/use-teller'
import { AskedCard } from '@app/ui/kept/asked'

const nothing = () => {}
const asked = (one: Partial<Asked>): Asked => ({ question: 'When is my dentist?', step: 'waiting', text: '', from: [], sources: [], ...one })
const CALENDAR = { slug: 'googlecalendar', name: 'Google Calendar' }

/** A question on the page of what they kept, in every step of it. */
export const ASKED_STATES: Record<string, Asked> = {
  'asked-waiting': asked({}),
  'asked-looking': asked({ doing: { doing: 'looking', app: CALENDAR } }),
  'asked-told': asked({ step: 'told', text: 'On Tuesday, December 29, at 4 PM.', looked: [CALENDAR] }),
  'asked-asks': asked({ question: 'When do I see Dana?', step: 'asks', asks: { question: 'Which Dana?', choices: ['Dana Lee', 'Dana Ortiz'] } }),
  'asked-connect': asked({ question: 'What did the team say on Slack?', step: 'connect', connects: { slug: 'slack', name: 'Slack' } }),
  'asked-failed': asked({ step: 'failed' }),
}

export function AskedShot({ state, language }: { state: string; language: Language }) {
  const teller = useTeller()
  const one = ASKED_STATES[state]
  return <div className="mx-auto max-w-3xl px-4 py-10">{one && <AskedCard asked={one} language={language} words={memoryWords(language)} teller={teller} onAgain={nothing} onAnswer={nothing} onWeb={nothing} onClose={nothing} />}</div>
}
