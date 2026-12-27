'use client'

import { useEffect, useState } from 'react'
import { EXAMPLE_VIDEO } from '@app/core/constants/videos'
import type { Language } from '@app/core/i18n'
import { videoWords } from '@app/core/i18n/videos'
import type { DeskNow } from '@app/core/videos/desk'
import type { Line } from '@app/core/videos/lines'
import type { Part, Video } from '@app/core/videos/store'
import type { FilmingNow } from '@app/ui/hooks/use-filming'
import type { Saver } from '@app/ui/hooks/use-saver'
import { type VideosAct, VideosView } from '@app/ui/videos/videos-screen'

const nothing = () => undefined
const film = { seconds: 16.73, wide: 960, high: 720 } as Video['film']
// What the hand finder and the readers really gave for the example.
const HANDS = [0, 0, 0, 0, 50, 47, 39, 35, 43, 48, 37, 40, 44, 41, 0, 0, 0, 0, 0, 0, 0, 0, 0, 57, 50, 52, 61, 42, 39, 46, 54, 43, 0, 52, 40, 0, 0, 0, 0, 0, 0, 0, 49, 50, 54, 56, 55, 57, 67, 64, 54, 52, 0, 0, 0, 0, 0, 0, 48, 46, 61, 65, 44, 0, 0, 0, 0]
const PARTS: Part[] = [
  { id: 'a', from: 0, to: 4.1, state: 'read', isChecked: true },
  { id: 'b', from: 4.75, to: 9.35, state: 'read', isChecked: true },
  { id: 'c', from: 9.5, to: 13.6, state: 'read', isChecked: true },
  { id: 'd', from: 13.5, to: 16.35, state: 'read', isChecked: true },
]
const LINES: Line[] = [
  { id: 'a.0', from: 1, to: 3.6, text: "I'm running late, so please start without me." },
  { id: 'b.0', from: 5.5, to: 6.9, text: "I can't come tomorrow." },
  { id: 'b.1', from: 7.1, to: 9, text: 'Can we meet on Thursday?' },
  { id: 'c.0', from: 10.4, to: 13, text: "Tell my mom I'll be home for dinner." },
  { id: 'd.0', from: 14.4, to: 15.9, text: "Yes, I'll be there." },
]
const read: Video = { id: 'v', name: 'Kitchen, Sunday.mov', at: Date.UTC(2026, 11, 26, 9), film, range: { from: 0, to: film.seconds }, hands: HANDS, cutTo: HANDS.length, isLooked: true, parts: PARTS, lines: LINES, isStarted: true }
const partsAs = (...states: Part['state'][]) => PARTS.map((part, i): Part => ({ ...part, state: states[i] ?? 'waiting' }))
const picking: Video = { ...read, hands: [], cutTo: 0, isLooked: false, parts: [], lines: [], isStarted: false }

type State = { video?: Video; now?: Partial<DeskNow>; left?: number; hasNotRead?: boolean; filming?: FilmingNow['now']; saving?: Saver['now']; kept?: Video[] }
const stream = () => (typeof MediaStream === 'undefined' ? (undefined as unknown as MediaStream) : new MediaStream())

export const VIDEO_STATES: Record<string, State> = {
  'video-start': {},
  'video-mine': { kept: [read, { ...read, id: 'w', name: 'For the landlord.mp4', isLooked: false }, { ...picking, id: 'x', name: 'A film with a name so long that it can never fit on one row of any phone.mp4' }] },
  'video-opening': { now: { step: 'opening' } },
  'video-refused': { now: { refused: 'bad-video' } },
  'video-too-long': { now: { refused: 'too-long' } },
  'video-pick': { video: picking },
  'video-pick-facts': { video: picking, hasNotRead: true },
  'video-pick-left': { video: { ...picking, film: { ...film } }, left: 9 },
  'video-looking': { video: { ...picking, isStarted: true, hands: HANDS.slice(0, 12) }, now: { isGoing: true } },
  'video-going': { video: { ...read, parts: partsAs('read', 'reading', 'reading', 'waiting'), lines: LINES.slice(0, 1) }, now: { isGoing: true } },
  'video-waiting': { video: { ...read, parts: partsAs('read', 'reading', 'waiting', 'waiting'), lines: LINES.slice(0, 1) }, now: { isGoing: true, isWaiting: true } },
  'video-not-kept': { video: { ...read, parts: partsAs('read', 'reading', 'reading', 'waiting'), lines: LINES.slice(0, 1) }, now: { isGoing: true, isKept: false } },
  'video-stopped': { video: { ...read, parts: partsAs('read', 'waiting'), lines: LINES.slice(0, 1) } },
  'video-held-day': { video: { ...read, parts: partsAs('read', 'waiting'), lines: LINES.slice(0, 1) }, now: { held: 'your-day-used' } },
  'video-held-tab': { video: { ...read, parts: partsAs('read', 'waiting'), lines: LINES.slice(0, 1) }, now: { held: 'other-tab' } },
  'video-held-off': { video: { ...read, parts: partsAs('waiting'), lines: [] }, now: { held: 'no-credit' } },
  'video-checking': { video: read, now: { isChecking: true } },
  'video-read': { video: read },
  'video-tall': { video: { ...read, film: { ...film, wide: 720, high: 1280 } } },
  'video-doubt': { video: { ...read, lines: LINES.map((line, i) => (i === 0 ? { ...line, text: 'Please start without me.', other: { text: "I'm running late. Please start without me.", ids: [line.id] } } : line)) } },
  'video-failed': { video: { ...read, parts: partsAs('read', 'failed', 'read', 'read'), lines: LINES.filter(({ id }) => !id.startsWith('b') && !id.startsWith('d')) } },
  'video-nothing': { video: { ...read, hands: HANDS.map(() => 0), parts: [], lines: [] } },
  'video-making': { video: read, saving: { step: 'making', part: 0.42 } },
  'video-not-made': { video: read, saving: { step: 'failed' } },
  'video-facts': { filming: { step: 'facts' } },
  'video-asking': { filming: { step: 'opening' } },
  'video-ready': { filming: { step: 'ready', stream: stream() } },
  'video-filming': { filming: { step: 'filming', stream: stream(), endsAt: Date.now() + 250_000 } },
  'video-finishing': { filming: { step: 'finishing' } },
  'video-camera': { filming: { step: 'trouble', trouble: 'camera-refused' } },
}

/** Its own, because the key with the folder is the one that chooses. */
const choose = () => {}
const act: VideosAct = { choose, example: nothing, openKept: nothing, read: nothing, move: nothing, goOn: nothing, stop: nothing, close: nothing, film: nothing, allowFilming: nothing, lines: nothing, readAgain: nothing, readLine: nothing, takeOther: nothing }

export function VideoShot({ state, language }: { state: string; language: Language }) {
  const { video, now, left, hasNotRead = false, filming = { step: 'off' }, saving = { step: 'idle' }, kept = [] } = VIDEO_STATES[state] ?? {}
  const [clip, setClip] = useState<Blob>()
  useEffect(() => {
    void fetch(EXAMPLE_VIDEO).then(async (answer) => setClip(await answer.blob()))
  }, [])
  if (!clip) return null
  return (
    <VideosView
      now={{ step: video ? 'open' : 'empty', video, film: video && clip, isGoing: false, isChecking: false, isWaiting: false, isKept: true, ...now }}
      kept={kept}
      left={left}
      range={{ from: 0, to: left ?? film.seconds }}
      hasReadFacts={!hasNotRead}
      filming={{ now: filming, ask: nothing, open: nothing, start: nothing, finish: nothing, cancel: nothing }}
      saver={{ now: saving, make: nothing, cancel: nothing, send: nothing, keep: nothing, captions: nothing }}
      language={language}
      words={videoWords(language)}
      act={act}
    />
  )
}
