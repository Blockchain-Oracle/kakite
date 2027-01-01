/** As far as anybody says them on a clock. */
export const NUMBERS = 'one two three four five six seven eight nine ten eleven twelve'.split(' ')
/** "three", and "14". */
export const wordsFor = (n: number) => NUMBERS[n - 1] ?? String(n)
