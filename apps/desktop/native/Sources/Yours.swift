// The boxes of a form that only they can fill in. They're followed by themselves and not by their place in a look, because whoever fills one in may look at other things in between.
import AppKit
@preconcurrency import ApplicationServices

/// `groups`: the answers to one question belong together, and any of them will do.
struct KeepYours: Decodable { let list: Int; let groups: [[Int]] }
struct YoursNow: Encodable {
  struct One: Encodable { let isEmpty: Bool; /* Nil when it's out of sight. */ let at: [Double]? }
  /// Their window is in front, so there's something to draw on.
  let isHere: Bool
  /// That page isn't there any more.
  let isGone: Bool
  let boxes: [One]
}

private struct Box { let element: AXUIElement; /* What it said before they touched it. */ let was: String }
/// Only touched on `line`.
private nonisolated(unsafe) var yours: (place: Place, groups: [[Box]])?

/// How it stands, without what's in it: that's nobody's business.
private func standsAs(_ element: AXUIElement) -> String? {
  guard let role = textOf(element, kAXRoleAttribute) else { return nil }
  let value = read(element, kAXValueAttribute)
  switch role {
  case kAXCheckBoxRole, kAXRadioButtonRole: return (value as? NSNumber)?.intValue == 0 ? "" : "on"
  case kAXPopUpButtonRole: return value as? String ?? ""
  default: return ((value as? String)?.trimmed.isEmpty ?? true) ? "" : "on"
  }
}

/// Its name stands beside it or over it, and the ring goes round both. Further away than this it's somewhere else, and higher than this it's a whole text.
private let beside: CGFloat = 24, highestName: CGFloat = 64
private func withName(_ element: AXUIElement) -> CGRect? {
  guard let its = frame(of: element) else { return nil }
  guard let name = part(kAXTitleUIElementAttribute, of: element).flatMap(frame(of:)), name.width > 0, name.height > 0, name.height < highestName,
    its.insetBy(dx: -beside, dy: -beside).intersects(name) else { return its }
  return its.union(name)
}

func keepYours(_ asked: KeepYours?) {
  line.sync {
    guard let asked, asked.list == seenList, let place = seenIn else { return yours = nil }
    yours = (place, asked.groups.map { group in
      group.compactMap { piece in
        guard seen.indices.contains(piece), let element = seen[piece].parts.first?.element else { return nil }
        return Box(element: element, was: standsAs(element) ?? "")
      }
    })
  }
}

/// Nil when nothing is theirs.
func yoursNow() -> YoursNow? {
  let front = onMain { inFront()?.processIdentifier }
  return line.sync { () -> YoursNow? in
    guard let (place, groups) = yours else { return nil }
    let all = groups.map { $0.map { (box: $0, stands: standsAs($0.element)) } }
    guard all.contains(where: { $0.contains { $0.stands != nil } }) else { return YoursNow(isHere: false, isGone: true, boxes: []) }
    let isHere = (front == place.app || front == getpid()) && isItsWindowInFront(place)
    return YoursNow(isHere: isHere, isGone: false, boxes: all.map { group in
      let round = group.compactMap { withName($0.box.element) }.reduce(CGRect.null) { $0.union($1) }
      let sight = isHere && !round.isNull ? group.first.flatMap { whatIsSeen(of: $0.box.element, in: place) } : nil
      return .init(
        // One that isn't there any more asks for nothing.
        isEmpty: group.allSatisfy { $0.stands == $0.box.was },
        at: sight?.contains(CGPoint(x: round.midX, y: round.midY)) ?? false ? [round.minX, round.minY, round.width, round.height] : nil)
    })
  }
}

/// Takes our own words out again, and only as long as it's exactly those.
func emptyPiece(_ spot: Spots) -> Acted {
  line.sync { () -> Acted in
    guard spot.list == seenList, seen.indices.contains(spot.piece), let words = spot.words, let box = seen[spot.piece].parts.first?.element else { return .gone }
    guard let was = seenIn, isInFront(was.app), isStillThere(was) else { return .another }
    guard let now = inside(box).text, isSameText(now, words) else { return .full }
    AXUIElementSetAttributeValue(box, kAXValueAttribute as CFString, "" as CFString)
    let until = Date(timeIntervalSinceNow: empties)
    while !onlyLetters(inside(box).text ?? "").isEmpty, Date() < until { Thread.sleep(forTimeInterval: selectsEvery) }
    return onlyLetters(inside(box).text ?? "").isEmpty ? .did : .full
  }
}
