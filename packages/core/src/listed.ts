/** "Slack, Gmail and Notion". */
export const listed = (all: readonly string[]) =>
  [all.slice(0, -1).join(', '), all.at(-1)].filter(Boolean).join(' and ')
