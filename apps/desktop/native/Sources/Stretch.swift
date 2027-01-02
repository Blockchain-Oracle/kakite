// What somebody marked on a page: paragraph by paragraph, and where each of its words stands.
// A browser says all of it in one go, glued where a paragraph ends ("Hello,Once a year"), and each one counts its lines in another way. So it's laid over the page as we read it ourselves.
import AppKit
@preconcurrency import ApplicationServices

/// They've just pressed their key and are waiting. A longer page than this is signed as the browser says it.
private let longestRead: TimeInterval = 0.35
/// From a word up to the page, in Gmail it's about forty.
private let mostSteps = 90

struct Stretch {
  private struct Letter { let piece: Int, part: Int, at: Int, length: Int, letter: Character }
  private let pieces: [Seen], letters: [Letter]
  /// With an empty line between two paragraphs.
  let words: String

  /// Nil when the page says something else than the browser did. Then nobody knows which of them is right.
  init?(of marks: CFTypeRef, saying all: String, in page: AXUIElement, seenIn window: CGRect, by never: Never) {
    let wanted = Array(all.filter(counts))
    guard !wanted.isEmpty, let (start, end) = ends(of: marks, in: page), let first = element(at: start, in: page), let last = element(at: end, in: page),
      let both = around(first, last), let found = KakiteMac.pieces(in: both, seenIn: window, by: never, within: longestRead) else { return nil }
    let there = found.enumerated().flatMap { piece, one in Self.letters(of: one, piece) }
    let begins = there.firstIndex { one in isSame(found[one.piece].parts[one.part].element, first) } ?? 0
    // So many letters of the first one aren't marked.
    let before = range(of: first, in: page).flatMap { ends(of: $0, in: page) }.flatMap { said(between: $0.0, start, in: page) }?.filter(counts).count ?? 0
    guard let from = ([begins + before] + (begins..<there.count)).first(where: { Self.has(there, wanted, at: $0) }) else { return nil }
    pieces = found
    letters = Array(there[from..<from + wanted.count])
    words = Self.paragraphs(letters, found)
  }

  /// Each line of it, or of a part of it. Empty when that part isn't in there.
  func lines(of part: String?) -> [CGRect] {
    let wanted = Array((part ?? words).filter(counts))
    guard !wanted.isEmpty, let from = letters.indices.first(where: { Self.has(letters, wanted, at: $0) }) else { return [] }
    return Self.ranges(letters[from..<from + wanted.count]).flatMap { KakiteMac.lines(in: $0.range, of: pieces[$0.piece]) }
  }

  private static func letters(of piece: Seen, _ number: Int) -> [Letter] {
    // A picture has no words that anybody marks.
    guard piece.kind != "picture" else { return [] }
    var all: [Letter] = [], at = 0
    for (part, words) in (piece.label.map { [$0] } ?? piece.parts.map(\.words)).enumerated() {
      for letter in words {
        let length = letter.utf16.count
        if counts(letter) { all.append(Letter(piece: number, part: part, at: at, length: length, letter: letter)) }
        at += length
      }
    }
    return all
  }
  private static func has(_ all: [Letter], _ wanted: [Character], at from: Int) -> Bool {
    from + wanted.count <= all.count && zip(all[from...], wanted).allSatisfy { $0.letter == $1 }
  }
  private static func ranges(_ some: ArraySlice<Letter>) -> [(piece: Int, range: NSRange)] {
    var all: [(piece: Int, range: NSRange)] = []
    for one in some {
      let its = NSRange(location: one.at, length: one.length)
      if let last = all.last, last.piece == one.piece { all[all.count - 1].range = NSUnionRange(last.range, its) } else { all.append((one.piece, its)) }
    }
    return all
  }
  private static func paragraphs(_ letters: [Letter], _ pieces: [Seen]) -> String {
    var words = "", block: Int?
    for (piece, range) in ranges(letters[...]) {
      // Of one paragraph, and on a line of its own.
      if let block { words += block == pieces[piece].block ? "\n" : "\n\n" }
      block = pieces[piece].block
      words += (pieces[piece].words as NSString).substring(with: range)
    }
    return words
  }
}

/// A space, the dot of a list and the place of a picture are said by one and not by the other.
private func counts(_ letter: Character) -> Bool { !letter.isWhitespace && !"\u{FFFC}\u{200B}•◦▪‣·".contains(letter) }

private func element(at marker: AXTextMarker, in page: AXUIElement) -> AXUIElement? {
  guard let found = ask(page, "AXUIElementForTextMarker", about: marker), CFGetTypeID(found) == AXUIElementGetTypeID() else { return nil }
  let its = found as! AXUIElement
  AXUIElementSetMessagingTimeout(its, patience)
  return its
}
private func range(of element: AXUIElement, in page: AXUIElement) -> CFTypeRef? { ask(page, "AXTextMarkerRangeForUIElement", about: element) }

/// The smallest part of the page with both of them in it.
private func around(_ one: AXUIElement, _ other: AXUIElement) -> AXUIElement? {
  var above: [AXUIElement] = [], now: AXUIElement? = one
  while let here = now, above.count < mostSteps {
    above.append(here)
    now = textOf(here, kAXRoleAttribute) == letterPage ? nil : part(kAXParentAttribute, of: here)
  }
  now = other
  for _ in 0..<mostSteps {
    guard let here = now else { return nil }
    if above.contains(where: { CFEqual($0, here) }) { return here }
    now = part(kAXParentAttribute, of: here)
  }
  return nil
}
