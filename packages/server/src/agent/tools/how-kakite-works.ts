// What Kakite itself can do, and where something in it is changed.
import { HELP_PARTS, helpFor } from '@kakite/core/help/help'
import { tool } from '../tool.ts'

export const howKakiteWorks = tool({
  name: 'how_kakite_works',
  description:
    'What Kakite itself can do, and where something in it is changed. Look here whenever they ask about you, or want you to be different: who signs to them, how fast, their camera, their keys, languages, what you may see, deleting their data. "about": the part that fits. It then lies under your answer with its switches, so only say in a sentence or two what to press there. "all": what you can do altogether, with nothing under it. Say only what stands there.',
  takes: { about: { type: 'string', enum: [...HELP_PARTS, 'all'] } },
  looks: true,
  isPrivate: false,
  gives: (output) => [output],
  run: (_job, _call, args) => ({ parts: helpFor(String(args.about ?? '')) }),
})
