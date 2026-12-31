// The window and the real notch share an origin. Only send the lesson
// state, never a frame, a transcript or an instruction to start a camera.
type Signal = 'show' | 'hide' | 'pinned'
export function lessonChannel(onSignal: (event: Signal) => void) {
  const bus = new BroadcastChannel('kakite-first-lesson')
  bus.addEventListener('message', (event) => onSignal(event.data))
  return { signal: (event: Signal) => bus.postMessage(event), close: () => bus.close() }
}
