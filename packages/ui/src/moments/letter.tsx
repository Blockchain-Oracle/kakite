// Your words, as soon as you've signed them or opened them again: who they're for, every way they were put, and the bin. With a name on them they go on to the card that waits for your yes.
import { MOST_NAME } from '@kakite/core/kept/thing'
import { Trash2 } from 'lucide-react'
import { use, useEffect, useEffectEvent, type ReactNode } from 'react'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { PartOf, useHint, useShape } from '../frame/shape-context.ts'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { LetterWords } from '../parts/letter-words.tsx'
import { Names } from '../parts/names.tsx'
import { ANSWERS } from './card.tsx'
import { Disagreement } from './dispute.tsx'
import { AsksGap, WithGaps } from './gaps.tsx'
import { Line, type Act } from './line.tsx'
import { SignIt } from './sign-it.tsx'
import { TO_WHOM, useLetter, type LetterProps } from './use-letter.ts'
import { useSignedAnswers } from './signed-answers.ts'
import { Versions } from './versions.tsx'

export function Letter({
  isPage = false,
  more = [],
  names,
  children,
  ...its
}: LetterProps & {
  /** Opened by itself, and not where Kakite answers. */ isPage?: boolean
  /** When it was meant another way. */ more?: readonly Act[]
  /** It's one of the answers Kakite offered. The others stand above it, and pressing one puts its words here. */
  names?: { of: string[]; now: number; pick: (at: number) => void } | undefined
  children?: ReactNode
}) {
  const letter = useLetter(its),
    { inView } = useShape(),
    onPaper = use(AnswerOnPaper) || isPage
  const { note, words, meant, body, busy, gaps, says, name, toField, partOf } = letter,
    { id } = note
  useEffect(() => (isPage ? undefined : inView(id)), [id, inView, isPage])
  useHint(name || gaps.length ? undefined : TO_WHOM)
  // They typed it, so their hands are on the keys. Whoever signs can sign the name.
  const comes = useEffectEvent(() => {
    if (!its.signed && !isPage && !name) toField.current?.focus({ preventScroll: true })
  })
  useEffect(() => comes(), [])
  const acts: Act[] = [
    ...(letter.asSigned ? [{ says: 'As I signed it', does: letter.asSigned }] : []),
    ...(letter.writeInstead ? [{ says: 'Write it instead', does: letter.writeInstead }] : []),
    ...more,
  ]
  return (
    <article className="letter-paper" data-over={onPaper ? undefined : ''} aria-busy={busy || undefined}>
      {names && <Names {...names} label={ANSWERS} isBusy={busy} hasKeys={letter.typed === undefined} />}
      <label className="to">
        To
        <input
          ref={toField}
          value={name}
          aria-label={TO_WHOM}
          maxLength={MOST_NAME}
          dir="auto"
          autoComplete="off"
          enterKeyHint="next"
          readOnly={busy}
          onChange={(typed) => letter.setName(typed.target.value)}
          onBlur={letter.keepName}
          onKeyDown={(press) => {
            if (press.key !== 'Enter' || press.nativeEvent.isComposing) return
            press.preventDefault()
            void letter.go(name)
          }}
        />
      </label>
      <LetterWords
        words={words}
        typed={letter.typed}
        type={letter.type}
        keep={letter.keepTyped}
        language={body.language}
        isBusy={busy}
      >
        <Marks words={words} gaps={gaps} unsure={letter.unsure} />
      </LetterWords>
      {letter.small && <p className="in-short">{letter.small}</p>}
      <SignIt words={meant} byRequest mine={{ id: `${id} ${words}`, to: name || undefined }} />
      <PartOf value={partOf}>
        {gaps.length > 0 && (
          <AsksGap words={meant} gaps={gaps} busy={busy} put={(to) => void letter.fill(to)} refused={letter.refused} />
        )}
        {says?.two ? <WhichWord {...says.two} words={words} acts={says.acts} /> : says && <Line {...says} isBeside />}
        {letter.versions && !busy && <Versions {...letter.versions} pick={letter.turn} acts={acts} />}
      </PartOf>
      <div className="acts">
        {name.trim() && !gaps.length && (
          <Button busy={busy} onClick={() => void letter.go(name)}>
            Next
          </Button>
        )}
        {!gaps.length && <Copy className="btn plain" words={words} did={letter.copied} isDrawn />}
        {letter.putIn && (
          <Button look="plain" disabled={busy} onClick={letter.putIn}>
            Put it in a box
          </Button>
        )}
        {!letter.versions && <Quiet acts={acts} />}
        <Button look="round" aria-label="Throw it away" title="Throw it away" disabled={busy} onClick={letter.bin}>
          <Trash2 size={22} aria-hidden />
        </Button>
      </div>
      <PartOf value={partOf}>{children}</PartOf>
    </article>
  )
}

/** What's open in it, or the one word Kakite isn't sure of. */
function Marks({ words, gaps, unsure }: { words: string; gaps: string[]; unsure: string | undefined }) {
  const at = unsure ? words.indexOf(unsure) : -1
  if (at < 0) return <WithGaps words={words} gaps={gaps} />
  return (
    <>
      {words.slice(0, at)}
      <u className="unsure">{unsure}</u>
      {words.slice(at + unsure!.length)}
    </>
  )
}

/** "Friday or Monday?", with their own sign for it beside it. */
function WhichWord({
  was,
  other,
  film,
  range,
  words,
  acts,
}: NonNullable<NonNullable<ReturnType<typeof useLetter>['says']>['two']> & { words: string; acts: Act[] }) {
  useSignedAnswers(acts, false)
  return (
    <Disagreement
      choice={{ from: words.indexOf(was), first: was, other, whole: false, film, range }}
      press={(isOther) => acts[isOther ? 1 : 0]!.does()}
      sent={false}
      disabled={false}
      nudge={0}
    />
  )
}

function Quiet({ acts }: { acts: readonly Act[] }) {
  return acts.map(({ says, does }) => (
    <Button key={says} look="plain" onClick={does}>
      {says}
    </Button>
  ))
}
