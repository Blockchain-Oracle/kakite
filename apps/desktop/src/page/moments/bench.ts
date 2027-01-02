// The prototype on the left, the real Kakite on the right, both at the same moment. It's never built into the app.
//   pnpm moments          opens this page's server, and says where it is
//   moments.html#mac.home.light.13-seen      the same address as in the prototype
//   moments.html?alone#…                     only ours, as big as the screen. `pnpm moments 13` looks at that
import { everyMoment, readAddress } from './moment.ts'

const PROTOTYPE = 'http://127.0.0.1:3481/whole/',
  WIDTH = 1400,
  HEIGHT = 814,
  /** The prototype's own bar at the bottom. */ ITS_BAR = 86
const alone = new URLSearchParams(location.search).has('alone')
if (alone) document.documentElement.dataset.alone = ''
const sides = document.querySelector<HTMLElement>('#sides')!,
  bar = document.querySelector<HTMLElement>('#bar')!

/** Nobody has ever been here: what an earlier moment left on this device is gone. */
async function forgetAll() {
  localStorage.clear()
  sessionStorage.clear()
  await Promise.all(
    (await indexedDB.databases()).map(
      ({ name }) =>
        new Promise<void>((done) => {
          const gone = indexedDB.deleteDatabase(name!)
          for (const over of ['success', 'error', 'blocked']) gone.addEventListener(over, () => done())
        }),
    ),
  )
}
const frame = (at: string, name = '') => Object.assign(document.createElement('iframe'), { src: at, className: name })
function screen(on: string, height: number, ...frames: HTMLIFrameElement[]) {
  const side = Object.assign(document.createElement('div'), { className: 'side' }),
    its = Object.assign(document.createElement('div'), { className: 'screen' })
  its.dataset.on = on
  its.style.height = `${height}px`
  its.append(...frames)
  side.append(its)
  return side
}
/** The notch lies over the whole screen. Only where something of it is can it be pressed, like on a Mac. */
function onlyItsShape(notch: HTMLIFrameElement) {
  const cut = () => {
    requestAnimationFrame(cut)
    const boxes = [
      ...(notch.contentDocument?.querySelectorAll(
        '.lid, .ear, .lamp, .lies-behind > *, .lid-rows, .plate-there, .plate-signer, .who-signs, [role=dialog]',
      ) ?? []),
    ].map((one) => one.getBoundingClientRect())
    if (!boxes.length) return
    const SHADOW = 60,
      left = Math.min(...boxes.map((box) => box.left)) - SHADOW,
      right = Math.max(...boxes.map((box) => box.right)) + SHADOW,
      bottom = Math.max(...boxes.map((box) => box.bottom)) + SHADOW
    notch.style.clipPath = `inset(0 ${Math.max(0, notch.clientWidth - right)}px ${Math.max(0, notch.clientHeight - bottom)}px ${Math.max(0, left)}px)`
  }
  cut()
}

async function open() {
  const { on, place, light, name } = readAddress(location.hash),
    at = [on, place, light, ...(name ? [name] : [])].join('.')
  sides.replaceChildren()
  await forgetAll()
  if (light === 'dark') localStorage.setItem('kakite-look', JSON.stringify({ theme: 'dark' }))
  const moment = (await everyMoment())[name],
    /** You're in another app, and only the notch is there. */ isOutside =
      on === 'mac' && moment?.notch && !moment.window && !moment.path
  const ours = isOutside
    ? moment.behind
      ? [frame(`/moments/page.html?is=app#${at}`, 'window')]
      : []
    : [frame(`/moments/page.html?is=${on === 'mac' ? 'window' : 'web'}#${at}`, 'window')]
  if (on === 'mac') {
    const notch = frame(`/moments/page.html?is=notch#${at}`, 'notch')
    ours.push(notch)
    onlyItsShape(notch)
  }
  const theirs = alone ? [] : [frame(`${PROTOTYPE}#${at}`)]
  sides.append(screen('', HEIGHT + ITS_BAR, ...theirs), screen(on, HEIGHT, ...ours))
  fits()
  if (!alone) await drawBar()
}
function fits() {
  const scale = alone ? 1 : Math.min(1, sides.clientWidth / 2 / WIDTH)
  for (const one of sides.querySelectorAll<HTMLElement>('.screen')) one.style.transform = `scale(${scale})`
}
const go = (change: Partial<ReturnType<typeof readAddress>>) => {
  const now = { ...readAddress(location.hash), ...change }
  location.hash = [now.on, now.place, now.light, ...(now.name ? [now.name] : [])].join('.')
}
const button = (says: string, is: boolean, does: () => void) => {
  const one = Object.assign(document.createElement('button'), { textContent: says, onclick: does })
  one.ariaPressed = String(is)
  return one
}
async function drawBar() {
  const now = readAddress(location.hash),
    all = Object.keys(await everyMoment()).toSorted((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const list = document.createElement('select')
  list.append(new Option('Nothing happens', ''), ...all.map((one) => new Option(one, one, false, one === now.name)))
  list.addEventListener('change', () => go({ name: list.value }))
  const places = document.createElement('select')
  places.append(
    ...['home', 'in-person', 'meetings', 'library', 'apps', 'you'].map(
      (one) => new Option(one, one, false, one === now.place),
    ),
  )
  places.addEventListener('change', () => go({ place: places.value }))
  bar.replaceChildren(
    ...(['mac', 'web'] as const).map((on) => button(on === 'mac' ? 'Mac' : 'Web', now.on === on, () => go({ on }))),
    ...(['light', 'dark'] as const).map((light) =>
      button(light === 'light' ? 'Light' : 'Dark', now.light === light, () => go({ light })),
    ),
    places,
    list,
    button('Again', false, () => void open()),
    Object.assign(document.createElement('output'), { textContent: `${all.length} moments of ours` }),
  )
}
addEventListener('hashchange', () => void open())
addEventListener('resize', fits)
void open()
