#ifndef _REMOTE_REGISTRY_H
#define _REMOTE_REGISTRY_H

#include <Arduino.h>
#include <ArduinoJson.h>
#include <vector>
#include <functional>
#include <map>
#include <MqttClient.h>
#include <MiLightClient.h>
#include <MiLightRemoteType.h>

struct ChildLockConfig {
  bool enabled = false;
  uint16_t idleTimeoutSec = 300; // Auto-relock after N seconds idle (default 5 min)
  String sequence = "on_off_on"; // "on_off_on", "z1_z2_z3", "off_off_on"
};

struct ChildLockRuntime {
  uint32_t lastActivityMs = 0; // 0 = locked until unlocked!
  uint8_t progress = 0;
  uint32_t lastStepMs = 0;
};

struct GestureConfig {
  bool shortEnabled = true;
  bool longEnabled = true;
  bool doubleEnabled = false;
  bool tripleEnabled = false;
  uint16_t multiTapWindowMs = 360;
};

struct SurfaceSegmentConfig {
  bool enabled = false;
  uint8_t segments = 4;       // 2..12 for hue_ring, 2..6 for linear bars
  int16_t offsetDeg = 0;      // Rotation offset for hue_ring (e.g. -22 or -30 to center slice 1 at top)
  uint16_t zoneMask = 0xFFFF; // Bitmask of zones (bit 0 = Zone 0, bit 1 = Zone 1 ... 0xFFFF = All zones)
  String labels[12];
};

struct RegisteredRemote {
  uint16_t deviceId = 0;
  String remoteType = "fut089";
  String visualModel = "FUT089";
  String name = "Remote";
  String topicPrefix = "milight/actions/remote";
  uint8_t numZones = 8;
  bool active = true;
  String purpose = "hub_lights";
  bool studioReady = false;
  uint8_t observedZones = 0;
  GestureConfig gestures;
  ChildLockConfig childLock;
  SurfaceSegmentConfig hueRing;
  SurfaceSegmentConfig cctBar;
  SurfaceSegmentConfig satBar;
  SurfaceSegmentConfig briBar;
};

struct AccumulatedZoneState {
  bool on = true;
  int16_t brightness = -1;
  int16_t hue = -1;
  int16_t saturation = -1;
  int16_t colorTemp = -1;
  int16_t mode = -1;
  String colorMode = "white";
  String lastAction = "none";
};

struct LastSeenRemoteEvent {
  uint32_t seq = 0;
  uint32_t timestampMs = 0;
  uint16_t deviceId = 0;
  uint8_t groupId = 0;
  String remoteType;
  String action;
  String gesture = "single";
  String label;
  uint8_t segment = 0;
  uint8_t segmentsTotal = 0;
  int32_t value = 0;
  int16_t brightness = -1;
  int16_t kelvin = -1;
  int16_t hue = -1;
  int16_t saturation = -1;
  int16_t mode = -1;
  int16_t rfSeq = -1;
  int16_t rawCmd = -1;
  int16_t rawArg = -1;
  int16_t rawGrp = -1;
  uint8_t sceneId = 0;
  bool longPress = false;
  String v2Dec;
  String source;
  String rawJson;
};

struct PendingPairBurst {
  bool active = false;
  bool isUnpair = false;
  uint16_t deviceId = 0;
  uint8_t groupId = 1;
  String remoteType = "fut089";
  uint8_t burstsRemaining = 0;
  uint16_t intervalMs = 360;
  uint32_t lastBurstMs = 0;
};

struct PendingTapTracker {
  bool active = false;
  uint16_t deviceId = 0;
  uint8_t groupId = 0;
  String remoteType;
  String baseAction;
  int32_t value = -1;
  bool fromVirtual = false;
  uint8_t count = 0;
  uint32_t lastTapMs = 0;
  uint32_t deadlineMs = 0;
};

struct PendingSegmentSettle {
  bool active = false;
  uint16_t deviceId = 0;
  uint8_t groupId = 0;
  String remoteType;
  String surface; // "hue_ring", "cct_bar", "sat_bar", "bri_bar"
  uint8_t segment = 1;
  uint8_t segmentsTotal = 4;
  String label;
  int32_t rawValue = 0;
  bool fromVirtual = false;
  uint32_t settleDeadlineMs = 0;
};

class RemoteRegistry {
public:
  using RawPublishFn = std::function<bool(const char*, const char*, bool)>;
  using LocalPlumbFn = std::function<bool(uint16_t, uint8_t, const String&, const String&, int32_t, const String&, bool)>;
  static RemoteRegistry& instance();
  void setFallbackPublisher(RawPublishFn fn);
  void setLocalPlumbHandler(LocalPlumbFn fn);
  void tick();

  void begin(MqttClient** mqttClientPtr, MiLightClient** milightClientPtr);
  void load();
  void save();
  void publishDiscovery();

  const RegisteredRemote* find(uint16_t deviceId) const;
  bool upsert(const RegisteredRemote& item);
  bool remove(uint16_t deviceId);
  void clearAll(bool removeBackup = true);
  static void parseRemoteFromJson(const JsonObject& obj, RegisteredRemote& r);
  static void writeRemoteToJson(const RegisteredRemote& r, JsonObject& obj, bool compactKeys = false);

  uint8_t resolveGroupId(uint16_t deviceId, uint8_t rawGroupId, uint8_t protocolMaxZones);
  bool hasTypeOverride(uint16_t deviceId, MiLightRemoteType& outType) const;
  void handlePacket(uint16_t deviceId, uint8_t groupId, const String& remoteTypeName, const JsonObject& result, bool fromVirtual = false);
  bool virtualSend(uint16_t deviceId, const String& remoteTypeName, uint8_t groupId, const String& action, int32_t value, const String& padKey = "");

  void serializeRemotes(JsonArray arr) const;
  void serializeLastSeen(JsonObject obj) const;
  void serializeEventsSince(uint32_t sinceId, JsonObject obj) const;
  uint32_t injectTestEvent(
    uint16_t deviceId,
    const String& remoteTypeName,
    uint8_t groupId,
    const String& action,
    const String& gesture,
    int32_t value,
    int16_t brightness,
    int16_t kelvin,
    int16_t hue,
    int16_t saturation,
    int16_t mode,
    int16_t rfSeq = -1,
    int16_t rawCmd = -1,
    int16_t rawArg = -1,
    int16_t rawGrp = -1,
    uint8_t sceneId = 0,
    bool longPress = false,
    bool* outDeduped = nullptr
  );

  std::vector<RegisteredRemote> remotes;
  LastSeenRemoteEvent lastSeen;
  static constexpr size_t RING_CAP = 64;
  LastSeenRemoteEvent recentRing[RING_CAP];
  size_t ringHead = 0;
  size_t ringCount = 0;

private:
  RemoteRegistry();
  MqttClient** mqttClientPtr;
  MiLightClient** milightClientPtr;
  RawPublishFn fallbackPub;
  LocalPlumbFn localPlumbFn;
  void sendMqtt(const char* topic, const char* payload, bool retain);
  void emitResolvedEvent(
    const RegisteredRemote* r,
    uint16_t deviceId,
    uint8_t groupId,
    const String& remoteTypeName,
    const String& action,
    const String& gesture,
    int32_t value,
    bool fromVirtual,
    const String& surface = "",
    uint8_t segment = 0,
    uint8_t segmentsTotal = 0,
    const String& segLabel = "",
    const String& v2Dec = "",
    int16_t rfSeq = -1,
    int16_t rawCmd = -1,
    int16_t rawArg = -1,
    int16_t rawGrp = -1,
    uint8_t sceneId = 0,
    bool longPress = false
  );
  bool checkAndRecordRfSeq(uint16_t deviceId, const String& remoteTypeName, int16_t rfSeq, uint32_t nowMs);
  struct SeqDedupeSlot {
    uint16_t devId = 0;
    uint32_t protoHash = 0;
    uint8_t rfSeq = 0;
    uint32_t tsMs = 0;
    bool valid = false;
  };
  static constexpr size_t SEQ_DEDUPE_CAP = 8;
  SeqDedupeSlot seqDedupeSlots[SEQ_DEDUPE_CAP];
  size_t seqDedupeNext = 0;
  uint8_t computeHueSegment(int32_t hueDeg, const SurfaceSegmentConfig& cfg, uint32_t stateKey);
  uint8_t computeLinearSegment(int32_t normPct, const SurfaceSegmentConfig& cfg, uint32_t stateKey);

  bool loaded;
  bool discoverySent;
  uint32_t lastDiscRetryMs;
  uint32_t lastDedupSig;
  uint32_t lastDedupMs;
  std::map<uint16_t, uint8_t> lastActiveZoneByDev;
  std::map<uint32_t, AccumulatedZoneState> zoneStates;
  std::map<uint32_t, PendingTapTracker> tapTrackers;
  std::map<uint32_t, PendingSegmentSettle> segSettleTrackers;
  std::map<uint32_t, uint8_t> lastSegmentBySurface;
  std::map<uint16_t, ChildLockRuntime> childLockStates;
  PendingPairBurst pairBurst;
  void fireSinglePairStep(const PendingPairBurst& pb);
public:
  bool isRemoteLocked(uint16_t deviceId) const;
  void setRemoteLockState(uint16_t deviceId, bool locked);
private:
};

#endif
