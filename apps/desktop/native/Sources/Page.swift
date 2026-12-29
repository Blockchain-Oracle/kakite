// Puts a whole page into the document somebody has open, with its headings, lists and tables. No app is named here: each takes the form it likes best.
// It only adds. And it can be taken out again, as long as nothing in there was changed since.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

struct Page: Decodable {
  struct Rtf: Decodable { let head, body: String }
  let html: String, rtf: Rtf, words: String
  /// Each line by itself. An app shows the marks of a list and the edges of a table in its own way, so the page is known again by these.
  let lines: [String]
  /// The request it's for. It goes where they were when they asked.
  let job: String
  /// This page, for taking it out again.
  let which: String
  /// Wherever they are now: they were asked to click there.
  let here: Bool

  /// `below`: something stands in front of the cursor. A heading would melt into that line.
  func copied(below: Bool) -> Copied {
    Copied(words: (below ? "\n" : "") + words, html: (below ? "<p><br></p>" : "") + html, rtf: "\(rtf.head)\n\(below ? "\\pard\\plain\\par\n" : "")\(rtf.body)")
  }
}

struct PageIn: Encodable {
  let landed: Landed
  /// What the app is called.
  var app: String?
  /// It only wanted the words.
  var isPlain = false
  /// It says what's in it, so the page can be taken out again.
  var canTakeOut = false
}

/* ---- where they were when they asked ---- */

private let mostPlaces = 20
/// `now`: a document was opened for them, and it goes in there.
struct Keeps: Decodable { let job: String, now: Bool }
/// Only touched on `line`.
nonisolated(unsafe) private var places: [(job: String, place: Place)] = []

/// They can be somewhere else by the time a page is written, and have signed about something else there.
func keepPlace(_ asked: Keeps) {
  let app = asked.now ? onMain { inFront()?.processIdentifier } : nil
  line.sync {
    let new = app.map { mayType(into: $0, asking: false) ? place(in: $0) : nil } ?? (asked.now ? nil : held)
    places.removeAll { $0.job == asked.job }
    guard var new else { return }
    new.selected = nil
    places = places.suffix(mostPlaces - 1) + [(asked.job, new)]
  }
}
/// Only on `line`.
func forgetPlaces() {
  places = []
  lastPage = nil
}

/* ---- in ---- */

/// A line break in there can start whatever stands in that line. Only makes it more careful: a page still goes everywhere else.
private let terminals: Set<String> = ["com.apple.Terminal", "com.googlecode.iterm2", "dev.warp.Warp-Stable", "com.mitchellh.ghostty", "net.kovidgoyal.kitty", "org.alacritty", "com.github.wez.wezterm", "co.zeit.hyper", "org.tabby"]
/// An editor for programs has one in its own window, and calls it that.
private func isTerminal(_ place: Place) -> Bool { terminals.contains(NSRunningApplication(processIdentifier: place.app)?.bundleIdentifier ?? "") || place.label.hasPrefix("Terminal ") }

/// Only touched on `line`.
nonisolated(unsafe) private var lastPage: (which: String, place: Place, before: Inside, after: Inside, drawn: [Drawn]?)?

/// Of a longer one it isn't looked at.
private let longestLooks = 20_000
/// What they can change without a word being different. The Mac's own marks under a word it doesn't know come by themselves, so those don't count.
private let drawn = ["AXFont", "AXForegroundColor", "AXBackgroundColor", "AXUnderline", "AXStrikethrough", "AXSuperscript"].map { NSAttributedString.Key(rawValue: $0) }
/// How it looks, as far as the app says: from where to where, and what.
private struct Drawn: Equatable { let key: NSAttributedString.Key, at: NSRange, look: NSObject }
private func howDrawn(_ box: AXUIElement?) -> [Drawn]? {
  guard let box, let count = read(box, kAXNumberOfCharactersAttribute) as? Int, count > 0, count <= longestLooks else { return nil }
  var all = CFRange(location: 0, length: count)
  guard let range = AXValueCreate(.cfRange, &all), let text = ask(box, kAXAttributedStringForRangeParameterizedAttribute, about: range) as? NSAttributedString else { return nil }
  return drawn.flatMap { key in
    var its: [Drawn] = []
    text.enumerateAttribute(key, in: NSRange(location: 0, length: text.length)) { value, at, _ in if let value = value as? NSObject { its.append(Drawn(key: key, at: at, look: value)) } }
    return its
  }
}

/// Every line of it is in there once more than before.
func isPageIn(_ lines: [String], from before: Inside, to now: Inside) -> Change {
  guard now != before else { return .nothing }
  guard let was = before.text, let text = now.text else { return .another }
  let old = letters(was), new = letters(text)
  return Set(lines.map(letters)).allSatisfy { times($0, in: new) > times($0, in: old) } ? .ours : .another
}

/// Something stands right in front of the cursor, on the same line.
private func isBehindWords(in box: AXUIElement?) -> Bool {
  guard let box, let at = selectedRange(of: box), at.location > 0, let last = words(in: CFRange(location: at.location - 1, length: 1), of: box)?.last else { return false }
  return !last.isNewline
}

func putPage(_ page: Page) -> PageIn {
  clipboardLine.sync {
    guard let (app, name) = onMain({ inFront().map { ($0.processIdentifier, $0.localizedName) } }) else { return PageIn(landed: .nowhere) }
    let whole = page.copied(below: false)
    let (was, isAllowed) = line.sync { (places.last { $0.job == page.job }?.place, mayType(into: app, asking: false)) }
    guard isAllowed else {
      onMain { copy(whole) }
      return PageIn(landed: .notAllowed, app: name)
    }
    let now = line.sync { place(in: app) }
    if now.cursor == .password { return PageIn(landed: .password, app: name) }
    if !page.here { guard let was, isStill(was, now) else { return PageIn(landed: .elsewhere, app: name) } }
    if now.cursor == .nowhere { return PageIn(landed: .nowhere, app: name) }
    if isTerminal(now), page.words.contains(where: \.isNewline) {
      onMain { copy(whole) }
      return PageIn(landed: .notTaken, app: name)
    }
    guard isKeyboardTheirs(), line.sync(execute: { isBehindSelection(in: now) }) else { return PageIn(landed: .nowhere, app: name) }

    let (before, below) = line.sync { (inside(now.focused), isBehindWords(in: now.focused)) }
    // Reading a long document takes a moment, and they can have clicked into something else.
    guard line.sync(execute: { isSame(part(kAXFocusedUIElementAttribute, of: AXUIElementCreateApplication(app)), now.focused) }), onMain({ inFront()?.processIdentifier }) == app else { return PageIn(landed: .elsewhere, app: name) }
    let taken = paste(page.copied(below: below))
    guard taken != .no else { return PageIn(landed: .notTaken, app: name) }
    var it = PageIn(landed: .unseen, app: name, isPlain: taken == .plain)
    guard before.says else { return it }

    var (change, after) = (Change.nothing, before)
    for _ in 0..<looks {
      after = line.sync { inside(now.focused) }
      change = isPageIn(page.lines, from: before, to: after)
      if change == .ours { break }
      Thread.sleep(forTimeInterval: lookEvery)
    }
    switch change {
    case .nothing:
      onMain { copy(whole) }
      it = PageIn(landed: .notTaken, app: name)
    case .another: break
    case .ours:
      it = PageIn(landed: .isIn, app: name, isPlain: taken == .plain, canTakeOut: true)
      // An app often colours an address a moment later. That isn't them. If it doesn't come to rest, only the words say if it's still the same.
      var drawn = line.sync { howDrawn(now.focused) }, isAtRest = false
      for _ in 0..<looks where !isAtRest {
        Thread.sleep(forTimeInterval: lookEvery)
        let next = line.sync { howDrawn(now.focused) }
        (isAtRest, drawn) = (next == drawn, next)
      }
      line.sync {
        // Looked at again: a new document often gets its name from its first line.
        lastPut = nil
        lastPage = (page.which, place(in: app), before, after, isAtRest ? drawn : nil)
      }
    }
    return it
  }
}

/* ---- and out again ---- */

enum PageOut: String, Encodable {
  case isOut = "out"
  /// Something in there is different by now. Nothing was touched.
  case changed
  /// They're somewhere else. Nothing was touched.
  case elsewhere
  /// It went back a step, and that wasn't all of it.
  case partly
  /// They mean one from before the last one. Command and Z would take out that one.
  case another
}
/// Without a name it's the last one.
struct ToPageOut: Decodable { let which: String? }

/// With the app's own Command and Z. That takes back whatever came last, so it's only pressed when the page did.
func takePageOut(_ asked: ToPageOut) -> PageOut {
  clipboardLine.sync {
    guard let page = line.sync(execute: { lastPage }) else { return .changed }
    if let which = asked.which, which != page.which { return .another }
    guard onMain({ inFront()?.processIdentifier }) == page.place.app, let keyZ = onMain({ keyCode(for: "z") }) else { return .elsewhere }
    let now = line.sync { place(in: page.place.app) }
    guard isSame(now.window, page.place.window), isSame(now.focused, page.place.focused), isKeyboardTheirs() else { return .elsewhere }
    guard line.sync(execute: { inside(now.focused) == page.after && (page.drawn == nil || howDrawn(now.focused) == page.drawn) }) else { return .changed }
    line.sync { lastPage = nil }
    guard press(keyZ, with: .maskCommand) else { return .changed }
    for _ in 0..<looks {
      Thread.sleep(forTimeInterval: lookEvery)
      if let text = line.sync(execute: { inside(now.focused).text }), letters(text) == letters(page.before.text ?? "") { return .isOut }
    }
    guard line.sync(execute: { inside(now.focused) == page.after }) else { return .partly }
    // Not a word of it went, so it was something else that was taken back: a colour, or a word made bold. They get that again.
    if onMain({ inFront()?.processIdentifier }) == page.place.app { _ = press(keyZ, with: [.maskCommand, .maskShift]) }
    return .changed
  }
}
