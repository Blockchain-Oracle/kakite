// A message, a photo of one, or a file, turned into English text. For reading it to them, and for answering it.
import { LETTERS, LETTER_FILES, MOST_FILE_BYTES, MOST_TO_READ, PHOTO_SIDE } from '@app/core/constants/reading'
import { LANGUAGES } from '@app/core/i18n'
import { openLetter } from '@app/core/reading/api'
import type { Letter, LetterRequest } from '@app/core/reading/contract'
import { isSurelyEnglish } from '@app/core/reading/english'
import type { Call } from '@app/core/signing/ask'
import { SigningError } from '@app/core/signing/contract'

const asBase64 = async (file: Blob) => {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let text = ''
  for (let at = 0; at < bytes.length; at += 32_768) text += String.fromCharCode(...bytes.subarray(at, at + 32_768))
  return btoa(text)
}

/** Drawn again, smaller. That also leaves behind where and when it was taken. */
async function smaller(photo: Blob) {
  const picture = await createImageBitmap(photo).catch((cause: unknown) => {
    throw new SigningError('bad-video', { cause })
  })
  const scale = Math.min(1, PHOTO_SIDE / Math.max(picture.width, picture.height))
  const canvas = new OffscreenCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale))
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.86 })
}

const PDF = LETTER_FILES[3]
const JPEG = LETTER_FILES[0]

async function asRequest(file: Blob): Promise<LetterRequest> {
  if (file.size > MOST_FILE_BYTES) throw new SigningError('too-long')
  return { type: file.type === PDF ? PDF : JPEG, data: await asBase64(file) }
}

/** What needs nobody's help: it's English already, or the example, which comes with its English. */
export function atOnce(text: string): Letter | undefined {
  if (text.length > MOST_TO_READ) return undefined
  const language = LANGUAGES.find((id) => id !== 'en' && LETTERS[id] === text)
  if (language) return { english: LETTERS.en, original: text, language }
  return isSurelyEnglish(text) ? { english: text.trim() } : undefined
}

export async function fromText(text: string, call: Call): Promise<Letter> {
  if (text.length > MOST_TO_READ) throw new SigningError('too-long')
  return atOnce(text) ?? openLetter({ text }, call)
}

/** A photo, a PDF or a plain text file. `onPhoto` hears of the picture before it's read, so they can see it's the right one. */
export async function fromFile(file: File, { onPhoto, ...call }: Call & { onPhoto?: (small: Blob) => void }): Promise<Letter> {
  if (file.type.startsWith('text/')) return fromText(await file.text(), call)
  const small = file.type === PDF ? file : await smaller(file)
  if (small !== file) onPhoto?.(small)
  return openLetter(await asRequest(small), call)
}
