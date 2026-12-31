// Chromium 155 and 156 sometimes ask for the words and then drop them, because they count one change of the clipboard twice. Electron 45 is
// built on that, so Slack and Claude have it too. Chromium 157 is right again. The same keys once more help: by then the clipboard has rested.
// Where it was read: context/research/writing-into-apps.md, part 2. Tried with `pnpm write electron/drops` and `electron/drawn`.
import AppKit
@preconcurrency import ApplicationServices

/// After each try the box gets this long to show something. A busy page says it late, and the words twice would be worse than not at all.
private let looksFor: [TimeInterval] = [0.4, 0.5, 0.6]
private let leastSide: CGFloat = 8
private let parentsToAsk = 4
/// Code editors, terminals and Google Docs catch the keys in a hidden box and draw the words somewhere else. That box says the same before and after.
private let drawsElsewhere = ["monaco", "inputarea", "edit-context", "helper-textarea", "texteventtarget", "codemirror", "ace_text-input"]

private func size(of box: AXUIElement) -> CGSize? {
  guard let found = read(box, kAXSizeAttribute), CFGetTypeID(found) == AXValueGetTypeID() else { return nil }
  var size = CGSize.zero
  return AXValueGetValue(found as! AXValue, .cgSize, &size) ? size : nil
}
/// Flutter has a box without a size, and shows nothing of what's in it.
func hasNoSize(_ box: AXUIElement) -> Bool { size(of: box).map { $0.width < 1 || $0.height < 1 } ?? false }

/// Is what this box says also what they see? Only on `line`.
func showsItsWords(_ box: AXUIElement) -> Bool {
  guard isInPage(box) else { return !hasNoSize(box) }
  guard let size = size(of: box), size.width >= leastSide, size.height >= leastSide else { return false }
  var here: AXUIElement? = box
  for _ in 0..<parentsToAsk {
    guard let one = here else { break }
    let names = ((read(one, "AXDOMClassList") as? [String] ?? []) + [textOf(one, "AXDOMIdentifier") ?? ""]).joined(separator: " ").lowercased()
    if drawsElsewhere.contains(where: names.contains) { return false }
    here = part(kAXParentAttribute, of: one)
  }
  return true
}

/// By where the app is. Only touched on `line`.
nonisolated(unsafe) private var known: [URL: Bool] = [:]
/// Is it built on a Chromium that drops them? It's read from the app's own folder, so no list of apps is needed.
func losesPastes(_ app: pid_t) -> Bool {
  guard let bundle = NSRunningApplication(processIdentifier: app)?.bundleURL else { return false }
  if let its = known[bundle] { return its }
  let files = FileManager.default, folder = bundle.appending(path: "Contents/Frameworks")
  let its = ((try? files.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []).contains { part in
    guard part.pathExtension == "framework" else { return false }
    if part.lastPathComponent == "Electron Framework.framework" {
      return (Bundle(url: part)?.object(forInfoDictionaryKey: "CFBundleVersion") as? String)?.hasPrefix("45.") == true
    }
    let versions = (try? files.contentsOfDirectory(atPath: part.appending(path: "Versions").path)) ?? []
    return versions.contains { $0.hasPrefix("155.") || $0.hasPrefix("156.") }
  }
  known[bundle] = its
  return its
}
func canPasteAgain(in box: AXUIElement?, of app: pid_t) -> Bool {
  guard let box else { return false }
  return isInPage(box) && losesPastes(app) && inside(box).says && showsItsWords(box)
}

/// They asked for the words. If the box doesn't move at all, the keys go out again, on the very same clipboard.
func again(untouched: () -> Bool, press: () -> Bool) {
  for (tries, seconds) in looksFor.enumerated() {
    let until = Date(timeIntervalSinceNow: seconds)
    while Date() < until {
      guard untouched() else { return }
      Thread.sleep(forTimeInterval: lookEvery)
    }
    guard tries < looksFor.count - 1, untouched(), press() else { return }
  }
}
