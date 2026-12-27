'use client'

import type { Language } from '@app/core/i18n'
import { connectedWords } from '@app/core/i18n/connected'
import { doingWords } from '@app/core/i18n/doing'
import { signingWords } from '@app/core/i18n/signing'
import type { AppShown } from '@app/core/mind/contract'
import { TextButton } from '../components/button'
import { AppLogo } from '../connected/app-logo'
import { ConnectAgain } from '../connected/connect-again'
import { WhoElse } from '../connected/who-else'
import type { By } from './view'

/** What the way back to their words is called: signed, or only typed. */
export const insteadOf = (by: By, language: Language) => (by === 'typed' ? signingWords(language).cancel : doingWords(language).writeInstead)

/** The way past it: their words as they stand. */
type Neither = { name: string; go: () => void }
const NeitherKey = ({ name, go }: Neither) => (
  <TextButton onClick={go} className="mt-2 -ml-2 text-ink-quiet">
    {name}
  </TextButton>
)

type Asks = { question: string; choices: readonly string[]; /** The apps the choices are from. */ looked?: readonly AppShown[] }

/** It could mean two things, and guessing would put the wrong one in their mouth. */
export const AskFirst = ({ asks: { question, choices, looked = [] }, onAnswer, neither }: { asks: Asks; onAnswer: (choice: string) => void; neither?: Neither }) => (
  <section aria-label={question} className="mt-2 mb-1 animate-arrive text-ink">
    <p lang="en" className="flex items-center gap-2.5 text-reading font-semibold text-pretty">
      {looked.map(({ slug, name }) => <AppLogo key={slug} slug={slug} name={name} className="size-8" />)}
      {question}
    </p>
    <div className="mt-3 grid gap-2">
      {choices.map((choice) => (
        <button key={choice} type="button" lang="en" onClick={() => onAnswer(choice)} className="min-h-12 cursor-pointer rounded-card border-[1.5px] border-line px-4 py-2.5 text-left text-body font-medium [overflow-wrap:anywhere] transition-colors duration-touch hover:border-ink">
          {choice}
        </button>
      ))}
    </div>
    {neither && <NeitherKey {...neither} />}
  </section>
)

/** It takes an app of theirs. Connected right here, and then it goes on by itself. */
export function ConnectFirst({ app, language, onReady, neither }: { app: AppShown; language: Language; onReady: () => void; neither?: Neither }) {
  const { turn } = connectedWords(language)
  const says = turn.needs(app.name)
  return (
    <section aria-label={says} className="mt-2 mb-1 w-full animate-arrive text-ink">
      <p className="flex items-center gap-3 text-reading font-semibold text-pretty">
        <AppLogo slug={app.slug} name={app.name} /> {says}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <ConnectAgain app={app} language={language} onReady={onReady} look="primary" />
      </div>
      <div className="mt-3 text-body text-pretty text-ink-quiet">
        <p>{turn.after}</p>
        <WhoElse language={language} />
      </div>
      {neither && <NeitherKey {...neither} />}
    </section>
  )
}
