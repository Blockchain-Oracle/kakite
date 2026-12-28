// The places and settings that aren't built yet. They open, and they say so.
export const NotYet = () => <p className="soft not-yet">Not built yet.</p>

const Place = ({ name }: { name: string }) => <><header className="head"><h1>{name}</h1></header><NotYet /></>
export const Talk = () => <Place name="Talk" />
export const Apps = () => <Place name="Apps" />
