// Hands the sound of a microphone over in pieces of a tenth of a second. It runs beside the sound, so a busy page never loses any.
const PIECE = 1_600
registerProcessor('listener', class extends AudioWorkletProcessor {
  constructor() { super(); this.piece = new Float32Array(PIECE); this.at = 0 }
  process([[one] = []]) {
    if (!one) return true
    for (let from = 0; from < one.length;) {
      const count = Math.min(one.length - from, PIECE - this.at)
      this.piece.set(one.subarray(from, from + count), this.at)
      this.at += count
      from += count
      if (this.at === PIECE) { this.port.postMessage(this.piece, [this.piece.buffer]); this.piece = new Float32Array(PIECE); this.at = 0 }
    }
    return true
  }
})
