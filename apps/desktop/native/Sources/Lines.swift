// Where each line of the words somebody selected stands on their screen, or of those we put in their place, so they can be marked there.
// One box round all of them would cover words that aren't meant. Where an app doesn't know its lines, nothing is marked.
import AppKit
@preconcurrency import ApplicationServices

/// More lines than this aren't marked, and after this long no more are looked for: the app has to answer each question.
private let mostLines = 60, longest: TimeInterval = 0.15
/// A line can end in a few spaces, and the next one only begins after them.
private let mostSpaces = 4
/// How far up the part of the page is looked for that scrolls.
private let stepsUp = 12
/// A box not much higher than its first letter is one line.
private let oneLine = 1.6

struct ItsLines: Decodable {
  /// `goes`: what the next yes sends. It's called by its `id`.
  enum Which: String, Decodable { case held, ours, goes }
  let which: Which
  let id: String?
  /// Only these words of them.
  let part: String?
}

/// Nil when they aren't there any more, or can't be seen now.
func linesOf(_ asked: ItsLines) -> [[Double]]? {
  let front = onMain { inFront()?.processIdentifier }
  return line.sync {
    let found: (Place, Selected)? = switch asked.which {
    case .ours: lastPut.map { ($0.place, $0.words) }
    case .held: held.flatMap { place in place.selected.map { (place, $0) } }
    case .goes: asked.id.flatMap(aboutToGo)
    }
    // While they type to Kakite, it's in front itself.
    guard let (place, its) = found, front == place.app || front == getpid(), isItsWindowInFront(place) else { return nil }
    let seen = whatIsSeen(of: its.element, in: place)
    let all = its.marks.map { lines(of: $0, in: its.element) } ?? lines(of: its, only: asked.part)
    return all.filter { one in seen?.contains(CGPoint(x: one.midX, y: one.midY)) ?? true }.map { [$0.minX, $0.minY, $0.width, $0.height] }
  }
}

/// What was found in the last look, as long as that window is in front and it isn't scrolled away.
func linesOfSpots(_ spots: [Spot]) -> [[Double]]? {
  let front = onMain { inFront()?.processIdentifier }
  return line.sync {
    guard let place = seenIn, front == place.app || front == getpid(), isItsWindowInFront(place) else { return nil }
    return spots.flatMap { spot -> [CGRect] in
      guard spot.list == nil || spot.list == seenList, seen.indices.contains(spot.piece), let first = seen[spot.piece].parts.first?.element else { return [] }
      let sight = whatIsSeen(of: first, in: place)
      // An empty box has no words. The line goes under all of it.
      let its = seen[spot.piece], found = its.kind == "box" && spot.words == nil ? [frame(of: first)].compactMap(\.self) : lines(of: spot.words, in: its)
      return found.filter { one in sight?.contains(CGPoint(x: one.midX, y: one.midY)) ?? true }
    }.map { [$0.minX, $0.minY, $0.width, $0.height] }
  }
}

func isItsWindowInFront(_ place: Place) -> Bool {
  guard let window = place.window else { return true }
  let owner = AXUIElementCreateApplication(place.app)
  AXUIElementSetMessagingTimeout(owner, patience)
  return part(kAXFocusedWindowAttribute, of: owner).map { isSame($0, window) } ?? true
}

/// What has been scrolled out of sight still has its place. It would be marked outside the window.
func whatIsSeen(of element: AXUIElement, in place: Place) -> CGRect? {
  var seen = place.window.flatMap(frame(of:)), here: AXUIElement? = element
  for _ in 0..<stepsUp {
    guard let now = here else { break }
    if textOf(now, kAXRoleAttribute) == kAXScrollAreaRole, let its = frame(of: now) { seen = seen?.intersection(its) ?? its }
    here = part(kAXParentAttribute, of: now)
  }
  return seen
}

private func isBlank(_ words: String) -> Bool { words.allSatisfy(\.isWhitespace) }

/* ---- in a box, and wherever letters are counted ---- */

private func lines(of its: Selected, only part: String?) -> [CGRect] {
  guard var range = its.range, words(in: range, of: its.element) == its.words else { return [] }
  if let part {
    let at = (its.words as NSString).range(of: part)
    guard at.location != NSNotFound else { return [] }
    range = CFRange(location: range.location + at.location, length: at.length)
  }
  let box = its.element, end = range.location + range.length, until = Date(timeIntervalSinceNow: longest)
  var found: [CGRect] = [], at = range.location
  while at < end, found.count < mostLines, Date() < until {
    guard let stop = endOfLine(at: at, in: box), stop > at else { return asOne(range, in: box) }
    if let one = bare(CFRange(location: at, length: min(stop, end) - at), in: box), let its = bounds(of: one, in: box) { found.append(its) }
    at = stop
  }
  return found
}

private func endOfLine(at index: Int, in box: AXUIElement) -> Int? {
  var range = CFRange()
  guard let number = ask(box, kAXLineForIndexParameterizedAttribute, about: index as CFNumber) as? Int,
    let found = ask(box, kAXRangeForLineParameterizedAttribute, about: number as CFNumber), CFGetTypeID(found) == AXValueGetTypeID(), AXValueGetValue(found as! AXValue, .cfRange, &range)
  else { return nil }
  return range.location + range.length
}

/// Without the spaces and line ends round it. They'd make its box wider, or two lines high.
private func bare(_ range: CFRange, in box: AXUIElement) -> CFRange? {
  guard let its = words(in: range, of: box), !isBlank(its) else { return nil }
  let before = its.prefix(while: \.isWhitespace).utf16.count, after = its.reversed().prefix(while: \.isWhitespace).reduce(0) { $0 + $1.utf16.count }
  return CFRange(location: range.location + before, length: range.length - before - after)
}

private func bounds(of range: CFRange, in box: AXUIElement) -> CGRect? {
  boxed(range).flatMap { rect(ask(box, kAXBoundsForRangeParameterizedAttribute, about: $0)) }
}

/// The app doesn't know its lines. If all of it is as high as one, it's one.
private func asOne(_ range: CFRange, in box: AXUIElement) -> [CGRect] {
  guard let all = bounds(of: range, in: box), let first = bounds(of: CFRange(location: range.location, length: 1), in: box), all.height < first.height * oneLine else { return [] }
  return [all]
}

/* ---- on a page, which has marks instead of numbers ---- */

private func between(_ one: CFTypeRef, _ other: CFTypeRef, in page: AXUIElement) -> CFTypeRef? {
  ask(page, "AXTextMarkerRangeForUnorderedTextMarkers", about: [one, other] as CFArray)
}

private func lines(of marks: CFTypeRef, in page: AXUIElement) -> [CGRect] {
  let wordsOf = { (range: CFTypeRef) in ask(page, "AXStringForTextMarkerRange", about: range) as? String }
  guard let start = ask(page, "AXStartTextMarkerForTextMarkerRange", about: marks), let end = ask(page, "AXEndTextMarkerForTextMarkerRange", about: marks), let all = wordsOf(marks)?.utf16.count else { return [] }
  let until = Date(timeIntervalSinceNow: longest)
  var found: [CGRect] = [], at = start, done = 0
  while found.count < mostLines, Date() < until {
    guard let stop = ask(page, "AXNextLineEndTextMarkerForTextMarker", about: at), let soFar = between(start, stop, in: page).flatMap(wordsOf)?.utf16.count else { break }
    let isLast = soFar >= all
    if let one = between(at, isLast ? end : stop, in: page), !isBlank(wordsOf(one) ?? ""), let its = rect(ask(page, "AXBoundsForTextMarkerRange", about: one)) { found.append(its) }
    guard !isLast, soFar > done else { break }
    done = soFar
    at = stop
    for _ in 0..<mostSpaces {
      guard let next = ask(page, "AXNextTextMarkerForTextMarker", about: at), let letter = between(at, next, in: page).flatMap(wordsOf), isBlank(letter) else { break }
      at = next
    }
  }
  return found
}
