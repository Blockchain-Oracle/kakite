// The hand in the menu bar: the way in when nobody remembers the key, and the way out.
import { join } from 'node:path'
import { app, Menu, nativeImage, Tray } from 'electron'
import { openWindow } from './window.ts'

let tray: Tray | undefined
/** `startAgain`: a newer Kakite is waiting to go in. */
export function showMenu({ sign, again }: { sign: () => void; again: () => void }, startAgain?: () => void) {
  tray ??= new Tray(nativeImage.createFromPath(join(app.getAppPath(), 'build/menuTemplate.png')))
  tray.setToolTip('Kakite')
  tray.setContextMenu(Menu.buildFromTemplate([
    ...(startAgain ? [{ label: 'Start the new Kakite', click: startAgain }, { type: 'separator' as const }] : []),
    { label: 'Sign', click: sign },
    { label: 'Type my last one', click: again },
    { type: 'separator' },
    { label: 'Open Kakite', click: () => openWindow() },
    { label: 'Your key', click: () => openWindow('/you/key') },
    { type: 'separator' },
    { label: 'Quit Kakite', role: 'quit' },
  ]))
}

/** Copy, paste and the rest only work in our window when there's a menu that has them. */
export const makeAppMenu = () => Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]))
