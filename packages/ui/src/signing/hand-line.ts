// The line a person's hands draw while they sign. It says "I can see you" without guessing a single word.

export const LINE = { width: 1000, height: 100 } as const

/** Up is up: 0 is a hand at rest, 1 is a hand by the face. */
export function linePath(heights: readonly number[], { width, height }: { width: number; height: number } = LINE, pad = 6) {
  if (heights.length < 2) return ''
  const step = width / (heights.length - 1)
  const at = (i: number) => ({ x: i * step, y: pad + (1 - (heights[i] ?? 0)) * (height - pad * 2) })
  const first = at(0)
  let path = `M${first.x.toFixed(1)} ${first.y.toFixed(1)}`
  for (let i = 1; i < heights.length - 1; i++) {
    const here = at(i)
    const next = at(i + 1)
    path += `Q${here.x.toFixed(1)} ${here.y.toFixed(1)} ${((here.x + next.x) / 2).toFixed(1)} ${((here.y + next.y) / 2).toFixed(1)}`
  }
  const last = at(heights.length - 1)
  return `${path}L${last.x.toFixed(1)} ${last.y.toFixed(1)}`
}
