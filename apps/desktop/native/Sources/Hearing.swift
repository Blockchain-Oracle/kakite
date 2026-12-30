// Writes down what's said, on this Mac and nowhere else. It's Apple's own hearing, and it came with macOS 26.
import AVFoundation
import Speech

/// Where the sound comes from: what an app plays, or the microphone of our own page.
enum Ear: String, Codable { case app, page }
struct ToHear: Decodable { let ear: Ear; let language: String; /** What's playing there. */ let app: String?; /** So many seconds of what was there before, when it's listened to already. */ let back: Double? }
struct Fed: Decodable { let rate: Double; /** Numbers from -1 to 1, as they are in memory. */ let sound: Data }
/// `getting`: the Mac fetches this language first, and that's the only thing that ever comes from the internet.
enum EarIs: String, Encodable { case on, getting, tooOld, notThat, notAllowed, noInternet, lost }

final class Ears: @unchecked Sendable {
  static let shared = Ears()
  private let queue = DispatchQueue(label: "kakite.ears", qos: .userInitiated)
  private var open: [Ear: any Hears] = [:], leaves: (() -> Void)?

  func hear(_ wanted: ToHear) {
    queue.sync {
      close(wanted.ear)
      guard #available(macOS 26, *) else { return tell(.ear(ear: wanted.ear, is: .tooOld, part: nil)) }
      let hears = Writes(wanted.ear, wanted.language)
      open[wanted.ear] = hears
      guard wanted.ear == .app, let app = wanted.app else { return }
      // It's listened to already, so its last seconds are there too.
      if let leave = Plays.shared.join(app, back: wanted.back ?? 0, hears.take) { leaves = leave; return }
      let tap = Tap(app: app, gives: { [weak hears] in hears?.take($0) }, lost: { tell(.ear(ear: .app, is: .lost, part: nil)) })
      tap.start()
      leaves = { tap.stop() }
    }
  }
  func feed(_ fed: Fed) {
    let count = fed.sound.count / MemoryLayout<Float>.size
    guard let format = AVAudioFormat(standardFormatWithSampleRate: fed.rate, channels: 1), count > 0, let made = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count)), let into = made.floatChannelData?[0] else { return }
    _ = fed.sound.copyBytes(to: UnsafeMutableBufferPointer(start: into, count: count))
    made.frameLength = AVAudioFrameCount(count)
    queue.sync { open[.page] }?.take(made)
  }
  func stop(_ ear: Ear) { queue.sync { close(ear) } }
  private func close(_ ear: Ear) {
    if ear == .app { leaves?(); leaves = nil }
    open.removeValue(forKey: ear)?.stop()
  }
}

private protocol Hears: AnyObject { func take(_ sound: AVAudioPCMBuffer); func stop() }

@available(macOS 26, *)
private final class Writes: Hears, @unchecked Sendable {
  private let ear: Ear, queue = DispatchQueue(label: "kakite.writes", qos: .userInitiated)
  private var work: Task<Void, Swift.Never>?, give: AsyncStream<AnalyzerInput>.Continuation?, format: AVAudioFormat?, turns: AVAudioConverter?, isOver = false
  /// What came before Apple's hearing was awake, or while its language was being fetched.
  private var before = Lately()
  /// How loud it is, told ten times a second.
  private var loud: Float = 0, count = 0
  /// The same sound for telling voices apart, which the page does. Only of an app: our own page has its own already.
  private lazy var toPage = ToPage { [ear] in tell(.piece(ear: ear, sound: $0)) }

  init(_ ear: Ear, _ language: String) {
    self.ear = ear
    work = Task { [weak self] in
      do { try await self?.listen(language) } catch is CancellationError {} catch { self?.end(.lost) }
    }
  }
  private func end(_ why: EarIs) { queue.sync { if !isOver { tell(.ear(ear: ear, is: why, part: nil)) } } }

  private func listen(_ language: String) async throws {
    guard let locale = await SpeechTranscriber.supportedLocale(equivalentTo: Locale(identifier: language)) else { return end(.notThat) }
    let hears = SpeechTranscriber(locale: locale, transcriptionOptions: [], reportingOptions: [.volatileResults, .fastResults, .alternativeTranscriptions], attributeOptions: [.transcriptionConfidence])
    // Each app has to say that it uses a language, also one that's here already. Saying so fetches nothing.
    _ = try? await AssetInventory.reserve(locale: locale)
    if let fetches = try await AssetInventory.assetInstallationRequest(supporting: [hears]) {
      let told = fetches.progress.observe(\.fractionCompleted, options: [.initial]) { [ear] now, _ in tell(.ear(ear: ear, is: .getting, part: now.fractionCompleted)) }
      defer { told.invalidate() }
      do { try await fetches.downloadAndInstall() } catch { return end(.noInternet) }
    }
    try Task.checkCancellation()
    guard let wants = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [hears]) else { return end(.lost) }
    let analyzer = SpeechAnalyzer(modules: [hears]), (sounds, gives) = AsyncStream.makeStream(of: AnalyzerInput.self)
    try await analyzer.start(inputSequence: sounds)
    queue.sync { format = wants; give = gives; for one in before.all { write(one) }; before = Lately() }
    tell(.ear(ear: ear, is: .on, part: nil))
    for try await one in hears.results {
      let pieces = one.isFinal ? one.text.runs.map { Piece(words: String(one.text[$0.range].characters), sure: $0.transcriptionConfidence ?? 1) } : []
      tell(.heard(ear: ear, words: String(one.text.characters), isFinal: one.isFinal, pieces: pieces, others: one.isFinal ? one.alternatives.dropFirst().map { String($0.characters) } : []))
    }
    if !Task.isCancelled { end(.lost) }
  }

  func take(_ sound: AVAudioPCMBuffer) {
    nonisolated(unsafe) let sound = sound
    queue.async { [self] in
      guard !isOver else { return }
      let its = UnsafeBufferPointer(start: sound.floatChannelData![0], count: Int(sound.frameLength))
      loud += its.reduce(0) { $0 + $1 * $1 }
      count += its.count
      if Double(count) >= sound.format.sampleRate / 10 { tell(.loud(ear: ear, decibels: 10 * log10(loud / Float(count) + 1e-12))); loud = 0; count = 0 }
      if ear == .app { toPage.take(sound) }
      if give == nil { before.add(sound) } else { write(sound) }
    }
  }
  private func write(_ sound: AVAudioPCMBuffer) {
    guard let format, let give else { return }
    if turns?.inputFormat != sound.format { turns = AVAudioConverter(from: sound.format, to: format) }
    if let turns, let made = made(from: sound, by: turns, format) { give.yield(AnalyzerInput(buffer: made)) }
  }
  func stop() {
    queue.sync { isOver = true; give?.finish(); give = nil; before = Lately() }
    work?.cancel()
  }
}
/// `sure`: from 0 to 1.
struct Piece: Encodable { let words: String; let sure: Double }

/* ---- what several apps play ---- */

/// The last seconds, in this Mac's memory and nowhere else.
private struct Lately {
  static let most = 6.0
  private(set) var all: [AVAudioPCMBuffer] = []
  private var long = 0.0
  private func seconds(_ one: AVAudioPCMBuffer) -> Double { Double(one.frameLength) / one.format.sampleRate }
  mutating func add(_ sound: AVAudioPCMBuffer) {
    all.append(sound)
    long += seconds(sound)
    while long > Self.most, let first = all.first { long -= seconds(first); all.removeFirst() }
  }
  func last(_ wanted: Double) -> [AVAudioPCMBuffer] {
    var left = wanted
    return all.reversed().prefix { left -= seconds($0); return left > -seconds($0) }.reversed()
  }
}

/// A tenth of a second at a time, 16,000 a second, for our own page. It stays on this Mac.
private final class ToPage {
  private static let small = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true)!, long = 1_600
  private let gives: (Data) -> Void
  private var turns: AVAudioConverter?, kept: [Int16] = []
  init(_ gives: @escaping (Data) -> Void) { self.gives = gives }
  func take(_ sound: AVAudioPCMBuffer) {
    if turns?.inputFormat != sound.format { turns = AVAudioConverter(from: sound.format, to: Self.small) }
    guard let turns, let its = made(from: sound, by: turns, Self.small) else { return }
    kept.append(contentsOf: UnsafeBufferPointer(start: its.int16ChannelData![0], count: Int(its.frameLength)))
    guard kept.count >= Self.long else { return }
    gives(kept.withUnsafeBytes { Data($0) })
    kept.removeAll(keepingCapacity: true)
  }
}
private func made(from sound: AVAudioPCMBuffer, by turns: AVAudioConverter, _ format: AVAudioFormat) -> AVAudioPCMBuffer? {
  guard let made = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(Double(sound.frameLength) * format.sampleRate / sound.format.sampleRate) + 32) else { return nil }
  nonisolated(unsafe) let sound = sound
  nonisolated(unsafe) var isGiven = false
  turns.convert(to: made, error: nil) { _, says in
    if isGiven { says.pointee = .noDataNow; return nil }
    isGiven = true
    says.pointee = .haveData
    return sound
  }
  return made.frameLength > 0 ? made : nil
}

/// Apps that play something, each heard by itself, so it's always known whose sound it is. Nothing is written down here: that begins when the page has found out that somebody talks.
final class Plays: @unchecked Sendable {
  static let shared = Plays()
  private let queue = DispatchQueue(label: "kakite.plays", qos: .userInitiated)
  private var open: [String: One] = [:], wanted: [String] = []
  /// It stopped bringing anything, however often it was made anew.
  private static let againAfter = DispatchTimeInterval.seconds(10)

  func listen(to apps: [String]) {
    guard #available(macOS 26, *) else { return }
    queue.sync {
      wanted = apps
      for (app, one) in open where !apps.contains(app) { one.stop(); open[app] = nil }
      for app in apps where open[app] == nil { begin(app) }
    }
  }
  @available(macOS 26, *)
  private func begin(_ app: String) {
    open[app] = One(app, lost: { [self] in
      queue.async { [self] in open.removeValue(forKey: app)?.stop() }
      queue.asyncAfter(deadline: .now() + Self.againAfter) { [self] in if wanted.contains(app), open[app] == nil { begin(app) } }
    })
  }
  /// What it plays goes there too from now on, with the seconds before. Nothing, when nobody listens to it.
  fileprivate func join(_ app: String, back: Double, _ take: @escaping (AVAudioPCMBuffer) -> Void) -> (() -> Void)? {
    guard let one = queue.sync(execute: { open[app] }) else { return nil }
    one.give(to: take, back)
    return { one.give(to: nil, 0) }
  }

  private final class One: @unchecked Sendable {
    /// Quieter than this for this long, and the page needn't look at it.
    private static let silence: Float = -58, quietAfter = 2.5
    private let queue = DispatchQueue(label: "kakite.play", qos: .userInitiated), toPage: ToPage
    private var ends: (() -> Void)?, lately = Lately(), quiet = 0.0, to: ((AVAudioPCMBuffer) -> Void)?

    @available(macOS 26, *)
    init(_ app: String, lost: @escaping @Sendable () -> Void) {
      toPage = ToPage { tell(.plays(app: app, sound: $0)) }
      let tap = Tap(app: app, gives: { [weak self] in self?.take($0) }, lost: lost)
      ends = { tap.stop() }
      tap.start()
    }
    private func take(_ sound: AVAudioPCMBuffer) {
      nonisolated(unsafe) let sound = sound
      queue.async { [self] in
        lately.add(sound)
        to?(sound)
        let its = UnsafeBufferPointer(start: sound.floatChannelData![0], count: Int(sound.frameLength)), power = its.reduce(0) { $0 + $1 * $1 } / Float(max(1, its.count))
        quiet = 10 * log10(power + 1e-12) > Self.silence ? 0 : quiet + Double(its.count) / sound.format.sampleRate
        if quiet < Self.quietAfter { toPage.take(sound) }
      }
    }
    func give(to: ((AVAudioPCMBuffer) -> Void)?, _ back: Double) { nonisolated(unsafe) let to = to; queue.sync { self.to = to; if let to { for one in lately.last(back) { to(one) } } } }
    func stop() { ends?(); queue.sync { to = nil; lately = Lately() } }
  }
}
