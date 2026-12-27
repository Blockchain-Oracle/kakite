'use client'

import { Check } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { LEVELS } from '@app/core/constants/writing'
import type { Language } from '@app/core/i18n'
import { doingWords } from '@app/core/i18n/doing'
import { frontWords } from '@app/core/i18n/front'
import { memoryWords } from '@app/core/i18n/memory'
import { type MineWords, mineWords } from '@app/core/i18n/mine'
import type { SigningWords } from '@app/core/i18n/signing'
import { isWritten, WRITTEN, WRITTEN_NAMES } from '@app/core/mine/languages'
import type { Correction } from '@app/core/mine/words'
import { TextButton } from '../components/button'
import { Choose } from '../components/choose'
import { PickOne } from '../components/pick-one'
import { useOpenOne } from '../hooks/use-open-one'
import { ReadWrong } from './read-wrong'
import { Later, type SentenceAct } from './sentence'
import { isEarlier } from '@app/core/mind/earlier'
import type { SentenceView } from './view'

type NotesProps = { view: SentenceView; /** They're still typing in it. */ isEditing?: boolean; language: Language; words: SigningWords; act: SentenceAct }

/** What we couldn't do. It's said before their own words, so nobody takes the words for a yes. */
export const NotDone = ({ view: { notDone }, language }: Pick<NotesProps, 'view' | 'language'>) =>
  notDone ? <output className="mb-5 block text-card font-semibold text-balance">{doingWords(language)[notDone === 'cannot' ? 'cannot' : 'notUnderstood']}</output> : null

/** How sure it is, and what to look at before it's used. */
export function SentenceNotes({ view, isEditing = false, language, words: { sentence, samples, tryAgain }, act }: NotesProps) {
  const [doing, mine] = [doingWords(language), mineWords(language)]
  const { tidying, checking, isEdited, readings, asked, task, notDone, shortcut, written } = view
  const isKept = isEdited || task?.isUsed
  const hasMarks = view.pieces.some(({ marked }) => marked)
  const isSure = checking === 'agrees' || checking === 'settled'
  const isWorking = tidying === 'waiting' || tidying === 'polishing'
  const isChoosing = readings !== undefined && !isEdited
  /** "Read twice" beside something we couldn't do would look as if it was done. */
  const isBeside = notDone !== undefined && isSure
  const says = isWorking
    ? sentence[tidying === 'waiting' ? 'tidying' : 'polishing']
    : { waiting: sentence.checking, agrees: sentence.agrees, settled: sentence.picked, failed: sentence.notChecked, differs: '' }[checking]

  return (
    <div className={`${task?.plan ? 'mt-4' : 'mt-6'} grid justify-items-start gap-1.5 text-body text-ink-quiet`}>
      {!isBeside && (
        <output className="flex min-h-7 flex-wrap items-center gap-x-2">
          <span className={`flex gap-x-2 ${isWorking || checking === 'waiting' ? 'animate-pulse motion-reduce:animate-none' : isSure ? 'font-semibold text-ink' : ''}`}>
            {isSure && !isWorking && <Check aria-hidden strokeWidth={3} className="mt-[0.2em] size-4.5 flex-none text-accent" />}
            {says}
          </span>
          {/* What came from somebody else is named right under this, which says it better. */}
          {hasMarks && !task?.plan && !readings && !isWorking && view.borrowed.length === 0 && checking !== 'waiting' && <span>{sentence.lookAt}</span>}
        </output>
      )}
      {view.borrowed.length > 0 && !isWorking && !readings && <p className="text-pretty">{frontWords(language).borrowed([...view.borrowed])}</p>}
      {!isWorking && !readings && view.recalled.map((line) => <p key={line.id} className="text-pretty">{memoryWords(language)[isEarlier(line) ? 'fromAnswer' : line.said === 'them' ? 'recalledTheirs' : 'recalled'](line.text)}</p>)}
      {view.asks && !readings && <AskFirst asks={view.asks} onAnswer={act.answer} neither={doing.writeInstead} onNeither={act.writeInstead} />}
      {checking === 'failed' && <SmallAction onClick={act.checkAgain}>{tryAgain}</SmallAction>}
      {tidying === 'failed' && <p>{sentence.notTidied}</p>}
      {written && <WrittenNote written={written} words={mine} onAgain={act.translateAgain} />}
      {asked && (
        <p>
          {samples.asked} <q lang="en">{asked}</q>
        </p>
      )}

      {shortcut?.isOpen ? (
        <p className="words-and-links">
          {mine.shortcuts.opened(shortcut.sign)}
          <TextButton onClick={act.revert} className="text-ink">
            {mine.shortcuts.back}
          </TextButton>
        </p>
      ) : (
        shortcut && !isChoosing && !task && <SmallAction onClick={act.openShortcut}>{mine.shortcuts.offer(shortcut.sign)}</SmallAction>
      )}
      {!isEditing && <Teach correction={view.correction} words={mine} onTeach={act.teach} />}

      {isKept && readings && <Later second={readings.secondText} words={sentence} onUse={act.pickSecond} onKeep={act.keepFirst} />}
    </div>
  )
}

const WRONG = 'wrong'

/** How it's written, and the ways back to what was really read. Under the key that uses it, so that key is never far. */
export function SentenceChoices({ view, isEditing = false, language, words: { sentence }, act, hasLevels = false, last }: NotesProps & { /** Where there's no Rewrite, which holds them otherwise. */ hasLevels?: boolean; /** At the end of the row. */ last?: ReactNode }) {
  const { openId, open, close, backTo } = useOpenOne()
  const [doing, mine] = [doingWords(language), mineWords(language)]
  const { isEdited, shortcut, written } = view
  if (openId === WRONG) return <ReadWrong segments={view.segments} words={mine} onSend={act.reportMisread} onClose={close} />
  return (
    <div className="mt-5 grid justify-items-start gap-1.5 text-ink-quiet">
      {hasLevels && !isEdited && <HowItSounds view={view} words={sentence} onPick={act.show} />}
      <div className="words-and-links w-full">
        {!shortcut?.isOpen && (
          <Choose isNamed label={mine.writeIn.label} value={written?.to ?? 'en'} onPick={(to) => isWritten(to) && act.writeIn(to)}>
            {WRITTEN.map((to) => (
              <option key={to} value={to} lang={to}>
                {WRITTEN_NAMES[to]}
              </option>
            ))}
          </Choose>
        )}
        <TextButton onClick={() => act.signIt(view.text)}>{doing.toMe}</TextButton>
        {isEdited && !shortcut?.isOpen && <TextButton onClick={act.revert}>{sentence.revert}</TextButton>}
        {/* It belongs with putting it right, so it isn't one more thing around every sentence. */}
        {isEditing && view.by !== 'sample' && view.segments.length > 0 && <TextButton ref={backTo(WRONG)} onClick={() => open(WRONG)}>{mine.wrong.open}</TextButton>}
        {last}
      </div>
    </div>
  )
}

type AskFirstProps = { asks: NonNullable<SentenceView['asks']>; onAnswer: (choice: string) => void; /** The way past it: their words as they stand. */ neither: string; onNeither: () => void }

/** It could mean two things, and guessing would put the wrong one in their mouth. */
const AskFirst = ({ asks: { question, choices }, onAnswer, neither, onNeither }: AskFirstProps) => (
  <section aria-label={question} className="mt-2 mb-1 animate-arrive text-ink">
    <p lang="en" className="text-reading font-semibold text-pretty">
      {question}
    </p>
    <div className="mt-3 flex flex-wrap gap-2">
      {choices.map((choice) => (
        <button key={choice} type="button" lang="en" onClick={() => onAnswer(choice)} className="min-h-12 cursor-pointer rounded-card bg-blush px-4 py-2.5 text-left text-body font-medium transition-colors duration-touch hover:bg-studio">
          {choice}
        </button>
      ))}
    </div>
    <TextButton onClick={onNeither} className="mt-2 -ml-2 text-ink-quiet">
      {neither}
    </TextButton>
  </section>
)

const SmallAction = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <TextButton onClick={onClick} className="-ml-2 text-ink">
    {children}
  </TextButton>
)

/** Three ways side by side. With their own among them it's a list, so their names have room. */
export function HowItSounds({ view: { shown, ways }, words, onPick }: { view: SentenceView; words: SigningWords['sentence']; onPick: (which: string) => void }) {
  const ours = LEVELS.map((id) => ({ id: id as string, name: words.levels[id] }))
  if (ways.length === 0) return <PickOne label={words.level} options={ours} value={shown} onPick={onPick} />
  return (
    <Choose isNamed label={words.level} value={shown} onPick={onPick}>
      {[...ours, ...ways].map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </Choose>
  )
}

function WrittenNote({ written: { to, step, lost }, words: { writeIn }, onAgain }: { written: NonNullable<SentenceView['written']>; words: MineWords; onAgain: () => void }) {
  const name = writeIn.names[to]
  if (step === 'waiting') return <output className="animate-pulse motion-reduce:animate-none">{writeIn.waiting(name)}</output>
  if (step === 'failed')
    return (
      <p className="words-and-links">
        <output>{writeIn.failed(name)}</output>
        <TextButton onClick={onAgain} className="text-ink">
          {writeIn.again}
        </TextButton>
      </p>
    )
  return lost.length > 0 ? <output className="font-medium text-accent">{writeIn.lost(lost.map((fact) => `“${fact}”`).join(', '))}</output> : null
}

/** They put a name right by hand. Asked once, right there, and never as a setting to go and find. */
export function Teach({ correction, words: { teach }, onTeach }: { correction?: Correction; words: MineWords; onTeach: (correction: Correction) => void }) {
  const [answered, setAnswered] = useState<{ now: string; isKept: boolean }>()
  if (!correction) return null
  if (answered?.now === correction.now) return answered.isKept ? <output className="font-semibold text-ink">{teach.done(correction.now)}</output> : null
  return (
    <div className="mt-1 flex w-full flex-wrap items-center justify-between gap-x-4 rounded-card bg-blush px-4 py-2 text-ink">
      <output className="min-w-0 font-medium [overflow-wrap:anywhere]">{teach.ask(correction.now, correction.was)}</output>
      <span className="-mx-2 flex flex-wrap">
        <TextButton
          onClick={() => {
            onTeach(correction)
            setAnswered({ now: correction.now, isKept: true })
          }}
        >
          {teach.yes}
        </TextButton>
        <TextButton onClick={() => setAnswered({ now: correction.now, isKept: false })}>{teach.no}</TextButton>
      </span>
    </div>
  )
}
