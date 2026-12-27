import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { API_ORIGIN } from '@app/core/constants/origins'
import { isLanguage, type Language } from '@app/core/i18n'
import { keyCaps, macWords } from '@app/core/i18n/mac'
import { askMac, hearMac } from '@app/core/mac/ask'
import type { ScreenNow, Settings } from '@app/core/mac/contract'
import { datedForMac } from '@app/core/mac/dated'
import { connectApps } from '@app/core/waiting/apps'
import { type Device, downloadFile } from '../frame/device'

/** What the person chose, in step in every window. Unset for the first moment. */
export function useMacSettings() {
  const [settings, setSettings] = useState<Settings>()
  useEffect(() => {
    const stop = hearMac('settings', setSettings)
    void askMac('settings').then(setSettings)
    return stop
  }, [])
  return settings
}

export function useMacScreen() {
  const [screen, setScreen] = useState<ScreenNow>()
  useEffect(() => {
    const stop = hearMac('screen', setScreen)
    void askMac('screen').then(setScreen)
    return stop
  }, [])
  return screen
}

export function macLanguage({ language }: Settings): Language {
  const mac = navigator.language.slice(0, 2)
  return language ?? (isLanguage(mac) ? mac : 'en')
}

/** What this Mac can do for the screens that also run on the web. */
export function useMacDevice(settings: Settings): Device {
  const { actKey, macShortcuts, looksInMail, looksInCalendar } = settings
  const language = macLanguage(settings)
  // For the questions they sign or type: "Am I free on Friday?" Plugged in before anything on the screen asks again.
  useLayoutEffect(() => {
    connectApps({
      offers: ['calendar', 'mail'],
      planned: looksInCalendar ? async (days) => (await askMac('planned', days)) ?? Promise.reject(new Error('not allowed')) : undefined,
      letters: looksInMail
        ? async () => {
            const { how, letters } = await askMac('letters', true)
            return how === 'read' ? letters : Promise.reject(new Error(how))
          }
        : undefined,
    })
    return () => connectApps({ offers: [] })
  }, [looksInCalendar, looksInMail])
  return useMemo(
    () => ({
      base: API_ORIGIN,
      copy: async (text) => void (await askMac('copy', text)),
      paste: () => askMac('paste'),
      saveFile: async (file) => {
        const isSaved = new Promise<boolean>((resolve) => {
          const stop = hearMac('saved', (how) => {
            stop()
            resolve(how === 'saved')
          })
        })
        await downloadFile(file)
        return isSaved
      },
      saved: { showName: macWords(language).saved.show, show: () => void askMac('showSaved'), shareName: macWords(language).saved.share, share: () => void askMac('shareSaved') },
      films: {
        hold: async (file, still) => {
          const [film, picture] = await Promise.all([file.arrayBuffer(), still.arrayBuffer()])
          await askMac('holdFilm', { name: file.name, film: new Uint8Array(film), still: new Uint8Array(picture) })
        },
        share: () => void askMac('shareFilm'),
        drag: () => void askMac('dragFilm'),
      },
      fillForm: async (answers) => {
        // The keyboard goes back to their app first, or the answers would land here.
        await askMac('mode', 'open')
        return askMac('fillForm', answers)
      },
      shortcuts: {
        run: async (name, input) => {
          const id = macShortcuts.find((one) => one.name === name)?.id
          return id ? askMac('runMacShortcut', { id, input }) : { how: 'failed' }
        },
        show: (name) => {
          const id = macShortcuts.find((one) => one.name === name)?.id
          if (id) void askMac('showMacShortcut', id)
        },
      },
      apps: {
        isOn: { mail: looksInMail, calendar: looksInCalendar },
        turnOn: (app) => askMac('turnOnApp', app),
        letters: (isAsked) => askMac('letters', isAsked),
        planned: (days) => askMac('planned', days),
        answer: (letter) => askMac('answerLetter', letter),
        open: (letter) => askMac('openLetter', letter),
        openMail: () => void askMac('openApp', 'mail'),
      },
      actKey: keyCaps(actKey, language).join(' '),
      iconOf: (bundleId) => askMac('icon', bundleId),
      // The app hands any new window to their browser.
      connects: { open: (address) => void window.open(address), hear: (listener) => hearMac('apps', listener) },
      openPane: (pane) => void askMac('openPane', pane),
      addDated: async (task) => {
        const isReminder = task.kind === 'reminder'
        const { how, id } = await askMac(isReminder ? 'addReminder' : 'addEvent', datedForMac(task))
        return {
          how,
          undo: id ? () => askMac(isReminder ? 'removeReminder' : 'removeEvent', id) : undefined,
          open: () => void askMac('openApp', isReminder ? 'reminders' : 'calendar'),
        }
      },
    }),
    [actKey, language, looksInCalendar, looksInMail, macShortcuts],
  )
}
