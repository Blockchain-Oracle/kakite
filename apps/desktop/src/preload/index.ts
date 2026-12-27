// The one thing a page gets from the Mac: ask for something by name, and hear news by name.
// What may be asked is decided on the other side, so there is nothing to get round here.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Bridge } from '@app/core/mac/contract'

const bridge: Bridge = {
  ask: (name, input) => ipcRenderer.invoke('ask', name, input),
  listen: (wanted, listener) => {
    const hear = (_event: IpcRendererEvent, name: string, news: unknown) => {
      if (name === wanted) listener(news)
    }
    ipcRenderer.on('news', hear)
    return () => ipcRenderer.off('news', hear)
  },
}

contextBridge.exposeInMainWorld('mac', bridge)
