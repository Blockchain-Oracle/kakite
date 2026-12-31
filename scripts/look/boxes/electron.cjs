// The same page in Electron, which is what Discord, Slack and VS Code are made of. The address is the last thing it's given.
const { app, BrowserWindow } = require('electron')
app.whenReady().then(() => {
  const window = new BrowserWindow({ width: 720, height: 420, title: 'Boxes' })
  void window.loadURL(process.argv.at(-1))
  app.focus({ steal: true })
})
app.on('window-all-closed', () => app.quit())
