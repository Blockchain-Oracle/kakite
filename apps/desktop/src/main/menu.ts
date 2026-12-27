// The icon in the menu bar, and the menus every Mac app has.
import { join } from 'node:path'
import { app, Menu, nativeImage, Tray } from 'electron'
import { PRODUCT_NAME } from '@app/core/constants/product'
import type { News } from '@app/core/mac/contract'
import { isLanguage, type Language } from '@app/core/i18n'
import { macWords } from '@app/core/i18n/mac'
import { nowFollowing } from './calls'
import { openHome } from './home'
import { nowIn } from './place'
import { hideForAnHour, isHidden, panelWindow, showPanel } from './panel'
import { settings } from './settings'
import { tell } from './tell'

let tray: Tray | undefined

export function language(): Language {
  const system = app.getPreferredSystemLanguages()[0]?.slice(0, 2) ?? 'en'
  return settings().language ?? (isLanguage(system) ? system : 'en')
}

const sign = async (isFilm?: boolean) => {
  showPanel()
  tell('key', { key: 'sign', target: await nowIn(), isFilm }, panelWindow())
}
const ask = (what: News['do']) => async () => {
  showPanel()
  await nowIn()
  tell('do', what, panelWindow())
}

export function drawMenus() {
  const { menu } = macWords(language())
  const { signKey, actKey } = settings()
  const following = nowFollowing()
  const isInCall = following === 'call'
  tray ??= new Tray(nativeImage.createFromPath(join(app.getAppPath(), 'build/menu/menuTemplate.png')))
  tray.setToolTip(PRODUCT_NAME)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: menu.sign, accelerator: signKey, registerAccelerator: false, click: () => void sign() },
      { label: menu.read, accelerator: actKey, registerAccelerator: false, enabled: !isInCall, click: () => void ask('read')() },
      { label: menu.film, enabled: !isInCall, click: () => void sign(true) },
      { label: menu.point, enabled: !isInCall, click: () => void ask('point')() },
      isInCall ? { label: menu.endCall, click: () => void ask('end-call')() } : { label: menu.followCall, click: () => void ask('follow-call')() },
      following === 'captions' ? { label: menu.endCaptions, click: () => void ask('end-call')() } : { label: menu.captions, enabled: !isInCall, click: () => void ask('caption')() },
      { label: menu.pasteLast, click: () => void ask('paste-last')() },
      { type: 'separator' },
      { label: menu.kept, click: () => openHome('kept') },
      { label: menu.videos, click: () => openHome('videos') },
      { label: menu.calls, click: () => openHome('calls') },
      { label: menu.settings, click: () => openHome('settings') },
      { type: 'separator' },
      isHidden() ? { label: menu.show, click: () => (showPanel(), drawMenus()) } : { label: menu.hide, click: () => (hideForAnHour(), drawMenus()) },
      { label: menu.quit, role: 'quit' },
    ]),
  )
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: PRODUCT_NAME,
        submenu: [
          { label: menu.settings, accelerator: 'Command+,', click: () => openHome('settings') },
          { type: 'separator' },
          { role: 'hide' },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          { label: menu.quit, role: 'quit' },
        ],
      },
      { role: 'editMenu' },
      { label: menu.view, submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      { role: 'windowMenu' },
    ]),
  )
}
