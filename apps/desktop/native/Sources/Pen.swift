// Where to draw: the place of what was seen, down to a few words in it, and whether a drawing still fits what's under it.
import AppKit
@preconcurrency import ApplicationServices

struct Spot: Decodable { let piece: Int; let words: String?; /** From another look by now, so the number means something else. */ var list: Int? }

/// What a drawing belongs to. When one of these moves, it doesn't fit any more.
private nonisolated(unsafe) var drawnOn: [(element: AXUIElement, frame: CGRect)] = []
private nonisolated(unsafe) var drawnIn: (app: pid_t, window: AXUIElement, frame: CGRect, title: String)?

/// Where they are at this moment, on the screen. Nil for what has gone meanwhile.
func places(of spots: [Spot]) -> [[Double]?] {
  line.sync {
    drawnOn = []
    drawnIn = held.flatMap { held in held.window.flatMap { window in frame(of: window).map { (held.app, window, $0, held.title) } } }
    return spots.map { spot in
      guard spot.list == nil || spot.list == seenList, seen.indices.contains(spot.piece), let found = place(of: seen[spot.piece], spot.words) else { return nil }
      if let first = seen[spot.piece].parts.first?.element, let its = frame(of: first) { drawnOn.append((first, its)) }
      return list(found)
    }
  }
}

private func place(of piece: Seen, _ words: String?) -> CGRect? {
  let frames = piece.parts.compactMap { frame(of: $0.element) }.filter { $0.width > 0 && $0.height > 0 }
  guard let whole = frames.dropFirst().reduce(frames.first, { $0?.union($1) }) else { return nil }
  guard let words, !words.isEmpty else { return whole }
  if let written = piece.now, let box = piece.parts.first?.element, written.contains(words) {
    let all = (textOf(box, kAXValueAttribute) ?? written) as NSString
    // A box with bold words in it is a page of its own, and only its parts know where they are.
    return bounds(of: all.range(of: words), in: box, of: all, frames[0]) ?? place(of: words, in: texts(under: read(box, kAXChildrenAttribute) as? [AXUIElement] ?? [], atMost: mostInBox).0) ?? whole
  }
  return piece.label == nil ? place(of: words, in: piece.parts) ?? whole : whole
}

/// They can go over more than one part of a sentence.
private func place(of words: String, in parts: [Seen.Part]) -> CGRect? {
  let wanted = (parts.map(\.words).joined() as NSString).range(of: words)
  guard wanted.location != NSNotFound else { return nil }
  var from = 0, found: CGRect?
  for part in parts {
    let its = part.words as NSString, shared = NSIntersectionRange(NSRange(location: from, length: its.length), wanted)
    if shared.length > 0, let frame = frame(of: part.element) {
      let raw = (textOf(part.element, kAXValueAttribute) ?? part.words) as NSString
      // A space we put between two parts isn't in the app.
      let at = NSRange(location: max(0, shared.location - from - max(0, its.length - raw.length)), length: shared.length)
      if let here = bounds(of: at, in: part.element, of: raw, frame) { found = found?.union(here) ?? here }
    }
    from += its.length
  }
  return found
}

/// Each of its lines by itself. One box round two of them would be round words that aren't meant.
func lines(of words: String?, in piece: Seen) -> [CGRect] {
  let all = piece.parts.map(\.words).joined() as NSString
  return lines(in: words.map { all.range(of: $0) } ?? NSRange(location: 0, length: all.length), of: piece)
}
func lines(in wanted: NSRange, of piece: Seen) -> [CGRect] {
  let all = piece.parts.map(\.words).joined() as NSString
  guard wanted.location != NSNotFound else { return [] }
  var from = 0, found: [CGRect] = []
  for part in piece.parts {
    let its = part.words as NSString, shared = NSIntersectionRange(NSRange(location: from, length: its.length), wanted)
    defer { from += its.length }
    guard shared.length > 0, let frame = frame(of: part.element) else { continue }
    let raw = (textOf(part.element, kAXValueAttribute) ?? part.words) as NSString, offset = from + max(0, its.length - raw.length)
    var at = shared.location
    while at < shared.location + shared.length {
      let rest = NSRange(location: at, length: shared.location + shared.length - at), space = all.rangeOfCharacter(from: .whitespacesAndNewlines, range: rest)
      let end = space.location == NSNotFound ? rest.location + rest.length : space.location
      if end > at, let box = bounds(of: NSRange(location: max(0, at - offset), length: end - at), in: part.element, of: raw, frame) {
        // The next word stands beside the last one, or begins a line.
        if let last = found.last, abs(last.midY - box.midY) < min(last.height, box.height) / 2 { found[found.count - 1] = last.union(box) } else { found.append(box) }
      }
      at = max(end, at) + max(1, space.location == NSNotFound ? 1 : space.length)
    }
  }
  return found
}

private func bounds(of range: NSRange, in element: AXUIElement, of all: NSString, _ frame: CGRect) -> CGRect? {
  guard range.location != NSNotFound, range.length > 0, range.location + range.length <= all.length else { return nil }
  var asked = CFRange(location: range.location, length: range.length), answer: CFTypeRef?, found = CGRect.zero
  if let about = AXValueCreate(.cfRange, &asked), AXUIElementCopyParameterizedAttributeValue(element, kAXBoundsForRangeParameterizedAttribute as CFString, about, &answer) == .success, let answer, CFGetTypeID(answer) == AXValueGetTypeID(), AXValueGetValue(answer as! AXValue, .cgRect, &found),
    found.width > 1, found.height > 1, frame.insetBy(dx: -12, dy: -12).contains(CGPoint(x: found.midX, y: found.midY)) { return found }
  // It doesn't say. On one line it's about as far in as its letters are.
  guard frame.height < oneLine, !all.contains("\n") else { return nil }
  let letter = frame.width / CGFloat(all.length)
  return CGRect(x: frame.minX + letter * CGFloat(range.location), y: frame.minY, width: letter * CGFloat(range.length), height: frame.height)
}
private let oneLine: CGFloat = 34

/// Nothing moved, and they're still in that window. Asked a few times a second while something is drawn.
func isDrawingRight() -> Bool { onMain { inFront()?.processIdentifier }.map(isDrawingRight(in:)) ?? false }
func isDrawingRight(in front: pid_t) -> Bool {
  line.sync {
    guard let was = drawnIn, front == was.app, frame(of: was.window) == was.frame else { return false }
    let now = part(kAXFocusedWindowAttribute, of: AXUIElementCreateApplication(was.app))
    guard now.map({ CFEqual($0, was.window) }) ?? true, (textOf(was.window, kAXTitleAttribute) ?? "") == was.title else { return false }
    return drawnOn.allSatisfy { frame(of: $0.element) == $0.frame }
  }
}

/// Only on `line`.
func forgetDrawn() { drawnOn = []; drawnIn = nil }
