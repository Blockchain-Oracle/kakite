import type { MineWords } from '@app/core/i18n/mine'
import { COMMANDS, TO_SIGN } from '@app/core/mine/commands'
import { Group } from '../components/group'

/** Signs that change the text instead of adding to it. Written out, because nobody would guess them. */
export const FixIt = ({ words: { fix }, canSend }: { words: MineWords; /** Only the Mac app can press send in somebody's app. */ canSend: boolean }) => (
  <Group name={fix.group} body={fix.body}>
    {COMMANDS.filter((command) => canSend || command !== 'send').map((command) => (
      <li key={command} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3">
        <span lang="en" className="text-card font-medium">
          {TO_SIGN[command]}
        </span>
        <span className="text-body text-ink-quiet">{fix.does[command]}</span>
      </li>
    ))}
  </Group>
)
