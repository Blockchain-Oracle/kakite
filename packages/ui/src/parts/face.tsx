// The palette from the Library prototype. A name keeps its colour as the
// list is sorted, filtered and opened, without fetching third-party photos.
const multiplier = 53
const colours = ['#6b5a1e', '#8a3d62', '#a4532f', '#5b4b9a', '#0b7a75', '#2f5f8a', '#7a4a1f', '#3f5d3a', '#6a3f7d']
export function faceOf(name: string) {
  const label = name.trim()
  const n = [...label.toLowerCase()].reduce((sum, ch) => (sum * multiplier + ch.charCodeAt(0)) % colours.length, 0)
  return { initial: [...label][0]?.toUpperCase(), colour: colours[n]! }
}

/** A few beside each other, and none looks like another. Each keeps its own colour when nobody before it has it. */
export function apart(names: readonly string[]) {
  const taken = new Set<string>()
  return names.map((name) => {
    const own = faceOf(name).colour,
      free = taken.has(own) ? (colours.find((one) => !taken.has(one)) ?? own) : own
    taken.add(free)
    return free
  })
}

// Only locally supported letters go to the link image renderer. It can
// otherwise fetch a font or emoji from an outside server.
export function previewFace(name: string) {
  const { initial, colour } = faceOf(name)
  const letter = initial?.normalize('NFD').replace(/\p{M}/gu, '')
  return { letter: letter && /^[A-Z0-9]$/.test(letter) ? letter : undefined, colour }
}

export function Face({ name, colour }: { name: string; colour?: string | undefined }) {
  const its = faceOf(name)
  return (
    <span className="face" aria-hidden style={{ backgroundColor: colour ?? its.colour }}>
      {its.initial}
    </span>
  )
}
