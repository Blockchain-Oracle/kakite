// One thing about to happen in a connected app, as our server lays it out and our two apps show it.
// It's the same card for every app: nothing here knows what the app or the action is.
import * as z from 'zod/mini'
import { DEEPEST } from '../constants/connected.ts'
import { appSlug } from './contract.ts'

/** "goes": who or where it ends up. It always stands on top. "code": only a computer can read it. */
export const ROLES = ['goes', 'when', 'code', 'long', 'plain'] as const
export type Role = (typeof ROLES)[number]
/** Where a value came from, worked out by our server. "app": it stood in something we looked at there. "nowhere": in nothing anybody signed, wrote or kept. */
export const ORIGINS = ['signed', 'typed', 'screen', 'memory', 'app', 'nowhere'] as const
export type Origin = (typeof ORIGINS)[number]
/** How it can be changed on the card. "day" has no hour, "moment" has one. "fixed": it can only be signed again. */
export const BOXES = ['words', 'number', 'day', 'moment', 'yes-no', 'pick', 'fixed'] as const
export type Box = (typeof BOXES)[number]

/** Where the value stands in what's sent: "start", then "time", then 0 for the first of a list. */
const path = z.array(z.union([z.string(), z.number()])).check(z.minLength(1), z.maxLength(DEEPEST))
export type Path = z.infer<typeof path>

export const field = z.object({
  path,
  /** What the app calls it. */
  label: z.string(),
  role: z.enum(ROLES),
  text: z.string(),
  /** What it is now, where this takes its place. */
  was: z.optional(z.string()),
  /** For a code: what it stands for, from where we found it. */
  named: z.optional(z.string()),
  origin: z.enum(ORIGINS),
  /** The pieces of it that came from there, when the rest was signed. */
  pieces: z.array(z.string()),
  /** The names of the apps it stood in. */
  apps: z.optional(z.array(z.string())),
  /** The app does this anyway, or it's only for the computer. */
  isUsual: z.boolean(),
  box: z.enum(BOXES),
  options: z.optional(z.array(z.string())),
})
export type Field = z.infer<typeof field>

/** Which word stands on the key. */
export const PRESSES = ['send', 'add', 'change', 'do'] as const
export type Press = (typeof PRESSES)[number]

export const act = z.object({
  kind: z.literal('act'),
  /** Stays the same however often it's changed, so only one of its versions can ever happen. */
  id: z.string(),
  app: z.object({ slug: appSlug, name: z.string(), /** Where the app itself opens, to look in it. */ site: z.optional(z.url({ protocol: /^https$/ })) }),
  /** The app's own name for it: "Send email". */
  title: z.string(),
  press: z.enum(PRESSES),
  fields: z.array(field),
  /** Proof that this is what our server laid out. Without it nothing happens. */
  seal: z.string(),
})
export type Act = z.infer<typeof act>

const seal = z.string().check(z.maxLength(200_000))
export const changeRequest = z.object({ seal, path, text: z.string().check(z.maxLength(50_000)) })
export type ChangeRequest = z.infer<typeof changeRequest>
/** It's laid out again, or the app doesn't take that. */
export const changedAct = z.union([z.object({ act }), z.object({ wrong: z.string() })])
export type ChangedAct = z.infer<typeof changedAct>

export const doRequest = z.object({ seal, /** They were told that it may have happened already, or that it's from a while ago, and want it all the same. */ isAgain: z.optional(z.boolean()) })
/** How it went, in the only ways that change what we say. "late": the card is too old. "going": another press is at it right now. */
export const WENT = ['done', 'ended', 'notAllowed', 'busy', 'failed', 'unsure', 'late', 'going'] as const
export type Went = (typeof WENT)[number]
export const wentHow = z.object({ how: z.enum(WENT), /** Where it can be seen in that app. */ link: z.optional(z.string()) })
export type WentHow = z.infer<typeof wentHow>
