import { CircleUser, ShieldCheck, Type, Video } from 'lucide-react'
import { Button } from '../parts/button.tsx'
import { Task } from '../parts/task.tsx'

/** Everything that happens to somebody's video, in four lines. */
export const VideoLines = () => (
  <ul className="lines">
    <li>
      <Video size={22} aria-hidden />
      Sign-Speak reads it. That’s how I know what you signed.
    </li>
    <li>
      <ShieldCheck size={22} aria-hidden />I don’t keep it. If it can’t be read yet, it waits on this device, and goes
      once it’s read.
    </li>
    <li>
      <CircleUser size={22} aria-hidden />
      Sign-Speak may keep a copy for good, and learn from it.
    </li>
    <li>
      <Type size={22} aria-hidden />
      OpenAI gets the words, never the video.
    </li>
  </ul>
)

export const AllOfIt = ({ open, close }: { open: boolean; close: () => void }) => (
  <Task title="Your video" open={open} close={close}>
    <VideoLines />
    <div className="end">
      <Button onClick={close}>That’s fine</Button>
    </div>
  </Task>
)
