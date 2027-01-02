// What happens over the screen: the key, your words, and where they end up.
import { type Body } from '@kakite/core/kept/thing'
import { isDraft } from '@kakite/ui/data/making'
import { untold } from '@kakite/ui/data/told'
import type { Signed } from '@kakite/ui/engine/signed'
import { device } from '@kakite/ui/engine/device'
import { useFront } from '@kakite/ui/frame/front'
import { useAudience } from '@kakite/ui/look/audience'
import { askForYes } from '@kakite/ui/use/may-i'
import { useWhenLeft } from '@kakite/ui/use/me'
import { useEngine } from '@kakite/ui/use/provider'
import { useMeant, useSigns, useWaitsForHands } from '@kakite/ui/use/signer'
import { useKind } from '@kakite/ui/use/things'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Tells, Where } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { Copy } from 'lucide-react'
import { createElement } from 'react'
import { UNDO_MS, undoes } from '@kakite/ui/moments/line'
import { logoOf } from '@kakite/ui/moments/app-icon'
import { PUT_IN_MS } from '@kakite/ui/moments/put-in'
import type { Below } from './shown.ts'
import type { Take } from './take-how.ts'
import { OFFERS, useAnswers } from './use-answers.ts'
import { usePut } from './use-put.ts'
import { useScreen } from './use-screen.ts'
import { useInKakite } from './use-in-kakite.ts'
import { useShape } from './use-shape.ts'
import { useTake } from './use-take.ts'
import { useTellsMac } from './use-tells-mac.ts'
import { useVersions } from './use-versions.ts'

/** They stopped what they had selected, and may want to say something to it. */
const STOPPED_MS = 6_000,
  COPIED_MS = 2_000,
  WHY_OFF_MS = 5_200

/** Whether the words could be meant for a box of theirs. */
const BOX = { box: 'text', password: 'text', nowhere: 'none', unknown: 'unknown' } as const
/** Signing hears these two by itself, in the window too. */
const cancelBox = () => void mac.ask('cancelBox')
const press = (key: 'Enter' | 'Escape') =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))

export function useOver() {
  const engine = useEngine(),
    { things } = useKind('note')
  const { quiet } = useAudience()
  const shape = useShape(quiet)
  const {
    now,
    top,
    setTop,
    roundRef,
    sessionRef,
    camera,
    begins,
    fold,
    foldCamera,
    signing,
    setSigning,
    readingSelection,
    reading,
    appRef,
    cursorRef,
    glassRef,
    onGlass,
    setGlass,
    clearGlass,
    about,
    dealtWithRef,
    pointAt,
    doneWith,
    show,
    away,
    next,
    line,
    meanwhile,
    hang,
    aside,
    off,
    frontRef,
    inFront,
    password,
    open,
    stay,
  } = shape
  const toFront = useFront({
    front: frontRef,
    at: 'over',
    say: hang,
    aside,
    keep: (words, how = {}) => take(words, how),
    seen: (words) => signs.seen(words),
  })
  /** Those that were asked for in here. They go on beside the resting shape. */
  const [begun, setBegun] = useState<string[]>([])
  /** Somebody who signs to them. They stay when the shape goes up. */
  const signs = useSigns(),
    { means, meant } = useMeant()
  const take: Take = (words, how) => takes(words, how)
  const putting = usePut({ shape, quiet, signs, take }),
    screen = useScreen({ shape, putting, take }),
    answers = useAnswers({ shape, putting, screen, quiet, toFront, setBegun, things }),
    versions = useVersions({ shape, putting, answers, take }),
    takes = useTake({ shape, putting, screen, answers, versions, signs, toFront, setBegun, meant })
  const { letMe, lastInRef, inserted, put, again } = putting,
    { handsInRef, isThinking, looksItselfRef, beforeRef, stopsLooking, openPlace, byItself } = answers

  /** Nobody pressed anything, so it says why it's off, and how it comes back. */
  const saysWhyItsOff = async () => {
    away()
    const mine = roundRef.current,
      its = await device().key?.now()
    if (mine !== roundRef.current) return
    line(`No hands for a while, so your camera is off.${its ? ` ${its.says.join(' ')} turns it on.` : ''}`, {
      keys: its?.says,
      isWide: true,
      lasts: WHY_OFF_MS,
    })
  }
  const closeCamera = (isIdle = false) => {
    if (!sessionRef.current) return
    off()
    if (isIdle && now.is === 'signing' && !now.under) return void saysWhyItsOff()
    if (now.is === 'waits' && now.copied && now.why === 'nowhere')
      line('Copied.', { logo: createElement(Copy, { size: 17 }), lasts: COPIED_MS })
    else if (now.is === 'signing' && now.under) show(now.under)
    else if (now.is === 'signing' || now.is === 'writing' || now.is === 'waits') away()
  }
  const { isAt } = useWaitsForHands(signs)
  const inKakite = useInKakite(Boolean(camera), () => closeCamera())
  const closes = useEffectEvent(() => closeCamera()),
    isSigned = Boolean(signs.shown)
  useEffect(() => {
    if (!readingSelection || isSigned || isThinking) return
    const timer = setTimeout(closes, STOPPED_MS)
    return () => clearTimeout(timer)
  }, [readingSelection, isSigned, isThinking])
  /** “Again” and the others have gone by themselves. The camera was only there for that. */
  const endsSigning = () => {
    signs.close()
    if (readingSelection && !isThinking) closeCamera()
  }
  /** What they selected was signed to them. If it's a message, the answers to it come now. */
  const wasAtRef = useRef(false)
  const isRead = useEffectEvent(() => {
    if (wasAtRef.current && readingSelection && about && !about.canChange) void byItself(about)
  })
  useEffect(() => {
    if (!isAt) isRead()
    wasAtRef.current = isAt
  }, [isAt])
  /** What was waiting goes in: where they say, or in the place of the old words. */
  const putWaiting = (target?: string) => {
    if (now.is !== 'waits') return
    const goes = now.why === 'link' ? 'selected' : now.why === 'changed' ? 'these' : 'here'
    if (!target && goes === 'here') {
      show({ ...now, copied: false, why: 'nowhere' })
      return
    }
    void put(now.words, { target, goes, old: now.old, of: now.of, after: now.after })
  }

  /* ---------- the key, and everything else the Mac says ---------- */

  const seen = ({ cursor: at, app: name, selected }: Where) => {
    appRef.current = name
    cursorRef.current = at
    engine.first.put({ front: { app: name, box: BOX[at] } })
    if (at === 'password') password()
    else pointAt(selected)
    return at !== 'password'
  }
  /** A key press is a new question. What's selected then is what it's about, or else what it was about before, if Kakite never left. */
  const come = ({ top: from, ...where }: Tells['start'], what: () => void) => {
    setTop(from)
    dealtWithRef.current = undefined
    if (seen(where)) what()
  }
  /** Their hands came up, or they're about to type. The words are for wherever they are now. */
  const here = async () => seen(await mac.ask('here'))
  /** The line to type in takes the keyboard, so where they were is looked at first. */
  const type = async (under?: Below) => {
    const window = inKakite.takes()
    if (window) {
      closeCamera()
      return window.type()
    }
    if (await here()) show({ is: 'typing', under })
  }

  /** All of it ends at once. In a box for a password it says why, when their camera was on. */
  const secure = (isPassword = false) => {
    signs.close()
    clearGlass()
    if (isPassword) return password()
    off(true)
    away()
  }
  const stayOpen = () => {
    if (sessionRef.current) sessionRef.current.peek = false
  }
  const pin = () => {
    const session = sessionRef.current
    const { job, sends, seen: saw, asks } = frontRef.current ?? {}
    const isHere = engine.me.whileHere()
    handsInRef.current = roundRef.current
    stayOpen()
    const window = inKakite.takes()
    if (window) {
      signs.holdOn()
      return window.pin()
    }
    if (looksItselfRef.current) stopsLooking()
    toFront.holdOn(true)
    signs.holdOn()
    if (readingSelection) reading(false)
    let where: Where | undefined
    const ready = mac
      .ask('here', true)
      .then((found) => {
        if (!session || sessionRef.current !== session) return false
        if (!found.target || found.cursor === 'password') {
          secure(found.cursor === 'password')
          return false
        }
        where = found
        return true
      })
      .catch(() => {
        if (sessionRef.current === session) secure()
        return false
      })
    const deliver = async (words: string, signed: Signed) => {
      if (
        !where ||
        !session ||
        sessionRef.current !== session ||
        !isHere() ||
        job !== frontRef.current?.job ||
        sends !== frontRef.current?.sends ||
        saw !== frontRef.current?.seen
      )
        return false
      // A yes to something that isn't there any more is no message for the app they're in.
      if (asks && !asks.isStill() && asks.answers.some(({ hears }) => hears(words))) {
        line('That was over already.')
        return true
      }
      if (/^that[’']?s all[.!]?$/i.test(words.trim())) {
        closeCamera()
        return true
      }
      seen(where)
      // It can stay selected in the app after it was dealt with. Then this is about what's there now.
      const isNew = where.selected?.words !== dealtWithRef.current
      await take(words, { signed, target: where.target, about: isNew ? where.selected : undefined })
      return true
    }
    return { ready, deliver }
  }
  const desk = camera && {
    inOrder: true,
    pin,
    hands: () => (inKakite.takes() ?? frontRef.current)?.hands?.(),
    signing: setSigning,
    busy: inKakite.busy,
    fold,
    small: camera.selected,
    expand: camera.selected && !readingSelection,
    discard: () => camera.discarded,
  }

  const heard = useEffectEvent(<Name extends keyof Tells>(name: Name, what: Tells[Name]) => {
    if (name === 'secure') return secure(what === 'password' && Boolean(sessionRef.current))
    if (name === 'fold') {
      foldCamera()
      return
    }
    // In a talk your key means: this one is only for Kakite (rule 77).
    if (name === 'start' && engine.whoGets.isOn()) return engine.whoGets.key()
    if (name === 'start' && !engine.camera.now().yes) return askForYes(engine)
    void engine.say.lookAtApps()
    if (name === 'start')
      return come(what as Tells['start'], () => {
        const { selected, peek, offered, isAsked, inKakite: isInside } = what as Tells['start']
        const read = Boolean(selected && !peek)
        if (isInside) engine.inWindow.isFront.set(true)
        inserted.clear()
        begins({ discarded: false, selected: read, peek: Boolean(peek), offered })
        reading(read)
        if (selected && read) void signs.signTo(selected.words, { isPressed: true, lies: 'selected' })
        // A question or a card hangs there: it stays in sight, and what they sign may be for that.
        const under = now.is === 'says' ? now : now.is === 'signing' && now.under?.is === 'says' ? now.under : undefined
        show(under ? { is: 'signing', stays: true, under } : { is: 'signing', stays: false })
        if (!under && !selected && !peek && !offered && !isAsked && !isInside && cursorRef.current !== 'password')
          void byItself()
      })
    if (name === 'chooseBox') {
      if (sessionRef.current || now.is === 'says') return void mac.ask('cancelBox')
      const { top: at, missed } = what as Tells['chooseBox']
      setTop(at)
      return line(
        missed ? 'I couldn’t find the box. Click where you type.' : 'Click the box you want me to write in.',
        { stays: 'waits', next: cancelBox, acts: [{ says: 'Cancel', does: cancelBox }] },
      )
    }
    if (name === 'putting' && !sessionRef.current) return line('Writing.')
    if (name === 'boxClosed') {
      if (!sessionRef.current && now.is === 'line') away()
      return
    }
    if (name === 'placed') {
      if (sessionRef.current || now.is !== 'line') return
      const { top: at, id, app: destination } = what as Tells['placed']
      setTop(at)
      const undo = inserted.placed(id)
      return line(quiet ? 'In the box.' : `In ${destination}.`, {
        logo: quiet ? undefined : logoOf(destination),
        lasts: PUT_IN_MS,
        acts: [undoes(() => void undo())],
      })
    }
    if (name === 'again')
      return come(what as Tells['again'], () => {
        show({ is: 'writing', words: 'The same thing here too' })
        void again((what as Tells['again']).target)
      })
    if (name === 'done') return closeCamera()
    if (name === 'stop') {
      // The pencil goes first. What they were reading stays.
      if (glassRef.current?.is === 'pen' && now.is !== 'signing') return setGlass(undefined)
      if (now.is === 'writing') {
        const { words } = now
        return line('Stopped.', { acts: [undoes(() => void take(words, { typed: true }))], lasts: UNDO_MS })
      }
      // Something counts down there: Escape takes it back, and it stays.
      if (!press('Escape') || (now.is === 'signing' && !now.under)) return
      return away()
    }
    if (name === 'click') {
      foldCamera()
      const { cursor: at, target } = what as Tells['click']
      if (now.is === 'waits' && now.why === 'nowhere' && at === 'box' && target) putWaiting(target)
      else if (inserted.watch) void inserted.clicked(at === 'box' ? target : undefined)
      // They went on with something else. What hung there waits with the others, and what counts down stays in sight.
      else if (shape.hungRef.current && !shape.frontRef.current?.counts) next()
      return
    }
    if (name === 'letMe') {
      setTop((what as Tells['letMe']).top)
      return void letMe('')
    }
    if (name === 'round') return setGlass({ is: 'round' })
    // "Keep it" makes no sense any more.
    if (name === 'wiped') {
      const wasAsked = glassRef.current?.is === 'drawing' && glassRef.current.isAsked
      setGlass(undefined)
      // The camera goes on: they may be signing already.
      const isSaid = now.is === 'line' || (now.is === 'signing' && now.under?.is === 'line')
      if (wasAsked && isSaid) return what === 'moved' ? meanwhile('It moved, so I took it away.') : next()
      return
    }
    if (now.is === 'letMe') {
      const { words, goOn } = now
      if (goOn) return goOn()
      line('Thank you. Go on.', {
        next: words ? () => show({ is: 'waits', words, why: 'nowhere' }) : away,
      })
    }
  })
  useEffect(() => {
    void mac.ask('restAt').then((at) => {
      if (!sessionRef.current) setTop(at)
    })
    const names = [
      'start',
      'secure',
      'fold',
      'done',
      'stop',
      'again',
      'chooseBox',
      'putting',
      'boxClosed',
      'placed',
      'click',
      'letMe',
      'allowed',
      'wiped',
      'round',
    ] as const
    const stops = names.map((name) => mac.hear(name, (what) => heard(name, what)))
    return () => stops.forEach((stop) => stop())
  }, [sessionRef, setTop])

  const { setEditingLink } = useTellsMac({ shape, signs, watches: inserted.watch })
  const reviewLink = (id: string) => {
    setBegun((all) => [...all, id])
    toFront.putJob(id)
    toFront.showJob(id)
  }

  /** Signed out, maybe in Kakite's own window. What was theirs isn't the next person's to see, or to change. */
  useWhenLeft(() => {
    off(true)
    void mac.ask('forget')
    void mac.ask('setSees', { offers: undefined, unasked: undefined })
    untold((what) => what.startsWith(OFFERS))
    lastInRef.current = beforeRef.current = undefined
    answers.forget()
    signs.close()
    clearGlass()
    away()
  })

  const noPlace = now.is === 'waits' && now.why === 'nowhere' ? now : undefined,
    { of } = noPlace ?? {},
    isReply = Boolean(
      noPlace?.answers || (of && isDraft(of.note) && (of.sees || (of.note.body as Body<'note'>).offered)),
    )
  const controls =
    now.is === 'signing' &&
    (!now.under || (now.under.is === 'line' && !now.under.acts)) &&
    !signing &&
    !signs.shown &&
    !about &&
    !onGlass
      ? inserted.controls
      : undefined
  return {
    /** Something of their own hangs there or is on the screen: an answer, what they selected, a drawing. The camera alone isn't in anybody's way. */
    has:
      now.is !== 'away' && !(now.is === 'signing' && !now.under)
        ? now.is
        : controls || about || onGlass
          ? 'about'
          : undefined,
    controls,
    point: inserted.point,
    place: noPlace && {
      isReply,
      open: () => void openPlace(noPlace.words, of?.note.kind === 'note' ? of.note : undefined, isReply, putWaiting),
    },
    now,
    top,
    setTop,
    desk,
    camera,
    isInKakite: inKakite.isFront,
    stayOpen,
    closeCamera,
    about: readingSelection ? undefined : about,
    notAbout: doneWith,
    onGlass: onGlass?.is,
    clearGlass,
    away,
    next,
    putWaiting,
    take,
    show,
    type: (under?: Below) => {
      signs.holdOn()
      void type(under)
    },
    signs,
    means,
    endsSigning,
    stay,
    setEditingLink,
    reviewLink,
    hang,
    inFront,
    toFront,
    begun,
    begins: (job: string) => setBegun((all) => [...all, job]),
    line,
    open,
  }
}
