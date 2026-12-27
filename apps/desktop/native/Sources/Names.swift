// The names in someone's window, picked out on this Mac by macOS's own language part. Only the names go any further.
import Foundation
import NaturalLanguage

private let mostNames = 40
private let shortest = 3
private let longest = 60

func names(in text: String) -> [String] {
  guard !text.isEmpty else { return [] }
  let tagger = NLTagger(tagSchemes: [.nameType])
  tagger.string = text
  var found: [String] = []
  tagger.enumerateTags(in: text.startIndex..<text.endIndex, unit: .word, scheme: .nameType, options: [.omitPunctuation, .omitWhitespace, .joinNames]) { tag, range in
    guard let tag, [.personalName, .placeName, .organizationName].contains(tag) else { return true }
    let name = String(text[range])
    if (shortest...longest).contains(name.count), !name.contains("\n"), !found.contains(name) { found.append(name) }
    return found.count < mostNames
  }
  return found
}
