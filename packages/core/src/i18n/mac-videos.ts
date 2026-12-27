// The words of Videos, where a Mac says something else than a browser. On its own, because only our screens need it.
import type { Language } from '.'
import { macWords } from './mac'
import { type VideoWords, videoWords } from './videos'

export function macVideoWords(language: Language): VideoWords {
  const videos = videoWords(language)
  const { panel, saved } = macWords(language)
  return { ...videos, save: { ...videos.save, saved: saved.saved }, filming: { ...videos.filming, asking: panel.asking, fix: { ...videos.filming.fix, 'camera-refused': panel.camera.fix } } }
}
