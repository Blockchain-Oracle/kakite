// The one door between JavaScript and Swift: a name and JSON in, JSON out, always off the main thread.
// Nothing else here knows about Node, so this can become a separate helper process without a rewrite.
import AppKit

private struct FrontApp: Encodable {
  let pid: pid_t
  let name: String
  let bundleId: String?
}

private struct InsertRequest: Decodable {
  let text: String
  let pid: pid_t
  let byTyping: Bool
}

private struct InsertFileRequest: Decodable {
  let path: String
  let pid: pid_t
}

private struct FillRequest: Decodable {
  let answers: [FormAnswer]
  let pid: pid_t
}

private struct SwapRequest: Decodable {
  let old: String
  let new: String
  let pid: pid_t
}

private struct SendRequest: Decodable {
  let key: SendKey
  let pid: pid_t
}

private struct AllowedRequest: Decodable {
  let bundleId: String?
  let asking: Bool
}

private struct IconRequest: Decodable {
  let bundleId: String
  let size: Int
}

private enum BridgeError: Error { case unknownCall }

private func answer(_ name: String, _ input: Data) throws -> Data {
  let encoder = JSONEncoder()
  func asked<Request: Decodable>(_ type: Request.Type) throws -> Request { try JSONDecoder().decode(type, from: input) }

  switch name {
  case "frontApp":
    let app = NSWorkspace.shared.frontmostApplication.map {
      FrontApp(pid: $0.processIdentifier, name: $0.localizedName ?? "", bundleId: $0.bundleIdentifier)
    }
    return try encoder.encode(app)
  case "housings":
    return try encoder.encode(onMain { housings() })
  case "icon":
    let request = try asked(IconRequest.self)
    return try encoder.encode(onMain { icon(of: request.bundleId, size: request.size) })
  case "nameOf":
    let place = NSWorkspace.shared.urlForApplication(withBundleIdentifier: try asked(String.self))
    return try encoder.encode(place.map { FileManager.default.displayName(atPath: $0.path).replacingOccurrences(of: ".app", with: "") })
  case "keepInBackground":
    let view = try asked(UInt.self)
    return try encoder.encode(onMain { keepInBackground(windowOf: view) })
  case "systemKeys":
    return try encoder.encode(onMain { systemKeys() })
  case "mayInsert":
    let request = try asked(AllowedRequest.self)
    return try encoder.encode(mayInsert(into: request.bundleId, asking: request.asking))
  case "wake":
    wake(try asked(pid_t.self))
    return try encoder.encode(true)
  case "insert":
    let request = try asked(InsertRequest.self)
    return try encoder.encode(insert(request.text, into: request.pid, byTyping: request.byTyping))
  case "insertFile":
    let request = try asked(InsertFileRequest.self)
    return try encoder.encode(insert(fileAt: request.path, into: request.pid))
  case "copyFile":
    let path = try asked(String.self)
    onMain { copy(fileAt: path) }
    return try encoder.encode(true)
  case "fill":
    let request = try asked(FillRequest.self)
    return try encoder.encode(fill(request.answers, in: request.pid))
  case "undo":
    return try encoder.encode(undo(in: asked(pid_t.self)))
  case "send":
    let request = try asked(SendRequest.self)
    return try encoder.encode(send(with: request.key, in: request.pid))
  case "front":
    return try encoder.encode(front(of: asked(pid_t.self)))
  case "samePlace":
    return try encoder.encode(samePlace(in: asked(pid_t.self)))
  case "swap":
    let request = try asked(SwapRequest.self)
    return try encoder.encode(swap(request.old, for: request.new, in: request.pid))
  case "selection":
    return try encoder.encode(selection(in: asked(pid_t.self)))
  case "watchSounds":
    Sounds.shared.watch(try asked(Bool.self))
    return try encoder.encode(true)
  case "addReminder":
    return try encoder.encode(addReminder(asked(DatedTask.self)))
  case "removeReminder":
    return try encoder.encode(removeReminder(asked(String.self)))
  case "addEvent":
    return try encoder.encode(addEvent(asked(DatedTask.self)))
  case "removeEvent":
    return try encoder.encode(removeEvent(asked(String.self)))
  case "mayReadCalendar":
    return try encoder.encode(mayReadCalendar(asking: asked(Bool.self)))
  case "planned":
    return try encoder.encode(planned(asked(Between.self)))
  case "mayReadMail":
    return try encoder.encode(mayReadMail(asking: asked(Bool.self)))
  case "newestMail":
    return try encoder.encode(newestMail(asked(NewestMail.self)))
  case "mailTexts":
    return try encoder.encode(mailTexts(asked([Int32].self)))
  case "answerMail":
    return try encoder.encode(answerMail(asked(Int32.self)))
  case "openMail":
    return try encoder.encode(openMail(asked(Int32.self)))
  case "startMail":
    return try encoder.encode(startMail())
  default:
    throw BridgeError.unknownCall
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
