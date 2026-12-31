// The hand in the menu bar: the way in when nobody remembers the key, and the way out.
import { join } from 'node:path'
import { app, Menu, nativeImage, Tray } from 'electron'
import { openWindow, quiet } from './window.ts'

let tray: Tray | undefined
type Asked = { name: string; sign: () => void }
/** `startAgain`: a newer Kakite is waiting to go in. `call`: they're in one, so there's always a way back to having it signed. `play`: the same for a video, or anything else that plays. */
export function showMenu({
  sign,
  again,
  startAgain,
  call,
  play,
  sharing,
  setSharing,
}: {
  sign: () => void
  again: () => void
  sharing: boolean
  setSharing: (on: boolean) => void
  startAgain?: (() => void) | undefined
  call?: Asked | undefined
  play?: Asked | undefined
}) {
  const menu = Menu.buildFromTemplate([
    ...(startAgain ? [{ label: 'Start the new Kakite', click: startAgain }, { type: 'separator' as const }] : []),
    ...(call ? [{ label: `Sign the call in ${call.name}`, click: call.sign }, { type: 'separator' as const }] : []),
    ...(play ? [{ label: `Sign what ${play.name} plays`, click: play.sign }, { type: 'separator' as const }] : []),
    { label: 'Sign', click: sign },
    { label: 'Type my last one', click: again },
    {
      label: 'Hide my preview for screen sharing',
      type: 'checkbox',
      checked: sharing,
      click: (item) => setSharing(item.checked),
    },
    { type: 'separator' },
    { label: 'Open Kakite', click: () => openWindow() },
    { label: 'Your key', click: () => openWindow('/you/key') },
    { type: 'separator' },
    { label: 'Quit Kakite', role: 'quit' },
  ])
  if (quiet) return
  tray ??= new Tray(nativeImage.createFromPath(join(app.getAppPath(), 'build/menuTemplate.png')))
  tray.setToolTip('Kakite')
  tray.setContextMenu(menu)
}

/** Copy, paste and the rest only work in our window when there's a menu that has them. */
export const makeAppMenu = () =>
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]))
