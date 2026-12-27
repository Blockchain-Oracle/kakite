// While the panel is carried, the six places it can hang show on that screen, and the one it would take now is lit.
// Nothing here can be pressed. It's made on the first drag, and stays hidden after that.
import { BrowserWindow, type Display } from 'electron'
import type { Spot } from '@app/core/mac/contract'

const SPOTS: readonly Spot[] = ['top', 'top-left', 'top-right', 'bottom', 'bottom-left', 'bottom-right']

const PAGE = `<!doctype html><meta charset="utf-8"><title>Places</title><style>
html, body { margin: 0; height: 100%; overflow: hidden }
i { position: absolute; box-sizing: border-box; width: 9rem; height: 2.5rem; border: 2px solid rgb(255 255 255 / 0.85); border-radius: 99px; background: rgb(27 19 28 / 0.28); box-shadow: 0 2px 10px rgb(27 19 28 / 0.25); transition: background 140ms, border-color 140ms, scale 140ms }
[data-spot^=top] { top: calc(var(--bar) + 0.5rem) } [data-spot^=bottom] { bottom: calc(var(--dock) + 0.75rem) }
[data-spot$=-left] { left: 0.75rem } [data-spot$=-right] { right: 0.75rem }
[data-spot=top], [data-spot=bottom] { left: calc(50% - 4.5rem) }
[data-spot=top] { top: 0; border-top: 0; border-radius: 0 0 1rem 1rem }
${SPOTS.map((spot) => `body[data-at="${spot}"] [data-spot="${spot}"]`).join(', ')} { background: #1b131c; border-color: #ff8fbd; scale: 1.08 }
[data-spot=top] { transform-origin: top }
@media (prefers-reduced-motion: reduce) { i { transition: none } }
</style><body>${SPOTS.map((spot) => `<i data-spot="${spot}"></i>`).join('')}`

let shown: Promise<BrowserWindow> | undefined
let isCarried = false

async function make() {
  const window = new BrowserWindow({
    type: 'panel',
    focusable: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    show: false,
    enableLargerThanScreen: true,
    roundedCorners: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  window.setAlwaysOnTop(true, 'screen-saver', 0) // Just under the panel itself.
  window.setIgnoreMouseEvents(true)
  await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`)
  return window
}

export async function showSpots({ bounds, workArea }: Display, at: Spot) {
  isCarried = true
  const window = await (shown ??= make())
  // Let go of before it was ready.
  if (!isCarried || window.isDestroyed()) return
  window.setBounds(bounds)
  const [bar, dock] = [workArea.y - bounds.y, bounds.y + bounds.height - workArea.y - workArea.height]
  await window.webContents.executeJavaScript(`document.body.dataset.at = ${JSON.stringify(at)}; document.body.style.cssText = '--bar: ${bar}px; --dock: ${dock}px'; undefined`)
  if (isCarried && !window.isVisible()) window.showInactive()
}

export async function hideSpots() {
  isCarried = false
  const window = await shown
  if (!isCarried && window && !window.isDestroyed()) window.hide()
}
