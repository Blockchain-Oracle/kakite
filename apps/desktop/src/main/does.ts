// What they asked for that happens on this very Mac. Each says what's different now, and what puts it back.
import { appAt } from '@kakite/core/apps/pages'
import { canBeSofter, COMPUTER, softerThan, type OnComputer } from '@kakite/core/deeds/computer'
import { Cannot } from '@kakite/core/deeds/deed'
import type { DidHere, InAWindow, With } from '@kakite/core/deeds/index'
import { pageForms } from '@kakite/core/deeds/page'
import { randomUUID } from 'node:crypto'
import { keep, kept } from './kept.ts'
import { browserOf, openedPage } from './known-here.ts'
import {
  appsHere,
  captions,
  copyPage,
  dark,
  openThis,
  putPage,
  quitApp,
  showApps,
  softer,
  sound,
  takePageOut,
  windowsBefore,
  windowsBeside,
} from './mac.ts'
import { openWindow, stepAside } from './window.ts'

/** New each time Kakite starts, so nothing that was asked for yesterday happens today. */
export const ITS_NAME = randomUUID()

const and = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '')
const none = (names: string[]) => {
  if (names.length) throw new Cannot(`${and(names)} ${names.length > 1 ? 'aren’t' : 'isn’t'} open.`)
}

/** Using another app goes step by step, and has a file of its own. */
type Own = Exclude<OnComputer, InAWindow>
/** How soft the screen is. The Mac puts it back by itself when Kakite is closed. */
let soft = 0
const DOES: { [Name in Own]: (what: With<Name>, job: string) => Promise<DidHere> } = {
  async sound(to) {
    const it = await sound(to)
    if (!it) throw new Cannot('What plays the sound here has its own knob, so I can’t change it.')
    return {
      said: it.off ? 'The sound is off' : `The sound is at ${it.now}`,
      undo: { does: 'sound', with: { to: it.was, off: it.wasOff } },
    }
  },
  async softer({ how = softerThan(soft) }) {
    const { was, now } = await softer(how)
    soft = now
    return {
      said: now > was ? 'Softer. Is that better?' : now ? 'A little less soft' : 'The screen is as always',
      undo: { does: 'softer', with: { how: was } },
      ...(now > was && canBeSofter(now) && { more: { says: 'A little more', does: 'softer' as const, with: {} } }),
    }
  },
  async dark({ on }) {
    const it = await dark(on)
    if (it?.now !== on) throw new Cannot('This Mac didn’t let me. It’s in System Settings, under Appearance.')
    return {
      said: it.was === on ? `It’s ${on ? 'dark' : 'light'} already` : `Everything is ${on ? 'dark' : 'light'}`,
      ...(it.was !== on && { undo: { does: 'dark', with: { on: it.was } } }),
    }
  },
  async captions(to) {
    const it = await captions(to)
    if ((to.on !== undefined && it.on !== to.on) || (to.size !== undefined && Math.abs(it.size - to.size) > 1))
      throw new Cannot('This Mac didn’t let me. It’s in System Settings, under Accessibility and then Captions.')
    return {
      said: `Captions are ${it.on ? 'on' : 'off'}${to.size === undefined ? '' : `, ${it.size} percent of their usual size`}. Only in apps that follow the Mac’s own setting, such as TV and Safari`,
      undo: { does: 'captions', with: { on: it.wasOn, size: it.was } },
    }
  },
  async open({ what, in: browser }) {
    // The one where they're signed in, if that's known. It may be gone from this Mac by now.
    const usual = kept().browser,
      known = browser ? undefined : browserOf(what),
      there = known ? await openThis(what, { browser: known, usual, asks: true }) : undefined
    const {
      opened,
      isFar,
      with: its,
      among,
      noBrowser,
    } = there && !there.noBrowser ? there : await openThis(what, { browser, usual, asks: true })
    if (opened) openedPage(what)
    if (noBrowser) throw new Cannot(`There’s no browser called ${browser} on this Mac.`)
    if (among)
      throw new Cannot(
        `Nothing was opened yet: ${and(among)} are open, and only they know which one they mean. Ask them "${among.join(' or ')}?", and then open it again with that one as "in". Next time it’s remembered.`,
      )
    if (browser && its) keep({ browser: its })
    if (isFar) throw new Cannot('That file could do something by itself, so please open it yourself.')
    if (!opened) throw new Cannot(`I didn’t find “${what}” on this Mac.`)
    return { said: `${appAt(what) ?? opened} is open${its ? ` in ${its}` : ''}` }
  },
  async apps() {
    const { front, open, hidden, all } = await appsHere()
    return { said: JSON.stringify({ in_front: front, open, hidden, installed: all }) }
  },
  async hide({ all_but, these }) {
    const {
      did,
      notThere,
      unsaved = [],
    } = await showApps({ names: all_but ?? these ?? [], isAllBut: !these?.length, hides: true })
    none(notThere)
    const many = unsaved.length > 1,
      stays = unsaved.length ? ` ${many ? 'They aren’t' : 'It isn’t'} saved yet.` : ''
    return {
      said: all_but?.length
        ? `Only ${and([...all_but, ...unsaved])}.${stays}`
        : did.length
          ? `${and(did)} ${did.length > 1 ? 'are' : 'is'} out of the way${unsaved.length ? `. ${and(unsaved)} ${many ? 'stay' : 'stays'}.${stays}` : ''}`
          : 'There was nothing to hide',
      ...(did.length && { undo: { does: 'show', with: { these: did } } }),
    }
  },
  async show({ these }) {
    const { did, notThere } = await showApps({ names: these, isAllBut: false, hides: false })
    none(notThere)
    return {
      said: did.length ? `${and(did)} ${did.length > 1 ? 'are' : 'is'} back` : 'They weren’t hidden',
      ...(did.length && { undo: { does: 'hide', with: { these: did } } }),
    }
  },
  async quit({ what }) {
    const { name, isGone } = await quitApp(what)
    if (!name) throw new Cannot(`${what} isn’t open.`)
    if (!isGone) throw new Cannot(`${name} is still open. It may be asking you about something that isn’t saved.`)
    return { said: `${name} is closed`, undo: { does: 'open', with: { what: name } } }
  },
  async beside({ left, right }) {
    const which = randomUUID(),
      { why, name = '' } = await windowsBeside([left, right], which)
    if (why === 'notAllowed')
      throw new Cannot(
        `The Mac doesn’t let me move the windows of ${name} yet. Switch on “Put my words in the box” in You, and I can.`,
      )
    if (why)
      throw new Cannot(
        why === 'notThere'
          ? `${name} isn’t open.`
          : why === 'noWindow'
            ? `${name} has no window open.`
            : `${name} doesn’t let its window be moved. It may fill the whole screen.`,
      )
    return { said: 'Side by side', undo: { does: 'as_before', with: { which } } }
  },
  async as_before({ which }) {
    const { done, left } = await windowsBefore(which),
      stays = left.length
        ? `${and(left)} ${left.length > 1 ? 'were' : 'was'} moved since, so I left ${left.length > 1 ? 'them' : 'it'}`
        : ''
    if (!done.length) throw new Cannot(stays ? `${stays}.` : 'I don’t know any more where they were.')
    return { said: [`${and(done)} ${done.length > 1 ? 'are' : 'is'} back`, stays].filter(Boolean).join('. ') }
  },
  async page({ page, here = false }, job) {
    const form = pageForms(page)
    if (!kept().types) {
      await copyPage(form)
      throw new Cannot(
        `They haven’t let me write in their apps yet: that’s “Put my words in the box”, in You. ${ON_THE_CLIPBOARD}`,
      )
    }
    const which = randomUUID(),
      wasInWindow = await stepAside(),
      { landed, app = 'That app', isPlain, canTakeOut } = await putPage({ ...form, job, here, which })
    if (wasInWindow && landed !== 'in' && landed !== 'unseen') openWindow()
    if (landed === 'elsewhere')
      throw new Cannot(
        'They’ve moved away from there, so nothing was written. Do it again with "here", and they’re asked to click where it goes.',
      )
    if (landed === 'nowhere')
      throw new Cannot(`The cursor isn’t in anything that can be written in, in ${app}. Nothing was written.`)
    if (landed === 'password') throw new Cannot('The cursor is in a box for a password. Nothing was written.')
    if (landed === 'notAllowed') throw new Cannot(`The Mac doesn’t let me write in their apps yet. ${ON_THE_CLIPBOARD}`)
    if (landed === 'notTaken') throw new Cannot(`${app} didn’t take it. ${ON_THE_CLIPBOARD}`)
    return {
      said: `It’s in ${app}${isPlain ? '. That takes only plain words, so the headings and lists are plain too' : ''}${landed === 'unseen' ? '. That app doesn’t say what’s in it, so I couldn’t look if all of it is there' : ''}`,
      ...(canTakeOut && { undo: { does: 'page_out', with: { which } } }),
    }
  },
  async page_out({ which }) {
    const wasInWindow = await stepAside(),
      how = await takePageOut(which)
    if (wasInWindow && how !== 'out') openWindow()
    if (how === 'elsewhere') throw new Cannot('They’re somewhere else now, so I left the page where it is.')
    if (how === 'another')
      throw new Cannot(
        'I’ve written another page since, so I left that one. ⌘Z in that app takes things back step by step.',
      )
    if (how === 'changed')
      throw new Cannot('Something in there was changed since, so I left it. ⌘Z in that app takes it back step by step.')
    if (how === 'partly')
      throw new Cannot('I took a step back, and a part of the page is still there. ⌘Z in that app takes back the rest.')
    return { said: 'The page is out again' }
  },
}
const ON_THE_CLIPBOARD = 'It’s on the clipboard: they press ⌘V where it goes.'

/** Our server asked for it, and it's still held to what each of them takes. */
export async function doHere(
  name: Own,
  what: Record<string, unknown>,
  job: string,
): Promise<{ did: DidHere } | { cannot: string }> {
  const takes = Object.hasOwn(COMPUTER, name) ? COMPUTER[name].takes.safeParse(what) : undefined
  if (!takes?.success) return { cannot: 'I didn’t understand how.' }
  try {
    return { did: await (DOES[name] as (what: unknown, job: string) => Promise<DidHere>)(takes.data, String(job)) }
  } catch (error) {
    return { cannot: error instanceof Cannot ? error.message : 'It didn’t work on this Mac.' }
  }
}
