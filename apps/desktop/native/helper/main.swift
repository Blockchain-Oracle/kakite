// Puts Kakite's own microphone into this Mac, or takes it out. The Mac asks for the password first, and it says "Kakite" there because that's what this program is called.
// It's a program of its own, because the Mac wants to be asked on a main thread, and the app's would stand still for as long as somebody types a password.
//   Kakite in      Kakite out
import Foundation

/// The Mac's own folder. No other program gets in there.
let quiet = "/private/var/root", place = "/Library/Audio/Plug-Ins/HAL", its = "\(place)/Kakite Microphone.driver", id = "dev.blockchainoracle.signing.microphone"
/// What the app is told: it's done, they pressed Cancel, it didn't work, or it isn't ours.
enum Ends: Int32 { case done = 0, wrong = 2, cancelled = 3, notOurs = 4 }
func end(_ how: Ends) -> Never { exit(how.rawValue) }

/// Whoever signed this very program. Nothing that somebody else signed is ever put into the Mac.
func ourTeam() -> String? {
  var me: SecCode?, still: SecStaticCode?, says: CFDictionary?
  guard SecCodeCopySelf([], &me) == errSecSuccess, let me, SecCodeCopyStaticCode(me, [], &still) == errSecSuccess, let still,
    SecCodeCopySigningInformation(still, SecCSFlags(rawValue: kSecCSSigningInformation), &says) == errSecSuccess else { return nil }
  return (says as? [String: Any])?[kSecCodeInfoTeamIdentifier as String] as? String
}
func inShell(_ words: String) -> String { "'" + words.replacingOccurrences(of: "'", with: "'\\''") + "'" }

// The sound service starts itself again at once, and finds it then. Sound stops for that moment, and calls find their way back by themselves.
let startsAgain = "{ /usr/bin/killall coreaudiod || true; }", script: String, asks: String
switch CommandLine.arguments.dropFirst().first {
case "in":
  // Beside this program, inside the app. Nobody says from where.
  guard let from = Bundle.main.executableURL?.resolvingSymlinksInPath().deletingLastPathComponent().deletingLastPathComponent().appending(path: "Resources/Kakite Microphone.driver").path(percentEncoded: false), FileManager.default.fileExists(atPath: from) else { end(.wrong) }
  guard let team = ourTeam() else { end(.notOurs) }
  let isOurs = "=anchor apple generic and identifier \"\(id)\" and certificate leaf[subject.OU] = \"\(team)\""
  // It's copied to where nobody but the Mac itself can change it, and looked at there. Only then does it go where the sound service finds it, in one move.
  script = """
    set -e
    new=$(/usr/bin/mktemp -d \(inShell(quiet))/kakite.XXXXXXXX)
    trap '/bin/rm -rf "$new"' EXIT
    made="$new/Kakite Microphone.driver"
    /usr/bin/ditto --noqtn --noacl --norsrc \(inShell(from)) "$made"
    [ -z "$(/usr/bin/find "$made" ! -type f ! -type d)" ] || exit 77
    /usr/sbin/chown -R root:wheel "$made"
    /bin/chmod -R -N "$made"
    /bin/chmod -R u=rwX,go=rX "$made"
    /usr/bin/codesign --verify --strict -R \(inShell(isOurs)) "$made" || exit 77
    /bin/mkdir -p \(inShell(place))
    /bin/rm -rf \(inShell(its))
    /bin/mv "$made" \(inShell(place))/
    \(startsAgain)
    """
  asks = "Kakite puts its own microphone into this Mac, so a call can hear it speak for you."
case "out":
  script = "/bin/rm -rf \(inShell(its)) && \(startsAgain)"
  asks = "Kakite takes its microphone out of this Mac."
default: end(.wrong)
}
func inScript(_ words: String) -> String { "\"" + words.split(separator: "\n").joined(separator: "; ").replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "\\\"") + "\"" }
#if TRY
print(script)
exit(0)
#else
var trouble: NSDictionary?
NSAppleScript(source: "do shell script \(inScript(script)) with prompt \(inScript(asks)) with administrator privileges")?.executeAndReturnError(&trouble)
switch trouble?[NSAppleScript.errorNumber] as? Int {
case nil: end(.done)
case -128: end(.cancelled)
case 77: end(.notOurs)
default: end(.wrong)
}
#endif
