// The boxes of the form someone is in: what each one asks for, and an answer put in each, one by one and read back.
// It never presses a button, and it never touches a box they've written in since.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

struct FormBox: Encodable {
  enum Kind: String, Encodable { case line, lines, /* A list, a tick, a date with its own picker. They pick it themselves. */ pick }
  let id: String
  /// What stands beside it, and the shape it wants: "Date of birth (DD/MM/YYYY)".
  let label: String
  /// What's in it now.
  let text: String
  let kind: Kind
}

struct FormAnswer: Decodable {
  let id: String
  /// What was in it when it was read. If that has changed, it's theirs and stays.
  let old: String
  let text: String
}

struct Filled: Encodable {
  enum How: String, Encodable { case filled, /* Something else stands there now: cut short, or changed by the page. */ other, left }
  let id: String
  let how: How
  let now: String
}

struct FormFilled: Encodable {
  let result: InsertResult
  var boxes: [Filled] = []
}

private let longestLook: TimeInterval = 0.4
private let mostLooked = 1_500
private let mostBoxes = 24
private let longestLabel = 160
private let mostInside = 2_000
private let looks = 24
private let lookEvery: TimeInterval = 0.025

private let written: Set<String> = [kAXTextFieldRole, kAXTextAreaRole, kAXComboBoxRole]
private let picked: Set<String> = [kAXPopUpButtonRole, kAXRadioGroupRole, kAXCheckBoxRole, "AXDateField", "AXTimeField", "AXDateTimeArea"]
/// What a form hangs in: a page, a sheet, or the whole window.
private let holders: Set<String> = [webArea, kAXSheetRole, kAXWindowRole]

/// Which box is which, for as long as this turn lasts. Only touched on `line`.
private nonisolated(unsafe) var elements: [String: AXUIElement] = [:]
func forgetForm() { elements = [:] }

/* ---- What it asks for ---- */

private func clean(_ text: String?) -> String? {
  guard let text = text?.replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces), !text.isEmpty else { return nil }
  return text
}

/// All that's written in a small piece, such as a label with a bold word in it.
private func words(in element: AXUIElement, most: Int = 12) -> String? {
  var found: [String] = []
  var left = most
  func walk(_ element: AXUIElement) {
    guard left > 0, let piece = look(at: element) else { return }
    left -= 1
    if let said = clean(piece.role == kAXStaticTextRole ? piece.value ?? piece.title : nil) { return found.append(said) }
    if piece.inside.isEmpty, let said = clean(piece.title ?? piece.description) { return found.append(said) }
    piece.inside.forEach(walk)
  }
  walk(element)
  return clean(found.joined(separator: " "))
}

private func label(of element: AXUIElement, _ piece: Piece, after before: String) -> String {
  let beside = read(element, kAXTitleUIElementAttribute).flatMap { CFGetTypeID($0) == AXUIElementGetTypeID() ? words(in: $0 as! AXUIElement) : nil }
  var said = clean(piece.title) ?? beside ?? clean(piece.description) ?? before
  if piece.role == kAXRadioGroupRole {
    let choices = piece.inside.compactMap { look(at: $0).flatMap { clean($0.title ?? $0.description) } }
    if !choices.isEmpty { said += " (\(choices.joined(separator: " / ")))" }
  } else if let hint = clean(textOf(element, kAXPlaceholderValueAttribute)), !said.contains(hint) {
    said = said.isEmpty ? hint : "\(said) (\(hint))"
  }
  return String(said.prefix(longestLabel))
}

private func value(of element: AXUIElement) -> String {
  let value = read(element, kAXValueAttribute)
  return value as? String ?? (value as? NSNumber)?.stringValue ?? ""
}

private func kind(of piece: Piece, _ element: AXUIElement) -> FormBox.Kind? {
  if picked.contains(piece.role) { return .pick }
  guard written.contains(piece.role), piece.subrole != kAXSearchFieldSubrole else { return nil }
  var canWrite = DarwinBoolean(false)
  // Something that's only shown looks like a box too.
  guard AXUIElementIsAttributeSettable(element, kAXValueAttribute as CFString, &canWrite) != .success || canWrite.boolValue else { return nil }
  return piece.role == kAXTextAreaRole ? .lines : .line
}

/// Every box in the page they're in, in reading order. Call on `line`.
func form(around focused: AXUIElement?, in window: AXUIElement) -> [FormBox] {
  var holder = focused
  while let now = holder, !holders.contains(textOf(now, kAXRoleAttribute) ?? "") { holder = parent(of: now) }
  let until = Date(timeIntervalSinceNow: longestLook)
  var found: [FormBox] = []
  var looked = 0
  /// A page without proper labels still has the words in front of the box.
  var before = ""
  func walk(_ element: AXUIElement) {
    guard looked < mostLooked, found.count < mostBoxes, Date() < until, let piece = look(at: element), !piece.isSecret else { return }
    looked += 1
    if let kind = kind(of: piece, element) {
      let asks = label(of: element, piece, after: before)
      before = ""
      guard !asks.isEmpty, read(element, kAXEnabledAttribute) as? Bool != false else { return }
      let id = "box-\(found.count + 1)"
      elements[id] = element
      let inside = value(of: element)
      // A tick box says 0 or 1, and that isn't something anyone wrote in it.
      let text = piece.role == kAXCheckBoxRole ? (inside == "1" ? "Yes" : "") : String(inside.prefix(mostInside))
      return found.append(FormBox(id: id, label: asks, text: text, kind: kind))
    }
    if piece.role == kAXStaticTextRole { return before = clean(piece.value ?? piece.title) ?? before }
    piece.inside.forEach(walk)
  }
  walk(holder ?? biggestPage(in: window))
  guard found.count(where: { $0.kind != .pick }) > 1 else {
    forgetForm()
    return []
  }
  return found
}

/* ---- Filling it in ---- */

/// A page may set brackets and spaces of its own in a phone number. Its letters and numbers have to be the same.
private func isSame(_ one: String, _ other: String) -> Bool {
  func bare(_ text: String) -> String { String(text.lowercased().unicodeScalars.filter(CharacterSet.alphanumerics.contains)) }
  return bare(one) == bare(other)
}

private func isIn(_ box: AXUIElement, of app: pid_t) -> Bool { line.sync { focusedBox(in: app).map { CFEqual($0, box) } ?? false } }

/// Puts the cursor in it, and waits until the app says it's there. Without that the words could land in another box.
private func goTo(_ box: AXUIElement, in app: pid_t) -> Bool {
  line.sync { _ = AXUIElementSetAttributeValue(box, kAXFocusedAttribute as CFString, kCFBooleanTrue) }
  for _ in 0..<looks {
    if isIn(box, of: app) { return true }
    Thread.sleep(forTimeInterval: lookEvery)
  }
  return false
}

private func becomes(_ text: String, in box: AXUIElement) -> Bool {
  for _ in 0..<looks {
    if isSame(line.sync { value(of: box) }, text) { return true }
    Thread.sleep(forTimeInterval: lookEvery)
  }
  return false
}

private func put(_ answer: FormAnswer, in app: pid_t, selectAll: CGKeyCode, paste: (String) -> Bool) -> Filled {
  func done(_ how: Filled.How, _ now: String) -> Filled { Filled(id: answer.id, how: how, now: now) }
  guard let box = line.sync(execute: { elements[answer.id] }) else { return done(.left, "") }
  let (was, isLine, isSecret) = line.sync { (value(of: box), textOf(box, kAXRoleAttribute) != kAXTextAreaRole, textOf(box, kAXSubroleAttribute) == kAXSecureTextFieldSubrole) }
  guard !isSecret, isSame(was, answer.old) else { return done(.left, was) }
  let text = isLine ? answer.text.split(whereSeparator: \.isNewline).joined(separator: ", ") : answer.text
  if was == text { return done(.filled, was) }

  /// All of what's in it now goes. Only ever in the box we've just seen the cursor in.
  func empty() -> Bool {
    guard isIn(box, of: app), whyNot(app) == nil else { return false }
    return line.sync { value(of: box) }.isEmpty || press(selectAll, with: .maskCommand)
  }
  guard goTo(box, in: app), empty() else { return done(.left, was) }
  if text.isEmpty {
    _ = press(CGKeyCode(kVK_Delete), with: [])
  } else if paste(text), becomes(text, in: box) {
    return done(.filled, line.sync { value(of: box) })
  } else if !text.contains(where: \.isNewline), empty() {
    // Some pages don't let anything be pasted, and browsers now and then lose the key.
    _ = type(text, into: app)
  }
  if becomes(text, in: box) { return done(.filled, line.sync { value(of: box) }) }
  let now = line.sync { value(of: box) }
  return done(isSame(now, was) ? .left : .other, now)
}

/// Every answer in its own box. It stops as soon as they go somewhere else.
func fill(_ answers: [FormAnswer], in app: pid_t) -> FormFilled {
  if let reason = whyNot(app) { return FormFilled(result: reason) }
  guard line.sync(execute: { isSameWindow(in: app) }) else { return FormFilled(result: .otherPlace) }
  guard let selectAll = onMain({ keyCode(for: "a") }) else { return FormFilled(result: .failed) }
  let boxes = withPastes(into: app) { paste in answers.map { put($0, in: app, selectAll: selectAll, paste: paste) } }
  guard let boxes else { return FormFilled(result: .failed) }
  let isAny = boxes.contains { $0.how != .left }
  return FormFilled(result: isAny ? .taken : whyNot(app) ?? .notTaken, boxes: boxes)
}
