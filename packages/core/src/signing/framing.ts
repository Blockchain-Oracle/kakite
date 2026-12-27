/** Where a face is in a film held upright: well above the middle. */
const ABOVE_MIDDLE = 0.2

/** The part of a film that fits a small picture, with the face still in it. Whole pixels, always inside the film: anything else is refused by what cuts it out. */
export function faceFrame(film: { width: number; height: number }, picture: { width: number; height: number }) {
  const scale = Math.min(film.width / picture.width, film.height / picture.height)
  const [width, height] = [Math.floor(picture.width * scale), Math.floor(picture.height * scale)]
  return { left: Math.floor((film.width - width) / 2), top: Math.floor((film.height - height) * ABOVE_MIDDLE), width, height }
}
