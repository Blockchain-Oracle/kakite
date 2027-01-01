import type { Device } from '@kakite/core/device/device'

/** A browser, until an app says otherwise. It's said once, before anything is drawn. */
let here: Device = { app: 'web' }
export const thisIs = (device: Device) => {
  here = device
  document.documentElement.dataset.app = device.app
}
export const device = () => here
