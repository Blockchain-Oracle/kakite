// Kakite's own microphone, for speaking in a call. The Mac's sound service loads this, and not our app.
// It's two devices: "Kakite", which people pick in Zoom or anywhere else, and a hidden speaker that only our app knows.
// What our app plays into the second comes out of the first. When it says nothing, the first one is silent.
#include <CoreAudio/AudioServerPlugIn.h>
#include <aspl/Driver.hpp>
#include <array>
#include <atomic>
#include <cmath>

namespace {

// The app finds them by these names, and a call app remembers the first one. So they never change.
constexpr auto MicrophoneID = "dev.blockchainoracle.signing.microphone", VoiceID = "dev.blockchainoracle.signing.voice";
constexpr UInt32 Rate = 48'000;
/// The voice is this far ahead before anybody reads it, so a late moment on one side doesn't tear a word.
constexpr UInt64 Lead = Rate / 50;
/// Further behind than this, somebody has stopped reading for a while. What's old isn't said late.
constexpr UInt64 Oldest = Rate / 4;

/// One side writes and the other reads, and neither ever waits for the other: they're on threads that carry sound.
class Between {
public:
  void write(const Float32* from, UInt32 count) {
    const auto at = written_.load(std::memory_order_relaxed);
    for (UInt32 i = 0; i < count; i++) kept_[(at + i) % kept_.size()] = from[i];
    written_.store(at + count, std::memory_order_release);
  }

  /// Two calls can read the same moment. `time` is the microphone's own, so they get the same, and nothing is used up.
  void read(Float64 time, Float32* into, UInt32 count) {
    const auto written = written_.load(std::memory_order_acquire), now = static_cast<UInt64>(std::max(0.0, time));
    if (goes_ && (now + offset_ + count > written || written - (now + offset_) > Oldest)) { goes_ = false; from_ = written; }
    if (!goes_ && written - from_ >= Lead + count) { goes_ = true; offset_ = written - Lead - count - now; }
    for (UInt32 i = 0; i < count; i++) into[i] = goes_ ? kept_[(now + offset_ + i) % kept_.size()] : 0;
  }

private:
  std::array<Float32, 1 << 16> kept_{};
  std::atomic<UInt64> written_{0};
  // Only for whoever reads. They come one after the other.
  bool goes_ = false;
  UInt64 from_ = 0, offset_ = 0;
};

Between between;

struct Reads : aspl::IORequestHandler {
  void OnReadClientInput(const std::shared_ptr<aspl::Client>&, const std::shared_ptr<aspl::Stream>&, Float64, Float64 time, void* bytes, UInt32 size) override {
    between.read(time, static_cast<Float32*>(bytes), size / sizeof(Float32));
  }
};
struct Writes : aspl::IORequestHandler {
  void OnWriteMixedOutput(const std::shared_ptr<aspl::Stream>&, Float64, Float64, const void* bytes, UInt32 size) override {
    between.write(static_cast<const Float32*>(bytes), size / sizeof(Float32));
  }
};

/// One channel, and the kind of numbers the Mac itself works with.
const AudioStreamBasicDescription Sound = {
  .mSampleRate = Rate, .mFormatID = kAudioFormatLinearPCM, .mFormatFlags = kAudioFormatFlagsNativeFloatPacked,
  .mBytesPerPacket = sizeof(Float32), .mFramesPerPacket = 1, .mBytesPerFrame = sizeof(Float32), .mChannelsPerFrame = 1, .mBitsPerChannel = 8 * sizeof(Float32),
};

std::shared_ptr<aspl::Device> device(const std::shared_ptr<aspl::Context>& context, const char* name, const char* id, aspl::Direction direction, std::shared_ptr<aspl::IORequestHandler> handler) {
  const bool isMicrophone = direction == aspl::Direction::Input;
  aspl::DeviceParameters its;
  its.Name = name;
  its.Manufacturer = "Kakite";
  its.DeviceUID = id;
  its.ModelUID = "dev.blockchainoracle.signing";
  its.SampleRate = Rate;
  its.ChannelCount = 1;
  its.CanBeDefault = isMicrophone;
  its.CanBeDefaultForSystemSounds = false;
  auto made = std::make_shared<aspl::Device>(context, its);
  made->SetIsHidden(!isMicrophone);
  aspl::StreamParameters stream;
  stream.Direction = direction;
  stream.Format = Sound;
  made->AddStreamAsync(stream);
  made->SetIOHandler(std::move(handler));
  return made;
}

} // namespace

extern "C" __attribute__((visibility("default"))) void* KakiteMicrophone(CFAllocatorRef, CFUUIDRef type) {
  if (!CFEqual(type, kAudioServerPlugInTypeUUID)) return nullptr;
  static const auto driver = [] {
    // It writes nothing down. What goes through here is somebody's call.
    auto context = std::make_shared<aspl::Context>(std::make_shared<aspl::Tracer>(aspl::Tracer::Mode::Noop));
    aspl::PluginParameters its;
    its.Manufacturer = "Kakite";
    auto plugin = std::make_shared<aspl::Plugin>(context, its);
    plugin->AddDevice(device(context, "Kakite", MicrophoneID, aspl::Direction::Input, std::make_shared<Reads>()));
    plugin->AddDevice(device(context, "Kakite’s voice", VoiceID, aspl::Direction::Output, std::make_shared<Writes>()));
    return std::make_shared<aspl::Driver>(context, plugin);
  }();
  return driver->GetReference();
}
