// A call in another app, with Kakite beside it. What they say there is signed, and what you sign is said there.
// It begins and ends with the call. Its words are only kept when they say so, and nothing of Kakite's own talk with you gets in.
import { present } from '@kakite/ui/offer-history'
import type { CallWays } from '@kakite/core/device'
import { macEar, micOf, type MacHears } from '@kakite/core/hearing/mac'
import { ENGLISH } from '@kakite/core/languages'
import type { OpenSigner } from '@kakite/core/signing/signer'
import type { Line, Talk, TalkNow, Yours } from '@kakite/core/talk/talk'
import { newVoiceInto, type Plays } from '@kakite/core/talk/voice'
import { newKeeper, type Keeper } from '@kakite/ui/kept-talks'
import { useWays, waysNow, whenLeft } from '@kakite/ui/me'
import { chosenVoice, makeTalk, withNames } from '@kakite/ui/talks'
import { namesNow } from '@kakite/ui/things'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import type { Call, Tells, Top } from '../../contract.ts'
import { mac } from '../bridge.ts'

/** After they switched to Kakite's microphone, the call needs a moment to take it. */
const TAKES_IT_MS = 4_000
/** Headphones change that fast. After longer than this it can be another call in the same app, and what's said in one isn't for the other. */
const SAME_WITHIN_MS = 4_000
/** "Dr Ngozi Okafor-Bello". More than that is a sentence. */
const MOST_IN_A_NAME = 4

const EARS: MacHears = {
  open: (language) => void mac.ask('hearCall', language),
  close: () => void mac.ask('stopHearing'),
  hear: (news) => mac.hear('heard', news),
}

export type CallNow = {
  call: Call
  ways: CallWays
  /** Nobody is signing this one yet, or not any more. */
  talk?: Talk | undefined
  /** They hear a voice when you sign. */
  speaks: boolean
  /** One question at a time. `password`: Kakite's microphone isn't in this Mac yet. `stopped`: they sent the signer away. `same`: the call was gone for a moment, and it may be another one now. */
  asks?: 'signs' | 'speaks' | 'password' | 'stopped' | 'same' | undefined
  /** The Mac wants a password, or its sound comes back. */
  isPuttingIn?: boolean
  hasFailed?: boolean
  /** Then it asks once more, so no call is without sound in the middle. */
  putsInLater?: boolean
  isOver?: boolean
  /** Kakite's microphone is there, and the call goes on using another one. So it has to be picked in that app. */
  picksAnother?: boolean
  /** The Mac asks them right now if Kakite may hear. */
  isAsked?: boolean
  /** This app lets go of the microphone when they mute themselves. They've said so once. */
  isMuting?: boolean
  /** Another app hears what's said here too, and they know that. */
  alsoIsFine?: string
}
/** Said now, it comes out in this call, and nowhere they don't know of. */
const canTalk = (it: CallNow | undefined): boolean =>
  Boolean(
    it?.talk && it.speaks && it.call.hearsUs && it.asks !== 'same' && (!it.call.also || it.call.also === it.alsoIsFine),
  )
/** It should be Kakite's microphone by now, and it's another one. */
const isMissing = (it: CallNow | undefined): boolean =>
  Boolean(it?.talk && it.speaks && !it.call.hearsUs && !it.call.gone)

const never = () => () => {},
  NOTHING = () => undefined
/** The signer waits as long as this is so, also for what's added to it meanwhile. */
export function useWaits(signer: OpenSigner | undefined, is: boolean) {
  useEffect(() => {
    if (!is || !signer) return
    const waits = () => {
        const { phase } = signer.now
        if (phase === 'coming' || phase === 'signing') signer.wait()
      },
      stop = signer.listen(waits)
    waits()
    return () => {
      stop()
      if (signer.now.phase === 'waiting') signer.goOn()
    }
  }, [is, signer])
}
export const useTalkNow = (talk: Talk | undefined): TalkNow | undefined =>
  useSyncExternalStore(talk?.listen ?? never, talk ? () => talk.now : NOTHING, NOTHING)

export function useCall({
  setTop,
  isSigned,
}: {
  setTop: (top: Top) => void
  /** Kakite signs something of its own to them. The call's signer waits meanwhile. */ isSigned: boolean
}) {
  const client = useQueryClient(),
    [now, setNow] = useState<CallNow>(),
    latest = useRef(now),
    told = useRef<string[]>([]),
    /** The talk they've been asked in if Kakite may speak. */ asked = useRef<Talk>(undefined),
    { voice } = useWays()
  /** Every change goes through here. So the moment nobody can hear it, or somebody else can, it stops in the middle of the word. */
  const put = (next: CallNow | undefined) => {
    const was = latest.current
    latest.current = next
    setNow(next)
    if (canTalk(next) !== canTalk(was)) {
      if (canTalk(next)) next?.talk?.wake()
      else next?.talk?.cut()
    }
    if (isMissing(next) !== isMissing(was)) looksAgain()
  }
  const change = (to: Partial<CallNow>) => {
    if (latest.current) put({ ...latest.current, ...to })
  }
  const talkNow = useTalkNow(now?.talk)

  /* ---------- your voice in the call ---------- */

  const looksLater = useRef<ReturnType<typeof setTimeout>>(undefined)
  const looksAgain = () => {
    clearTimeout(looksLater.current)
    if (isMissing(latest.current))
      looksLater.current = setTimeout(() => change({ picksAnother: isMissing(latest.current) }), TAKES_IT_MS)
    else if (latest.current?.picksAnother) change({ picksAnother: false })
  }
  /** They hear Kakite from now on, if this Mac has its microphone. Otherwise that's asked first. */
  const speak = async () => {
    change({ speaks: true, asks: undefined, picksAnother: false })
    if ((await mac.ask('microphone')).is !== 'in') return change({ asks: 'password' })
    await mac.ask('useMicrophone', true)
    looksAgain()
  }
  const putIn = async () => {
    change({ isPuttingIn: true, hasFailed: false })
    const is = await mac.ask('putMicrophoneIn').catch(() => 'wrong' as const)
    change({ isPuttingIn: false, hasFailed: is === 'wrong' })
    if (is !== 'done') return
    if (latest.current?.isOver) return put(undefined)
    if (latest.current?.talk) await speak()
  }
  /** What they typed to them is still there, to be copied into the chat. */
  const later = () => {
    change({ speaks: false, asks: undefined, putsInLater: true })
    latest.current?.talk?.hush(true)
  }
  const quiet = (isLeft = false) => {
    change({ speaks: false, picksAnother: false, asks: undefined })
    latest.current?.talk?.hush(isLeft)
    void mac.ask('useMicrophone', false)
  }

  /* ---------- from its beginning to its end ---------- */

  /** They know who's talking. It isn't said again after a pause, only in the next call. */
  const isGreeted = useRef(false),
    /** What was said in this call so far, also while nobody signs it. */ said = useRef<{
      keeper: Keeper
      lines: readonly Line[]
      numbered: number
    }>(undefined),
    gone = useRef<{ at: number; plays: boolean }>(undefined)
  const begin = () => {
    const it = latest.current
    if (!it || it.talk) return
    const plays: Plays = {
      say: (what) => void mac.ask('say', what),
      stop: () => void mac.ask('stopSaying'),
      can: (language) => mac.ask('canSay', language),
      hear: (news) => mac.hear('voiced', news),
      isHeard: () => canTalk(latest.current),
    }
    const { lines, numbered } = said.current ?? {}
    const talk = makeTalk(client, {
      ...(lines && { lines, numbered }),
      language: waysNow(client).languages[0] ?? ENGLISH,
      ear: macEar(EARS, () => [...told.current, ...namesNow(client)]),
      call: {
        opens: micOf(EARS.hear),
        voice: newVoiceInto({ sound: chosenVoice(client), plays }),
        isGreeted: isGreeted.current,
      },
    })
    const before = said.current?.keeper.leaves()
    said.current = {
      keeper: newKeeper(client, talk, { where: 'call', app: it.call.name, before }),
      lines: [],
      numbered: numbered ?? 0,
    }
    change({ talk, asks: undefined })
    talk.open()
    if (it.ways.speaks === 'always') void speak()
  }
  const stop = (asks?: CallNow['asks']) => {
    const talk = latest.current?.talk
    isGreeted.current ||= Boolean(talk?.now.lines.some((one) => one.by === 'you' && one.isHello && one.is === 'said'))
    talk?.end()
    if (talk && said.current)
      said.current = {
        ...said.current,
        lines: withNames(talk.now),
        numbered: Math.max(said.current.numbered, ...talk.now.people.map(({ n }) => n)),
      }
    asked.current = undefined
    void mac.ask('useMicrophone', false)
    change({ talk: undefined, speaks: false, picksAnother: false, isAsked: false, asks })
  }
  const forget = () => {
    said.current = undefined
    told.current = []
    isGreeted.current = false
    gone.current = undefined
  }
  /** The call is over, or they're done with it. What was said is kept, thrown away or asked about, the way they want it. */
  const ends = () => {
    stop()
    said.current?.keeper.ends()
    forget()
  }
  const over = () => {
    const it = latest.current
    ends()
    if (it?.putsInLater || it?.isPuttingIn) change({ isOver: true, asks: 'password' })
    else put(undefined)
  }

  const starts = (call: Call, ways: CallWays) => {
    // If their hands are up or something else hangs there, it waits for its turn.
    const offer = ways.signs !== false && present([{ kind: 'call' }])
    put({ call, ways, speaks: false, ...(offer && { asks: 'signs' }) })
  }
  /** Back after a moment without a microphone: `same` when that has to be asked. While nobody speaks for them there's nothing to get wrong. */
  const backAs = (it: CallNow, call: Call): Pick<CallNow, 'asks'> => {
    const was = gone.current
    gone.current = call.gone && { at: was?.at ?? performance.now(), plays: call.gone.plays && was?.plays !== false }
    if (call.gone || !was || !it.speaks || performance.now() - was.at < SAME_WITHIN_MS || (it.isMuting && was.plays))
      return {}
    return { asks: 'same' }
  }
  const heard = useEffectEvent(({ call, ways, top }: Tells['call']) => {
    const it = latest.current
    if (!call) return over()
    // The same one, or they've gone on in another window while we're at it.
    if (it && !it.isOver && (it.talk || it.call.id === call.id)) return put({ ...it, call, ways, ...backAs(it, call) })
    if (top) setTop(top)
    starts(call, ways)
  })
  const isAsked = useEffectEvent((is: boolean) => {
    if (latest.current && latest.current.isAsked !== is) change({ isAsked: is })
  })
  /** From the menu, after they had said no. */
  const signCall = useEffectEvent(() => {
    if (latest.current && !latest.current.isOver) begin()
  })
  useEffect(() => {
    const stops = [
      mac.hear('call', (what) => heard(what)),
      mac.hear('signCall', () => signCall()),
      mac.hear('heard', (news) => {
        if ('ear' in news) isAsked(news.ear.is === 'asking')
      }),
    ]
    return () => {
      for (const its of stops) its()
    }
  }, [])
  // Whoever sits here next isn't in this call.
  const leaves = useEffectEvent(() => {
    stop()
    said.current?.keeper.leftAlone()
    forget()
    put(undefined)
  })
  useEffect(() => whenLeft(() => leaves()), [])

  const set = async (to: Partial<CallWays>) => {
    const ways = await mac.ask('setCallWays', to)
    change({ ways })
  }

  // "Shall I speak for you in here too?" comes after they've seen the first thing signed, and not before anything has happened.
  const hasHeard = Boolean(talkNow?.lines.some((one) => one.by === 'them' && !one.isDraft)),
    isAsking = Boolean(
      now?.talk && !now.speaks && !now.asks && !now.putsInLater && now.ways.speaks === undefined && hasHeard,
    )
  const askSpeaks = useEffectEvent(() => {
    if (asked.current === now?.talk) return
    asked.current = now?.talk
    change({ asks: 'speaks' })
  })
  useEffect(() => {
    if (isAsking) askSpeaks()
  }, [isAsking])
  const chosen = useRef(voice),
    otherVoice = useEffectEvent((to: typeof voice) => {
      if (to === chosen.current) return
      chosen.current = to
      latest.current?.talk?.otherVoice()
    })
  useEffect(() => otherVoice(voice), [voice])
  // Only one of them signs at a time.
  useWaits(talkNow?.signer, isSigned)

  const isShown = Boolean(now && (now.talk || now.asks || now.isPuttingIn))
  return {
    now,
    talkNow,
    /** There's something of it at the top of the screen. */ isShown,
    begin,
    stop,
    speak,
    quiet,
    putIn,
    later,
    set,
    /** They didn't answer, or said not now. */
    close: () => {
      if (latest.current?.isOver) put(undefined)
      else change({ asks: undefined })
    },
    /** What waited so long: said after all, or never. */
    late: (id: string, isWanted: boolean) => latest.current?.talk?.late(id, isWanted),
    /** It was the same call all along, or it's another one, and that one begins from nothing. */
    same: () => change({ asks: undefined, isMuting: true }),
    another: () => {
      const it = latest.current
      if (!it) return
      ends()
      starts(it.call, it.ways)
    },
    /** The other app may hear it too. */
    alsoIsFine: () => {
      const also = latest.current?.call.also
      if (also) change({ alsoIsFine: also })
    },
    /** "Yes, and from now on." */
    signs: () => {
      void set({ signs: true })
      begin()
    },
    /** Never again in this app. */
    away: () => {
      const it = latest.current
      if (!it) return
      ends()
      put(undefined)
      void set({
        away: [...it.ways.away.filter(({ id }) => id !== it.call.key), { id: it.call.key, name: it.call.name }],
      })
    },
    /** "Maya and Dr Okafor, about the Lagos site." With only one name in it, that's who is talking. */
    tellNames(words: string) {
      told.current = [...told.current, words]
      latest.current?.talk?.isWith(whoIn(words))
    },
  }
}

/** What waited so long that it isn't just said. */
export const lateIn = (now: TalkNow | undefined) =>
  now?.lines.find((one): one is Yours => one.by === 'you' && one.is === 'late')

/** The only name before "about", if there's only one. */
export function whoIn(words: string) {
  const [who = ''] = words.replace(/^it[’']?s with /i, '').split(/,?\s+(?:about|from|for)\b/i),
    all = who
      .split(/,|\band\b|&/i)
      .map((one) => one.trim())
      .filter(Boolean)
  return all.length === 1 && all[0]!.split(' ').length <= MOST_IN_A_NAME ? all[0] : undefined
}
