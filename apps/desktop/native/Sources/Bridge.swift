// The one door between JavaScript and Swift: a name and JSON in, JSON out, always off the main thread. And news, the other way.
// Nothing else here knows about Node, so this can become a separate helper without being written again.
import AppKit

private struct Asked: Decodable { let app: pid_t; let asking: Bool }
private enum BridgeError: Error { case unknownCall }

private func answer(_ name: String, _ input: Data) throws -> Data {
  let encoder = JSONEncoder()
  func asked<Request: Decodable>(_ type: Request.Type) throws -> Request { try JSONDecoder().decode(type, from: input) }

  switch name {
  case "focus": return try encoder.encode(focus(allowed: asked(Bool.self)))
  case "releaseTargets":
    line.sync { clearDestinations() }
    return try encoder.encode(true)
  case "clicked": return try encoder.encode(whereTheyAre(never: asked(Never?.self), pin: true, click: true))
  case "pin": return try encoder.encode(whereTheyAre(never: asked(Never?.self), pin: true))
  case "where": return try encoder.encode(whereTheyAre(never: asked(Never?.self)))
  case "forgetSelected":
    forgetSelected()
    return try encoder.encode(true)
  case "forgetAll":
    forgetAll()
    return try encoder.encode(true)
  case "otherBox": return try encoder.encode(otherBox(asked(AnotherBox.self)))
  case "receipt": return try encoder.encode(receiptState(asked(InsertionRequest.self)))
  case "reviseInsertion": return try encoder.encode(reviseInsertion(asked(InsertionRequest.self)))
  case "put": return try encoder.encode(put(asked(Words.self)))
  case "keepPlace":
    try keepPlace(asked(Keeps.self))
    return try encoder.encode(true)
  case "page": return try encoder.encode(putPage(asked(Page.self)))
  case "copyPage":
    let page = try asked(Page.self)
    onMain { copy(page.copied(below: false)) }
    return try encoder.encode(true)
  case "takePageOut": return try encoder.encode(takePageOut(asked(ToPageOut.self)))
  case "print": return try encoder.encode(printThis(asked(OnPaper.self)))
  case "look": return try encoder.encode(look(asked(LookAt.self)))
  case "picture": return try encoder.encode(picture(asked(PictureOf.self)))
  case "places": return try encoder.encode(places(of: asked([Spot].self)))
  case "linesOfSpots": return try encoder.encode(linesOfSpots(asked([Spot].self)))
  case "linesOf": return try encoder.encode(linesOf(asked(ItsLines.self)))
  case "isDrawingRight": return try encoder.encode(isDrawingRight())
  case "beginUsing": return try encoder.encode(beginUsing(asked(Never.self)))
  case "endUsing":
    endUsing()
    return try encoder.encode(true)
  case "whole": return try encoder.encode(wholeOf(asked(Spots.self)))
  case "press": return try encoder.encode(pressPiece(asked(Spots.self)))
  case "showPiece": return try encoder.encode(showPiece(asked(Spots.self)))
  case "fill": return try encoder.encode(fill(asked(Spots.self)))
  case "enter": return try encoder.encode(enter(asked(Spots.self)))
  case "emptyPiece": return try encoder.encode(emptyPiece(asked(Spots.self)))
  case "keepYours":
    keepYours(try asked(KeepYours?.self))
    return try encoder.encode(true)
  case "yoursNow": return try encoder.encode(yoursNow())
  case "hold": return try encoder.encode(holdReady(asked(ToHold.self)))
  case "howIsIt": return try encoder.encode(howIsIt(asked(Which.self)))
  case "pressReady": return try encoder.encode(pressReady(asked(Which.self)))
  case "hands":
    let isOn = try asked(Bool.self)
    onMain { Hands.shared.watch(isOn) }
    return try encoder.encode(true)
  case "copy":
    let words = try asked(String.self)
    onMain { copy(words) }
    return try encoder.encode(true)
  case "mayType":
    let request = try asked(Asked.self)
    return try encoder.encode(mayType(into: request.app, asking: request.asking))
  case "keys":
    let wanted = try asked([Key].self)
    return try encoder.encode(onMain { Keys.shared.listen(for: wanted) })
  case "learnKey":
    let isOn = try asked(Bool.self)
    onMain { Keys.shared.learn(isOn) }
    return try encoder.encode(true)
  case "nameKeys":
    let from = try asked([Key].self)
    return try encoder.encode(onMain { from.map(NamedKey.init) })
  case "clicks":
    struct ClickWatch: Decodable { let on: Bool; let editor: Bool }
    let mode = try asked(ClickWatch.self)
    onMain { Clicks.shared.watch(mode.on, editor: mode.editor) }
    return try encoder.encode(true)
  case "appAt": return try encoder.encode(Bundle(path: asked(String.self))?.bundleIdentifier ?? "")
  case "scrolls":
    let isOn = try asked(Bool.self)
    onMain { Scrolls.shared.watch(isOn) }
    return try encoder.encode(true)
  case "sound": return try encoder.encode(sound(asked(Sound.self)))
  case "softer":
    let how = try asked(Double.self)
    return try encoder.encode(onMain { Softer.shared.be(how) })
  case "dark": return try encoder.encode(dark(asked(Bool.self)))
  case "captions":
    let wanted = try asked(Captions.self)
    return try encoder.encode(onMain { captions(wanted) })
  case "open": return try encoder.encode(open(asked(ToOpen.self)))
  case "findFiles": return try encoder.encode(findFiles(asked(ToFind.self)))
  case "apps": return try encoder.encode(onMain { appsHere() })
  case "showApps":
    let wanted = try asked(ShowApps.self)
    return try encoder.encode(showApps(wanted))
  case "quit": return try encoder.encode(quit(asked(String.self)))
  case "beside": return try encoder.encode(beside(asked(ToBeside.self)))
  case "asBefore": return try encoder.encode(asBefore(asked(ToBefore.self)))
  case "sounds":
    Sounds.shared.watch(try asked(Bool.self))
    return try encoder.encode(true)
  case "mayHear": return try encoder.encode(mayHear())
  case "hear":
    Ears.shared.hear(try asked(ToHear.self))
    return try encoder.encode(true)
  case "listenTo":
    Plays.shared.listen(to: try asked([String].self))
    return try encoder.encode(true)
  case "feed":
    Ears.shared.feed(try asked(Fed.self))
    return try encoder.encode(true)
  case "stopHearing":
    Ears.shared.stop(try asked(Ear.self))
    return try encoder.encode(true)
  case "say":
    let wanted = try asked(ToSay.self)
    onMain { Speaks.shared.say(wanted) }
    return try encoder.encode(true)
  case "stopSaying":
    onMain { Speaks.shared.stop() }
    return try encoder.encode(true)
  case "microphone": return try encoder.encode(ourMicrophone())
  case "makeUsual": return try encoder.encode(makeUsual(asked(String.self)))
  case "openPages": return try encoder.encode(openPages(in: asked(String.self)))
  case "windowsOf": return try encoder.encode(windowsOf(app: asked(String.self)))
  case "makeRoom": return try encoder.encode(makeRoom(asked(ToMakeRoom.self)))
  case "muteButton": return try encoder.encode(muteButton(asked(MuteAsked.self)))
  case "unmute": return try encoder.encode(unmute(asked(MuteAsked.self)))
  case "housings": return try encoder.encode(onMain { housings() })
  case "watchFront":
    struct Fronts: Decodable { let apps: [String]; let everywhere: Bool }
    let wanted = try asked(Fronts.self)
    onMain { FrontWatch.shared.watch(wanted.apps, everywhere: wanted.everywhere) }
    return try encoder.encode(true)
  case "glance": return try encoder.encode(glance(asked(GlanceAt.self)))
  case "stopGlance":
    Glancing.shared.stop()
    return try encoder.encode(true)
  case "watchTyping":
    let pause = try asked(Double?.self)
    onMain { Typing.shared.watch(pause) }
    return try encoder.encode(true)
  case "watchMarking":
    let isOn = try asked(Bool.self)
    onMain { Marking.shared.watch(isOn) }
    return try encoder.encode(true)
  case "markedPlace":
    let query = try asked(MarkedQuery.self)
    return try encoder.encode(line.sync { markedPlace(query) })
  case "offerPlace":
    let query = try asked(OfferQuery.self)
    return try encoder.encode(line.sync { offerPlace(query) })
  case "watchMirroring": return try encoder.encode(onMain { Mirroring.shared.watch() })
  case "keepInBackground":
    let view = try asked(UInt.self)
    return try encoder.encode(onMain { keepInBackground(windowOf: view) })
  default: throw BridgeError.unknownCall
  }
}

/// The caller frees the answer. Nil means the call failed.
@_cdecl("mac_call")
public func macCall(_ name: UnsafePointer<CChar>, _ input: UnsafePointer<CChar>) -> UnsafeMutablePointer<CChar>? {
  autoreleasepool {
    guard let output = try? answer(String(cString: name), Data(bytes: input, count: strlen(input))) else { return nil }
    return strdup(String(decoding: output, as: UTF8.self))
  }
}

/* ---- news ---- */

enum News: Encodable {
  /// A key of ours went down, or came up again.
  case key(name: String, isDown: Bool)
  /// They're choosing a new key, and pressed this.
  case learned(key: NamedKey)
  /// Another app opened something right after our key.
  case also(app: String)
  case foreground
  case click
  case scroll
  /// They took the mouse or the keyboard themselves.
  case hands
  /// They begin to type somewhere.
  case typing
  /// And this much it was, in this box. Never what.
  case typed(box: Int, length: Int?, letters: Int, words: Int, signs: Int, gone: Int, isPause: Bool)
  /// They let go of the mouse, and may have marked something with it.
  case marked
  /// Another app began to hear or to play something, or stopped.
  case sounds(apps: [SoundApp])
  case mirroring(on: Bool)
  /// What was said, as far as it's known. `others`: what it could have been too.
  case heard(ear: Ear, words: String, isFinal: Bool, pieces: [Piece], others: [String])
  case ear(ear: Ear, is: EarIs, part: Double?)
  case loud(ear: Ear, decibels: Float)
  /// A moment of the sound itself: 16,000 whole numbers a second.
  case piece(ear: Ear, sound: Data)
  /// What this app plays, while it isn't silent.
  case plays(app: String, sound: Data)
  /// What Kakite says in a call.
  case voice(id: String, is: VoiceIs, seconds: Double)
}

private nonisolated(unsafe) var teller: (@convention(c) (UnsafePointer<CChar>) -> Void)?

/// Called once, before anything here can happen.
@_cdecl("mac_listen")
public func macListen(_ tell: @escaping @convention(c) (UnsafePointer<CChar>) -> Void) { teller = tell }

func tell(_ news: News) {
  guard let teller, let json = try? JSONEncoder().encode(news) else { return }
  String(decoding: json, as: UTF8.self).withCString(teller)
}

func onMain<Value: Sendable>(_ work: @MainActor () -> Value) -> Value {
  DispatchQueue.main.sync { MainActor.assumeIsolated(work) }
}
