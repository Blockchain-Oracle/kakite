// The only door between a page and the rest of the computer. It passes names on, and nothing of Electron's own.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Kakite } from '../contract.ts'

const kakite: Kakite = {
  ask: (name, ...with_) => ipcRenderer.invoke('ask', name, ...with_),
  hear(name, heard) {
    const on = (_event: IpcRendererEvent, what: Parameters<typeof heard>[0]) => heard(what)
    ipcRenderer.on(name, on)
    return () => {
      ipcRenderer.off(name, on)
    }
  },
  drag: () => ipcRenderer.send('drag'),
}
contextBridge.exposeInMainWorld('mac', kakite)
