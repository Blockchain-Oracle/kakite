// What you just signed or typed. It's kept already, and here it becomes what you meant. Your own words are always one press away.
import { asFault, FAULTS } from '@kakite/core/faults'
import { baseOf, ENGLISH, isChecked, languageName } from '@kakite/core/languages'
import { compareReadings, namesChanged } from '@kakite/core/signing/compare'
import { gapsIn } from '@kakite/core/cards'
import { MOST_READ, newThing, nextOf, type Body, type Change } from '@kakite/core/things'
import type { Tone } from '@kakite/core/ways'
import type { Written } from '@kakite/core/writing'
import { useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { use, useEffect, useLayoutEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnswerOnPaper, LetterOnPaper } from './desk.tsx'
import { Envelope, LetterTools } from '../parts/paper.tsx'
import { asWritten, shortly, withoutEnd } from './short-name.ts'
import type { ResultProps } from './written-result.tsx'
import { cannotSay, othersOf } from '../data/answering.ts'
import { theLast } from '../data/last.ts'
import { hasShare } from '../data/give-out.ts'
import { asDeleted, asDraft, bringBack, isDraft, makeAgain, withWords, type How, type Made } from '../data/making.ts'
import { useWays } from '../data/me.ts'
import { askLeft } from '../data/signing.ts'
import { asChange, isKind, thingsNow, useSave } from '../data/things.ts'
import { toldOnce } from '../data/told.ts'
import { Copy } from '../parts/copy.tsx'
import { Choice } from '../parts/settings.tsx'
import { TONES } from '../parts/tones.ts'
import { AsksGap } from './gaps.tsx'
import { useNote } from './note.tsx'
import { howItWent, toWhom, useCanPutIn, useSendOut } from './send-out.tsx'
import { useSaysHow } from './shape-context.ts'
import { Own, SignIt } from './signer.tsx'
import type { Signed } from './signing/signed.ts'
import { Voiced } from './voiced.tsx'
import { wordsIn, YourWords, type Doubt } from './your-words.tsx'

/** With less signing left today than this, it's kept for them to sign with. */
const ENOUGH_TO_LOOK_AGAIN = 600

/* ---------- your words, and everything that can still be different about them ---------- */

/** Read once more already. Their signing time isn't spent twice on one film. */
const lookedAt = new WeakSet<Signed>()

export function LetterEditor({
  visible,
  after,
  note,
  typed,
  gave,
  signed,
  said,
  keep,
  meantSend,
  done,
  made,
  asVoice = false,
  others: showOthers,
}: ResultProps & { made: Made; after: ReactNode }) {
  const outlet = use(AnswerOnPaper),
    display = use(LetterOnPaper)
  const client = useQueryClient()
  const save = useSave()
  const tell = useNote()
  const { languages } = useWays()
  const [now, setNow] = useState(made)
  const reflect = useEffectEvent((current: Change) => visible(current))
  useLayoutEffect(() => {
    reflect(now.note)
  }, [now.note])
  useLayoutEffect(() => {
    if (!outlet || !display) return
    return display(now.note.id)
  }, [display, outlet, now.note.id])
  const remove = () => {
    const previous = now.note,
      gone = asDeleted(previous)
    void save(gone).then(
      () => {
        tell({
          words: 'Deleted',
          undo: () =>
            void save(nextOf(gone, { words: previous.words, body: previous.body, gone: false })).catch((error) =>
              tell({ words: asFault(error).says }),
            ),
        })
      },
      (error) => tell({ words: asFault(error).says }),
    )
    done()
  }
  /** Exactly what was signed or typed. After "shorter", that's what the last one began as. */
  const [first, setFirst] = useState(
    (made.note.body as Body<'note'>).signed ?? (made.note.id === note.id ? note.words : made.note.words),
  )
  const [busy, setBusy] = useState(false)
  const [doubt, setDoubt] = useState<Doubt>()
  /** The second look at the film: going on, or it saw the same. */
  const [second, setSecond] = useState<'looking' | 'same' | 'done'>()

  const put = (next: Change, rest: Omit<Made, 'note'> = {}) => {
    setNow({ ...rest, note: next })
    void save(next).catch((error) => tell({ words: asFault(error).says }))
  }
  const again = async (from: string, began: string, how: How, is?: Written['is']) => {
    setBusy(true)
    const next = await makeAgain({ client, save, note: now.note, from, signed: began, how })
    setNow(next.written ? { ...next, written: { ...next.written, ...(is && { is }) } } : { ...now, ...next })
    setBusy(false)
  }
  /** What they signed was something else. */
  const anew = (to: string) => {
    setFirst(to)
    return again(to, to, typed ? { tidy: 'nothing' } : {})
  }
  const { written, why, was, gone } = now,
    { words } = now.note,
    { language, english, offered } = now.note.body as Body<'note'>
  /** What can be put right: a sign was misread into English, so it's fixed there, also when it went out in Spanish. */
  const mine = english ?? words,
    isAsSigned = !offered && !language && withoutEnd(words) === withoutEnd(first)

  const learn = async (old: string, fixed: string) => {
    const { lost, added } = namesChanged(old, fixed),
      [read] = lost,
      [name] = added
    if (lost.length !== 1 || added.length !== 1 || !read || !name) return
    const same = (await thingsNow(client)).filter(isKind('word')).find((one) => one.words === name)
    const word = same
      ? nextOf(asChange(same), { body: { read: [...new Set([...(same.body.read ?? []), read])].slice(-MOST_READ) } })
      : newThing('word', name, { read: [read] })
    await save(word).catch(() => {})
    tell({
      words: `I’ll spell ${name} like that from now on`,
      undo: () => void save(nextOf(word, same ? { body: same.body } : { gone: true })).catch(() => {}),
    })
  }
  const change = (to: string, whole: boolean) => {
    if (whole) return void anew(to)
    void learn(mine, to)
    if (language) return void again(to, first, { tidy: 'little', language }, written?.is)
    // A word was read wrong. What you first signed is still what you first signed.
    put(
      withWords(now.note, to, first),
      written && { written: { ...written, words: to, look: written.look.filter((part) => to.includes(part)) } },
    )
  }
  const body = now.note.body as Body<'note'>,
    draft = isDraft(now.note),
    out = useSendOut(now.note, (next) => put(next, written && { written }), gave),
    canPutIn = useCanPutIn()
  /** What nobody told Kakite. With that open it doesn't go anywhere. */
  const gaps = draft && !busy ? gapsIn({ words: mine }) : [],
    isOpen = gaps.length > 0,
    fill = (to: string) =>
      language
        ? change(to, false)
        : put(withWords(now.note, to, first), { ...(written && { written: { ...written, words: to } }), was: now.note })
  const [isVoice, setIsVoice] = useState(asVoice),
    showsVoice = isVoice && draft && !isOpen && !busy,
    before = showOthers && draft && othersOf(now.note)
  useSaysHow(draft && !isOpen && !showsVoice)
  const lookAgain = async (film: Signed) => {
    setSecond('looking')
    try {
      const other = await film.lookAgain(),
        isSame = !other || wordsIn(other).join(' ') === wordsIn(first).join(' ')
      if (!isSame) setDoubt({ words: compareReadings(first, other).onlyInFirst, other })
      setSecond(isSame ? 'same' : 'done')
    } catch (error) {
      setSecond(undefined)
      tell({ words: asFault(error).says })
    }
  }
  const settle = (isOther: boolean) => {
    const other = doubt?.other
    setDoubt(undefined)
    if (isOther && other) void anew(other)
  }

  // A misread name or time in a letter hurts most, and a "not" that was lost leaves no trace in it. So it's read once more by itself, while they look at it.
  const begin = useEffectEvent(() => {
    if (!signed || !draft || lookedAt.has(signed)) return
    lookedAt.add(signed)
    void askLeft(client).then(
      ({ left }) => {
        if (left > ENOUGH_TO_LOOK_AGAIN) void lookAgain(signed)
      },
      () => {},
    )
  })
  useEffect(() => begin(), [])

  /** It wasn't about the last one. That goes back to how it was, and what they signed is a note of its own. */
  const keepSigned = () => {
    if (!gone) return
    if (was) void save(nextOf(now.note, { words: was.words, body: was.body })).catch(() => {})
    const mineAgain = bringBack(gone, note.words)
    theLast.is(mineAgain.id)
    setFirst(note.words)
    put(mineAgain)
  }
  /** What Kakite made, when they've gone back to their own words. */
  const madeIt =
    written && isAsSigned && written.words !== first && written.is !== 'last' && written.is !== 'back'
      ? written
      : undefined
  const others = [...new Set([...languages, ...(language ? [ENGLISH] : [])])].filter(
    (one) => baseOf(one) !== baseOf(language ?? ENGLISH),
  )
  const into = (to: string) => {
    if (to !== ENGLISH || english === undefined)
      return void again(
        mine,
        first,
        { tidy: 'little', language: to, ...(written?.tone && { tone: written.tone }) },
        written?.is,
      )
    put(withWords(now.note, english, first), written && { written: { ...written, words: english } })
  }
  /** A letter is written anew from what they asked for. Something they changed starts from how it is now. */
  const sound = (tone: Tone) =>
    void again(written?.is === 'write' ? first : mine, first, { tone, ...(language && { language }) }, written?.is)
  const canSound =
    !busy && !isAsSigned && !isOpen && !offered && (written?.is === 'write' || written?.is === 'change') && written.tone
  const status = headline(busy, written, isAsSigned, body, gone !== undefined)
  const result = (
    <article className="current-letter" data-paper={Boolean(outlet)}>
      {draft && (
        <Envelope to={body.to} status={busy ? 'Writing it' : language ? languageName(language) : 'Not sent yet'} />
      )}
      <YourWords
        small={draft ? undefined : status}
        done={done}
        words={mine}
        over={language ? { words, language } : undefined}
        still={busy}
        look={isAsSigned ? [] : (written?.look ?? [])}
        doubt={busy ? undefined : doubt}
        change={change}
        lookAgain={signed && !second ? () => void lookAgain(signed) : undefined}
        settle={settle}
      >
        {why && !busy && (
          <p className="fine">
            <Own>{FAULTS[why].says}</Own>
          </p>
        )}
        {second === 'looking' && (
          <p className="fine">
            {draft ? 'I’m reading your signs once more, to be sure.' : 'I’m looking again.'} About half a minute.
          </p>
        )}
        {second === 'same' && !busy && <p className="fine">I looked again, and it says the same.</p>}
        {written?.is === 'back' && !busy && <p className="fine">There’s nothing before this one.</p>}
        {language && !busy && <Unchecked key={language} language={language} />}
        {written && written.left.length > 0 && !isAsSigned && (
          <p className="fine">I left out: {written.left.map(asWritten).join(', ')}.</p>
        )}
        {canSound && <Choice className="choice" name="How it sounds" of={TONES} now={canSound} change={sound} />}
        {!busy && out.asks && (
          <>
            <p className="fine">{out.asks.says}</p>
            <div className="gap">
              <button type="button" className="dark white" onClick={out.asks.yes}>
                Yes
              </button>
              <button type="button" className="dark" onClick={out.notYet}>
                Not yet
              </button>
            </div>
          </>
        )}
        {isOpen && <AsksGap inShape words={mine} gaps={gaps} put={fill} />}
        {showsVoice && !out.asks && (
          <Voiced
            note={now.note}
            out={out}
            words={() => {
              setIsVoice(false)
              if (cannotSay(now.note)) void out.send()
            }}
          />
        )}
        {!busy && !showsVoice && out.is === 'press' && (
          <p className="fine">Press Send, and pick the app. That needs your finger.</p>
        )}
        {!busy && out.placement && <p className="fine">{out.placement}</p>}
        {!busy && body.went && (
          <p className="fine">
            {howItWent(body.went)}.{body.went.how === 'given' && ' Press Send in that app.'}
          </p>
        )}
        {!busy && !out.asks && !showsVoice && (
          <LetterTools
            remove={remove}
            main={
              <>
                {meantSend && now.note.id === note.id && isAsSigned && (
                  <button type="button" className="dark white" onClick={meantSend}>
                    I meant “send”
                  </button>
                )}
                {canPutIn && !body.went && !isOpen && (
                  <button type="button" className={draft ? 'dark white' : 'dark'} onClick={() => void out.putIn()}>
                    Put it in the box
                  </button>
                )}
                {draft && !isOpen && (
                  <button
                    type="button"
                    className={canPutIn && out.is !== 'press' ? 'dark' : 'dark white'}
                    data-lit={out.is === 'press' ? '' : undefined}
                    onClick={() => void out.send()}
                  >
                    <Send size={16} aria-hidden />
                    {hasShare() ? 'Send' : 'Email it'}
                  </button>
                )}
                {!isOpen && (
                  <Copy
                    className={draft || body.went || meantSend ? 'dark' : 'dark white'}
                    words={words}
                    {...(draft && { did: () => out.went('copied') })}
                  />
                )}
              </>
            }
          >
            {body.went && body.to !== undefined && (
              <button type="button" className="dark" onClick={() => put(asDraft(now.note), written && { written })}>
                It still waits
              </button>
            )}
            <SignIt
              words={mine}
              mine={{ id: `${now.note.id} ${words}`, to: draft ? body.to : undefined, sends: draft && !isOpen }}
            />
            {draft && !isOpen && (
              <button type="button" className="dark" onClick={() => setIsVoice(true)}>
                As a voice message
              </button>
            )}
            {before && (
              <button type="button" className="dark" onClick={() => showOthers(now.note, before)}>
                The other answers
              </button>
            )}
            {!draft && !body.went && !meantSend && hasShare() && (
              <button type="button" className="dark" onClick={() => void out.send()}>
                Send
              </button>
            )}
            {others.map((one) => (
              <button key={one} type="button" className="dark" onClick={() => into(one)}>
                In {languageName(one)}
              </button>
            ))}
            {!isAsSigned && !offered && !language && !was && (
              <button
                type="button"
                className="dark"
                onClick={() => put(bringBack(now.note, first), written && { written })}
              >
                My own words
              </button>
            )}
            {was && !isAsSigned && (
              <button
                type="button"
                className="dark"
                onClick={() => put(nextOf(now.note, { words: was.words, body: was.body }))}
              >
                The one before
              </button>
            )}
            {gone && (
              <button type="button" className="dark" onClick={keepSigned}>
                Keep “{shortly(note.words)}”
              </button>
            )}
            {said && (
              <button
                type="button"
                className="dark"
                onClick={() => void keep(said.words, { signed: said.signed, wants: 'words' })}
              >
                Keep “{shortly(said.words)}”
              </button>
            )}
            {madeIt && (
              <button
                type="button"
                className="dark"
                onClick={() => put(withWords(now.note, madeIt.words, first, madeIt), { written: madeIt })}
              >
                Yours
              </button>
            )}
            {why && FAULTS[why].again && (
              <button type="button" className="dark" onClick={() => void anew(first)}>
                Try again
              </button>
            )}
          </LetterTools>
        )}
      </YourWords>
      {after}
    </article>
  )
  return outlet ? createPortal(result, outlet) : result
}

/** Said once for each language, on each device. */
function Unchecked({ language }: { language: string }) {
  const [says] = useState(() => !isChecked(language) && toldOnce(`unchecked:${baseOf(language)}`))
  return (
    says && (
      <p className="fine">
        Nobody who reads {languageName(language)} has checked mine yet. The English is what you meant.
      </p>
    )
  )
}

/* ---------- they asked for something to be done ---------- */

function headline(
  busy: boolean,
  written: Written | undefined,
  isAsSigned: boolean,
  body: Body<'note'>,
  isBefore: boolean,
) {
  if (busy) return 'Writing it'
  const { language } = body,
    to = toWhom(body)
  if (to) return `${to}${language ? `, in ${languageName(language)}` : ''}${body.went ? '' : '. Not sent yet'}`
  const inIt = language ? ` in ${languageName(language)}` : ''
  if (written?.is === 'last' || (written?.is === 'back' && isBefore)) return 'Your last one'
  if (written && !isAsSigned && written.name) return written.name
  if (written?.is === 'write' && !isAsSigned) return `I wrote this for you${inIt}`
  if (written?.is === 'change') return `Changed${inIt}`
  return `Kept${inIt}`
}
