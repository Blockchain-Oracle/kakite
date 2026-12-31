// Does somebody sound angry? The sound model gives 1,024 numbers for each moment, and this weighs them. It's a guess, and it's only ever shown as one.
// It says nothing by itself, only against how the same person usually sounds: some people always sound a bit like this.
// The weights are from 2,091 sentences by 91 actors and three real meetings: context/plan/23-more-than-one-person.md.
import { ANGER } from './numbers.ts'

const BY = 0.01180427
/** One small number for each of the model's, from -127 to 127. */
const WEIGHTS =
  '5v4W7zz+1dfzFdTXxu8KAgLnH+78BUb4SyvvDwFB9AAYKAL/EAUAEA/1DhcG3QICCgoXAxYAABLdGQEEAfny+vzgCgACA/cqBwcL8QAD8fwYHhsYDwL/CwXTAvsA4dkpAPzDBg4T+vgq++gXDgwE5/jo/w4S2hcdGRYlTykDMRcB9QIA+gAiAgMKCBcnKwAQ6CEI0AMN7ggUAPsG9voq+wISARbN1hE4/QAGAPH6/wUXGgAB9f1DGeId2rDOsQAjBfAeG/EBAQD2DwrC4w39EQ30AgMn8gDjIBj8FwIDAewwDAb+HOwFEgUA+vPh6QAR8AEOAKErC/83txj4CP8LDgAGDsoMBg8UARfnCPsHCREM+wP2CuwAFg0c5ggIAPb65gcTIvP1AK/dAS0SCQD+NAAG1wI+BAUoX+gB3/HPNwkAB/UoIwT2BsEBAzMAABAB/trqAfMButD6AAYM4+8f8OMoEwUAJO71ChFIACYAAA7xAR/b4hAEMvn2/QD5AOIABdwHKAfdEN4CBwwR4/8FAgAO/gzG9iQAAc798AUBF+WuBv8CAPbpEhIUAPEG/zwCABEWGhATEQPrRwsKrfgqugH1Ow0ZClbY1x7m+v0k3wu+B/EUDwEBAOjl1wLwE9X7BxPb/+YISRHpFzAiCwP39hpQKroj6iIdAC4AEwAE1BsAAQ8EEfscAgAGCOwAwQEMFBQe+fHzC+EALyUKycoCAPMR8/ABDQ7+EQbrFenu2f7qBhQK1Afa5d8M9vob+wElAA0EFAQVBDX0FvUIDhMAAAAd3QoABgYG7AAEBQEJBfgr3hvtBPwAGvy5CQbnBf397wH9ABsA8n8Nzg0HEx0j8f/p8QD/7v/YAA3g+QIHAAAD/QD2AOMFCfb7CQNDDfEKBvHnCupsAwr1NQX36wEmAAAVDfUbIAneEycPlPAFAQkc/gAC8ADvAgAmGOrlAPD+4xE5C8sBCAcE3fsA8QoJBMYJ/wwB+v7l3Szc8vzkDxn49gjiBtkCMADUC9sMB+D9IwARAAcBQAIDAAUAAAEIBvr11Pn0AAEBNvH+BAQdLxQC6QD5yZ4bwMMTDfz3ADMKAAAABhQABOT+CgXMAAAGwALpHPoBwx8ZGx3yGPma/Qzp3gYKBsMHHwD+Nx7yA/MAABwezPIA7u7OEO9GGt36Gr39CgL26hIACNMG+8sBzv/yBOXzEwTkCgSyFAH8A93eANDBBxkACQAB9PEA7ggSCB341AIiAAwp8wBB9xoQAAniBent0/0/7+oQAfzs5j4HANoDDf0CBQf2IgPqxAMB8u79GR3uAx0G7QYE8insdrfwEAvV6Qbx8QoACPQ19ekDEwALAwgAA/r19Q8B7TEe6g=='
let weights: Int8Array | undefined
const weighed = () => (weights ??= Int8Array.from(atob(WEIGHTS), (one) => one.codePointAt(0)!))

/** One moment: the higher, the angrier. */
export function angerIn(inside: ArrayLike<number>): number {
  const its = weighed()
  let sum = 0
  for (let i = 0; i < its.length; i += 1) sum += its[i]! * Math.log1p(Math.max(0, inside[i] ?? 0))
  return sum * BY
}

/** `now`: the moments of what they just said. `usual`: the same person's others. One moment alone can be a cough, so it takes two after one another. */
export function isAngry(now: readonly number[], usual: readonly number[]): boolean {
  if (usual.length < ANGER.knowsAfter) return false
  // The middle one, and not all of them together: else somebody who stays angry would soon count as somebody who always sounds like that.
  const middle = usual.toSorted((a, b) => a - b)[Math.floor(usual.length / 2)]!
  return now.some((one, i) => i > 0 && one - middle > ANGER.over && now[i - 1]! - middle > ANGER.over)
}

/** Where a computer may not guess what somebody feels from their voice at work or at school. Kakite can't know where they are, so there it only does it when they ask. The same when nobody knows the country. */
const ASKS_FIRST = 'AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK'.split(
  ' ',
)
export const guessesAnger = (country: string | undefined) => country !== undefined && !ASKS_FIRST.includes(country)
