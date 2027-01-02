// A name said for whoever wrote, when nobody in their list is called that: "Fern", "The New York Times". Gmail looks for it in who an email is from.
import { z } from 'zod'

/** Words that stand where a name would, and whom or what they mean somebody has to think about: "from him", "from last week", "from my bank". */
const NOT_A_SENDER =
    /^(?:he|she|they|him|her|them|it|i|me|you|we|us|who|people|every(?:body|one)|some(?:body|one)|any(?:body|one)|(?:the )?(?:shops?|stores?)|today|yesterday|(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|\d+)$/i,
  ABOUT_ONE =
    /^(?:[Tt]he|[Mm]y|[Oo]ur|[Hh]is|[Hh]er|[Tt]heir|[Tt]his|[Tt]hat|[Tt]hese|[Tt]hose|[Ll]ast|[Aa]ll|[Aa]ny|[Aa]n?|[Bb]efore|[Aa]fter) \p{Ll}/u
export const Sender = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((one) => !NOT_A_SENDER.test(one) && !ABOUT_ONE.test(one))
