// What the screen shows, worked out from the engine. Components take these plain facts,
// so any state can be put on screen without having to make it happen.
import type { Doing } from '@app/core/agent/contract'
import { type SampleId, askedOf, isSample } from '@app/core/constants/samples'
import type { Found, Plan } from '@app/core/doing/contract'
import type { Line as KnownLine } from '@app/core/memory/contract'
import type { AppShown } from '@app/core/mind/contract'
import { sideBySide } from '@app/core/mind/facts'
import type { Way } from '@app/core/mine/contract'
import { factsLost, type Written } from '@app/core/mine/languages'
import { type Correction, correctionIn, secondTime } from '@app/core/mine/words'
import type { Failure, Segment } from '@app/core/signing/contract'
import { type Piece, markText } from '@app/core/signing/marks'
import { type SentenceSnapshot, piecesOf, textOf, translationOf, untouchedOf } from '@app/core/signing/sentence'
import type { Read, Trouble, TurnSnapshot } from '@app/core/signing/turn'
import type { Help } from '@app/core/signing/watch'
import type { Looked } from '@app/core/waiting/apps'

/** What's on the left: your camera, or a clip to look at again. */
export type Shot = { stream?: MediaStream; clip?: Blob | string; mirrored: boolean }

export type Phase = 'rest' | 'asking' | 'opening' | 'signing' | 'reading' | 'recording' | 'failed' | 'cancelled'

/** Who's signing: you now, the avatar, or whoever is in the video you picked. */
export type By = Read['source']['kind']

export type StageView = {
  phase: Phase
  by: By
  /** Which example she's signing. */
  sample?: SampleId
  shot?: Shot
  help?: Help
  handsSeen?: boolean
  why?: Failure
  trouble?: Trouble
  canRetry: boolean
}

export const AT_REST: StageView = { phase: 'rest', by: 'camera', canRetry: false }

const phaseOf = (turn: TurnSnapshot): Phase => {
  if (turn.matches({ working: 'camera' })) return turn.context.isAsked ? 'asking' : 'opening'
  if (turn.matches({ working: 'line' })) return 'opening'
  if (turn.matches({ working: 'signing' })) return 'signing'
  if (turn.matches({ working: { late: 'openly' } })) return 'recording'
  if (turn.matches('working') || turn.matches('settling')) return 'reading'
  if (turn.matches('recording')) return 'recording'
  if (turn.matches('failed')) return 'failed'
  if (turn.matches('cancelled')) return 'cancelled'
  return 'rest'
}

const sampleOf = (source: Read['source']) => (source.kind === 'sample' && isSample(source.id) ? source.id : undefined)

export function stageView(turn: TurnSnapshot): StageView {
  const { stream, film, mirrored, source, help, handsSeen, fallback, trouble } = turn.context
  const phase = phaseOf(turn)
  // Once the camera is off its stream is only black, so from then on it's the clip or nothing.
  const live = turn.matches('working') && !film ? stream : undefined
  const isShown = phase !== 'rest' && source.kind !== 'sample' && (live || film)
  return {
    phase,
    by: source.kind,
    sample: sampleOf(source),
    shot: isShown ? { stream: live, clip: film?.clip, mirrored } : undefined,
    help,
    handsSeen,
    why: fallback,
    trouble,
    canRetry: film !== undefined || trouble === 'film-lost',
  }
}

/** What they asked to have done, and how far that is. */
export type TaskView = {
  /** Unset while it's being worked out. */
  plan?: Exclude<Plan, { kind: 'none' }>
  /** What else they asked for in the same breath. */
  more?: Plan[]
  answer?: Found
  answering?: 'waiting' | 'failed'
  /** It's a question about what's in front of them, so that's where the answer comes from. */
  isAboutFront?: boolean
  /** Or it's in what they kept, in these lines. */
  toldBy?: readonly KnownLine[]
  /** It's about something from before, and nothing they kept says so. */
  isUnknown?: boolean
  /** And it would be in an app of theirs that's off, or that didn't answer. */
  missing?: Looked['missing'][number]
  /** The connected apps it was found in. */
  looked?: readonly AppShown[]
  /** All of their words are on their way to somebody, so they stand on the card and nowhere else. */
  isSending?: boolean
  /** Done or changed by hand, so a second reading is only offered. */
  isUsed: boolean
  isDone: boolean
}

export type SentenceView = {
  by: By
  sample?: SampleId
  /** The English. */
  text: string
  /** What goes where they're writing: the English, or the language they chose. */
  out: string
  pieces: Piece[]
  /** One of ours, or the id of one of their ways to write. */
  shown: string
  ways: readonly Way[]
  /** Where it's written in another language: what it says there, and what can't be found in it. */
  written?: { to: Written; step: 'waiting' | 'failed' | 'done'; text?: string; lost: string[] }
  /** It opened a short cut of theirs, or names one inside a sentence. */
  shortcut?: { sign: string; isOpen: boolean }
  /** They changed a name by hand. Worth keeping? */
  correction?: Correction
  /** The pieces it was read in, for telling the reader's makers what was wrong. */
  segments: readonly Segment[]
  isEdited: boolean
  /** The English is being worked on, or that went wrong and what was read stays. */
  tidying?: 'waiting' | 'polishing' | 'failed'
  checking: 'waiting' | 'agrees' | 'differs' | 'settled' | 'failed'
  /** Both readings, with what differs marked. Only while they disagree. */
  readings?: { first: Piece[]; second: Piece[]; secondText: string }
  /** Something to do, instead of words to use. */
  task?: TaskView
  /** One thing it has to know first. */
  asks?: { question: string; choices: string[]; looked?: readonly AppShown[] }
  /** It takes this app, and they haven't connected it yet. */
  connects?: AppShown
  /** What it's doing right now, once that's more than thinking. */
  doing?: Doing
  /** Days, numbers and names in it that they didn't sign, but that stand in front of them. */
  borrowed: readonly string[]
  /** The same for what came out of the memory: the lines it's from. */
  recalled: readonly KnownLine[]
  /** It was asked for, but it isn't something we do, or we couldn't work it out. */
  notDone?: 'cannot' | 'failed' | 'unfinished'
  /** What the avatar was asked to sign, so anyone can compare. */
  asked?: string
}

const writtenOf = (sentence: SentenceSnapshot): SentenceView['written'] => {
  const { to } = sentence.context
  if (to === 'en') return undefined
  const text = translationOf(sentence)
  if (text !== undefined) return { to, step: 'done', text, lost: factsLost(textOf(sentence), text, to) }
  if (sentence.matches({ translating: 'idle' })) return undefined
  return { to, step: sentence.matches({ translating: 'failed' }) ? 'failed' : 'waiting', lost: [] }
}

export function sentenceView(sentence: SentenceSnapshot): SentenceView {
  const { read, raw, second, comparison, shown, edited, couldNotPolish, mine, shortcut, reading } = sentence.context
  const { plan, more, answer, wantsDone, isWords, isUsed, sends, asks, borrowed, recalled, toldBy, looked, isUnknown, missing, connects, isUnfinished, doing, front, versions } = sentence.context
  const { thinking, polishing, checking, finding } = sentence.value
  const isNothing = plan?.kind === 'none'
  const hasCome = plan !== undefined || asks !== undefined || Object.keys(versions).length > 0
  const sample = sampleOf(read.source)
  const written = writtenOf(sentence)
  const isAsWritten = edited === undefined && shown !== 'raw' && (plan === undefined || isNothing || isWords)
  const isOpen = shortcut !== undefined && shortcut.phrase === undefined
  return {
    by: read.source.kind,
    sample,
    text: textOf(sentence),
    out: written?.text ?? textOf(sentence),
    pieces: piecesOf(sentence),
    shown,
    ways: mine.ways,
    written,
    shortcut: shortcut && (!isOpen || edited !== undefined) ? { sign: shortcut.shortcut.sign, isOpen } : undefined,
    correction: edited === undefined || isOpen ? undefined : (correctionIn(untouchedOf(sentence), edited) ?? secondTime(untouchedOf(sentence), edited, mine.fixed).isAgain),
    segments: reading.segments.filter(({ text }) => text.trim()),
    isEdited: edited !== undefined,
    tidying: polishing === 'waiting' ? 'polishing' : couldNotPolish || (thinking === 'failed' && !hasCome) ? 'failed' : thinking === 'waiting' && !hasCome ? 'waiting' : undefined,
    checking: checking === 'comparing' ? 'waiting' : checking,
    readings:
      checking === 'differs' && second
        ? {
            first: markText(raw, comparison?.onlyInFirst ?? []),
            second: markText(second.text, comparison?.onlyInSecond ?? []),
            secondText: second.text,
          }
        : undefined,
    task:
      !isWords && ((wantsDone && thinking === 'waiting') || (plan && plan.kind !== 'none'))
        ? { plan: isNothing ? undefined : plan, more, answer, answering: finding === 'idle' ? undefined : finding, isAboutFront: front !== undefined && toldBy.length === 0 && looked.length === 0, toldBy, looked, isUnknown, missing: missing?.[0], isSending: sends !== undefined, isUsed, isDone: sentence.context.did !== undefined }
        : undefined,
    notDone: isWords || connects ? undefined : isUnfinished ? 'unfinished' : wantsDone && thinking === 'failed' ? 'failed' : isNothing && (plan.why === 'cannot' || wantsDone) ? 'cannot' : undefined,
    asks,
    connects,
    doing,
    // A card for something to do has its own words. This is about the ones that go to somebody.
    borrowed: isAsWritten ? sideBySide(textOf(sentence), borrowed) : [],
    recalled: isAsWritten ? [...new Map(recalled.map(({ from }) => [from.id, from])).values()] : [],
    asked: sample && askedOf(sample),
  }
}

/** One question or one app stands between their words and what comes of them, so there's nothing to use yet. */
export const isHeldUp = ({ asks, connects }: Pick<SentenceView, 'asks' | 'connects'>) => asks !== undefined || connects !== undefined
