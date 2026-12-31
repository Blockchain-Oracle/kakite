// The keys that start Kakite. The Mac tells us when they go down and when they come up, and that needs no permission.
import AppKit
import Carbon.HIToolbox

struct Key: Codable {
  var name = ""
  let code: Int
  /// Carbon's own numbers: command 256, shift 512, option 2048, control 4096.
  let with: Int
  init(name: String = "", code: Int, with: Int) { self.name = name; self.code = code; self.with = with }
  init(from decoder: Decoder) throws {
    let all = try decoder.container(keyedBy: CodingKeys.self)
    name = try all.decodeIfPresent(String.self, forKey: .name) ?? ""
    code = try all.decode(Int.self, forKey: .code)
    with = try all.decode(Int.self, forKey: .with)
  }
}

/// What's written on it, and whether it's in use already.
struct NamedKey: Encodable {
  let code: Int, with: Int, says: [String], isTaken: Bool
  @MainActor init(_ key: Key) { code = key.code; with = key.with; says = names(of: key); isTaken = isInUse(key) }
}

private let ours = OSType(0x4B41_4B49)  // "KAKI"
/// Long enough for another app to open its window after the same key.
private let othersOpenWithin: TimeInterval = 0.45

@MainActor final class Keys {
  static let shared = Keys()
  private var listening: [(key: Key, ref: EventHotKeyRef)] = []
  private var handler: EventHandlerRef?
  private var learner: Any?

  /// Takes the place of the keys from before. Says which ones the Mac gave us.
  func listen(for wanted: [Key]) -> [String] {
    for (_, ref) in listening { UnregisterEventHotKey(ref) }
    listening = []
    hear()
    for (number, key) in wanted.enumerated() {
      var ref: EventHotKeyRef?
      let id = EventHotKeyID(signature: ours, id: UInt32(number))
      if RegisterEventHotKey(UInt32(key.code), UInt32(key.with), id, GetEventDispatcherTarget(), 0, &ref) == noErr, let ref { listening.append((key, ref)) }
    }
    numbered = wanted.map(\.name)
    return listening.map(\.key.name)
  }
  private var numbered: [String] = []

  private func hear() {
    guard handler == nil else { return }
    let both = [kEventHotKeyPressed, kEventHotKeyReleased].map { EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32($0)) }
    InstallEventHandler(
      GetEventDispatcherTarget(),
      { _, event, _ in
        var id = EventHotKeyID()
        guard GetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil, MemoryLayout<EventHotKeyID>.size, nil, &id) == noErr, id.signature == ours else {
          return OSStatus(eventNotHandledErr)
        }
        let isDown = GetEventKind(event) == UInt32(kEventHotKeyPressed), number = Int(id.id)
        MainActor.assumeIsolated { Keys.shared.heard(number, isDown: isDown) }
        return noErr
      }, both.count, both, nil, &handler)
  }

  private func heard(_ number: Int, isDown: Bool) {
    guard numbered.indices.contains(number) else { return }
    if isDown { seeWhoElseOpens() }
    tell(.key(name: numbered[number], isDown: isDown))
  }

  /// They're choosing a new one, in our own window. It says each one they press, and nothing else happens with it.
  func learn(_ isOn: Bool) {
    if let learner { NSEvent.removeMonitor(learner) }
    learner = !isOn ? nil : NSEvent.addLocalMonitorForEvents(matching: .keyDown) { event in
      let key = Key(code: Int(event.keyCode), with: carbon(event.modifierFlags))
      // Alone, they'd never be able to type it again. Escape and Tab are how they leave.
      guard key.with & ~shiftKey != 0 || isFunctionKey(key.code) else { return event }
      tell(.learned(key: NamedKey(key)))
      return nil
    }
  }

  private func seeWhoElseOpens() {
    let before = Set(windowsNow().keys)
    DispatchQueue.main.asyncAfter(deadline: .now() + othersOpenWithin) {
      for (id, app) in windowsNow() where !before.contains(id) { tell(.also(app: app)) }
    }
  }
}

/// Other apps' windows on the screen, by number, with the app's name. What's in them isn't asked.
private func windowsNow() -> [Int: String] {
  let me = ProcessInfo.processInfo.processIdentifier
  let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[CFString: Any]] ?? []
  var found: [Int: String] = [:]
  for one in all {
    guard let id = one[kCGWindowNumber] as? Int, let pid = one[kCGWindowOwnerPID] as? pid_t, pid != me, let app = NSRunningApplication(processIdentifier: pid),
      // The Mac's own parts come and go by themselves.
      app.bundleIdentifier?.hasPrefix("com.apple.") != true
    else { continue }
    found[id] = app.localizedName
  }
  return found
}

/// At the session and not at the hardware: macOS 27.3 drops hardware keys when only some apps are allowed.
func press(_ key: CGKeyCode, with flags: CGEventFlags, into app: pid_t? = nil) -> Bool {
  let source = CGEventSource(stateID: .combinedSessionState)
  for isDown in [true, false] {
    guard let event = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: isDown) else { return false }
    event.flags = flags
    if let app { event.postToPid(app) } else { event.post(tap: .cgSessionEventTap) }
  }
  return true
}

/* ---- what's written on a key ---- */

/// Keys that write nothing you could read, or nothing at all.
private let named: [Int: String] = [
  kVK_Space: "Space", kVK_Return: "Return", kVK_Tab: "Tab", kVK_Delete: "Delete", kVK_ForwardDelete: "Delete ⌦", kVK_Escape: "Esc", kVK_ANSI_KeypadEnter: "Enter",
  kVK_LeftArrow: "←", kVK_RightArrow: "→", kVK_UpArrow: "↑", kVK_DownArrow: "↓", kVK_Home: "Home", kVK_End: "End", kVK_PageUp: "Page up", kVK_PageDown: "Page down",
]
private let functionKeys = [
  kVK_F1, kVK_F2, kVK_F3, kVK_F4, kVK_F5, kVK_F6, kVK_F7, kVK_F8, kVK_F9, kVK_F10, kVK_F11, kVK_F12, kVK_F13, kVK_F14, kVK_F15, kVK_F16, kVK_F17, kVK_F18, kVK_F19, kVK_F20,
]
private func isFunctionKey(_ code: Int) -> Bool { functionKeys.contains(code) }

private func carbon(_ flags: NSEvent.ModifierFlags) -> Int {
  [(NSEvent.ModifierFlags.command, cmdKey), (.shift, shiftKey), (.option, optionKey), (.control, controlKey)].reduce(0) { flags.contains($1.0) ? $0 | $1.1 : $0 }
}

/// Each key by itself, in the order the Mac writes them.
@MainActor private func names(of key: Key) -> [String] {
  let held = [(controlKey, "⌃"), (optionKey, "⌥"), (shiftKey, "⇧"), (cmdKey, "⌘")].filter { key.with & $0.0 != 0 }.map(\.1)
  let last = named[key.code] ?? functionKeys.firstIndex(of: key.code).map { "F\($0 + 1)" } ?? written(by: CGKeyCode(key.code))?.uppercased() ?? "?"
  return held + [last]
}

/// What a key writes on the person's own keyboard. Some keyboards change their letters while Command is down.
@MainActor private func written(by code: CGKeyCode, holding: Int = 0) -> String? {
  guard let source = TISCopyCurrentASCIICapableKeyboardLayoutInputSource()?.takeRetainedValue(), let property = TISGetInputSourceProperty(source, kTISPropertyUnicodeKeyLayoutData) else { return nil }
  let layout = Unmanaged<CFData>.fromOpaque(property).takeUnretainedValue() as Data
  return layout.withUnsafeBytes { bytes in
    guard let keys = bytes.baseAddress?.assumingMemoryBound(to: UCKeyboardLayout.self) else { return nil }
    var dead: UInt32 = 0, length = 0, typed = [UniChar](repeating: 0, count: 4)
    let status = UCKeyTranslate(keys, code, UInt16(kUCKeyActionDisplay), UInt32(holding >> 8) & 0xFF, UInt32(LMGetKbdType()), OptionBits(kUCKeyTranslateNoDeadKeysMask), &dead, typed.count, &length, &typed)
    return status == noErr && length > 0 ? String(utf16CodeUnits: typed, count: length) : nil
  }
}
@MainActor func keyCode(for letter: String) -> CGKeyCode? { (0..<CGKeyCode(128)).first { written(by: $0, holding: cmdKey) == letter } ?? (0..<CGKeyCode(128)).first { written(by: $0) == letter } }

/// ⌘ by itself belongs to every app: copy, save, quit. The Mac's own shortcuts count while they're switched on. Another app's can't be asked.
@MainActor private func isInUse(_ key: Key) -> Bool {
  if key.with & cmdKey != 0, key.with & (optionKey | controlKey) == 0 { return true }
  var found: Unmanaged<CFArray>?
  guard CopySymbolicHotKeys(&found) == noErr, let all = found?.takeRetainedValue() as? [[String: Any]] else { return false }
  return all.contains { $0[kHISymbolicHotKeyEnabled as String] as? Bool == true && $0[kHISymbolicHotKeyCode as String] as? Int == key.code && $0[kHISymbolicHotKeyModifiers as String] as? Int == key.with }
}
