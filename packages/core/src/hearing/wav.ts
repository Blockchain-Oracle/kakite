// A sound as a file that everybody can open: one voice, in whole numbers of two bytes.
const HEAD_BYTES = 44,
  A_NUMBER_BYTES = 2,
  LOUDEST = 32_767

/** `sound`: from -1 to 1, so many numbers a second. */
export function wavOf(sound: Float32Array, rate: number) {
  const bytes = sound.length * A_NUMBER_BYTES,
    file = new DataView(new ArrayBuffer(HEAD_BYTES + bytes))
  const letters = (at: number, words: string) =>
    [...words].forEach((one, i) => file.setUint8(at + i, one.codePointAt(0)!))
  letters(0, 'RIFF')
  file.setUint32(4, HEAD_BYTES - 8 + bytes, true)
  letters(8, 'WAVEfmt ')
  file.setUint32(16, 16, true)
  file.setUint16(20, 1, true)
  file.setUint16(22, 1, true)
  file.setUint32(24, rate, true)
  file.setUint32(28, rate * A_NUMBER_BYTES, true)
  file.setUint16(32, A_NUMBER_BYTES, true)
  file.setUint16(34, A_NUMBER_BYTES * 8, true)
  letters(36, 'data')
  file.setUint32(40, bytes, true)
  sound.forEach((one, i) =>
    file.setInt16(HEAD_BYTES + i * A_NUMBER_BYTES, Math.max(-1, Math.min(1, one)) * LOUDEST, true),
  )
  return new Blob([file], { type: 'audio/wav' })
}
/** How long one of these is, from its size alone. */
export const secondsIn = (bytes: number, rate: number) => Math.max(0, bytes - HEAD_BYTES) / (rate * A_NUMBER_BYTES)
