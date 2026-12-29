// The places and settings that aren't built yet. They open, and they say so.
import { PageHead } from '../frame/page-head.tsx'

export const NotYet = () => <p className="soft not-yet">Not built yet.</p>

export const Talk = () => <><PageHead place="talk" name="Talk" /><NotYet /></>
