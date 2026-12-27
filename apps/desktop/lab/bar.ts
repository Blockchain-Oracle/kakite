// The small bar that floats over every app. It can be clicked, but never becomes the app in front,
// so the cursor stays where the person was writing.
import { BrowserWindow, screen } from 'electron'

const SIZE = { width: 420, height: 72 }
const GAP_FROM_BOTTOM = 24

export function createBar() {
  const bar = new BrowserWindow({
    ...SIZE,
    type: 'panel',
    focusable: false,
    acceptFirstMouse: true,
    frame: false,
    resizable: false,
    show: false,
    roundedCorners: false, // Otherwise window managers treat it as an ordinary window.
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  bar.setAlwaysOnTop(true, 'screen-saver', 1) // Lower levels sit under the Dock.
  bar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
  bar.setHiddenInMissionControl(true)
  return bar
}

/** On the screen the person is working on. */
export function showBar(bar: BrowserWindow) {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  bar.setPosition(
    Math.round(workArea.x + (workArea.width - SIZE.width) / 2),
    workArea.y + workArea.height - SIZE.height - GAP_FROM_BOTTOM,
  )
  bar.showInactive()
}
