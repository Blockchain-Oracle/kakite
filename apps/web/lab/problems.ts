// What the lab page says when something fails: the words of capability-graph.yaml, then what to do here.
const SENTENCES: Record<string, string> = {
  NotAllowedError: 'This page can’t use your camera. Allow it in your browser, or choose a clip.',
  NotFoundError: 'No camera found. Plug one in, or choose a clip.',
  NotReadableError: 'Another app is using your camera. Close it there, then press Start.',
  'not-allowed': 'Sign-Speak refused our pass. Check the key in the secrets file.',
  busy: 'Live reading is busy. Wait a moment, then press Start.',
  'no-credit': 'The Sign-Speak credit is used up. Nothing can be read until it renews.',
  'bad-video': 'Sign-Speak couldn’t open this video. Try another clip.',
  'too-long': 'This video is too long. Use one under a minute.',
  offline: 'You’re offline. Reconnect, then press Start.',
  'too-slow': 'No answer in time. Press Start to try again.',
  lost: 'The connection dropped. Press Start to try again.',
  'nothing-seen': 'We didn’t see any signing. Keep your hands in the picture and try again.',
}

/** `problem` is one of our own failures, a browser camera error, or anything else that was thrown. */
export function sentenceFor(problem: unknown) {
  const code = problem instanceof Error ? (SENTENCES[problem.name] ? problem.name : problem.message) : String(problem)
  return SENTENCES[code] ?? `Something broke (${code}). Press Start to try again.`
}
