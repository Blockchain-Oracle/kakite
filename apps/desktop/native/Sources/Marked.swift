// They mark words they can only read, so Kakite can say that it would sign them. Only how many letters: the words never leave this file, and aren't kept in it.
import AppKit
@preconcurrency import ApplicationServices

@MainActor final class Marking {
  static let shared = Marking()
  private var watcher: Any?
  private var from = NSPoint()
  /// Less than that is a click with a hand that isn't quite still.
  private let least = 6.0

  func watch(_ isOn: Bool) {
    if let watcher { NSEvent.removeMonitor(watcher) }
    watcher = nil
    guard isOn else { return }
    watcher = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .leftMouseUp]) { [weak self] event in self?.hear(event) }
  }

  /// Across the words, or two clicks on one of them.
  private func hear(_ event: NSEvent) {
    let at = NSEvent.mouseLocation
    if event.type == .leftMouseDown { from = at }
    else if event.clickCount > 1 || hypot(at.x - from.x, at.y - from.y) >= least { tell(.marked) }
  }
}

struct MarkedQuery: Decodable {
  let never: Never
  /// What's in there is for a machine.
  let notIn: [String]
  /// So many letters, or it isn't worth signing.
  let least: Int
  let idle: Double
}

/// The app they marked something in. Nothing in a box of theirs: that they want to change, or take away.
/// Only on `line`.
func markedPlace(_ rules: MarkedQuery) -> pid_t? {
  guard let (pid, running, _) = atRest(rules.never, rules.idle), !isForMachines(running, rules.notIn) else { return nil }
  let its = place(in: pid)
  guard its.cursor != .password, leftOut(its, by: rules.never) == nil,
    !privateWindows.contains(where: its.title.localizedCaseInsensitiveContains),
    // An address that can't be read may be a bank's.
    !isBrowser(pid) || site(around: its.focused) != nil,
    let marked = selected(in: its.focused, isBox: its.cursor == .box), !marked.canChange,
    marked.words.count(where: \.isLetter) >= rules.least else { return nil }
  return pid
}
