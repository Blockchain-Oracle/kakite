// What somebody has just opened, read without a press of theirs. Only once they've said yes to exactly that, only when nothing of Kakite's is there, and never where it mustn't look.
// It stays in the computer: the rules that read it are ours, and no AI hears of it.
import AppKit
@preconcurrency import ApplicationServices

struct GlanceAt: Decodable {
  let never: Never
  /// Apps and sites that have a name of their own with us.
  let apps: [String: String], sites: [String: String]
  let browsers: [String]
  /// What's in there is for a machine.
  let notIn: [String]
  let idle: Double
}
struct Glance: Encodable {
  let pid: pid_t, id: String
  let app: String?
  /// What they call it: the app, or the website it is in a browser.
  let name: String
  let look: Look
}

/// Their key never waits for a look nobody asked for.
final class Glancing: @unchecked Sendable {
  static let shared = Glancing()
  private let lock = NSLock()
  private var now = 0
  func begin() -> Int { lock.withLock { now += 1; return now } }
  func stop() { lock.withLock { now += 1 } }
  func isStill(_ mine: Int) -> Bool { lock.withLock { now == mine } }
}

/// Not on `line`: it waits there for each of its two parts, so that a key can come in between.
func glance(_ rules: GlanceAt) -> Glance? {
  let mine = Glancing.shared.begin(), isWanted = { Glancing.shared.isStill(mine) }
  guard let (pid, running, id) = atRest(rules.never, rules.idle), !isForMachines(running, rules.notIn) else { return nil }
  let isInBrowser = rules.browsers.contains(id) || isBrowser(pid)
  let isThere = line.sync { () -> Bool in
    guard isWanted() else { return false }
    let now = place(in: pid)
    guard now.cursor != .password, leftOut(now, by: rules.never) == nil,
      !isInBrowser || !privateWindows.contains(where: now.title.localizedCaseInsensitiveContains) else { return false }
    held = now
    return true
  }
  guard isThere else { return nil }
  let seen = look(LookAt(never: rules.never, mouse: nil, ring: nil), isWanted: isWanted)
  guard isWanted(), seen.leftOut == nil, seen.frame != nil, !seen.pieces.isEmpty, !isTypingHidden(),
    !seen.pieces.contains(where: { $0.kind == "password box" }),
    onMain({ inFront()?.processIdentifier }) == pid else { return nil }
  let name = isInBrowser ? seen.site?.lowercased() : running.localizedName
  guard let name, !name.isEmpty else { return nil }
  return Glance(pid: pid, id: id, app: isInBrowser ? rules.sites[name] : rules.apps[id], name: name, look: seen)
}
