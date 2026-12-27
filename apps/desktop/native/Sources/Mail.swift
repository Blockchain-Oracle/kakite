// The newest messages in Apple's Mail, and the answer window for one of them.
// There's nothing here that sends, changes or deletes: Mail is only ever asked for what's written below.
//
// Mail answers "one thing about every message" in a third of a second and "the newest hundred" in twenty, so everything is
// fetched whole and sorted here. It answers one question at a time, so ours wait for each other.
import AppKit

private let mailId = "com.apple.mail"
private let turn = NSLock()

enum MailState: String, Encodable { case read, /** It isn't open. */ closed, notAllowed, /** Nobody added an account to it. */ empty, slow, failed }

struct MailNow: Encodable {
  struct Message: Encodable {
    let id: Int32
    /// In milliseconds, as JavaScript counts.
    let at: Double
    let sender: String
    let subject: String
    /// What a newsletter or a machine says about itself, in small letters: "list-unsubscribe".
    let marks: [String]
  }
  var how: MailState
  var messages: [Message] = []
  /// Their own addresses, so what they sent themselves isn't news.
  var mine: [String] = []
}

struct MailText: Encodable {
  let id: Int32
  let text: String
}

private struct Trouble: Error { let how: MailState }

/// A name of four letters, as Mail's own dictionary has them.
private func code(_ name: String) -> FourCharCode { name.utf8.reduce(0) { $0 << 8 | FourCharCode($1) } }

private func place(_ want: String, _ form: String, _ which: NSAppleEventDescriptor, in container: NSAppleEventDescriptor) -> NSAppleEventDescriptor {
  let record = NSAppleEventDescriptor.record()
  record.setDescriptor(NSAppleEventDescriptor(typeCode: code(want)), forKeyword: code("want"))
  record.setDescriptor(NSAppleEventDescriptor(enumCode: code(form)), forKeyword: code("form"))
  record.setDescriptor(which, forKeyword: code("seld"))
  record.setDescriptor(container, forKeyword: code("from"))
  return record.coerce(toDescriptorType: code("obj ")) ?? record
}
private func property(_ name: String, of object: NSAppleEventDescriptor = .null()) -> NSAppleEventDescriptor {
  place("prop", "prop", NSAppleEventDescriptor(typeCode: code(name)), in: object)
}
private func every(_ kind: String, in object: NSAppleEventDescriptor = .null()) -> NSAppleEventDescriptor {
  var all = code("all ")
  let which = NSAppleEventDescriptor(descriptorType: code("abso"), bytes: &all, length: MemoryLayout.size(ofValue: all)) ?? .null()
  return place(kind, "indx", which, in: object)
}
private func message(_ id: Int32) -> NSAppleEventDescriptor { place("mssg", "ID  ", NSAppleEventDescriptor(int32: id), in: property("inmb")) }

private func mailNow() -> NSRunningApplication? { NSRunningApplication.runningApplications(withBundleIdentifier: mailId).first }

/// Mail is addressed by its process, so asking never starts it.
@discardableResult
private func ask(_ suite: String, _ event: String, _ object: NSAppleEventDescriptor, with more: [String: NSAppleEventDescriptor] = [:], within seconds: TimeInterval) throws -> NSAppleEventDescriptor? {
  guard let mail = mailNow() else { throw Trouble(how: .closed) }
  let question = NSAppleEventDescriptor(
    eventClass: code(suite), eventID: code(event), targetDescriptor: NSAppleEventDescriptor(processIdentifier: mail.processIdentifier),
    returnID: AEReturnID(kAutoGenerateReturnID), transactionID: AETransactionID(kAnyTransactionID))
  question.setParam(object, forKeyword: keyDirectObject)
  for (name, value) in more { question.setParam(value, forKeyword: code(name)) }
  do {
    let answer = try question.sendEvent(options: [.waitForReply, .neverInteract], timeout: seconds)
    if let trouble = answer.paramDescriptor(forKeyword: keyErrorNumber), trouble.int32Value != 0 { throw NSError(domain: NSOSStatusErrorDomain, code: Int(trouble.int32Value)) }
    return answer.paramDescriptor(forKeyword: keyDirectObject)
  } catch let error as NSError {
    switch error.code {
    case Int(errAEEventNotPermitted), errAEEventWouldRequireUserConsent: throw Trouble(how: .notAllowed)
    case Int(errAETimeout): throw Trouble(how: .slow)
    case Int(procNotFound), Int(connectionInvalid): throw Trouble(how: .closed)
    default: throw Trouble(how: .failed)
    }
  }
}
private let errAEEventWouldRequireUserConsent = -1744

private func get(_ object: NSAppleEventDescriptor, within seconds: TimeInterval) throws -> NSAppleEventDescriptor {
  guard let answer = try ask("core", "getd", object, within: seconds) else { throw Trouble(how: .failed) }
  return answer
}
/// One message comes as itself and not as a list of one.
private func items(_ answer: NSAppleEventDescriptor) -> [NSAppleEventDescriptor] {
  guard answer.descriptorType == typeAEList else { return [answer] }
  return answer.numberOfItems == 0 ? [] : (1...answer.numberOfItems).compactMap { answer.atIndex($0) }
}

private let bulkWithin: TimeInterval = 20
private let oneWithin: TimeInterval = 6
/// All of it together. Nobody is waiting, but Mail shouldn't be busy with us either.
private let allWithin: TimeInterval = 40
private let marksOfMachines: Set<String> = ["list-unsubscribe", "list-id", "list-post", "auto-submitted", "precedence", "x-auto-response-suppress", "feedback-id", "x-campaign-id"]

private func marks(in headers: String) -> [String] {
  let found = headers.split(whereSeparator: \.isNewline).compactMap { line -> String? in
    guard let end = line.firstIndex(of: ":") else { return nil }
    let name = line[..<end].lowercased()
    // "Auto-Submitted: no" is what a person's own mail may say.
    return marksOfMachines.contains(name) && line[line.index(after: end)...].trimmingCharacters(in: .whitespaces).lowercased() != "no" ? name : nil
  }
  return Array(Set(found)).sorted()
}

struct NewestMail: Decodable {
  let since: Double
  let most: Int
}

/// What came since then and wasn't answered, the newest first.
func newestMail(_ wanted: NewestMail) -> MailNow {
  turn.withLock {
    do {
      let ends = Date(timeIntervalSinceNow: allWithin)
      let mine = items(try get(property("emad", of: every("mact")), within: oneWithin)).flatMap(items).compactMap(\.stringValue)
      guard !mine.isEmpty else { return MailNow(how: .empty) }
      let messages = every("mssg", in: property("inmb"))
      func all(_ name: String) throws -> [NSAppleEventDescriptor] { items(try get(property(name, of: messages), within: bulkWithin)) }
      let (ids, dates, answered) = (try all("ID  "), try all("rdrc"), try all("isrp"))
      // One came in between two questions, so the lists don't belong together any more.
      guard ids.count == dates.count, ids.count == answered.count else { return MailNow(how: .failed) }
      let newest = ids.indices.compactMap { i -> (id: Int32, at: Double)? in
        guard let at = dates[i].dateValue.map({ $0.timeIntervalSince1970 * 1000 }), at >= wanted.since, !answered[i].booleanValue else { return nil }
        return (ids[i].int32Value, at)
      }.sorted { $0.at > $1.at }.prefix(wanted.most)
      var found: [MailNow.Message] = []
      for (id, at) in newest {
        if Date() > ends { break }
        // One that was moved away meanwhile is left out.
        guard let sender = try part("sndr", of: id), let subject = try part("subj", of: id) else { continue }
        found.append(.init(id: id, at: at, sender: sender, subject: subject, marks: marks(in: try part("alhe", of: id) ?? "")))
      }
      return MailNow(how: .read, messages: found, mine: mine)
    } catch { return MailNow(how: (error as? Trouble)?.how ?? .failed) }
  }
}

/// Nothing if that message isn't there. What concerns all of Mail is still thrown.
private func part(_ name: String, of id: Int32) throws -> String? {
  do { return try get(property(name, of: message(id)), within: oneWithin).stringValue } catch let trouble as Trouble {
    if trouble.how == .failed { return nil }
    throw trouble
  }
}

func mailTexts(_ ids: [Int32]) -> [MailText] {
  turn.withLock {
    var found: [MailText] = []
    for id in ids {
      do { if let text = try part("ctnt", of: id) { found.append(MailText(id: id, text: text)) } } catch { break }
    }
    return found
  }
}

/// Mail's own answer window, to the sender only, with the cursor in it. They write, and they press Send.
func answerMail(_ id: Int32) -> Bool { show { try ask("emal", "rpms", message(id), with: ["ropw": NSAppleEventDescriptor(boolean: true)], within: oneWithin) } }
/// The message itself, in Mail.
func openMail(_ id: Int32) -> Bool { show { try ask("aevt", "odoc", message(id), within: oneWithin) } }

private func show(_ open: () throws -> Void) -> Bool {
  guard turn.withLock({ (try? open()) != nil }) else { return false }
  return start(inFront: true)
}

/// Opens Mail without bringing it forward, for somebody who has just asked about their mail.
func startMail() -> Bool { start(inFront: false) }

private func start(inFront: Bool) -> Bool {
  guard let place = NSWorkspace.shared.urlForApplication(withBundleIdentifier: mailId) else { return false }
  let how = NSWorkspace.OpenConfiguration()
  how.activates = inFront
  how.addsToRecentItems = false
  let opened = DispatchSemaphore(value: 0)
  let done = Done()
  NSWorkspace.shared.openApplication(at: place, configuration: how) { app, _ in
    done.value = app != nil
    opened.signal()
  }
  return opened.wait(timeout: .now() + 15) == .success && done.value
}
private final class Done: @unchecked Sendable { var value = false }

enum MayRead: String, Encodable { case yes, no, unasked, /** Mail has to be open to be asked about. */ closed }

/// With `asking`, macOS shows its own question and this waits for the answer. Never call that at launch.
func mayReadMail(asking: Bool) -> MayRead {
  guard let mail = mailNow() else { return .closed }
  let target = NSAppleEventDescriptor(processIdentifier: mail.processIdentifier)
  switch AEDeterminePermissionToAutomateTarget(target.aeDesc, typeWildCard, typeWildCard, asking) {
  case noErr: return .yes
  case OSStatus(errAEEventWouldRequireUserConsent): return .unasked
  case OSStatus(procNotFound): return .closed
  default: return .no
  }
}
