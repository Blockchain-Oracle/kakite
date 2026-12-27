// What the Mac says by itself, without being asked. JSON, like every answer.
import Foundation

typealias Tell = @Sendable @convention(c) (UnsafePointer<CChar>) -> Void

enum News {
  /// Someone picked up a video in another app, or let go of it.
  case video(isCarried: Bool)
  /// The apps that use a microphone now.
  case microphone(apps: [String])
  /// The apps something is coming out of.
  case playing(apps: [String])
}

private struct Written: Encodable {
  let name: String
  var isCarried: Bool?
  var apps: [String]?
}

func say(_ news: News, to tell: Tell?) {
  let written =
    switch news {
    case .video(let isCarried): Written(name: "video", isCarried: isCarried)
    case .microphone(let apps): Written(name: "microphone", apps: apps)
    case .playing(let apps): Written(name: "playing", apps: apps)
    }
  guard let json = try? JSONEncoder().encode(written) else { return }
  tell?(String(decoding: json, as: UTF8.self))
}

/// `tell` may be called from the main thread at any time from now on.
@_cdecl("mac_listen")
public func macListen(_ tell: @escaping @Sendable @convention(c) (UnsafePointer<CChar>) -> Void) {
  Sounds.shared.tell(tell)
  DispatchQueue.main.async { MainActor.assumeIsolated { VideoDrags.shared.watch(tell) } }
}
