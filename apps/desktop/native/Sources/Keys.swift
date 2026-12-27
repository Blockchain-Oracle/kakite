// Sending single key presses, and knowing which ones macOS already uses for itself.
import AppKit
import Carbon.HIToolbox

/// At the session, not the hardware: macOS 27.3 drops hardware-level keys when only chosen apps are allowed.
func press(_ key: CGKeyCode, with flags: CGEventFlags) -> Bool {
  let source = CGEventSource(stateID: .combinedSessionState)
  guard let down = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: true),
    let up = CGEvent(keyboardEventSource: source, virtualKey: key, keyDown: false)
  else { return false }
  for event in [down, up] {
    event.flags = flags
    event.post(tap: .cgSessionEventTap)
  }
  return true
}

/// The key that types this letter on the person's own keyboard layout.
@MainActor func keyCode(for letter: String) -> CGKeyCode? {
  guard let source = TISCopyCurrentASCIICapableKeyboardLayoutInputSource()?.takeRetainedValue(),
    let property = TISGetInputSourceProperty(source, kTISPropertyUnicodeKeyLayoutData)
  else { return nil }
  let layout = Unmanaged<CFData>.fromOpaque(property).takeUnretainedValue() as Data
  return layout.withUnsafeBytes { bytes in
    guard let keys = bytes.baseAddress?.assumingMemoryBound(to: UCKeyboardLayout.self) else { return nil }
    return (0..<CGKeyCode(128)).first { code in
      var dead: UInt32 = 0
      var length = 0
      var typed = [UniChar](repeating: 0, count: 4)
      let status = UCKeyTranslate(
        keys, code, UInt16(kUCKeyActionDisplay), 0, UInt32(LMGetKbdType()),
        OptionBits(kUCKeyTranslateNoDeadKeysMask), &dead, typed.count, &length, &typed)
      return status == noErr && String(utf16CodeUnits: typed, count: length) == letter
    }
  }
}

struct SystemKey: Encodable {
  let code: Int
  /// Carbon's own numbers: command 256, shift 512, option 2048, control 4096.
  let modifiers: Int
}

/// The shortcuts macOS keeps for itself and that are switched on. Another app's can't be listed.
@MainActor func systemKeys() -> [SystemKey] {
  var found: Unmanaged<CFArray>?
  guard CopySymbolicHotKeys(&found) == noErr, let list = found?.takeRetainedValue() as? [[String: Any]] else { return [] }
  return list.compactMap { key in
    guard key[kHISymbolicHotKeyEnabled as String] as? Bool == true,
      let code = key[kHISymbolicHotKeyCode as String] as? Int,
      let modifiers = key[kHISymbolicHotKeyModifiers as String] as? Int
    else { return nil }
    return SystemKey(code: code, modifiers: modifiers)
  }
}
