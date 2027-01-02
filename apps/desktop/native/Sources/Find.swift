// Files of theirs by their name, from the index the Mac keeps for its own search. Only names, places and dates: what's in a file is never looked at, and nothing is kept here.
import CoreServices
import Foundation

/// `words`: letters and numbers only. `place`: in this one folder of theirs. `days`: only what came or changed since then.
struct ToFind: Decodable { let words: [String], kind: String, place: String?, days: Int? }
struct OnDisk: Encodable { let path: String, isFolder: Bool, /** When something happened to it last, in milliseconds. */ at: Double }
/// `shut`: they haven't let Kakite look in these.
struct OnThisMac: Encodable { let files: [OnDisk], shut: [String] }

/// Without an end, one letter took half a minute in an app that had none. Among so many there's no single one they mean anyway.
private let most = 1_000
private let ofKind: [String: String] = [
  "any": tree("public.image", "public.audiovisual-content", "com.adobe.pdf", "public.composite-content", "public.spreadsheet", "public.presentation", "public.rtf", "public.plain-text", "org.openxmlformats.wordprocessingml.document", "com.microsoft.word.doc", "public.epub", "public.zip-archive", "public.folder"),
  "pdf": tree("com.adobe.pdf"),
  "document": tree("public.composite-content", "public.rtf", "public.plain-text", "org.openxmlformats.wordprocessingml.document", "com.microsoft.word.doc", "com.apple.iwork.pages.pages", "com.apple.iwork.pages.sffpages"),
  "picture": tree("public.image"),
  "screenshot": "(kMDItemIsScreenCapture == 1)",
  "video": tree("public.movie"),
  "table": tree("public.spreadsheet", "public.comma-separated-values-text", "com.apple.iwork.numbers.sffnumbers"),
  "slides": tree("public.presentation", "com.apple.iwork.keynote.sffkey"),
  "folder": tree("public.folder"),
]
private func tree(_ kinds: String...) -> String { "(" + kinds.map { "kMDItemContentTypeTree == '\($0)'" }.joined(separator: " || ") + ")" }

private let asked: [String: FileManager.SearchPathDirectory] = ["desktop": .desktopDirectory, "documents": .documentDirectory, "downloads": .downloadsDirectory]
private func folder(_ place: String) -> URL? { asked[place].flatMap { FileManager.default.urls(for: $0, in: .userDomainMask).first } }
/// The Mac keeps what lies in these out of every answer until they've said yes, and says nothing about it. Opening one is what makes it ask them, each once. Until they've answered, this waits.
private func isShut(_ place: String) -> Bool {
  guard let path = folder(place)?.path else { return false }
  guard let it = opendir(path) else { return errno == EPERM || errno == EACCES }
  closedir(it)
  return false
}
/// Every folder they can see in their own, and what they keep on other computers. What apps put away for themselves isn't theirs to look for.
private func everywhere() -> [URL] {
  let all = FileManager.default, home = all.homeDirectoryForCurrentUser
  let seen = (try? all.contentsOfDirectory(at: home, includingPropertiesForKeys: nil, options: .skipsHiddenFiles)) ?? []
  return seen.filter { !["Library", "Applications"].contains($0.lastPathComponent) } + ["Library/Mobile Documents", "Library/CloudStorage"].map { home.appending(path: $0) }
}

func findFiles(_ wanted: ToFind) -> OnThisMac {
  let places = wanted.place.map { [$0] } ?? asked.keys.sorted(), shut = places.filter(isShut)
  // They go into a question as they are, so nothing but letters and numbers may be in them.
  let named = wanted.words.map { $0.filter { $0.isLetter || $0.isNumber } }.filter { !$0.isEmpty }.map { "kMDItemFSName == '*\($0)*'cd" }
  let since = wanted.days.map { ["(kMDItemDateAdded >= $time.today(-\($0)) || kMDItemFSContentChangeDate >= $time.today(-\($0)))"] } ?? []
  guard let kind = ofKind[wanted.kind], let query = MDQueryCreate(nil, (named + since + [kind]).joined(separator: " && ") as CFString, nil, nil) else { return OnThisMac(files: [], shut: shut) }
  MDQuerySetSearchScope(query, (wanted.place.flatMap(folder).map { [$0] } ?? everywhere()) as CFArray, 0)
  MDQuerySetMaxCount(query, most)
  guard MDQueryExecute(query, CFOptionFlags(kMDQuerySynchronous.rawValue)) else { return OnThisMac(files: [], shut: shut) }
  let files = (0..<MDQueryGetResultCount(query)).compactMap { at -> OnDisk? in
    guard let raw = MDQueryGetResultAtIndex(query, at) else { return nil }
    let item = Unmanaged<MDItem>.fromOpaque(raw).takeUnretainedValue()
    guard let path = MDItemCopyAttribute(item, kMDItemPath) as? String else { return nil }
    let days = [kMDItemDateAdded, kMDItemFSContentChangeDate].compactMap { MDItemCopyAttribute(item, $0) as? Date }
    return OnDisk(path: path, isFolder: MDItemCopyAttribute(item, kMDItemContentType) as? String == "public.folder", at: (days.max() ?? .distantPast).timeIntervalSince1970 * 1_000)
  }
  return OnThisMac(files: files, shut: shut)
}
