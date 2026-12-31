// The screen stays on while somebody needs it.
/** A phone that stands between two people doesn't go dark in the middle of it. */
export function staysAwake() {
  let lock: WakeLockSentinel | undefined,
    isOver = false
  const ask = () => {
    if (!document.hidden && !isOver)
      void navigator.wakeLock
        ?.request('screen')
        .then((got) => {
          if (isOver) void got.release()
          else lock = got
        })
        .catch(() => {})
  }
  ask()
  document.addEventListener('visibilitychange', ask)
  return () => {
    isOver = true
    document.removeEventListener('visibilitychange', ask)
    void lock?.release().catch(() => {})
  }
}
