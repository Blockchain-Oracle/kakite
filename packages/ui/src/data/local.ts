export function readLocal(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
export function writeLocal(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* Private windows can forget this visit. */ }
}

export const suggestions = 'kakite-suggestions'
export const suggestionsAllowed = () => readLocal(suggestions) !== 'no'
