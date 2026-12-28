import { type Device } from '@kakite/core/device'
import type { Kakite } from '../contract.ts'

declare global { interface Window { mac: Kakite } }

export const mac = window.mac

/** What this Mac can do for the pages everybody shares. */
export const thisMac: Device = {
  app: 'mac',
  key: {
    now: () => mac.ask('key'),
    hear: (changed) => mac.hear('key', changed),
    learn(pressed) {
      void mac.ask('learnKey', true)
      const stop = mac.hear('pressed', pressed)
      return () => { stop(); void mac.ask('learnKey', false) }
    },
    set: (key) => mac.ask('setKey', key),
    free: () => mac.ask('freeKeys'),
    keep: () => mac.ask('keepKey'),
  },
  types: { now: () => mac.ask('types'), set: (on) => mac.ask('setTypes', on), hear: (changed) => mac.hear('types', changed) },
  openCameraSwitch: () => void mac.ask('openCameraSwitch'),
  hearSign: (sign) => mac.hear('sign', sign),
}
