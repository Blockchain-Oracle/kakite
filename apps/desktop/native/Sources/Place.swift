// Where somebody is: the app in front, its window, and the box the cursor is in.
// Every question to another app has a short limit, so one that hangs never hangs us. Nothing they wrote is kept here.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

let patience: Float = 0.25
/// One at a time: two questions to the same app at once can answer each other.
let line = DispatchQueue(label: "place")

func read(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
  var value: CFTypeRef?
  return AXUIElementCopyAttributeValue(element, name as CFString, &value) == .success ? value : nil
}
func textOf(_ element: AXUIElement, _ name: String) -> String? { read(element, name) as? String }

func part(_ name: String, of element: AXUIElement) -> AXUIElement? {
  guard let found = read(element, name), CFGetTypeID(found) == AXUIElementGetTypeID() else { return nil }
  let part = found as! AXUIElement
  AXUIElementSetMessagingTimeout(part, patience)
  return part
}

func canSet(_ element: AXUIElement, _ name: String) -> Bool {
  var can = DarwinBoolean(false)
  return AXUIElementIsAttributeSettable(element, name as CFString, &can) == .success && can.boolValue
}

/// A box on a page, in a browser or in an app that's made of pages.
func isInPage(_ element: AXUIElement) -> Bool {
  var names: CFArray?
  guard AXUIElementCopyAttributeNames(element, &names) == .success else { return false }
  return (names as? [String])?.contains("AXDOMIdentifier") == true
}

/// Electron's apps need two seconds after this before they say what's focused. So it's asked for when signing starts.
private func wake(_ app: pid_t) -> AXUIElement {
  let owner = AXUIElementCreateApplication(app)
  AXUIElementSetMessagingTimeout(owner, patience)
  // Chrome only starts answering once it has been asked what it is.
  _ = textOf(owner, kAXRoleAttribute)
  // Every time it's told, its two seconds begin again, and VS Code asks about a screen reader. So each app hears it once.
  let since = NSRunningApplication(processIdentifier: app)?.launchDate
  if awake[app] != .some(since) {
    awake[app] = .some(since)
    if read(owner, "AXManualAccessibility") as? Bool != true { AXUIElementSetAttributeValue(owner, "AXManualAccessibility" as CFString, kCFBooleanTrue) }
  }
  return owner
}
/// The apps that have been told, and when they were started: a number is used again. Only touched on `line`.
nonisolated(unsafe) private var awake: [pid_t: Date?] = [:]

enum Cursor: String, Encodable {
  /// In something you can write in.
  case box
  /// Somewhere that isn't: a page, a list, a button.
  case nowhere
  case password
  /// This app doesn't say. Then we don't know either, and mustn't pretend.
  case unknown
}

struct Place {
  let app: pid_t
  let window: AXUIElement?
  let title: String
  /// What has the cursor, box or not.
  let focused: AXUIElement?
  let label: String
  let cursor: Cursor
  /// Only looked for where somebody signs about it.
  var selected: Selected?
}

private let writtenIn: Set<String> = [kAXTextAreaRole, kAXTextFieldRole, kAXComboBoxRole]
/// The body of a letter in Mail: the page itself can be written in. A page you only read can't be changed.
let letterPage = "AXWebArea"

/// Somebody hides what's typed: a password box, or the Mac's own question for one.
/// The lock screen often forgets to let go of it when it's unlocked, for days. That one says nothing about where they are.
func isTypingHidden() -> Bool {
  guard IsSecureEventInputEnabled() else { return false }
  guard let session = CGSessionCopyCurrentDictionary() as? [String: Any], let holder = session["kCGSSessionSecureInputPID"] as? pid_t else { return true }
  return NSRunningApplication(processIdentifier: holder)?.bundleIdentifier != "com.apple.loginwindow"
}

func cursor(in focused: AXUIElement?) -> Cursor {
  if isTypingHidden() { return .password }
  guard let focused, let role = textOf(focused, kAXRoleAttribute) else { return .unknown }
  if textOf(focused, kAXSubroleAttribute) == kAXSecureTextFieldSubrole { return .password }
  // A terminal lets nobody change its text as a whole, but the cursor can be moved in it.
  if role == letterPage, canSet(focused, kAXValueAttribute) { return .box }
  let isBox = writtenIn.contains(role) ? canSet(focused, kAXValueAttribute) || canSet(focused, kAXSelectedTextRangeAttribute) : canSet(focused, kAXSelectedTextRangeAttribute)
  return isBox ? .box : .nowhere
}

@MainActor func inFront() -> NSRunningApplication? { NSWorkspace.shared.frontmostApplication }

/// Only on `line`.
func place(in app: pid_t) -> Place {
  // Electron runs its own AX callbacks on the calling thread. Enabling
  // accessibility on ourselves from this worker would enter V8 off-main.
  guard app != getpid() else {
    return Place(app: app, window: nil, title: "", focused: nil, label: "", cursor: .nowhere)
  }
  let owner = wake(app), focused = part(kAXFocusedUIElementAttribute, of: owner)
  let window = part(kAXFocusedWindowAttribute, of: owner) ?? part(kAXMainWindowAttribute, of: owner)
  let label = focused.map { box in [kAXTitleAttribute, kAXDescriptionAttribute, kAXPlaceholderValueAttribute].compactMap { textOf(box, $0) }.joined(separator: " ") }
  return Place(app: app, window: window, title: window.flatMap { textOf($0, kAXTitleAttribute) } ?? "", focused: focused, label: label ?? "", cursor: cursor(in: focused))
}

/// "(3) Sam" and "(4) Sam" are the same talk, and so is "● Sam", which isn't saved yet. "Draft 1" and "Draft 2" aren't, and two phone numbers aren't.
/// "Inbox (3)" has it in the middle. That could be "Copy (3)" too, so there it only counts in the very same box.
private func withoutCounts(_ title: String, inTheMiddle: Bool) -> String {
  title.replacingOccurrences(of: inTheMiddle ? "\\s*(?:\\(\\d{1,2}\\+?\\)|[●•*])\\s*" : "^\\s*(?:\\(\\d{1,2}\\+?\\)|[●•*])\\s*", with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces)
}
func isSame(_ one: AXUIElement?, _ other: AXUIElement?) -> Bool {
  guard let one, let other else { return one == nil && other == nil }
  return CFEqual(one, other)
}

/// Another chat in the same app is another place, and often it even has the same box. So the window's name has to be the same too.
func isStill(_ was: Place, _ now: Place) -> Bool {
  let isSameBox = was.focused != nil && isSame(was.focused, now.focused)
  guard was.app == now.app, isSame(was.window, now.window), withoutCounts(was.title, inTheMiddle: isSameBox) == withoutCounts(now.title, inTheMiddle: isSameBox) else { return false }
  // They weren't in a box when they started, and have clicked one since. Or the app hadn't woken up yet.
  if was.cursor != .box { return true }
  return isSameBox || (!was.label.isEmpty && was.label == now.label)
}

/* ---- where they were when they pressed the key ---- */

/// Only touched on `line`.
nonisolated(unsafe) var held: Place?

// Only a short-lived token crosses into the page. Probing focus must never
// replace a sentence's element, window or selection with another app's.
struct Destination {
  let id: String
  let place: Place
  let range: CFRange?
}
private let rememberedDestinations = 20
nonisolated(unsafe) private var destinations: [Destination] = []

func destination(_ id: String) -> Destination? { destinations.first { $0.id == id } }
nonisolated(unsafe) private(set) var destinationEpoch: UInt = 0
func clearDestinations() { destinationEpoch &+= 1; destinations.removeAll(); forgetInsertion() }

struct Focus: Encodable { let app: pid_t?; let cursor: Cursor }
func focus(allowed: Bool) -> Focus {
  let app = onMain { inFront()?.processIdentifier }
  if isTypingHidden() { return Focus(app: app, cursor: .password) }
  guard allowed, let app, app != getpid() else { return Focus(app: app, cursor: .unknown) }
  return line.sync {
    guard mayType(into: app, asking: false) else { return Focus(app: app, cursor: .unknown) }
    let owner = AXUIElementCreateApplication(app)
    AXUIElementSetMessagingTimeout(owner, patience)
    return Focus(app: app, cursor: cursor(in: part(kAXFocusedUIElementAttribute, of: owner)))
  }
}

struct Where: Encodable { var target: String?; var app: pid_t?; var name: String?; var cursor = Cursor.unknown; var selected: Selection? }

// Keep only the AX identities and the caret from the actual gesture. A
// dismissed popover exposing a different field must not redirect a write.
struct ClickedEditor: @unchecked Sendable {
  let pid: pid_t
  let field: AXUIElement
  let window: AXUIElement
  let offset: Int
}

func clickedEditor(at point: CGPoint, in pid: pid_t) -> AXUIElement? {
  guard pid > 0, pid != getpid(), !isTypingHidden() else { return nil }
  let system = AXUIElementCreateSystemWide()
  var hit: AXUIElement?
  guard AXUIElementCopyElementAtPosition(system, Float(point.x), Float(point.y), &hit) == .success else { return nil }
  let maxParents = 8
  for _ in 0..<maxParents {
    guard let here = hit else { return nil }
    var owner: pid_t = 0
    guard AXUIElementGetPid(here, &owner) == .success, owner == pid else { return nil }
    AXUIElementSetMessagingTimeout(here, patience)
    guard let role = textOf(here, kAXRoleAttribute) else { return nil }
    if writtenIn.contains(role) { return cursor(in: here) == .box ? here : nil }
    guard [kAXStaticTextRole, kAXGroupRole].contains(role) else { return nil }
    hit = part(kAXParentAttribute, of: here)
  }
  return nil
}

/// `never` once they've let us write for them, with the places Kakite doesn't look at. Before that only the app's name is known, and whether it's a password.
func whereTheyAre(never: Never?, pin: Bool = false, click: Bool = false) -> Where {
  let front = onMain { inFront().map { ($0.processIdentifier, $0.localizedName) } }
  guard let (app, name) = front else { return Where() }
  let anchor = click ? onMain { Clicks.shared.consume() } : nil
  guard app != getpid(), !click || anchor?.pid == app else { return Where() }
  return line.sync {
    var now = never != nil && mayType(into: app, asking: false) ? place(in: app) : nil
    // What they selected isn't read in there either.
    if !click, let never, let found = now, found.cursor != .password, leftOut(found, by: never) == nil { now?.selected = selected(in: found.focused, isBox: found.cursor == .box) }
    let captured = now ?? Place(app: app, window: nil, title: "", focused: nil, label: "", cursor: isTypingHidden() ? .password : .unknown)
    if !click { held = captured }
    var found = Where(app: app, name: name, cursor: captured.cursor, selected: captured.selected?.said)
    if pin && captured.cursor != .password && (!click || captured.cursor == .box) {
      let held = captured
      let id = UUID().uuidString
      let range = held.cursor == .box ? held.focused.flatMap(selectedRange) : nil
      if click {
        guard let anchor, let never, range?.length == 0, range?.location == anchor.offset,
          isSame(anchor.field, held.focused), isSame(anchor.window, held.window), leftOut(held, by: never) == nil else { return found }
      }
      if destinations.count >= rememberedDestinations { destinations.removeFirst() }
      destinations.append(Destination(id: id, place: held, range: range))
      found.target = id
    }
    return found
  }
}

/// Kakite went away. What they had selected isn't ours to keep, and neither is what was in their window.
func forgetSelected() { line.sync { clearDestinations(); held?.selected = nil; forgetSeen() } }
/// Somebody signed out. Nothing they wrote is the next person's to change.
func forgetAll() { line.sync { clearDestinations(); held?.selected = nil; lastPut = nil; forgetPlaces(); forgetSeen() } }
