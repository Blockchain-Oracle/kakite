// What another app plays: a video, a lesson, a voice message. As soon as somebody talks in it, it's signed beside it, and nobody has to press anything.
// Nothing of it is kept. A song brings nothing up, and nothing of it is written down.
import type { PlayWays } from '@kakite/core/device'
import { macEar, micOf, restingEar, soundOf } from '@kakite/core/hearing/mac'
import { PLAYS } from '@kakite/core/hearing/numbers'
import { openPlays, type Plays } from '@kakite/core/hearing/plays'
import type { Named } from '@kakite/core/hearing/sounds'
import { ENGLISH } from '@kakite/core/languages'
import type { Talk } from '@kakite/core/talk/talk'
import { NO_VOICE } from '@kakite/core/talk/voice'
import { isEarInUse } from '@kakite/ui/home-sounds'
import { audienceNow, whenAudienceChanges } from '@kakite/ui/audience'
import { waysNow, whenLeft } from '@kakite/ui/me'
import { makeTalk } from '@kakite/ui/talks'
import { namesNow } from '@kakite/ui/things'
import { present } from '@kakite/ui/offer-history'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Playing, PlayingApp } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { useTalkNow, useWaits } from './use-call.ts'

/** The model that tells talk from a song couldn't be opened. */
const AGAIN_AFTER_MS = 30_000
const LOOKS_EVERY_MS = 500,
  ASKS_FOR_THE_EAR_EVERY_MS = 2_000
/** The model stays open for the next one. A voice message is over before it could be opened. */
const STAYS_OPEN_MS = 5 * 60_000
/** They pressed "Sign what Safari plays". By then something would have been heard. */
const SAYS_SO_AFTER_MS = 5_000

const set = (to: Partial<PlayWays>) => void mac.ask('setPlayWays', to)

export type PlayNow = {
  app: PlayingApp
  requested: boolean
  talk: Talk
  ear: ReturnType<typeof restingEar>
  /** Somebody talks in it at this moment. */
  isOn: boolean
  /** Nobody signs it: they'd rather read, or it went on for very long. */
  isRead: boolean
}
export type AsksPlay =
  | { is: 'first'; app: PlayingApp }
  | {
      is:
        | 'never'
        | /** They asked for this one, and there's no sound. */ 'silent'
        | /** There is, and nobody talks. */ 'nobody'
      app: PlayingApp
    }
  | { is: 'which'; apps: [PlayingApp, PlayingApp] }
  | { is: 'goOn' | 'notAllowed' }

export function usePlays({
  isFree,
  isInCall,
  isSigned,
  isSigning,
}: {
  /** Nothing else is at the top of the screen, so something may come up by itself. */
  isFree: boolean
  isInCall: boolean
  /** Kakite signs something of its own to them. */
  isSigned: boolean
  /** Their hands are up, so nobody looks at the signer. */
  isSigning: boolean
}) {
  const client = useQueryClient(),
    [now, setNow] = useState<PlayNow>(),
    latest = useRef(now),
    [playing, setPlaying] = useState<Playing>(),
    plays = useRef<Playing>(undefined),
    [asks, setAsks] = useState<AsksPlay>(),
    [named, setNamed] = useState<{ app: PlayingApp; what: Named }>()
  const heard = useRef<Plays>(undefined),
    /** "Not this one", and when somebody last talked in it. */ notThis = useRef(new Map<string, number>()),
    /** What they speak in this app, once they've said so. */ speak = useRef(new Map<string, string>()),
    talkedAt = useRef(0),
    signedMs = useRef(0),
    lookedAt = useRef(0),
    wants = useRef<{ app: PlayingApp; at: number }>(undefined),
    isEarTaken = useRef(false),
    hasToldNo = useRef(false)
  const put = (next: PlayNow | undefined) => {
    latest.current = next
    setNow(next)
  }

  function begin(app: PlayingApp, requested = false) {
    if (!requested && audienceNow().quiet) return
    const ear = restingEar({
      hears: (news) => mac.hear('playHeard', news),
      write: (language, back) => void mac.ask('writePlay', language, app.id, back),
      stop: () => void mac.ask('stopPlay'),
    })
    const talk = makeTalk(client, {
      language: speak.current.get(app.id) ?? waysNow(client).languages[0] ?? ENGLISH,
      ear: macEar(ear.mac, () => namesNow(client)),
      call: { opens: micOf(ear.mac.hear), voice: NO_VOICE, isGreeted: true },
    })
    const isRead = Boolean(plays.current?.ways.readsOnly)
    talk.reads(isRead)
    signedMs.current = 0
    talkedAt.current = performance.now()
    setNamed(undefined)
    setAsks((was) => (was?.is === 'first' ? undefined : was))
    put({ app, talk, ear, isOn: false, isRead, requested })
    talk.open()
    talks(true)
  }
  /** Its words are written down only while somebody talks. */
  function talks(is: boolean) {
    const it = latest.current
    if (!it) return
    it.ear.talks(
      is,
      is
        ? Math.min(
            PLAYS.mostBackS,
            (heard.current?.judge(it.app.id)?.talkedFor(performance.now()) ?? 0) / 1_000 + PLAYS.backS,
          )
        : 0,
    )
    if (is !== it.isOn) put({ ...it, isOn: is })
  }
  /** Read or signed, for this one. */
  function reads(is: boolean) {
    const it = latest.current
    if (!it || it.isRead === is) return
    it.talk.reads(is)
    put({ ...it, isRead: is })
  }
  function end() {
    const it = latest.current
    if (!it) return
    void mac.ask('acceptPlay', null)
    it.talk.end()
    it.ear.close()
    put(undefined)
    setAsks((was) => (was?.is === 'which' || was?.is === 'goOn' ? undefined : was))
  }

  /** Twice a second, and after everything that was found out about a sound. */
  const look = useEffectEvent(() => {
    const at = performance.now(),
      apps = plays.current?.apps ?? [],
      judge = (app: PlayingApp) => heard.current?.judge(app.id),
      isOut = (app: PlayingApp) => notThis.current.has(app.id),
      may = !isInCall && !isEarTaken.current
    const isTalking = (app: PlayingApp) => !isOut(app) && Boolean(judge(app)?.talks(at)),
      talkedFor = (app: PlayingApp) => (isOut(app) ? 0 : (judge(app)?.talkedFor(at) ?? 0))
    // The next one in the same app is another one.
    for (const [id, last] of notThis.current)
      if (heard.current?.judge(id)?.talks(at)) notThis.current.set(id, at)
      else if (at - last > PLAYS.overMs) notThis.current.delete(id)
    asked(at)
    const it = latest.current,
      passed = Math.min(at - lookedAt.current, 2 * LOOKS_EVERY_MS)
    lookedAt.current = at
    // They chose one of them, so nothing else comes up while that one is only beginning.
    if (!it) {
      const wanted = wants.current?.app.id
      if (wanted && may && isFree) {
        const next = apps.find(
          (app) => wants.current?.app.session === app.session && wanted === app.id && isTalking(app),
        )
        if (next) begin(next, true)
      }
      return
    }
    if (!may) return end()
    const is = apps.some(({ id }) => id === it.app.id) && isTalking(it.app),
      other = plays.current?.alternatives.find((app) => !isOut(app))
    const signs = it.talk.now.signer?.now.phase,
      isSignedStill = signs === 'coming' || signs === 'signing' || signs === 'waiting'
    talks(is)
    // Signing comes after talking, and nobody is cut off in the middle of it.
    if (is || isSignedStill) talkedAt.current = at
    // This one was stopped, and something else goes on.
    else if (at - talkedAt.current > PLAYS.overMs) {
      end()
      return
    }
    if (other && !audienceNow().quiet && talkedFor(it.app) > PLAYS.bothMs)
      setAsks((was) => was ?? { is: 'which', apps: [it.app, other] })
    if (signs === 'signing') signedMs.current += passed
    if (signedMs.current >= PLAYS.asksAfterMs) {
      signedMs.current = 0
      reads(true)
      setAsks({ is: 'goOn' })
    }
  })
  /** They asked for this one themselves, so they hear why nothing comes. */
  function asked(at: number) {
    const it = wants.current
    if (!it || latest.current) {
      wants.current = undefined
      return
    }
    if (at - it.at < SAYS_SO_AFTER_MS || plays.current?.may) return
    wants.current = undefined
    void mac.ask('acceptPlay', null)
    const judge = heard.current?.judge(it.app.id)
    setAsks({ is: !judge || judge.silentFor(at) > SAYS_SO_AFTER_MS ? 'silent' : 'nobody', app: it.app })
  }

  /* ---------- what the Mac says ---------- */

  const close = useEffectEvent(() => {
      heard.current?.close()
      heard.current = undefined
    }),
    brokenAt = useRef(-Infinity)
  const nameSound = useEffectEvent((of: string, what: Named) => {
    const app = plays.current?.apps.find(({ id }) => id === of)
    if (app && !audienceNow().quiet && isFree && !isInCall && !latest.current && !notThis.current.has(of))
      setNamed({ app, what })
  })
  const opened = useEffectEvent(() => {
    if (heard.current || performance.now() - brokenAt.current < AGAIN_AFTER_MS) return
    heard.current = openPlays(location.origin, {
      looked: () => look(),
      named: (of, what) => nameSound(of, what),
      gone: (why) => {
        console.error('can’t tell what plays:', why)
        heard.current = undefined
        brokenAt.current = performance.now()
      },
    })
  })
  const says = useEffectEvent((it: Playing) => {
    const readBefore = plays.current?.ways.readsOnly
    plays.current = it
    setPlaying(it)
    if (it.may === 'notAllowed' && !hasToldNo.current) {
      hasToldNo.current = true
      setAsks({ is: 'notAllowed' })
    }
    if (it.may !== 'notAllowed') setAsks((was) => (was?.is === 'notAllowed' ? undefined : was))
    if (it.ways.readsOnly !== readBefore) reads(Boolean(it.ways.readsOnly))
    const pending = wants.current
    if (pending && !it.available.includes(pending.app.session)) wants.current = undefined
    setAsks((was) => (was?.is === 'first' && !it.available.includes(was.app.session) ? undefined : was))
    // Stop the tap at source end. Let the last signed words finish.
    if (!it.apps.length && !latest.current) close()
    if (!it.ways.signs) end()
    // Before the first sound comes, so nothing of it is missed.
    else if (it.apps.length) opened()
    look()
  })
  const sounds = useEffectEvent((app: string, sound: string) => {
    opened()
    heard.current?.hear(app, soundOf(sound))
  })
  const offers = useEffectEvent((app: PlayingApp) => {
    if (
      present([{ kind: 'speech' }], {
        // If their hands are up or something else hangs there, it waits for its turn.
        busy: isInCall || Boolean(latest.current || wants.current),
        quiet: audienceNow().quiet,
      })
    )
      setAsks({ is: 'first', app })
  })
  const request = (app: PlayingApp, explicit = false) => {
    const token = { app, at: performance.now() }
    wants.current = token
    void mac.ask('acceptPlay', app, explicit).then((ok) => {
      if (!ok && wants.current === token) {
        wants.current = undefined
        void mac.ask('acceptPlay', null)
        setAsks({ is: 'silent', app })
      }
    })
  }
  /** From the menu, so it's this one, whatever they said about it before. */
  const signThis = useEffectEvent((app: PlayingApp) => {
    if (!plays.current?.ways.signs) return setAsks({ is: 'first', app })
    notThis.current.delete(app.id)
    const before = latest.current?.app
    if (latest.current && before?.session === app.session) return put({ ...latest.current, requested: true })
    if (before && before.session !== app.session) {
      notThis.current.set(before.id, performance.now())
      end()
    }
    setAsks(undefined)
    request(app, true)
  })
  // There's one place for a signer, and a call goes first.
  const callBegins = useEffectEvent(() => {
    end()
    setAsks(undefined)
    setNamed(undefined)
  })
  const silence = useEffectEvent(() => {
    wants.current = undefined
    end()
    setNamed(undefined)
    setAsks((was) => (was?.is === 'first' || was?.is === 'which' ? undefined : was))
  })
  useEffect(
    () =>
      whenAudienceChanges(() => {
        if (audienceNow().quiet) silence()
      }),
    [],
  )
  useEffect(() => {
    void mac.ask('playingNow').then((it) => says(it))
    const stops = [
      mac.hear('call', ({ call }) => {
        if (call) callBegins()
      }),
      mac.hear('plays', (it) => says(it)),
      mac.hear('playing', ({ app, sound }) => sounds(app, sound)),
      mac.hear('offerPlay', (app) => offers(app)),
      mac.hear('signPlay', (app) => signThis(app)),
    ]
    return () => {
      for (const its of stops) its()
      close()
      void mac.ask('acceptPlay', null)
    }
  }, [])
  const isAny = Boolean(playing?.apps.length) || Boolean(now)
  useEffect(() => {
    if (!isAny) {
      const later = setTimeout(() => close(), STAYS_OPEN_MS)
      return () => clearTimeout(later)
    }
    const beat = setInterval(() => look(), LOOKS_EVERY_MS),
      ear = () =>
        void isEarInUse().then((is) => {
          isEarTaken.current = is
        }),
      asksForEar = setInterval(ear, ASKS_FOR_THE_EAR_EVERY_MS)
    ear()
    return () => {
      clearInterval(beat)
      clearInterval(asksForEar)
    }
  }, [isAny])
  const leaves = useEffectEvent(() => {
    end()
    setAsks(undefined)
    setNamed(undefined)
    notThis.current.clear()
    speak.current.clear()
    wants.current = undefined
  })
  useEffect(() => whenLeft(() => leaves()), [])

  const talkNow = useTalkNow(now?.talk)
  useWaits(talkNow?.signer, isSigned || isSigning)

  const away = (app: PlayingApp) => {
    if (latest.current?.app.id === app.id) end()
    setAsks(undefined)
    set({ away: [...(plays.current?.ways.away ?? []).filter(({ id }) => id !== app.id), app] })
  }
  const isAsked = playing?.may === 'asking' && playing.apps.length > 0,
    isShown = Boolean(now || asks || named || isAsked),
    first = talkNow?.lines[0],
    last = talkNow?.lines.at(-1)
  return {
    now,
    talkNow,
    asks,
    named,
    isShown,
    isAsked,
    /** Short and over: a voice message. It can be signed once more. */
    isOver: Boolean(now && !now.isOn && first && last && last.at - first.at < PLAYS.againUnderMs),
    close: () => setAsks(undefined),
    passed: () => setNamed(undefined),
    away,
    yes: () => {
      if (asks?.is === 'first') request(asks.app)
      setAsks(undefined)
    },
    notThis: () => {
      const it = latest.current
      if (!it) return
      notThis.current.set(it.app.id, performance.now())
      end()
      setAsks({ is: 'never', app: it.app })
    },
    /** Two of them talk, and it's this one. */
    this: (app: PlayingApp) => {
      if (asks?.is !== 'which') return
      for (const other of asks.apps) if (other.id !== app.id) notThis.current.set(other.id, performance.now())
      setAsks(undefined)
      if (latest.current?.app.id !== app.id) {
        end()
        request(app)
      }
    },
    goOn: () => {
      setAsks(undefined)
      reads(false)
    },
    /** Only this one. The next one is signed again. */
    onlyWords: () => {
      setAsks(undefined)
      reads(true)
    },
    reads: (is: boolean) => {
      setAsks(undefined)
      reads(is)
      set({ readsOnly: is || undefined })
    },
    speaks: (language: string) => {
      const it = latest.current
      if (!it) return
      speak.current.set(it.app.id, language)
      it.talk.speaks(language)
    },
  }
}
