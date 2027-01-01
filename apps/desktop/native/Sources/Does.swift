// What Kakite does on the Mac itself: how loud it is, how soft or dark the screen is, captions, apps and their windows.
// Each says how it was, so it can be put back, and how it really is afterwards. Nothing here needs a permission, but for windows beside each other.
import AppKit
import AudioToolbox
@preconcurrency import ApplicationServices
import MediaAccessibility
import UniformTypeIdentifiers

/// Some things have no public name. They're looked up, so where one is gone, that single thing can't be done and nothing breaks.
private func unnamed<Function>(_ name: String, in library: String, as type: Function.Type) -> Function? {
  _ = dlopen(library, RTLD_LAZY)
  let anyLibrary = UnsafeMutableRawPointer(bitPattern: -2)  // RTLD_DEFAULT
  return dlsym(anyLibrary, name).map { unsafeBitCast($0, to: type) }
}

/* ---- how loud ---- */

struct Sound: Decodable { let to: Double?, by: Double?, off: Bool? }
struct SoundWas: Encodable { let was: Double, now: Double, wasOff: Bool, off: Bool }

private func address(_ what: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope) -> AudioObjectPropertyAddress { .init(mSelector: what, mScope: scope, mElement: kAudioObjectPropertyElementMain) }
private func get<Value: BitwiseCopyable>(_ what: AudioObjectPropertySelector, of device: AudioObjectID, _ start: Value, scope: AudioObjectPropertyScope = kAudioDevicePropertyScopeOutput) -> Value? {
  var at = address(what, scope), value = start, size = UInt32(MemoryLayout<Value>.size)
  return AudioObjectGetPropertyData(device, &at, 0, nil, &size, &value) == noErr ? value : nil
}
private func set<Value: BitwiseCopyable>(_ what: AudioObjectPropertySelector, of device: AudioObjectID, _ to: Value) {
  var at = address(what, kAudioDevicePropertyScopeOutput), value = to
  AudioObjectSetPropertyData(device, &at, 0, nil, UInt32(MemoryLayout<Value>.size), &value)
}

/// Nil when what plays the sound has its own knob, like many screens.
func sound(_ asked: Sound) -> SoundWas? {
  let level = kAudioHardwareServiceDeviceProperty_VirtualMainVolume, mute = kAudioDevicePropertyMute
  guard let device = get(kAudioHardwarePropertyDefaultOutputDevice, of: AudioObjectID(kAudioObjectSystemObject), AudioObjectID(0), scope: kAudioObjectPropertyScopeGlobal), let was = get(level, of: device, Float32(0)) else { return nil }
  let wasOff = get(mute, of: device, UInt32(0)) == 1, from = Double(was) * 100, wanted = asked.to ?? asked.by.map { from + $0 }
  if let wanted { set(level, of: device, Float32(min(max(wanted, 0), 100) / 100)) }
  // Louder means they want to hear it.
  if let off = asked.off ?? (wanted.map { $0 > from } == true ? false : nil) { set(mute, of: device, UInt32(off ? 1 : 0)) }
  return SoundWas(was: from.rounded(), now: (Double(get(level, of: device, Float32(0)) ?? was) * 100).rounded(), wasOff: wasOff, off: get(mute, of: device, UInt32(0)) == 1)
}

/* ---- a softer screen: warmer and dimmer. The Mac itself puts it back when Kakite quits ---- */

struct SofterWas: Encodable { let was: Double, now: Double }

@MainActor final class Softer {
  static let shared = Softer()
  private var how = 0.0, usual: [CGDirectDisplayID: [[CGGammaValue]]] = [:], watchers: [NSObjectProtocol] = []
  private let steps: UInt32 = 256
  /// How much of red, green and blue is gone when it's as soft as it gets.
  private let less: [Double] = [0.3, 0.45, 0.68]

  func be(_ new: Double) -> SofterWas {
    let was = how
    how = min(max(new, 0), 100)
    if was == 0 { usual = [:] }
    if how == 0 { CGDisplayRestoreColorSyncSettings() } else { draw() }
    watch(how > 0)
    return SofterWas(was: was, now: how)
  }
  private func draw() {
    var all = [CGDirectDisplayID](repeating: 0, count: 16), count: UInt32 = 0
    CGGetOnlineDisplayList(16, &all, &count)
    for display in all.prefix(Int(count)) {
      guard let table = usual[display] ?? read(display) else { continue }
      usual[display] = table
      let softer = zip(table, less).map { line, gone in line.map { $0 * CGGammaValue(1 - gone * how / 100) } }
      CGSetDisplayTransferByTable(display, UInt32(softer[0].count), softer[0], softer[1], softer[2])
    }
  }
  private func read(_ display: CGDirectDisplayID) -> [[CGGammaValue]]? {
    let empty = [CGGammaValue](repeating: 0, count: Int(steps))
    var red = empty, green = empty, blue = empty, count: UInt32 = 0
    guard CGGetDisplayTransferByTable(display, steps, &red, &green, &blue, &count) == .success, count > 0 else { return nil }
    return [red, green, blue].map { Array($0.prefix(Int(count))) }
  }
  /// The Mac forgets it when a screen is plugged in, or wakes up.
  private func watch(_ isOn: Bool) {
    watchers.forEach { NotificationCenter.default.removeObserver($0); NSWorkspace.shared.notificationCenter.removeObserver($0) }
    watchers = []
    guard isOn else { return }
    let again: @Sendable (Notification) -> Void = { _ in MainActor.assumeIsolated { Softer.shared.draw() } }
    watchers = [
      NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main, using: again),
      NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.screensDidWakeNotification, object: nil, queue: .main, using: again),
    ]
  }
}

/* ---- dark or light ---- */

struct DarkWas: Encodable { let was: Bool, now: Bool }

func dark(_ on: Bool) -> DarkWas? {
  let library = "/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight"
  guard let get = unnamed("SLSGetAppearanceThemeLegacy", in: library, as: (@convention(c) () -> Bool).self), let set = unnamed("SLSSetAppearanceThemeLegacy", in: library, as: (@convention(c) (Bool) -> Void).self) else { return nil }
  let was = get()
  if was != on { set(on) }
  return DarkWas(was: was, now: get())
}

/* ---- captions ---- */

struct Captions: Decodable { let on: Bool?, size: Double? }
struct CaptionsWas: Encodable { let wasOn: Bool, on: Bool, was: Double, size: Double }

@MainActor private var usualCaptions = MACaptionAppearanceDisplayType.forcedOnly
@MainActor func captions(_ asked: Captions) -> CaptionsWas {
  func isOn() -> Bool { MACaptionAppearanceGetDisplayType(.user) == .alwaysOn }
  func size() -> Double { (Double(MACaptionAppearanceGetRelativeCharacterSize(.user, nil)) * 100).rounded() }
  let wasOn = isOn(), was = size()
  if let on = asked.on, on != wasOn {
    // Off is how it was before we put them on. Some people have "only when I can't hear it".
    if on { usualCaptions = MACaptionAppearanceGetDisplayType(.user) }
    MACaptionAppearanceSetDisplayType(.user, on ? .alwaysOn : usualCaptions)
  }
  if let wanted = asked.size, wanted != was, let set = unnamed("MACaptionAppearancePrefSetRelativeCharacterSize", in: "/System/Library/Frameworks/MediaAccessibility.framework/MediaAccessibility", as: (@convention(c) (CFString?, CFNumber) -> Void).self) {
    set(nil, NSNumber(value: wanted / 100))
  }
  return CaptionsWas(wasOn: wasOn, on: isOn(), was: was, size: size())
}

/* ---- apps ---- */

private let appPlaces = ["/Applications", "/System/Applications", "/System/Applications/Utilities", "/System/Library/CoreServices/Finder.app", "/System/Cryptexes/App/System/Applications", NSHomeDirectory() + "/Applications"]
/// Names as people see them, with where each is.
private func installed() -> [String: URL] {
  var all: [String: URL] = [:]
  for place in appPlaces.map({ URL(filePath: $0) }) {
    let inside = place.pathExtension == "app" ? [place] : (try? FileManager.default.contentsOfDirectory(at: place, includingPropertiesForKeys: nil)) ?? []
    // Adobe and others put theirs in a folder of their own.
    for one in inside.flatMap({ $0.pathExtension == "app" || !$0.hasDirectoryPath ? [$0] : (try? FileManager.default.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil)) ?? [] }) where one.pathExtension == "app" {
      all[FileManager.default.displayName(atPath: one.path).replacingOccurrences(of: ".app", with: "")] = one
    }
  }
  return all
}
private func bare(_ name: String) -> String { name.lowercased().filter { $0.isLetter || $0.isNumber } }
/// "Word" is "Microsoft Word", when there's only one like it.
private func best<Named>(_ name: String, among all: [Named], called: (Named) -> String) -> Named? {
  let wanted = bare(name)
  guard !wanted.isEmpty else { return nil }
  if let same = all.first(where: { bare(called($0)) == wanted }) { return same }
  let close = all.filter { bare(called($0)).contains(wanted) }
  return close.count == 1 ? close[0] : nil
}
@MainActor private func openApps() -> [NSRunningApplication] {
  NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular && $0.processIdentifier != getpid() }
}
@MainActor private func openApp(_ name: String) -> NSRunningApplication? { best(name, among: openApps()) { $0.localizedName ?? "" } }

struct AppsHere: Encodable { let front: String?, open: [String], hidden: [String], all: [String] }
@MainActor func appsHere() -> AppsHere {
  let open = openApps(), front = NSWorkspace.shared.frontmostApplication
  return AppsHere(front: front?.processIdentifier == getpid() ? nil : front?.localizedName, open: open.compactMap(\.localizedName), hidden: open.filter(\.isHidden).compactMap(\.localizedName), all: installed().keys.sorted())
}

/// `with`: the browser. `among`: nothing was opened, because it can be any of these. `noBrowser`: there's none of that name.
struct Opened: Encodable { var opened: String?, isFar: Bool?; /** Which program it's in. */ var app: pid_t?; var with: String?, among: [String]?, noBrowser: Bool? }
/// Only what's there to be read, looked at or listened to is opened by where it is. A page can have told Kakite to, and what's in Downloads can be anything: many kinds of file do something the moment they're opened.
private let toLookAt: [UTType] = [.image, .audiovisualContent, .pdf, .rtf, .plainText, .spreadsheet, .presentation, .compositeContent, .epub] + ["com.apple.iwork.pages.pages", "com.apple.iwork.pages.sffpages", "com.apple.iwork.numbers.sffnumbers", "com.apple.iwork.keynote.sffkey", "org.openxmlformats.wordprocessingml.document", "com.microsoft.word.doc", "org.oasis-open.opendocument.text", "public.comma-separated-values-text"].compactMap { UTType($0) }
private let toRun: [UTType] = [.executable, .script, .sourceCode, .application, .bundle, .html, .xml]
private func mayDoSomething(_ file: URL) -> Bool {
  if file.pathExtension == "app" { return !installed().values.contains { $0.resolvingSymlinksInPath() == file.resolvingSymlinksInPath() } }
  let real = file.resolvingSymlinksInPath(), its = try? real.resourceValues(forKeys: [.contentTypeKey, .isDirectoryKey, .isPackageKey, .isAliasFileKey])
  if its?.isDirectory == true && its?.isPackage != true { return false }
  // An alias looks like one file and opens another.
  guard let kind = its?.contentType, its?.isAliasFile != true else { return true }
  return !toLookAt.contains(where: kind.conforms) || toRun.contains(where: kind.conforms)
}
/// `browser`: they named one. `usual`: the one they named the last time. `asks`: when it isn't sure which one they mean, it opens none and says so.
struct ToOpen: Decodable { let what: String, browser: String?, usual: String?, asks: Bool? }
private struct Browser { let its: URL, name: String, isFront: Bool }
/// Those with a window on the screen, the nearest to the front first.
@MainActor private func browsersHere(for page: URL) -> [Browser] {
  let can = Set(NSWorkspace.shared.urlsForApplications(toOpen: page).map { $0.resolvingSymlinksInPath() }), front = NSWorkspace.shared.frontmostApplication?.processIdentifier
  let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[CFString: Any]] ?? []
  var found: [Browser] = []
  for owner in all.filter({ $0[kCGWindowLayer] as? Int == 0 }).compactMap({ $0[kCGWindowOwnerPID] as? pid_t }) {
    guard let app = NSRunningApplication(processIdentifier: owner), let its = app.bundleURL, can.contains(its.resolvingSymlinksInPath()), !found.contains(where: { $0.its == its }) else { continue }
    found.append(Browser(its: its, name: app.localizedName ?? its.deletingPathExtension().lastPathComponent, isFront: owner == front))
  }
  return found
}
enum InWhich: Equatable { case one(Int), theirs, unsure }
/// The one they named. Or the one they're in, or the only one that's open, or the one they named the last time. With none open it's the Mac's own choice.
func whichBrowser(_ asked: ToOpen, names: [String], isFirstInFront: Bool) -> InWhich {
  if names.isEmpty { return .theirs }
  if isFirstInFront || names.count == 1 { return .one(0) }
  if let usual = asked.usual, let at = names.firstIndex(of: usual) { return .one(at) }
  return asked.asks == true ? .unsure : .one(0)
}
func open(_ asked: ToOpen) -> Opened {
  let what = asked.what
  func opens(_ url: URL, called name: String, with browser: Browser? = nil) -> Opened {
    let ready = DispatchSemaphore(value: 0)
    nonisolated(unsafe) var its: pid_t?, called: String?
    let isOpen: @Sendable (NSRunningApplication?, (any Error)?) -> Void = { app, _ in its = app?.processIdentifier; called = app?.localizedName; ready.signal() }
    if let browser { NSWorkspace.shared.open([url], withApplicationAt: browser.its, configuration: .init(), completionHandler: isOpen) } else { NSWorkspace.shared.open(url, configuration: .init(), completionHandler: isOpen) }
    _ = ready.wait(timeout: .now() + 12)
    return Opened(opened: its == nil ? nil : name, app: its, with: url.isFileURL ? nil : browser?.name ?? called)
  }
  if let page = URL(string: what), page.scheme?.lowercased() == "https", let site = page.host() {
    if let wanted = asked.browser {
      let can = onMain { NSWorkspace.shared.urlsForApplications(toOpen: page).map { Browser(its: $0, name: FileManager.default.displayName(atPath: $0.path).replacingOccurrences(of: ".app", with: ""), isFront: false) } }
      guard let it = best(wanted, among: can, called: \.name) else { return Opened(noBrowser: true) }
      return opens(page, called: site, with: it)
    }
    let here = onMain { browsersHere(for: page) }, names = here.map(\.name)
    switch whichBrowser(asked, names: names, isFirstInFront: here.first?.isFront == true) {
    case .one(let at): return opens(page, called: site, with: here[at])
    case .theirs: return opens(page, called: site)
    case .unsure: return Opened(among: names)
    }
  }
  if what.hasPrefix("/") || what.hasPrefix("~") {
    let file = URL(filePath: (what as NSString).expandingTildeInPath)
    guard FileManager.default.fileExists(atPath: file.path) else { return Opened() }
    return mayDoSomething(file) ? Opened(isFar: true) : opens(file, called: FileManager.default.displayName(atPath: file.path))
  }
  return best(what, among: Array(installed())) { $0.key }.map { opens($0.value, called: $0.key) } ?? Opened()
}

struct ShowApps: Decodable { let names: [String], isAllBut: Bool, hides: Bool }
struct Shown: Encodable { let did: [String], notThere: [String], unsaved: [String] }
/// A dot in the red button of a window they can see: something in there isn't saved yet. Hiding loses nothing, but out of sight it's soon forgotten.
private func hasUnsaved(_ app: NSRunningApplication) -> Bool {
  guard mayType(into: app.processIdentifier, asking: false) else { return false }
  let element = AXUIElementCreateApplication(app.processIdentifier)
  AXUIElementSetMessagingTimeout(element, patience)
  return (read(element, kAXWindowsAttribute) as? [AXUIElement] ?? []).contains { window in
    AXUIElementSetMessagingTimeout(window, patience)
    guard (read(window, kAXMinimizedAttribute) as? Bool) != true, let close = part(kAXCloseButtonAttribute, of: window) else { return false }
    return (read(close, kAXEditedAttribute) as? Bool) == true
  }
}
/// The Mac's own answer to hide() and unhide() is "no" even when it does it. So it's looked at afterwards, and that needs the main program to go on meanwhile.
func showApps(_ asked: ShowApps) -> Shown {
  let (all, meant, notThere) = onMain {
    let named = asked.names.map { ($0, openApp($0)) }, meant = named.compactMap(\.1)
    return (openApps().filter { app in asked.isAllBut != meant.contains(app) && app.isHidden != asked.hides }, meant, named.filter { $0.1 == nil }.map(\.0))
  }
  // Everything but one that isn't there would be everything.
  if asked.hides, asked.isAllBut, !notThere.isEmpty { return Shown(did: [], notThere: notThere, unsaved: []) }
  // Only when it's about all of them. One they named themselves goes.
  let unsaved = asked.hides && asked.isAllBut && !meant.isEmpty ? all.filter(hasUnsaved) : [], its = all.filter { !unsaved.contains($0) }
  onMain {
    // The one in front stays there. Somebody hidden can't be the one they look at.
    if asked.hides, asked.isAllBut { meant.first?.activate() }
    for app in its { _ = asked.hides ? app.hide() : app.unhide() }
  }
  for _ in 0..<15 where !onMain({ its.allSatisfy { $0.isHidden == asked.hides } }) { usleep(100_000) }
  return onMain { Shown(did: its.filter { $0.isHidden == asked.hides }.compactMap(\.localizedName), notThere: notThere, unsaved: unsaved.compactMap(\.localizedName)) }
}

struct Quit: Encodable { let name: String?, isGone: Bool }
/// Nobody is forced. An app with something unsaved asks them itself, and stays.
func quit(_ name: String) -> Quit {
  guard let app = onMain({ openApp(name) }) else { return Quit(name: nil, isGone: false) }
  app.terminate()
  for _ in 0..<30 where !app.isTerminated { usleep(100_000) }
  return Quit(name: app.localizedName, isGone: app.isTerminated)
}

/* ---- two windows beside each other ---- */

/// `which`: this one time, so that putting it back never moves what was put somewhere for another request.
struct ToBeside: Decodable { let apps: [String], which: String }
struct Beside: Encodable { var done: [String] = [], why: String?, name: String? }
struct ToBefore: Decodable { let which: String? }
/// `left`: they were moved since, by hand or for another request, so they stay where they are.
struct AsBefore: Encodable { var done: [String] = [], left: [String] = [] }
private struct Moved { let window: AXUIElement, was: CGRect, app: String; var put = CGRect.zero }
private let mostBefore = 10
/// An app may round it, or can't be that narrow.
private let nearlyThere = 3.0
private let moving = DispatchQueue(label: "kakite.windows")
private nonisolated(unsafe) var before: [(which: String, all: [Moved])] = []

private func move(_ window: AXUIElement, to frame: CGRect) {
  var at = frame.origin, size = frame.size
  // Twice, because an app that can't be this narrow at the old place can be at the new one.
  for _ in 0..<2 {
    if let place = AXValueCreate(.cgPoint, &at) { AXUIElementSetAttributeValue(window, kAXPositionAttribute as CFString, place) }
    if let big = AXValueCreate(.cgSize, &size) { AXUIElementSetAttributeValue(window, kAXSizeAttribute as CFString, big) }
  }
}
func beside(_ asked: ToBeside) -> Beside {
  moving.sync {
    let names = asked.apps
    var found: [Moved] = []
    for name in names {
      guard let app = onMain({ openApp(name) }) else { return Beside(why: "notThere", name: name) }
      let its = app.localizedName ?? name
      guard mayType(into: app.processIdentifier, asking: false) else { return Beside(why: "notAllowed", name: its) }
      onMain { _ = app.unhide() }
      let element = AXUIElementCreateApplication(app.processIdentifier)
      guard let window = part(kAXFocusedWindowAttribute, of: element) ?? part(kAXMainWindowAttribute, of: element), let was = frame(of: window) else { return Beside(why: "noWindow", name: its) }
      if (read(window, "AXFullScreen") as? Bool) == true || !canSet(window, kAXPositionAttribute) { return Beside(why: "wont", name: its) }
      found.append(Moved(window: window, was: was, app: its))
    }
    // On the screen where the first one is. The Mac counts windows from the top, and screens from the bottom.
    let middle = CGPoint(x: found[0].was.midX, y: found[0].was.midY), screen = onMain {
      let all = NSScreen.screens, top = all.first?.frame.maxY ?? 0
      func turned(_ rect: CGRect) -> CGRect { CGRect(x: rect.minX, y: top - rect.maxY, width: rect.width, height: rect.height) }
      return turned((all.first { turned($0.frame).contains(middle) } ?? all[0]).visibleFrame)
    }
    let half = screen.width / 2
    for (i, one) in found.enumerated() {
      move(one.window, to: CGRect(x: screen.minX + half * Double(i), y: screen.minY, width: half, height: screen.height))
      found[i].put = frame(of: one.window) ?? .zero
    }
    before = before.suffix(mostBefore - 1) + [(asked.which, found)]
    for name in names.reversed() { onMain { _ = openApp(name)?.activate() } }
    return Beside(done: found.map(\.app))
  }
}
/// Without a name it's the last time.
func asBefore(_ asked: ToBefore) -> AsBefore {
  moving.sync {
    guard let at = asked.which.map({ which in before.lastIndex { $0.which == which } }) ?? before.indices.last else { return AsBefore() }
    var it = AsBefore()
    let mine = before.remove(at: at).all, later = before[at...].flatMap(\.all)
    for one in mine {
      // A later request can have put it on the very same spot, and then it only looks as if nobody moved it.
      guard !later.contains(where: { isSame($0.window, one.window) }), let now = frame(of: one.window), abs(now.minX - one.put.minX) < nearlyThere, abs(now.minY - one.put.minY) < nearlyThere, abs(now.width - one.put.width) < nearlyThere, abs(now.height - one.put.height) < nearlyThere else {
        it.left.append(one.app)
        continue
      }
      move(one.window, to: one.was)
      it.done.append(one.app)
    }
    return it
  }
}
