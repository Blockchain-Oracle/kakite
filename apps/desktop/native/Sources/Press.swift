// Uses an app by its own boxes and buttons: presses one, puts the cursor in one, brings one into sight. The mouse never moves. Which one, and whether it may, is decided elsewhere.
// Apple says that a press that "failed" can have worked. So what it answers counts for nothing here, only what's in the window afterwards.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

/// Browsers, and apps made like one, can be read long before they can be pressed: that only comes once they think a screen reader is there, and they take two seconds over it. Until then a press "works" and nothing happens.
private let presses: TimeInterval = 4
/// Buttons and words that are asked about, before it gives up.
let mostPressable = 60
private let settles: TimeInterval = 0.15
let looksEvery: TimeInterval = 0.25
private let comesToFront: TimeInterval = 3
private let empties: TimeInterval = 1
let selectsEvery: TimeInterval = 0.05
/// So many of each are remembered at once.
let mostHeld = 5
/// They often ask for the next thing soon, and waking takes two seconds.
private let staysAwake: TimeInterval = 5 * 60

/// `list`: which look the number is from. `name`: what's pressed has to be called exactly this.
struct Spots: Decodable { let list: Int; let piece: Int; let words: String?; var isFind: Bool?; var isFirst: Bool?; var name: String? }

enum Acted: String, Encodable {
  case did
  /// It isn't there any more, or it's switched off.
  case gone, off
  /// They're in another window by now.
  case another
  case password
  /// Something is written in that box already.
  case full
  /// The words didn't go in.
  case notIn
}

/// Which apps were told that somebody reads them, and have to hear that it's over. Only touched on `line`.
private nonisolated(unsafe) var woken: Set<pid_t> = []
private func isRead(_ app: pid_t, _ isSo: Bool) { AXUIElementSetAttributeValue(AXUIElementCreateApplication(app), "AXEnhancedUserInterface" as CFString, isSo ? kCFBooleanTrue : kCFBooleanFalse) }
/// Something in there takes a press. Without any button it can't be told, and then it isn't waited for either.
private func takesPresses(_ window: AXUIElement, by never: Never) -> Bool {
  guard let all = words(in: window, by: never) else { return true }
  let buttons = all.filter { $0.kind == "button" }
  return (buttons.isEmpty ? all : buttons).prefix(mostPressable).contains { one in one.parts.first.map { pressable(from: $0.element, in: window) != nil } ?? false }
}
/// `can`: there's something in front that can be used. `isBrowser`: whose pages it shows, nobody knows.
struct Begun: Encodable { let can: Bool; let isBrowser: Bool }
func beginUsing(_ never: Never) -> Begun { Begun(can: wakes(never), isBrowser: line.sync { held?.app }.map(isBrowser) ?? false) }
private func wakes(_ never: Never) -> Bool {
  line.sync {
    filled = []
    nevers = never
    guard let held, let window = held.window else { return false }
    guard leftOut(held, by: never) == nil, !takesPresses(window, by: never) else { return true }
    if read(AXUIElementCreateApplication(held.app), "AXEnhancedUserInterface") as? Bool != true { isRead(held.app, true); woken.insert(held.app) }
    let until = Date(timeIntervalSinceNow: presses)
    while Date() < until, !takesPresses(window, by: never) { Thread.sleep(forTimeInterval: looksEvery) }
    return true
  }
}
/// Not while something waits there for their yes: its button would be gone.
private func letGo() { for app in woken where !ready.contains(where: { $0.it.app == app }) { isRead(app, false); woken.remove(app) } }
func endUsing() { DispatchQueue.global().asyncAfter(deadline: .now() + staysAwake) { line.sync { letGo() } } }

/// Only on `line`. The very part they meant, when it's a link in the middle of a sentence.
func element(_ spot: Spots) -> AXUIElement? {
  guard spot.list == seenList, seen.indices.contains(spot.piece) else { return nil }
  let parts = seen[spot.piece].parts
  guard let words = spot.words, !words.isEmpty else { return parts.first?.element }
  return parts.first { $0.words.contains(words) }?.element
}

/// The window that was looked at is still the one in front of them. Only on `line`.
func isStillThere(_ was: Place) -> Bool {
  guard let window = was.window else { return false }
  return isSame(part(kAXFocusedWindowAttribute, of: AXUIElementCreateApplication(was.app)) ?? window, window)
}
func isInFront(_ app: pid_t) -> Bool { onMain { inFront()?.processIdentifier } == app }

func press(_ target: AXUIElement) { _ = AXUIElementPerformAction(target, kAXPressAction as CFString) }

func pressPiece(_ spot: Spots) -> Acted {
  line.sync {
    guard spot.list == seenList else { return .gone }
    guard let place = seenIn, let window = place.window, isInFront(place.app), isStillThere(place) else { return .another }
    guard let its = element(spot) else { return .gone }
    // An item in the menu at the top has no size until it's opened, and takes the press itself.
    guard let target = pressable(from: its, in: window) else { return isOn(its) ? .gone : .off }
    guard isOn(target) else { return .off }
    // It can have become something else since it was judged.
    guard whole(target) == spot.name else { return .gone }
    press(target)
    return .did
  }
}

func showPiece(_ spot: Spots) -> Acted {
  line.sync {
    guard let its = element(spot) else { return .gone }
    return AXUIElementPerformAction(its, "AXScrollToVisible" as CFString) == .success ? .did : .gone
  }
}

/* ---- words into a box ---- */

/// Where they went in since this began, to look at once more before anything is pressed. Only touched on `line`.
/// What's never looked at, as they had set it when this began.
private nonisolated(unsafe) var nevers: Never?
/// `beside`: what stood next to that box before.
nonisolated(unsafe) var filled: [(box: AXUIElement, words: String, beside: [String]?)] = []
/// Names we looked for, and where. Only those may be taken out again: anything else in a box is theirs.
private nonisolated(unsafe) var looked: [(box: AXUIElement, words: String)] = []
func isOurs(_ box: AXUIElement, _ words: String) -> Bool { looked.contains { isSame($0.box, box) && onlyLetters($0.words) == onlyLetters(words) } }

func focus(_ box: AXUIElement, in app: pid_t) -> Bool {
  let owner = AXUIElementCreateApplication(app)
  if isSame(part(kAXFocusedUIElementAttribute, of: owner), box) { return true }
  AXUIElementSetAttributeValue(box, kAXFocusedAttribute as CFString, kCFBooleanTrue)
  Thread.sleep(forTimeInterval: settles)
  if isSame(part(kAXFocusedUIElementAttribute, of: owner), box) { return true }
  // Some boxes only wake up when they're pressed.
  if actions(of: box).contains(kAXPressAction) { press(box); Thread.sleep(forTimeInterval: settles) }
  return isSame(part(kAXFocusedUIElementAttribute, of: owner), box)
}
/// The same text to the letter. Only spaces, lines and the shape of quotes may differ, because apps change those: "$14.50" isn't "$1450". The card compares the same way, in core/pressing.ts.
private func asWritten(_ words: String) -> String {
  String(String.UnicodeScalarView(words.precomposedStringWithCanonicalMapping.unicodeScalars.compactMap { one -> Unicode.Scalar? in
    if one.properties.isWhitespace || (0x200B...0x200F).contains(one.value) || [0x2060, 0xFEFF, 0xFFFC].contains(one.value) { return nil }
    if "\u{2018}\u{2019}\u{201A}\u{201B}\u{02BC}\u{2032}".unicodeScalars.contains(one) { return "'" }
    return "\u{201C}\u{201D}\u{201E}\u{201F}\u{2033}\u{00AB}\u{00BB}".unicodeScalars.contains(one) ? "\"" : one
  }))
}
func isSameText(_ one: String, _ other: String) -> Bool { asWritten(one) == asWritten(other) }
func onlyLetters(_ words: String) -> String { let only = String(String.UnicodeScalarView(words.unicodeScalars.filter(CharacterSet.alphanumerics.contains))); return only.isEmpty ? words.filter { !$0.isWhitespace } : only }

func fill(_ spot: Spots) -> Acted {
  guard let words = spot.words else { return .notIn }
  // Their signature, for example. It stays, and the words go in front of it.
  var theirs: String?
  let (why, box, stood) = line.sync { () -> (Acted?, AXUIElement?, [String]) in
    guard spot.list == seenList else { return (.gone, nil, []) }
    guard let was = seenIn, isInFront(was.app), isStillThere(was) else { return (.another, nil, []) }
    guard seen.indices.contains(spot.piece), let box = seen[spot.piece].parts.first?.element, let its = textOf(box, kAXRoleAttribute) else { return (.gone, nil, []) }
    guard textOf(box, kAXSubroleAttribute) != kAXSecureTextFieldSubrole, its != "AXButton", !isTypingHidden() else { return (.password, nil, []) }
    // An older search is in the way. Anything else that's written there is theirs, and stays.
    let old = inside(box).text ?? "", hasWords = !onlyLetters(old).isEmpty
    if hasWords, spot.isFirst == true { theirs = old } else if hasWords {
      guard spot.isFind == true, seen[spot.piece].kind == "search box" || isOurs(box, old) else { return (.full, nil, []) }
      AXUIElementSetAttributeValue(box, kAXValueAttribute as CFString, "" as CFString)
      // A browser does that a moment later.
      let until = Date(timeIntervalSinceNow: empties)
      while !onlyLetters(inside(box).text ?? "").isEmpty, Date() < until { Thread.sleep(forTimeInterval: selectsEvery) }
      guard onlyLetters(inside(box).text ?? "").isEmpty else { return (.full, nil, []) }
    }
    guard focus(box, in: was.app) else { return (.gone, nil, []) }
    if theirs != nil, !select(CFRange(location: 0, length: 0), in: box) { return (.full, nil, []) }
    held = place(in: was.app)
    return (nil, box, beside(box, among: seen))
  }
  if let why { return why }
  let apart = theirs.map { $0.first?.isNewline == true ? "" : "\n\n" } ?? ""
  switch put(Words(words: words + apart, here: true, over: nil, old: nil), only: box) {
  case .isIn:
    // Only what we can read there ourselves can be pressed afterwards.
    if let box { line.sync { if spot.isFind == true { looked = looked.suffix(mostHeld) + [(box, words)] } else { filled.append((box, theirs == nil ? words : inside(box).text?.trimmed ?? words, stood)) } } }
    return .did
  case .password: return .password
  default:
    // Some apps make a name of an address the moment it comes in. Then the box is empty, and it stands beside it.
    let isBeside = line.sync { () -> Bool in
      guard spot.isFind != true, let box, let nevers, let window = seenIn?.window, onlyLetters(inside(box).text ?? "").isEmpty, let all = KakiteMac.words(in: window, by: nevers) else { return false }
      guard more(beside(box, among: all), than: stood).contains(where: { onlyLetters($0).contains(onlyLetters(words)) }) else { return false }
      filled.append((box, words, stood))
      return true
    }
    return isBeside ? .did : .notIn
  }
}

/// Return goes to whatever has the cursor. So it has to be this very box, looked at right before. Only on `line`.
func pressReturn(in box: AXUIElement, of app: pid_t) -> Bool {
  guard isInFront(app), isSame(part(kAXFocusedUIElementAttribute, of: AXUIElementCreateApplication(app)), box), !isTypingHidden() else { return false }
  return KakiteMac.press(CGKeyCode(kVK_Return), with: [])
}
func enter(_ spot: Spots) -> Acted {
  line.sync {
    guard spot.list == seenList else { return .gone }
    guard let place = seenIn, isStillThere(place) else { return .another }
    guard let box = element(spot) else { return .gone }
    return pressReturn(in: box, of: place.app) ? .did : .another
  }
}

func comeForward(_ app: pid_t) {
  guard let its = NSRunningApplication(processIdentifier: app), let place = its.bundleURL else { return }
  let how = NSWorkspace.OpenConfiguration()
  how.activates = true
  onMain { NSWorkspace.shared.openApplication(at: place, configuration: how) }
  let until = Date(timeIntervalSinceNow: comesToFront)
  while Date() < until, !isInFront(app) { Thread.sleep(forTimeInterval: settles) }
}

/* ---- they come first ---- */

/// While something is being done in their app. A press of ours moves no mouse, and the keys we press ourselves say who they're from.
@MainActor final class Hands {
  static let shared = Hands()
  private var watcher: Any?
  func watch(_ isOn: Bool) {
    if let watcher { NSEvent.removeMonitor(watcher) }
    watcher = !isOn ? nil : NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown, .keyDown, .scrollWheel]) { event in
      guard event.cgEvent?.getIntegerValueField(.eventSourceUnixProcessID) != Int64(getpid()) else { return }
      tell(.hands)
    }
  }
}
