import { useState } from 'react'
import { keptCalls } from '@app/core/calls/store'
import { inBlocks } from '@app/core/calls/said'
import type { Language } from '@app/core/i18n'
import { callWords } from '@app/core/i18n/calls'
import { type FrameWords, frameWords } from '@app/core/i18n/frame'
import { memoryWords } from '@app/core/i18n/memory'
import { mineWords } from '@app/core/i18n/mine'
import { videoWords } from '@app/core/i18n/videos'
import { type Entry, namer, pageOf } from '@app/core/kept/page'
import { keptTurns } from '@app/core/kept/store'
import { keptLines } from '@app/core/memory/store'
import { NOTHING_YET } from '@app/core/mine/contract'
import { asSrt } from '@app/core/videos/lines'
import { keptVideo, keptVideos } from '@app/core/videos/store'
import { TextButton } from '../components/button'
import { useDevice } from '../frame/device'
import { mineNow } from '../hooks/use-mine'
import { myFile } from '../mine/my-file'

const endingOf = ({ type }: Blob) => (type.includes('webm') ? 'webm' : type.includes('quicktime') ? 'mov' : 'mp4')
const some = (...parts: (string | false | undefined)[]) => parts.filter((part): part is string => Boolean(part))

/** One zip: a page with every word that anyone can open, the films beside it, and the file that takes their own words along. */
async function everythingIn(language: Language) {
  const { kept: words } = frameWords(language)
  const knows = memoryWords(language)
  const { notes: inCall, mine: calls } = callWords(language)
  const { mine: videos } = videoWords(language)
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' })
  const nameOf = namer()
  const put = (name: string, film: Blob) => `${words.films}/${nameOf(name, endingOf(film))}`

  const [turns, lines, theirCalls, theirVideos] = await Promise.all([keptTurns(), keptLines(), keptCalls(), keptVideos()])
  const files: { name: string; at: number; input: () => Promise<Blob | undefined> }[] = []

  const signed = turns.map(({ at, text, written, did, into, other, clip }): Entry => {
    const film = clip && put(`${new Date(at).toISOString().slice(0, 10)} ${text.length > 40 ? text.slice(0, 41).replace(/\s+\S*$/, '') : text}`, clip)
    if (film) files.push({ name: film, at, input: () => Promise.resolve(clip) })
    return { when: when.format(at), text: some(text, written?.text), notes: some(did, into && words.into(into.name), other && `${words.second}: ${other}`), film }
  })
  const known = lines
    .toSorted((a, b) => b.at - a.at)
    .map(({ at, text, day, time, said, who, done, where }): Entry => ({ when: when.format(at), text: [text], notes: some(some(day, time).join(' '), said === 'them' && knows.theirWords(who[0]), where && words.into(where), Boolean(done) && knows.done) }))
  const heard = theirCalls.map(({ at, notes, said }): Entry => ({
    when: when.format(at),
    title: notes?.title ?? inCall.ended,
    text: some(
      notes?.about,
      notes && notes.asked.length > 0 && `${inCall.asked}\n${notes.asked.map((one) => `– ${one}`).join('\n')}`,
      ...inBlocks(said).map((block) => (block.by === 'gap' ? `[${inCall.missing}]` : block.by === 'you' ? `${inCall.you}: ${block.line.text}` : `${inCall.them}: ${block.lines.map(({ text }) => text).join(' ')}`)),
    ),
  }))
  const filmed: Entry[] = []
  for (const video of theirVideos) {
    // One at a time: a film can be big, and only its kind is needed here.
    const film = (await keptVideo(video.id))?.film
    if (!film) continue
    const name = put(video.name.replace(/\.[a-z0-9]{2,4}$/i, ''), film)
    files.push({ name, at: video.at, input: async () => (await keptVideo(video.id))?.film })
    if (video.lines.length > 0) files.push({ name: name.replace(/\.\w+$/, '.srt'), at: video.at, input: () => Promise.resolve(new Blob([asSrt(video.lines)], { type: 'text/plain' })) })
    filmed.push({ when: when.format(video.at), title: video.name, text: some(video.lines.map(({ text }) => text).join('\n')), film: name })
  }

  const page = pageOf({
    title: words.everything,
    saved: words.savedOn(new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date())),
    language,
    sections: [
      { title: words.title, entries: signed },
      { title: knows.title, entries: known },
      { title: calls.title, entries: heard },
      { title: videos.title, entries: filmed },
    ],
  })

  const { downloadZip } = await import('client-zip')
  async function* all() {
    yield { name: `${words.everything}.html`, input: page }
    if (mineNow() !== NOTHING_YET) yield { input: myFile(mineWords(language).move.fileName) }
    for (const { name, at, input } of files) {
      const film = await input()
      // Deleted in another window meanwhile.
      if (film) yield { name, lastModified: new Date(at), input: film }
    }
  }
  const zip = await downloadZip(all()).blob()
  return new File([zip], `${words.fileName} ${new Date().toISOString().slice(0, 10)}.zip`, { type: 'application/zip' })
}

export function SaveAll({ language, words }: { language: Language; words: FrameWords['kept'] }) {
  const { saveFile } = useDevice()
  const [step, setStep] = useState<'rest' | 'saving' | 'failed'>('rest')
  const save = async () => {
    setStep('saving')
    try {
      await saveFile(await everythingIn(language))
      setStep('rest')
    } catch {
      setStep('failed')
    }
  }
  return (
    <TextButton onClick={() => void save()} disabled={step === 'saving'} aria-live="polite">
      {step === 'saving' ? words.saving : step === 'failed' ? words.notSaved : words.save}
    </TextButton>
  )
}
