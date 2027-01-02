// Where a file of theirs lies, in words, and what on their computer isn't theirs at all.
/** A thing that looks like one file, and is full of others. */
const A_PACKAGE =
    /\.(?:app|bundle|framework|plugin|kext|photoslibrary|musiclibrary|tvlibrary|imovielibrary|fcpbundle|logicx|band|xcodeproj|xcarchive|playground|lproj)$/i,
  /** What a tool fetched or made for itself. */
  OF_TOOLS = new Set(['node_modules', 'DerivedData', 'Pods', '__pycache__', '.Trash'])
/** `inside`: the folders it lies in, one in the other. */
export const isTheirFile = (inside: readonly string[], name: string) =>
  !name.startsWith('.') && !inside.some((one) => one.startsWith('.') || OF_TOOLS.has(one) || A_PACKAGE.test(one))

const CALLED: Record<string, string> = { 'com~apple~CloudDocs': 'iCloud Drive' },
  /** "GoogleDrive-somebody@example.com". Whose it is they know themselves. */
  A_CLOUD = /^(GoogleDrive|OneDrive|Dropbox|Box)-.*$/,
  CLOUDS: Record<string, string> = { GoogleDrive: 'Google Drive' }
/** As people say it. */
export function asFolder(name: string) {
  const cloud = A_CLOUD.exec(name)?.[1]
  return CALLED[name] ?? (cloud && (CLOUDS[cloud] ?? cloud)) ?? name
}
