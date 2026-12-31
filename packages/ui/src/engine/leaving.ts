// For what still stands at the top of a file and belongs to whoever is here: it's forgotten when they leave. A part of the engine asks `engine.me.whenLeft` instead, and every store that moves into the engine leaves this list.
const forgetting: (() => void)[] = []
export const whenLeft = (forget: () => void) => {
  forgetting.push(forget)
}
export const forgetAll = () => {
  for (const forget of forgetting) forget()
}
