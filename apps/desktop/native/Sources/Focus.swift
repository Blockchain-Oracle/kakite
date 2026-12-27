// The box the cursor is in, in someone else's app: what's selected there, and changing one sentence in it.
// Every question has a short limit, so an app that hangs never hangs us.
import AppKit
@preconcurrency import ApplicationServices

let patience: Float = 0.25
/// One at a time: two questions to the same app at once can answer each other.
let line = DispatchQueue(label: "focus")

func read(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
  var value: CFTypeRef?
  return AXUIElementCopyAttributeValue(element, name as CFString, &value) == .success ? value : nil
}

func textOf(_ element: AXUIElement, _ name: String) -> String? { read(element, name) as? String }

func focusedBox(in app: pid_t) -> AXUIElement? {
  let owner = AXUIElementCreateApplication(app)
  AXUIElementSetMessagingTimeout(owner, patience)
  // Chrome only starts answering once it has been asked what it is.
  _ = textOf(owner, kAXRoleAttribute)
  guard let found = read(owner, kAXFocusedUIElementAttribute), CFGetTypeID(found) == AXUIElementGetTypeID() else { return nil }
  let box = found as! AXUIElement
  AXUIElementSetMessagingTimeout(box, patience)
  return box
}

/// Electron's apps need two seconds after this before they answer, so it's asked for when signing starts.
func wake(_ app: pid_t) {
  line.sync {
    let owner = AXUIElementCreateApplication(app)
    AXUIElementSetMessagingTimeout(owner, patience)
    _ = textOf(owner, kAXRoleAttribute)
    AXUIElementSetAttributeValue(owner, "AXManualAccessibility" as CFString, kCFBooleanTrue)
  }
}

struct Place: Encodable {
  /// Unset when the app won't say. Then we don't know, and mustn't pretend.
  let canWrite: Bool?
  let isPassword: Bool
}

func place(in app: pid_t) -> Place {
  line.sync {
    guard let box = focusedBox(in: app) else { return Place(canWrite: nil, isPassword: false) }
    if textOf(box, kAXSubroleAttribute) == kAXSecureTextFieldSubrole { return Place(canWrite: false, isPassword: true) }
    var canWrite = DarwinBoolean(false)
    let answer = AXUIElementIsAttributeSettable(box, kAXSelectedTextRangeAttribute as CFString, &canWrite)
    return Place(canWrite: answer == .success ? canWrite.boolValue : nil, isPassword: false)
  }
}

/// What's selected, if the app will say. Nil means ask another way.
func selectedText(in app: pid_t) -> String? {
  line.sync {
    guard let box = focusedBox(in: app), textOf(box, kAXSubroleAttribute) != kAXSecureTextFieldSubrole,
      let text = textOf(box, kAXSelectedTextAttribute), !text.isEmpty
    else { return nil }
    return text
  }
}

/// Selects the last place this sentence stands, so that pasting takes its place. False if it was changed or sent since.
func selectLast(_ sentence: String, in app: pid_t) -> Bool {
  line.sync {
    guard let box = focusedBox(in: app), let all = textOf(box, kAXValueAttribute) else { return false }
    let found = (all as NSString).range(of: sentence, options: .backwards)
    guard found.location != NSNotFound else { return false }
    var range = CFRange(location: found.location, length: found.length)
    guard let wanted = AXValueCreate(.cfRange, &range),
      AXUIElementSetAttributeValue(box, kAXSelectedTextRangeAttribute as CFString, wanted) == .success
    else { return false }
    // Some apps say yes and do nothing.
    return textOf(box, kAXSelectedTextAttribute) == sentence
  }
}
