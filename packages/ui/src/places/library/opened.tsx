// One thing of the Library, opened.
import { gapsIn, saidToGap } from '@kakite/core/cards/card'
import { asFault } from '@kakite/core/faults'
import { asChange, type Of } from '@kakite/core/kept/kept'
import { ENGLISH, languageName } from '@kakite/core/languages'
import { changeOf, nextOf, type Body, type Change } from '@kakite/core/kept/thing'
import { Pencil, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cannotSay } from '../../data/answering.ts'
import { theLast } from '../../data/last.ts'
import { asDraft, isDraft } from '../../data/making.ts'
import { hasShare } from '../../engine/give-out.ts'
import { writeIt } from '../../engine/writing.ts'
import { AsksGap, saysOpen, WithGaps } from '../../moments/gaps.tsx'
import { howItWent, useCanPutIn, useSendOut } from '../../frame/send-out.tsx'
import { useInFront, useSaysHow } from '../../frame/shape-context.ts'
import { sendsVoice, Voiced } from '../../frame/voiced.tsx'
import { SignIt } from '../../moments/sign-it.tsx'
import { Button } from '../../parts/button.tsx'
import { Copy } from '../../parts/copy.tsx'
import { typeHere } from '../../parts/focus.ts'
import { Envelope, LetterTools } from '../../parts/paper.tsx'
import { dayOf, timeOf } from '@kakite/core/when'
import { useWhere } from '../../parts/which-window.tsx'
import { useWays } from '../../use/me.ts'
import { notYet, useNote } from '../../use/note.ts'
import { useEngine } from '../../use/provider.tsx'
import { useSave } from '../../use/things.ts'
import { Back, type From } from '../back.tsx'
import { isLong } from './library.tsx'
import { whatIsWrong } from './line.tsx'

export function Opened({ thing, from }: { thing: Of<'note'>; from: From }) {
  const { go } = useWhere()
  const note = useNote()
  const save = useSave()
  const engine = useEngine()
  const { tidy } = useWays()
  const [tidying, setTidying] = useState(false)
  const [changing, setChanging] = useState<{ words: string; saw: string[] }>()
  const { id, kind, words, body, madeAt, saw } = thing,
    { went } = body,
    draft = isDraft(thing)
  /** Kept here either way. A note only when it isn't on the server yet. */
  const send = (change: Change) => save(change).catch((error) => note(notYet(error)))
  const remove = () => {
    const gone = changeOf({ id, saw, kind, words: '', body, madeAt, gone: true })
    void send(gone)
    go(`/${from}`)
    note({ words: 'Deleted', undo: () => void send(nextOf(gone, { words, body, gone: false })) })
  }
  const { signed, language, english } = body,
    out = useSendOut(asChange(thing), (next) => void send(next)),
    canPutIn = useCanPutIn(),
    isStill = changing === undefined
  // "Shorter" is about this one now, also when it's from last week.
  useEffect(() => {
    if (draft) theLast.is(id)
  }, [draft, id])
  /** What nobody told Kakite is open in it. In another language it's asked in English, and written there anew. */
  const gaps = draft && isStill ? gapsIn({ words: english ?? words }) : [],
    [gap] = gaps,
    [isVoice, setIsVoice] = useState(false),
    showsVoice = isVoice && draft && isStill && !gap,
    [isFilling, setIsFilling] = useState(false)
  const fill = async (to: string, says: string) => {
    if (!language) return swap(to, body, says)
    setIsFilling(true)
    try {
      const written = await writeIt(engine, to, { tidy: 'little', language })
      swap(written.words, { ...body, english: written.english ?? to }, says)
    } catch (error) {
      note({ words: asFault(error).says })
    }
    setIsFilling(false)
  }
  useSaysHow(draft && isStill && !gap)
  useInFront(
    draft && isStill
      ? {
          seen: JSON.stringify([id, saw]),
          said(what) {
            if (what === 'hold') return undefined
            if (what === 'send' && gap) return saysOpen(gap)
            if (what === 'send' && !sendsVoice(id)) void out.send()
            if (what === 'drop') remove()
            return what === 'back' ? 'Nothing went out. It waits on Home.' : ''
          },
          ...(gap && {
            heard: (said: string) => {
              const to = saidToGap(english ?? words, gap, said)
              if (!to?.words) return to?.says
              void fill(to.words, to.says)
              return ''
            },
          }),
        }
      : undefined,
  )
  /** Other words, and what they came from. One press brings the last ones back. */
  const swap = (to: string, its: Body<'note'>, says: string) => {
    const now = changeOf({ id, saw, kind, words: to, body: its, madeAt, gone: false })
    void send(now)
    note({ words: says, undo: () => void send(nextOf(now, { words, body })) })
  }
  const tidyIt = async () => {
    setTidying(true)
    try {
      const written = await writeIt(engine, words, { tidy: tidy === 'nothing' ? 'little' : tidy, language: ENGLISH })
      if (written.words === words) note({ words: 'There’s nothing to tidy' })
      else swap(written.words, { signed: words }, 'Tidied')
    } catch (error) {
      note({ words: asFault(error).says })
    }
    setTidying(false)
  }
  const keep = () => {
    const now = changing?.words.trim()
    // What was there when they began. If it changed on another device meanwhile, both are kept. The English belonged to the old words, so it isn't what these say.
    if (now && now !== words) {
      const { went: _, english: __, ...rest } = body
      void send(changeOf({ id, saw: changing?.saw ?? saw, kind, words: now, body: rest, madeAt, gone: false }))
    }
    setChanging(undefined)
  }

  return (
    <>
      {from === 'library' && <Back to={from} />}
      <article className={draft ? 'one letter' : 'one'} data-lit={draft && isStill ? '' : undefined}>
        <Envelope
          to={body.to}
          status={
            whatIsWrong(thing) ??
            (went
              ? howItWent(went)
              : draft
                ? `Not sent yet. Written ${dayOf(madeAt).toLowerCase()} at ${timeOf(madeAt)}`
                : `${dayOf(madeAt)} at ${timeOf(madeAt)}`)
          }
        />
        {changing === undefined ? (
          <h1 className="words" data-long={isLong(words) ? '' : undefined} lang={language} dir="auto">
            <WithGaps words={words} gaps={draft ? gapsIn({ words }) : []} />
          </h1>
        ) : (
          <textarea
            className="words"
            data-long={isLong(words) ? '' : undefined}
            aria-label="Change it"
            value={changing.words}
            ref={typeHere}
            onChange={(typed) => setChanging({ ...changing, words: typed.target.value })}
            onKeyDown={(press) => {
              if (press.key === 'Escape') setChanging(undefined)
              if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) keep()
            }}
          />
        )}
        {gap && (
          <AsksGap words={english ?? words} gaps={gaps} busy={isFilling} put={(to, says) => void fill(to, says)} />
        )}
        {showsVoice && !out.asks && (
          <div className="says-so voiced">
            <Voiced
              note={asChange(thing)}
              out={out}
              words={() => {
                setIsVoice(false)
                if (cannotSay(thing)) void out.send()
              }}
            />
          </div>
        )}
        {!showsVoice && out.is === 'press' && (
          <p className="soft asks-you">Press Send, and pick the app. That needs your finger.</p>
        )}
        {out.placement && <p className="soft asks-you">{out.placement}</p>}
        {went?.how === 'given' && isStill && (
          <p className="soft asks-you">Press Send in that app, if you haven’t yet.</p>
        )}
        {out.asks && isStill ? (
          <>
            <p className="soft asks-you">{out.asks.says}</p>
            <div className="gap">
              <Button onClick={out.asks.yes}>Yes</Button>
              <Button look="plain" onClick={out.notYet}>
                Not yet
              </Button>
            </div>
          </>
        ) : (
          !showsVoice && (
            <div className="gap">
              {changing === undefined ? (
                <LetterTools
                  remove={remove}
                  main={
                    <>
                      {canPutIn && draft && !gap && <Button onClick={() => void out.putIn()}>Put it in the box</Button>}
                      {draft && !gap && (
                        <Button look={canPutIn ? 'plain' : 'main'} onClick={() => void out.send()}>
                          <Send size={19} aria-hidden />
                          {hasShare() ? 'Send' : 'Email it'}
                        </Button>
                      )}
                      {!gap && (
                        <Copy className="btn plain" words={words} {...(draft && { did: () => out.went('copied') })} />
                      )}
                      {!went && (
                        <Button look="plain" aria-label="Change it" onClick={() => setChanging({ words, saw })}>
                          <Pencil size={19} aria-hidden />
                        </Button>
                      )}
                    </>
                  }
                >
                  <SignIt words={english ?? words} isOnPage />
                  {draft && !gap && (
                    <Button look="plain" onClick={() => setIsVoice(true)}>
                      As a voice message
                    </Button>
                  )}
                  {went && body.to !== undefined && (
                    <Button look="plain" onClick={() => void send(asDraft(asChange(thing)))}>
                      It still waits
                    </Button>
                  )}
                  {!draft && !went && hasShare() && (
                    <Button look="plain" onClick={() => void out.send()}>
                      Send
                    </Button>
                  )}
                  {!went && !signed && !language && !body.offered && (
                    <Button look="plain" busy={tidying} onClick={() => void tidyIt()}>
                      Tidy it
                    </Button>
                  )}
                </LetterTools>
              ) : (
                <>
                  <Button onClick={keep}>Keep this</Button>
                  <Button look="plain" onClick={() => setChanging(undefined)}>
                    Cancel
                  </Button>
                </>
              )}
            </div>
          )
        )}
        {english !== undefined && changing === undefined && (
          <div className="first-said">
            <h2 className="part">In English, before I wrote it in {languageName(language ?? ENGLISH)}</h2>
            <p>{english}</p>
          </div>
        )}
        {signed && signed !== english && changing === undefined && (
          <div className="first-said">
            <h2 className="part">Your own words</h2>
            <p>{signed}</p>
            {!went && (
              <Button look="plain" onClick={() => swap(signed, {}, 'Back to your own words')}>
                Go back to this
              </Button>
            )}
          </div>
        )}
      </article>
    </>
  )
}
