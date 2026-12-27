// One picture of a window they pick themselves. The sharing stops before the picture is even read.
export const canShowWindow = () => typeof navigator !== 'undefined' && 'mediaDevices' in navigator && 'getDisplayMedia' in navigator.mediaDevices && !/Mobi|Android/i.test(navigator.userAgent)

const SETTLES_MS = 350

/** Nothing if they changed their mind. */
export async function stillOfWindow(): Promise<File | undefined> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'window' }, audio: false }).catch(() => undefined)
  if (!stream) return undefined
  try {
    const video = document.createElement('video')
    video.muted = true
    video.srcObject = stream
    await video.play()
    // The browser's own picker is still fading out in the first pictures.
    await new Promise((done) => setTimeout(done, SETTLES_MS))
    const canvas = new OffscreenCanvas(video.videoWidth, video.videoHeight)
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    video.srcObject = null
    return new File([await canvas.convertToBlob({ type: 'image/png' })], 'window.png', { type: 'image/png' })
  } finally {
    for (const track of stream.getTracks()) track.stop()
  }
}
