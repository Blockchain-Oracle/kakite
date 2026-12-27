'use client'

import { Check } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { LEVELS } from '@app/core/constants/writing'
import type { Language } from '@app/core/i18n'
import { doingWords } from '@app/core/i18n/doing'
import { frontWords } from '@app/core/i18n/front'
import { memoryWords } from '@app/core/i18n/memory'
import { connectedWords } from '@app/core/i18n/connected'
import { type MineWords, mineWords } from '@app/core/i18n/mine'
import type { SigningWords } from '@app/core/i18n/signing'
import { isWritten, WRITTEN, WRITTEN_NAMES } from '@app/core/mine/languages'
import type { Correction } from '@app/core/mine/words'
import { Button, TextButton } from '../components/button'
import { Choose } from '../components/choose'
import { PickOne } from '../components/pick-one'
import { DoingLine } from '../connected/doing-line'
import { ActKey, runs } from '../doing/keys'
import { useOpenOne } from '../hooks/use-open-one'
import { AskFirst, ConnectFirst, insteadOf } from './ask-first'
import { MoreBox } from './more'
import { ReadWrong } from './read-wrong'
import { Later, type SentenceAct } from './sentence'
import { isEarlier } from '@app/core/mind/earlier'
import type { SentenceView } from './view'

type NotesProps = { view: SentenceView; /** They're still typing in it. */ isEditing?: boolean; language: Language; words: SigningWords; act: SentenceAct }

/** What we couldn't do. It's said before their own words, so nobody takes the words for a yes. */
export const NotDone = ({ view: { notDone }, language, act }: Pick<NotesProps, 'view' | 'language'> & { act: Pick<SentenceAct, 'askAgain'> }) => {
  const { turn } = connectedWords(language)
  if (!notDone) return null
  return (
    <div className="mb-5">
      <output className="block text-card font-semibold text-pretty">{notDone === 'unfinished' ? turn.unfinished : doingWords(language)[notDone === 'cannot' ? 'cannot' : 'notUnderstood']}</output>
      {notDone === 'unfinished' && (
        <Button look="primary" onClick={act.askAgain} className="mt-4 px-5" {...runs('primary')}>
          {turn.again} <ActKey />
        </Button>
      )}
    </div>
  )
}

/** How sure it is, and what to look at before it's used. */
export function SentenceNotes({ view, isEditing = false, language, words: { sentence, samples, tryAgain }, act }: NotesProps) {
  const mine = mineWords(language)
  const { tidying, checking, isEdited, readings, asked, task, notDone, shortcut, written } = view
  const isKept = isEdited || task?.isUsed
  const hasMarks = view.pieces.some(({ marked }) => marked)
  const isSure = checking === 'agrees' || checking === 'settled'
  // Something to do says itself what's going on.
  const isWorking = (tidying === 'waiting' && !task) || tidying === 'polishing'
  const isChoosing = readings !== undefined && !isEdited
  /** "Read twice" beside something we couldn't do would look as if it was done. */
  const isBeside = ((notDone !== undefined || task?.plan?.kind === 'find') && isSure) || view.by === 'typed'
  /** The card has only what came of it, so what was read is said here to compare. */
  const quoted = task?.plan?.kind === 'act' && !task.isSending && isSure && !asked ? view.text : undefined
  const works = isWorking && tidying === 'waiting' ? view.doing : undefined
  const says = isWorking
    ? sentence[tidying === 'waiting' ? 'tidying' : 'polishing']
    : { waiting: sentence.checking, agrees: sentence.agrees, settled: sentence.picked, failed: sentence.notChecked, differs: '' }[checking]

  return (
    <div className={`${task?.plan ? 'mt-4' : 'mt-6'} grid justify-items-start gap-1.5 text-body text-ink-quiet`}>
      {!isBeside && (
        <output className="flex min-h-7 flex-wrap items-center gap-x-2">
          <span className={`flex gap-x-2 ${works ? '' : isWorking || checking === 'waiting' ? 'animate-pulse motion-reduce:animate-none' : isSure ? 'font-semibold text-ink' : ''}`}>
            {isSure && !isWorking && <Check aria-hidden strokeWidth={3} className="mt-[0.2em] size-4.5 flex-none text-accent" />}
            {works ? <DoingLine doing={works} language={language} /> : says}
          </span>
          {quoted && <q lang="en" className="text-pretty">{quoted}</q>}
          {/* What came from somebody else is named right under this, which says it better. */}
          {hasMarks && !task?.plan && !readings && !isWorking && view.borrowed.length === 0 && checking !== 'waiting' && <span>{sentence.lookAt}</span>}
        </output>
      )}
      {view.borrowed.length > 0 && !isWorking && !readings && <p className="text-pretty">{frontWords(language).borrowed([...view.borrowed])}</p>}
      {!isWorking && !readings && view.recalled.map((line) => <p key={line.id} className="text-pretty">{memoryWords(language)[isEarlier(line) ? 'fromAnswer' : line.said === 'them' ? 'recalledTheirs' : 'recalled'](line.text)}</p>)}
      {view.asks && !readings && <AskFirst asks={view.asks} onAnswer={act.answer} neither={{ name: insteadOf(view.by, language), go: act.writeInstead }} />}
      {view.connects && !readings && <ConnectFirst app={view.connects} language={language} onReady={act.askAgain} neither={{ name: insteadOf(view.by, language), go: act.writeInstead }} />}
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

type ChoicesProps = Omit<NotesProps, 'words'> & {
  words: SigningWords
  /** They pressed "More". */
  isOpen: boolean
  /** The id that key points at. */
  id: string
  /** Where there's no Rewrite, which holds them otherwise. */
  hasLevels?: boolean
  /** What this place has besides, before and after ours. */
  first?: ReactNode
  last?: ReactNode
}

/** How it's written, and the ways back to what was really read. Under the key that uses it, so that key is never far. */
export function SentenceChoices({ view, isEditing = false, isOpen, id, language, words: { sentence }, act, hasLevels = false, first, last }: ChoicesProps) {
  const { openId, open, close, backTo } = useOpenOne()
  const [doing, mine] = [doingWords(language), mineWords(language)]
  const { isEdited, shortcut, written } = view
  if (openId === WRONG) return <ReadWrong segments={view.segments} words={mine} onSend={act.reportMisread} onClose={close} />
  const canGoBack = isEdited && !shortcut?.isOpen
  // It belongs with putting it right, so it isn't one more thing around every sentence.
  const canTell = isEditing && view.by !== 'sample' && view.segments.length > 0
  return (
    <>
      {(canGoBack || canTell) && (
        <div className="words-and-links mt-3 text-ink-quiet">
          {canGoBack && <TextButton onClick={act.revert}>{sentence.revert}</TextButton>}
          {canTell && <TextButton ref={backTo(WRONG)} onClick={() => open(WRONG)}>{mine.wrong.open}</TextButton>}
        </div>
      )}
      {isOpen && (
        <MoreBox id={id}>
          {hasLevels && !isEdited && <div className="w-full pb-1"><HowItSounds view={view} words={sentence} onPick={act.show} /></div>}
          {first}
          <TextButton onClick={() => act.signIt(view.text)}>{doing.toMe}</TextButton>
          {!shortcut?.isOpen && (
            <Choose isNamed label={mine.writeIn.label} value={written?.to ?? 'en'} onPick={(to) => isWritten(to) && act.writeIn(to)}>
              {WRITTEN.map((to) => (
                <option key={to} value={to} lang={to}>
                  {WRITTEN_NAMES[to]}
                </option>
              ))}
            </Choose>
          )}
          {last}
        </MoreBox>
      )}
    </>
  )
}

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
