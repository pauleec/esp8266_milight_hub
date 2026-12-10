#ifndef UNIT_TEST

#include <WiFiManager.h>
#include <ArduinoJson.h>
#include <cstdlib>
#include <FS.h>
#include <IntParsing.h>
#include <LinkedList.h>
#include <LEDStatus.h>
#include <GroupStateStore.h>
#include <MiLightRadioConfig.h>
#include <MiLightRemoteConfig.h>
#include <MiLightHttpServer.h>
#include <Settings.h>
#ifdef ESP32
#include <esp_task_wdt.h>
#endif
#include <MiLightUdpServer.h>
#include <MqttClient.h>
#include <MiLightDiscoveryServer.h>
#include <MiLightClient.h>
#include <BulbStateUpdater.h>
#include <RadioSwitchboard.h>
#include <PacketSender.h>
#include <HomeAssistantDiscoveryClient.h>
#include <TransitionController.h>
#include <ProjectWifi.h>

#include <ESPId.h>

#ifdef ESP8266
  #include <ESP8266mDNS.h>
  #include <ESP8266SSDP.h>
#elif ESP32
  #include "ESP32SSDP.h"
  #include <esp_wifi.h>
  #include <SPIFFS.h>
  #include <ESPmDNS.h>
  #include <SPI.h>
  #include <HspiNRF24MiLightRadio.h>
  #include <V2RFEncoding.h>
  #include <freertos/FreeRTOS.h>
  #include <freertos/task.h>
  #include <freertos/queue.h>
#endif

#include <vector>
#include <memory>
#include "ProjectFS.h"
#include <RemoteRegistry.h>

WiFiManager* wifiManager;
WiFiManagerParameter* wifiStaticIP = NULL;
WiFiManagerParameter* wifiStaticIPNetmask = NULL;
WiFiManagerParameter* wifiStaticIPGateway = NULL;
WiFiManagerParameter* wifiMode = NULL;

static LEDStatus *ledStatus;

Settings settings;
#ifdef ESP32
static volatile uint32_t g_rxUnknownFrames = 0;
static char g_lastUnknownRf[96] = "none";
struct UnkCaptureSlot {
  uint32_t seq;
  uint8_t cfg;
  uint8_t len;
  uint8_t raw[12];
};
static UnkCaptureSlot g_unkRing[16] = {};
static volatile uint32_t g_unkRingSeq = 0;
#endif
static volatile bool g_pendingApplySettings = false;
static String g_lastAppliedHwSig = "";

static String computeHwSettingsSig(Settings& s) {
  String sig;
  sig.reserve(128);
  sig += String(s.cePin) + ":" + String(s.csnPin) + ":" + String((int)s.rf24PowerLevel) + ":";
  sig += String((int)s.rf24ListenChannel) + ":" + s._mqttServer + ":" + s.mqttUsername + ":";
  sig += s.hostname + ":" + String(s.discoveryPort) + ":" + String(s.gatewayConfigs.size()) + ":";
  sig += String(s.rf24Channels.size());
  return sig;
}

struct PendingBridgeRelay {
  bool pending = false;
  uint16_t sourceDeviceId = 0;
  MiLightRemoteType sourceType = REMOTE_TYPE_UNKNOWN;
  uint8_t targetSourceGroup = 0;
  bool fromMasterGroup0 = false;
  char jsonPayload[192] = {0};
};
static constexpr uint8_t BRIDGE_QUEUE_CAP = 64;
static PendingBridgeRelay g_pendingBridgeQueue[BRIDGE_QUEUE_CAP];
static uint8_t g_pendingBridgeHead = 0;
static uint8_t g_pendingBridgeTail = 0;

// ============================================================================
GroupStateStore* stateStore = NULL;

// HUB-NATIVE UNIVERSAL STENCIL PAD & SUB-SLIDER PLUMBER (Model-Agnostic)
// Reads `facia.pads[slotKey].hubPlumb` directly from `/studio_meta.json`
// ============================================================================
struct PlumbTargetSpec {
  uint16_t deviceId = 0;
  MiLightRemoteType remoteType = REMOTE_TYPE_FUT089;
  uint8_t groupId = 1;
};

struct StudioPadPlumbRule {
  uint16_t sourceDeviceId = 0;
  String slotKey;     // e.g. "btn_on", "btn_r", "zone_3", "sat_seg_1", "hue_seg_2"
  String mode;        // "toggle", "on", "off", "white", "night", "brightness", "hue", "saturation", "cct", "step_bri"
  int16_t sliderMin = 0;
  int16_t sliderMax = 100;
  uint8_t stepCount = 4;
  uint8_t stepCursor = 0;
  uint32_t lastFireMs = 0;
  std::vector<PlumbTargetSpec> targets;
};

static std::vector<StudioPadPlumbRule> g_studioPlumbRules;

static void enqueueDirectPlumbRelay(uint16_t devId, MiLightRemoteType rType, uint8_t grp, const JsonObject& cmdObj) {
  uint8_t nextHead = (g_pendingBridgeHead + 1) % BRIDGE_QUEUE_CAP;
  if (nextHead == g_pendingBridgeTail) return;
  PendingBridgeRelay& slot = g_pendingBridgeQueue[g_pendingBridgeHead];
  slot.sourceDeviceId = devId;
  slot.sourceType = rType;
  slot.targetSourceGroup = grp;
  slot.fromMasterGroup0 = false;
  serializeJson(cmdObj, slot.jsonPayload, sizeof(slot.jsonPayload));
  slot.pending = true;
  g_pendingBridgeHead = nextHead;
}

void reloadStudioPlumbRules() {
  g_studioPlumbRules.clear();
  if (!ProjectFS.exists("/studio_meta.json")) return;
  File f = ProjectFS.open("/studio_meta.json", "r");
  if (!f) return;
  DynamicJsonDocument doc(20480);
  DeserializationError err = deserializeJson(doc, f);
  f.close();
  if (err || !doc.is<JsonObject>()) return;

  for (JsonPair kv : doc.as<JsonObject>()) {
    const char* keyStr = kv.key().c_str();
    if (!keyStr || keyStr[0] == '_') continue;
    uint16_t srcDevId = 0;
    if (strncmp(keyStr, "0x", 2) == 0 || strncmp(keyStr, "0X", 2) == 0) {
      srcDevId = (uint16_t)strtoul(keyStr + 2, nullptr, 16);
    } else {
      srcDevId = (uint16_t)strtoul(keyStr, nullptr, 10);
    }
    if (srcDevId == 0 || !kv.value().is<JsonObject>()) continue;
    JsonObject remMeta = kv.value().as<JsonObject>();
    if (!remMeta.containsKey("facia") || !remMeta["facia"].is<JsonObject>()) continue;
    JsonObject facia = remMeta["facia"].as<JsonObject>();
    if (!facia.containsKey("pads") || !facia["pads"].is<JsonObject>()) continue;

    for (JsonPair pk : facia["pads"].as<JsonObject>()) {
      if (!pk.value().is<JsonObject>()) continue;
      JsonObject padObj = pk.value().as<JsonObject>();
      if (!padObj.containsKey("hubPlumb") || !padObj["hubPlumb"].is<JsonObject>()) continue;
      JsonObject hp = padObj["hubPlumb"].as<JsonObject>();
      const char* fnMode = hp["fn"] | "";
      if (!fnMode || fnMode[0] == '\0' || strcmp(fnMode, "default") == 0) continue;
      if (!hp.containsKey("targets") || !hp["targets"].is<JsonArray>()) continue;

      StudioPadPlumbRule rule;
      rule.sourceDeviceId = srcDevId;
      rule.slotKey = String(pk.key().c_str());
      rule.mode = String(fnMode);
      rule.sliderMin = (int16_t)constrain((int)(padObj["sliderMin"] | 0), 0, 100);
      rule.sliderMax = (int16_t)constrain((int)(padObj["sliderMax"] | 100), 0, 100);
      rule.stepCount = (uint8_t)constrain((int)(padObj["multifunc"]["steps"] | 4), 2, 8);

      for (JsonVariant tv : hp["targets"].as<JsonArray>()) {
        if (!tv.is<JsonObject>()) continue;
        JsonObject to = tv.as<JsonObject>();
        uint16_t tDev = to["device_id"] | 0;
        const char* tTypeStr = to["device_type"] | "fut089";
        uint8_t tGrp = to["group_id"] | 1;
        if (tDev == 0) continue;
        PlumbTargetSpec spec;
        spec.deviceId = tDev;
        spec.remoteType = MiLightRemoteTypeHelpers::remoteTypeFromString(String(tTypeStr));
        spec.groupId = tGrp;
        rule.targets.push_back(spec);
      }
      if (!rule.targets.empty()) {
        g_studioPlumbRules.push_back(rule);
      }
    }
  }
}

static StudioPadPlumbRule* findPlumbRule(uint16_t devId, const String& slotKey) {
  for (size_t i = 0; i < g_studioPlumbRules.size(); i++) {
    if (g_studioPlumbRules[i].sourceDeviceId == devId && g_studioPlumbRules[i].slotKey == slotKey) {
      return &g_studioPlumbRules[i];
    }
  }
  return nullptr;
}

static bool executePlumbRule(StudioPadPlumbRule& rule, int32_t localPctOrDeg, bool isContinuousSurf) {
  uint32_t now = millis();
  if (isContinuousSurf && (now - rule.lastFireMs < 110)) {
    return true; // Throttle continuous RF sub-slider stream so PacketSender stays crisp
  }
  rule.lastFireMs = now;

  const String& m = rule.mode;
  if (m == "toggle") {
    bool anyOn = false;
    if (stateStore != nullptr) {
      for (const auto& t : rule.targets) {
        GroupState* gs = stateStore->get(BulbId(t.deviceId, t.groupId, t.remoteType));
        if (gs != nullptr && gs->isSetState() && gs->getState() == MiLightStatus::ON) {
          anyOn = true;
          break;
        }
      }
    }
    StaticJsonDocument<96> doc;
    JsonObject obj = doc.to<JsonObject>();
    obj["status"] = anyOn ? "OFF" : "ON";
    for (const auto& t : rule.targets) enqueueDirectPlumbRelay(t.deviceId, t.remoteType, t.groupId, obj);
    return true;
  }

  if (m == "on" || m == "off" || m == "white" || m == "night") {
    StaticJsonDocument<96> doc;
    JsonObject obj = doc.to<JsonObject>();
    if (m == "on") obj["status"] = "ON";
    else if (m == "off") obj["status"] = "OFF";
    else if (m == "white") { obj["status"] = "ON"; obj["command"] = "set_white"; }
    else if (m == "night") { obj["command"] = "night_mode"; }
    for (const auto& t : rule.targets) enqueueDirectPlumbRelay(t.deviceId, t.remoteType, t.groupId, obj);
    return true;
  }

  if (m == "step_bri") {
    rule.stepCursor = (rule.stepCursor + 1) % (rule.stepCount + 1);
    StaticJsonDocument<96> doc;
    JsonObject obj = doc.to<JsonObject>();
    if (rule.stepCursor == 0) {
      obj["status"] = "OFF";
    } else {
      uint8_t lv = (uint8_t)constrain((int)roundf((100.0f * rule.stepCursor) / rule.stepCount), 5, 100);
      obj["status"] = "ON";
      obj["level"] = lv;
    }
    for (const auto& t : rule.targets) enqueueDirectPlumbRelay(t.deviceId, t.remoteType, t.groupId, obj);
    return true;
  }

  // Rescale [0..100] local segment coordinate into [sliderMin..sliderMax]
  float norm = constrain((float)localPctOrDeg, 0.0f, 100.0f) / 100.0f;
  float spanOut = (float)rule.sliderMin + norm * ((float)rule.sliderMax - (float)rule.sliderMin);
  int outPct = constrain((int)roundf(spanOut), 0, 100);

  StaticJsonDocument<128> doc;
  JsonObject obj = doc.to<JsonObject>();
  if (m == "brightness") {
    if (outPct <= 1) {
      obj["status"] = "OFF";
    } else {
      obj["status"] = "ON";
      obj["level"] = outPct;
    }
  } else if (m == "hue") {
    int hueDeg = ((int)roundf(norm * 360.0f)) % 360;
    obj["status"] = "ON";
    obj["hue"] = hueDeg;
  } else if (m == "saturation") {
    obj["status"] = "ON";
    if (outPct <= 4) {
      obj["command"] = "set_white";
    } else {
      obj["saturation"] = outPct;
    }
  } else if (m == "cct") {
    uint16_t mireds = (uint16_t)roundf(370.0f - (outPct / 100.0f) * (370.0f - 153.0f));
    obj["status"] = "ON";
    obj["color_temp"] = mireds;
  } else {
    return false;
  }

  for (const auto& t : rule.targets) enqueueDirectPlumbRelay(t.deviceId, t.remoteType, t.groupId, obj);
  return true;
}

static bool handleStudioLocalPlumber(
  uint16_t devId,
  uint8_t groupId,
  const String& remoteTypeName,
  const String& rawAction,
  int32_t rawValue,
  const String& explicitPadKey,
  bool fromVirtual
) {
  if (g_studioPlumbRules.empty()) return false;
  const RegisteredRemote* r = RemoteRegistry::instance().find(devId);

  // 1. Direct explicit padKey match (from Virtual Stage / Designer Interactive Test)
  if (explicitPadKey.length() > 0) {
    StudioPadPlumbRule* directRule = findPlumbRule(devId, explicitPadKey);
    if (directRule != nullptr) {
      bool isSurf = explicitPadKey.indexOf("_seg_") > 0 || explicitPadKey.endsWith("_bar") || explicitPadKey == "hue_ring";
      int32_t normVal = rawValue;
      if (rawAction == "hue") normVal = constrain((int)roundf((rawValue / 360.0f) * 100.0f), 0, 100);
      return executePlumbRule(*directRule, normVal, isSurf && !fromVirtual);
    }
  }

  // 2. Segmented action strings (e.g. hue_seg_1, sat_seg_2, bri_seg_1, cct_seg_1)
  if (rawAction.startsWith("hue_seg_") || rawAction.startsWith("sat_seg_") ||
      rawAction.startsWith("bri_seg_") || rawAction.startsWith("cct_seg_")) {
    StudioPadPlumbRule* segRule = findPlumbRule(devId, rawAction);
    if (segRule != nullptr) {
      uint8_t segIdx = (uint8_t)constrain(rawAction.substring(8).toInt(), 1, 12);
      uint8_t totalSegs = 2;
      if (r != nullptr) {
        if (rawAction.startsWith("hue_")) totalSegs = max((uint8_t)2, r->hueRing.segments);
        else if (rawAction.startsWith("sat_")) totalSegs = max((uint8_t)2, r->satBar.segments);
        else if (rawAction.startsWith("bri_")) totalSegs = max((uint8_t)2, r->briBar.segments);
        else if (rawAction.startsWith("cct_")) totalSegs = max((uint8_t)2, r->cctBar.segments);
      }
      int32_t localPct = 50;
      if (rawAction.startsWith("hue_") && rawValue >= 0 && rawValue <= 360 && r != nullptr) {
        float span = 360.0f / (float)totalSegs;
        float shifted = fmodf((float)rawValue - (float)r->hueRing.offsetDeg + 720.0f, 360.0f);
        float within = shifted - (segIdx - 1) * span;
        localPct = constrain((int)roundf((within / span) * 100.0f), 0, 100);
      } else if (rawValue >= 0 && rawValue <= 100) {
        float span = 100.0f / (float)totalSegs;
        float within = (float)rawValue - (segIdx - 1) * span;
        localPct = constrain((int)roundf((within / span) * 100.0f), 0, 100);
      }
      return executePlumbRule(*segRule, localPct, false);
    }
  }

  // 3. Physical RF Continuous Surfaces (Sub-Sliders & Sub-Wheels + B0 fixed R/G/B hue buttons!)
  if (rawAction == "hue") {
    // Check B0 R / G / B physical touch buttons first if btn_r / btn_g / btn_b are plumbed!
    // Physical B0 R/G/B pads transmit discrete constant hues near 0/360 (R), 120 (G), 240 (B)
    auto nearAngle = [](int32_t deg, int32_t target) -> bool {
      int32_t d = abs(((deg - target + 540) % 360) - 180);
      return d <= 6;
    };
    if (nearAngle(rawValue, 0)) {
      StudioPadPlumbRule* rBtn = findPlumbRule(devId, "btn_r");
      if (rBtn != nullptr && rBtn->mode != "hue") return executePlumbRule(*rBtn, 100, false);
    }
    if (nearAngle(rawValue, 120)) {
      StudioPadPlumbRule* gBtn = findPlumbRule(devId, "btn_g");
      if (gBtn != nullptr && gBtn->mode != "hue") return executePlumbRule(*gBtn, 100, false);
    }
    if (nearAngle(rawValue, 240)) {
      StudioPadPlumbRule* bBtn = findPlumbRule(devId, "btn_b");
      if (bBtn != nullptr && bBtn->mode != "hue") return executePlumbRule(*bBtn, 100, false);
    }

    if (r != nullptr && r->hueRing.enabled) {
      uint8_t n = constrain(r->hueRing.segments, (uint8_t)2, (uint8_t)12);
      float span = 360.0f / (float)n;
      float shifted = fmodf((float)rawValue - (float)r->hueRing.offsetDeg + 720.0f, 360.0f);
      uint8_t seg = (uint8_t)constrain((int)floorf(shifted / span) + 1, 1, (int)n);
      StudioPadPlumbRule* hrRule = findPlumbRule(devId, "hue_seg_" + String(seg));
      if (hrRule != nullptr) {
        float within = shifted - (seg - 1) * span;
        int32_t localPct = constrain((int)roundf((within / span) * 100.0f), 0, 100);
        return executePlumbRule(*hrRule, localPct, !fromVirtual);
      }
    }
    StudioPadPlumbRule* fullRing = findPlumbRule(devId, "hue_ring");
    if (fullRing != nullptr) {
      int32_t pct = constrain((int)roundf((rawValue / 360.0f) * 100.0f), 0, 100);
      return executePlumbRule(*fullRing, pct, !fromVirtual);
    }
  }

  const bool isCct = (rawAction == "color_temp" || rawAction == "kelvin");
  const bool isSat = (rawAction == "saturation");
  if (isCct || isSat) {
    int32_t pct = (isCct && rawValue > 100)
      ? constrain((int)roundf(((370.0f - rawValue) / (370.0f - 153.0f)) * 100.0f), 0, 100)
      : constrain((int)rawValue, 0, 100);
    // Check both sat_bar and cct_bar rules seamlessly (handles B0/B8 shared dual-slider!)
    if (r != nullptr && (r->satBar.enabled || r->cctBar.enabled)) {
      const bool useSat = r->satBar.enabled && (isSat || !r->cctBar.enabled);
      uint8_t n = constrain(useSat ? r->satBar.segments : r->cctBar.segments, (uint8_t)2, (uint8_t)6);
      float span = 100.0f / (float)n;
      uint8_t seg = (uint8_t)constrain((int)floorf(pct / span) + 1, 1, (int)n);
      String pfx = useSat ? "sat_seg_" : "cct_seg_";
      StudioPadPlumbRule* barRule = findPlumbRule(devId, pfx + String(seg));
      if (barRule == nullptr) {
        barRule = findPlumbRule(devId, (useSat ? "cct_seg_" : "sat_seg_") + String(seg));
      }
      if (barRule != nullptr) {
        float within = (float)pct - (seg - 1) * span;
        int32_t localPct = constrain((int)roundf((within / span) * 100.0f), 0, 100);
        return executePlumbRule(*barRule, localPct, !fromVirtual);
      }
    }
    StudioPadPlumbRule* unsplitBar = findPlumbRule(devId, isSat ? "sat_bar" : "cct_bar");
    if (unsplitBar == nullptr) unsplitBar = findPlumbRule(devId, isSat ? "cct_bar" : "sat_bar");
    if (unsplitBar != nullptr) return executePlumbRule(*unsplitBar, pct, !fromVirtual);
  }

  if (rawAction == "brightness") {
    int32_t pct = fromVirtual
      ? constrain((int)rawValue, 0, 100)
      : constrain((int)roundf(((max((int32_t)26, rawValue) - 26.0f) / (255.0f - 26.0f)) * 100.0f), 0, 100);
    if (r != nullptr && r->briBar.enabled) {
      uint8_t n = constrain(r->briBar.segments, (uint8_t)2, (uint8_t)6);
      float span = 100.0f / (float)n;
      uint8_t seg = (uint8_t)constrain((int)floorf(pct / span) + 1, 1, (int)n);
      StudioPadPlumbRule* briRule = findPlumbRule(devId, "bri_seg_" + String(seg));
      if (briRule != nullptr) {
        float within = (float)pct - (seg - 1) * span;
        int32_t localPct = constrain((int)roundf((within / span) * 100.0f), 0, 100);
        return executePlumbRule(*briRule, localPct, !fromVirtual);
      }
    }
    StudioPadPlumbRule* fullBri = findPlumbRule(devId, "bri_bar");
    if (fullBri != nullptr) return executePlumbRule(*fullBri, pct, !fromVirtual);
  }

  // 4. Discrete Push Buttons & Multi-Zone Rocker Pads (B0..B8, T1..T4, K6, FUT089)
  std::vector<String> candKeys;
  if (rawAction == "on") {
    if (groupId >= 1 && groupId <= 8) {
      candKeys.push_back("z" + String(groupId) + "_on");
      candKeys.push_back("zone_" + String(groupId));
    } else if (groupId == 0) {
      candKeys.push_back("zone_0");
    }
    candKeys.push_back("btn_on");
  } else if (rawAction == "off") {
    if (groupId >= 1 && groupId <= 8) {
      candKeys.push_back("z" + String(groupId) + "_off");
      candKeys.push_back("zone_" + String(groupId));
    } else if (groupId == 0) {
      candKeys.push_back("zone_0");
    }
    candKeys.push_back("btn_off");
  } else if (rawAction == "set_white") {
    candKeys.push_back("center_w");
    candKeys.push_back("btn_w");
  } else if (rawAction == "mode") {
    candKeys.push_back("btn_m");
  } else if (rawAction == "mode_speed_down") {
    candKeys.push_back("btn_sdn");
  } else if (rawAction == "mode_speed_up") {
    candKeys.push_back("btn_sup");
  } else if (rawAction == "night_mode" || rawAction == "delay_off_60s") {
    candKeys.push_back("btn_60s");
    candKeys.push_back("btn_dly");
    candKeys.push_back("btn_off");
  }

  for (const auto& ck : candKeys) {
    StudioPadPlumbRule* btnRule = findPlumbRule(devId, ck);
    if (btnRule != nullptr) {
      return executePlumbRule(*btnRule, 100, false);
    }
  }
  return false;
}

static bool extractPacketSimpleAction(const JsonObject& result, String& outAct, int32_t& outVal) {
  outAct = "";
  outVal = 0;
  if (result.containsKey("command")) {
    outAct = result["command"].as<const char*>();
    return true;
  }
  if (result.containsKey("state")) {
    const char* st = result["state"] | "OFF";
    outAct = (strcmp(st, "ON") == 0) ? "on" : "off";
    outVal = (outAct == "on") ? 1 : 0;
    return true;
  }
  if (result.containsKey("hue")) { outAct = "hue"; outVal = result["hue"] | 0; return true; }
  if (result.containsKey("saturation")) { outAct = "saturation"; outVal = result["saturation"] | 0; return true; }
  if (result.containsKey("color_temp")) { outAct = "color_temp"; outVal = result["color_temp"] | 0; return true; }
  if (result.containsKey("kelvin")) { outAct = "kelvin"; outVal = result["kelvin"] | 0; return true; }
  if (result.containsKey("brightness")) { outAct = "brightness"; outVal = result["brightness"] | 26; return true; }
  if (result.containsKey("level")) { outAct = "brightness"; outVal = result["level"] | 0; return true; }
  if (result.containsKey("mode")) { outAct = "mode"; outVal = result["mode"] | 0; return true; }
  return false;
}


MiLightClient* milightClient = NULL;
RadioSwitchboard* radios = nullptr;
RadioSwitchboard* rxRadios = nullptr;
PacketSender* packetSender = nullptr;
std::shared_ptr<MiLightRadioFactory> radioFactory;
#ifdef ESP32
struct Radio2ScanResult {
  bool scanned = false;
  int csnPin = -1;
  int cePin = -1;
  bool ceHardwiredHigh = false;
};
Radio2ScanResult g_radio2Scan;
std::shared_ptr<HspiNRF24Factory> rxRadioFactory;
uint32_t g_rxPacketsDecoded = 0;
uint32_t g_rxSelfEchoIgnored = 0;
uint32_t g_core0LoopTicks = 0;
String g_lastSniffedSummary = "none";
String g_lastClientCmdSummary = "none";

struct Core0RadioEvent {
  uint8_t packet[16];
  uint8_t packetLen;
  uint8_t radioCfgIx;
  const MiLightRemoteConfig* remoteConfig;
  bool isFromRxSniffer;
  bool isInternalTx;
};

QueueHandle_t g_core0EventQueue = nullptr;
TaskHandle_t g_core0RadioTaskHandle = nullptr;
volatile bool g_pauseCore0Radio = false;
volatile bool g_core0RadioPausedAck = false;
#endif
MiLightHttpServer *httpServer = NULL;
MqttClient* mqttClient = NULL;
bool initialized = false;
MiLightDiscoveryServer* discoveryServer = NULL;
uint8_t currentRadioType = 0;
// (hoisted stateStore above Plumber)

BulbStateUpdater* bulbStateUpdater = NULL;
TransitionController transitions;

std::vector<std::shared_ptr<MiLightUdpServer>> udpServers;

void initMilightUdpServers() {
  if (! WiFi.isConnected()) {
    return;
  }

  udpServers.clear();

  for (size_t i = 0; i < settings.gatewayConfigs.size(); ++i) {
    const GatewayConfig& config = *settings.gatewayConfigs[i];

    std::shared_ptr<MiLightUdpServer> server = MiLightUdpServer::fromVersion(
      config.protocolVersion,
      milightClient,
      config.port,
      config.deviceId
    );

    if (server == NULL) {
      Serial.print(F("Error creating UDP server with protocol version: "));
      Serial.println(config.protocolVersion);
    } else {
      udpServers.push_back(std::move(server));
      udpServers[i]->begin();
    }
  }

  if (discoveryServer) {
    delete discoveryServer;
    discoveryServer = NULL;
  }
  if (settings.discoveryPort != 0) {
    discoveryServer = new MiLightDiscoveryServer(settings);
    discoveryServer->begin();
  }
}

static portMUX_TYPE g_clientCmdMux = portMUX_INITIALIZER_UNLOCKED;

void processDecodedPacket(uint8_t* packet, const MiLightRemoteConfig& config, bool isFromRxSniffer, bool isInternalTx) {
  StaticJsonDocument<200> buffer;
  JsonObject result = buffer.to<JsonObject>();

  const MiLightRemoteConfig* effectiveCfg = &config;
  if (config.type == REMOTE_TYPE_FUT089 && config.packetFormatter->getPacketLength() == 9) {
    uint8_t decTmp[9];
    memcpy(decTmp, packet, 9);
    V2RFEncoding::decodeV2Packet(decTmp);
    uint16_t peekDevId = ((uint16_t)decTmp[2] << 8) | decTmp[3];
    uint8_t peekCmd = decTmp[4] & 0x7F;
    MiLightRemoteType regType;
    if (peekCmd == 0x08 || (RemoteRegistry::instance().hasTypeOverride(peekDevId, regType) && regType == REMOTE_TYPE_FUT100)) {
      effectiveCfg = &FUT100Config;
    }
  }
  if (config.type == REMOTE_TYPE_FUT020 && config.packetFormatter->getPacketLength() == 6) {
    uint16_t peekId = ((uint16_t)packet[1] << 8) | packet[2];
    MiLightRemoteType regType;
    if (RemoteRegistry::instance().hasTypeOverride(peekId, regType) && regType == REMOTE_TYPE_FUT021) {
      effectiveCfg = &FUT021Config;
    }
  }
  BulbId bulbId = effectiveCfg->packetFormatter->parsePacket(packet, result);

  ledStatus->oneshot(settings.ledModePacket, settings.ledModePacketCount);

  if (bulbId == DEFAULT_BULB_ID) {
    return;
  }

  const MiLightRemoteConfig& remoteConfig =
    *MiLightRemoteConfig::fromType(bulbId.deviceType);

  // Normalize wild V2 slider group bytes (e.g. Z83, Z223 on physical rgb_cct / fut091 / 1-zone remotes)
  bulbId.groupId = RemoteRegistry::instance().resolveGroupId(
    bulbId.deviceId,
    bulbId.groupId,
    (uint8_t)remoteConfig.numGroups
  );

  // If a packet changes brightness, hue, saturation, or kelvin without explicitly setting state,
  // the bulb implicitly turns ON (both on physical Mi-Light bulbs and in GroupStateStore)!
  if (!result.containsKey("state") && !result.containsKey("command") &&
      (result.containsKey("brightness") || result.containsKey("level") ||
       result.containsKey("hue") || result.containsKey("saturation") ||
       result.containsKey("color_temp") || result.containsKey("kelvin"))) {
    result["state"] = "ON";
  }

  // Always persist & publish MQTT/WS state for BOTH the actual transmitted bulbId (e.g. 0x125C)
  // AND every bridged/virtual source zone (e.g. 0x4542 or 1-to-Many Virtual Groups) — never overwrite bulbId!
  char cleanMqttOutput[256];
  if (mqttClient) {
    StaticJsonDocument<256> cleanMqttDoc;
    for (JsonPair kv : result) {
      if (strcmp(kv.key().c_str(), "v2_dec") != 0) {
        cleanMqttDoc[kv.key()] = kv.value();
      }
    }
    serializeJson(cleanMqttDoc, cleanMqttOutput, sizeof(cleanMqttOutput));
  }

  {
    GroupState* atomicState = stateStore->get(bulbId);
    const GroupState atomicUpdates(atomicState, result);
    if (atomicState != NULL) {
      atomicState->patch(atomicUpdates);
      stateStore->set(bulbId, *atomicState);
    } else {
      stateStore->set(bulbId, atomicUpdates);
    }
    GroupState* savedPrimary = stateStore->get(bulbId);
    if (mqttClient) {
      mqttClient->sendUpdate(remoteConfig, bulbId.deviceId, bulbId.groupId, cleanMqttOutput);
      if (savedPrimary != NULL) {
        bulbStateUpdater->enqueueUpdate(bulbId, *savedPrimary);
      }
    }
  }

  if (httpServer) {
    httpServer->handlePacketSent(packet, remoteConfig, bulbId, result);
  }

  for (size_t zbIdx = 0; zbIdx < settings.zoneBridges.size(); zbIdx++) {
    const ZoneBridgeConfig& zb = settings.zoneBridges[zbIdx];
    if (zb.targetDeviceId == bulbId.deviceId &&
        zb.targetType == bulbId.deviceType &&
        zb.targetGroup == bulbId.groupId) {
      if (zb.sourceDeviceId == bulbId.deviceId &&
          zb.sourceType == bulbId.deviceType &&
          zb.sourceGroup == bulbId.groupId) {
        continue; // Identity self-bridge already published above
      }
      BulbId srcBulb(zb.sourceDeviceId, zb.sourceGroup, zb.sourceType);
      GroupState* sState = stateStore->get(srcBulb);
      const GroupState sUpdates(sState, result);
      if (sState != NULL) {
        sState->patch(sUpdates);
        stateStore->set(srcBulb, *sState);
      } else {
        stateStore->set(srcBulb, sUpdates);
      }
      const MiLightRemoteConfig* srcCfg = MiLightRemoteConfig::fromType(srcBulb.deviceType);
      GroupState* savedSrc = stateStore->get(srcBulb);
      if (mqttClient && srcCfg != nullptr) {
        mqttClient->sendUpdate(*srcCfg, srcBulb.deviceId, srcBulb.groupId, cleanMqttOutput);
        if (savedSrc != NULL) {
          bulbStateUpdater->enqueueUpdate(srcBulb, *savedSrc);
        }
      }
      if (httpServer && srcCfg != nullptr) {
        httpServer->handlePacketSent(packet, *srcCfg, srcBulb, result);
      }
    }
  }

  if (isFromRxSniffer) {
#ifdef ESP32
    static uint32_t s_lastV2Sig = 0xFFFFFFFF;
    static uint32_t s_lastV2Ms = 0;
    static uint32_t s_lastFut090Sig = 0xFFFFFFFF;
    static uint32_t s_lastFut090Ms = 0;
    if (remoteConfig.packetFormatter->getPacketLength() == 11) {
      uint8_t dec11[11];
      FUT090PacketFormatter::decodeFut090(packet, dec11);
      uint32_t sig11 = ((uint32_t)bulbId.deviceId << 16) | ((uint32_t)dec11[6] << 8) | ((uint32_t)dec11[4] ^ dec11[5] ^ dec11[9]);
      uint32_t now11 = millis();
      if (sig11 == s_lastFut090Sig && (now11 - s_lastFut090Ms < 140)) {
        return;
      }
      s_lastFut090Sig = sig11;
      s_lastFut090Ms = now11;
    } else if (remoteConfig.packetFormatter->getPacketLength() == 9) {
      uint8_t dec[9];
      memcpy(dec, packet, 9);
      V2RFEncoding::decodeV2Packet(dec);
      uint32_t sig = ((uint32_t)bulbId.deviceId << 16) | ((uint32_t)dec[6] << 8) | ((uint32_t)(dec[4] & 0x7F) ^ dec[5]);
      uint32_t nowMs = millis();
      if (sig == s_lastV2Sig && (nowMs - s_lastV2Ms < 110)) {
        return;
      }
      s_lastV2Sig = sig;
      s_lastV2Ms = nowMs;
    }
    g_rxPacketsDecoded++;
    char summary[80];
    snprintf(summary, sizeof(summary), "0x%04X %s grp=%u", bulbId.deviceId, remoteConfig.name.c_str(), bulbId.groupId);
    g_lastSniffedSummary = summary;
#endif
    if (remoteConfig.packetFormatter->getPacketLength() == 9) {
      uint8_t d9[9];
      memcpy(d9, packet, 9);
      V2RFEncoding::decodeV2Packet(d9);
      char v2Hex[96];
      snprintf(v2Hex, sizeof(v2Hex), "raw=%02X%02X%02X%02X%02X%02X%02X%02X%02X dec=%02X:%02X:%02X%02X:%02X:%02X:%02X:%02X:%02X",
        packet[0], packet[1], packet[2], packet[3], packet[4], packet[5], packet[6], packet[7], packet[8],
        d9[0], d9[1], d9[2], d9[3], d9[4], d9[5], d9[6], d9[7], d9[8]);
      result["v2_dec"] = v2Hex;
    }
    RemoteRegistry::instance().handlePacket(bulbId.deviceId, bulbId.groupId, remoteConfig.name, result);

    String pAct;
    int32_t pVal = 0;
    bool plumbedHandled = false;
    if (extractPacketSimpleAction(result, pAct, pVal)) {
      plumbedHandled = handleStudioLocalPlumber(bulbId.deviceId, bulbId.groupId, remoteConfig.name, pAct, pVal, "", false);
    }

    // ZoneBridge Sniffer Relay: enqueue for main loop() unless intercepted by a Stencil Pad Plumber rule!
    if (!plumbedHandled && !settings.zoneBridges.empty()) {
      for (size_t zbIdx = 0; zbIdx < settings.zoneBridges.size(); zbIdx++) {
        const ZoneBridgeConfig& zb = settings.zoneBridges[zbIdx];
        if (zb.sourceDeviceId == bulbId.deviceId &&
            zb.sourceType == remoteConfig.type &&
            !(zb.targetDeviceId == zb.sourceDeviceId && zb.targetType == zb.sourceType && zb.targetGroup == zb.sourceGroup) &&
            (zb.sourceGroup == bulbId.groupId || bulbId.groupId == 0)) {
          if (result.containsKey("command")) {
            String c = result["command"].as<String>();
            if (c == "pair" || c == "unpair") continue;
          }
          uint8_t nextHead = (g_pendingBridgeHead + 1) % BRIDGE_QUEUE_CAP;
          if (nextHead != g_pendingBridgeTail) {
            PendingBridgeRelay& slot = g_pendingBridgeQueue[g_pendingBridgeHead];
            slot.sourceDeviceId = bulbId.deviceId;
            slot.sourceType = remoteConfig.type;
            slot.targetSourceGroup = zb.sourceGroup;
            slot.fromMasterGroup0 = (bulbId.groupId == 0);
            StaticJsonDocument<192> cleanDoc;
            for (JsonPair kv : result) {
              if (strcmp(kv.key().c_str(), "v2_dec") != 0) {
                cleanDoc[kv.key()] = kv.value();
              }
            }
            serializeJson(cleanDoc, slot.jsonPayload, sizeof(slot.jsonPayload));
            slot.pending = true;
            g_pendingBridgeHead = nextHead;
          }
        }
      }
    }
  } else if (!isInternalTx) {
#ifdef ESP32
    char cmdSum[96];
    char resJson[64];
    serializeJson(result, resJson, sizeof(resJson));
    snprintf(cmdSum, sizeof(cmdSum), "0x%04X %s grp=%u %s", bulbId.deviceId, remoteConfig.name.c_str(), bulbId.groupId, resJson);
portENTER_CRITICAL(&g_clientCmdMux);
    g_lastClientCmdSummary = cmdSum;
    portEXIT_CRITICAL(&g_clientCmdMux);
#endif
  }
}

void onPacketSentHandler(uint8_t* packet, const MiLightRemoteConfig& config, bool isInternal) {
#ifdef ESP32
  if (g_core0EventQueue != nullptr && xPortGetCoreID() == 0) {
    Core0RadioEvent ev;
    size_t len = config.packetFormatter->getPacketLength();
    if (len > MILIGHT_MAX_PACKET_LENGTH) len = MILIGHT_MAX_PACKET_LENGTH;
    memcpy(ev.packet, packet, len);
    ev.packetLen = (uint8_t)len;
    ev.remoteConfig = &config;
    ev.isFromRxSniffer = false;
    ev.isInternalTx = isInternal;
    xQueueSend(g_core0EventQueue, &ev, 0);
    return;
  }
#endif
  processDecodedPacket(packet, config, false, isInternal);
}

void pollRadioListenOnce() {
  if (!settings.listenRepeats) {
    return;
  }

  RadioSwitchboard* activeRx = (rxRadios != nullptr) ? rxRadios : radios;
  if (activeRx == nullptr) {
    return;
  }

  if (rxRadios == nullptr && packetSender->isSending()) {
    return;
  }

  static uint32_t lastProtoSwitchMs = 0;
  static size_t heldConfigIx = 2;
  size_t targetConfigIx = heldConfigIx;

  if (rxRadios != nullptr && activeRx->getNumRadios() >= 3) {
    static uint8_t scheduleStep = 0;
    const size_t numCfg = activeRx->getNumRadios();
    const size_t v2Ix = 2 % numCfg;
    const size_t v1Ring[4] = { 0 % numCfg, 1 % numCfg, 3 % numCfg, 4 % numCfg };

    uint32_t nowMs = millis();
    uint32_t dwellMs = (heldConfigIx == v2Ix) ? 46 : 10;
    if (nowMs - lastProtoSwitchMs >= dwellMs) {
      lastProtoSwitchMs = nowMs;
      if ((scheduleStep & 1) == 0) {
        heldConfigIx = v2Ix;
      } else {
        heldConfigIx = v1Ring[(scheduleStep >> 1) & 0x03];
      }
      scheduleStep++;
    }
    targetConfigIx = heldConfigIx;
  } else {
    targetConfigIx = currentRadioType++ % activeRx->getNumRadios();
  }

  std::shared_ptr<MiLightRadio> radio = activeRx->switchRadio(targetConfigIx);
  if (radio == nullptr) {
    return;
  }

  size_t polls = (rxRadios != nullptr) ? 3 : min((size_t)4, (size_t)settings.listenRepeats);

  for (size_t i = 0; i < polls; i++) {
    if (activeRx->available()) {
      uint8_t readPacket[16] = {0};
      size_t packetLen = activeRx->read(readPacket);

      if (rxRadios != nullptr && packetSender != nullptr && packetSender->isRecentLocalTx(readPacket, packetLen)) {
#ifdef ESP32
        g_rxSelfEchoIgnored++;
#endif
        continue;
      }

      const MiLightRemoteConfig* remoteConfig = MiLightRemoteConfig::fromReceivedPacket(
        radio->config(),
        readPacket,
        packetLen
      );

      if (remoteConfig == NULL) {
#ifdef ESP32
        g_rxUnknownFrames++;
        static uint8_t s_lastUnkPkt[16] = {0};
        static size_t s_lastUnkLen = 0;
        static uint32_t s_lastUnkMs = 0;
        uint32_t unkNow = millis();
        if (packetLen == s_lastUnkLen && (unkNow - s_lastUnkMs) < 120 && memcmp(readPacket, s_lastUnkPkt, packetLen) == 0) {
          continue;
        }
        s_lastUnkLen = (packetLen <= 16) ? packetLen : 16;
        memcpy(s_lastUnkPkt, readPacket, s_lastUnkLen);
        s_lastUnkMs = unkNow;

        char hexBuf[56];
        size_t pos = 0;
        for (size_t b = 0; b < packetLen && b < 12 && pos + 4 < sizeof(hexBuf); b++) {
          pos += snprintf(hexBuf + pos, sizeof(hexBuf) - pos, "%s%02X", (b ? " " : ""), readPacket[b]);
        }
        snprintf(g_lastUnknownRf, sizeof(g_lastUnknownRf), "cfg=%u len=%u [%s]", (unsigned)targetConfigIx, (unsigned)packetLen, hexBuf);
#endif
        continue;
      }

#ifdef ESP32
      static uint8_t s_lastRxPkt[16] = {0};
      static size_t s_lastRxLen = 0;
      static uint32_t s_lastRxMs = 0;
      uint32_t rxNow = millis();
      if (packetLen == s_lastRxLen && (rxNow - s_lastRxMs) < 65 && memcmp(readPacket, s_lastRxPkt, packetLen) == 0) {
        continue;
      }
      s_lastRxLen = (packetLen <= 16) ? packetLen : 16;
      memcpy(s_lastRxPkt, readPacket, s_lastRxLen);
      s_lastRxMs = rxNow;

      if (g_core0EventQueue != nullptr && xPortGetCoreID() == 0) {
        Core0RadioEvent ev = {};
        size_t copyLen = (packetLen <= 16) ? packetLen : 16;
        memcpy(ev.packet, readPacket, copyLen);
        ev.packetLen = (uint8_t)copyLen;
        ev.remoteConfig = remoteConfig;
        ev.isFromRxSniffer = true;
        ev.isInternalTx = false;
        xQueueSend(g_core0EventQueue, &ev, 0);
        continue;
      }
#endif
      processDecodedPacket(readPacket, *remoteConfig, true, false);
    }
  }
}

#ifdef ESP32
void drainCore0RadioEvents() {
  if (g_core0EventQueue == nullptr) return;
  Core0RadioEvent ev;
  uint8_t drained = 0;
  while (drained < 16 && xQueueReceive(g_core0EventQueue, &ev, 0) == pdTRUE) {
    if (ev.remoteConfig != nullptr) {
      processDecodedPacket(ev.packet, *ev.remoteConfig, ev.isFromRxSniffer, ev.isInternalTx);
    }
    drained++;
  }
}

void core0RadioTask(void* param) {
  for (;;) {
    if (g_pauseCore0Radio) {
      g_core0RadioPausedAck = true;
      vTaskDelay(pdMS_TO_TICKS(2));
      continue;
    }
    g_core0RadioPausedAck = false;

    bool didWork = false;
    if (packetSender != nullptr) {
      if (packetSender->isSending()) didWork = true;
      while (g_pendingBridgeTail != g_pendingBridgeHead) {
    PendingBridgeRelay& slot = g_pendingBridgeQueue[g_pendingBridgeTail];
    if (slot.pending && milightClient != nullptr) {
      StaticJsonDocument<192> relayDoc;
      if (deserializeJson(relayDoc, slot.jsonPayload) == DeserializationError::Ok) {
        JsonObject relayObj = relayDoc.as<JsonObject>();
        milightClient->setInternalOrigin(true);
        milightClient->prepare(slot.sourceType, slot.sourceDeviceId, slot.targetSourceGroup);
        milightClient->update(relayObj);
        milightClient->setInternalOrigin(false);

        if (stateStore != nullptr) { // BUGFIX: Always sync target zone GroupState (White vs Color mode) on every ZoneBridge relay!
          BulbId srcZoneBulb(slot.sourceDeviceId, slot.targetSourceGroup, slot.sourceType);
          GroupState* zState = stateStore->get(srcZoneBulb);
          const GroupState zPatch(zState, relayObj);
          if (zState != nullptr) {
            zState->patch(zPatch);
            stateStore->set(srcZoneBulb, *zState);
          } else {
            stateStore->set(srcZoneBulb, zPatch);
          }
        }
      }
      slot.pending = false;
    }
    g_pendingBridgeTail = (g_pendingBridgeTail + 1) % BRIDGE_QUEUE_CAP;
  }

  packetSender->loop();
    }
    if (radios != nullptr || rxRadios != nullptr) {
      pollRadioListenOnce();
    }
    g_core0LoopTicks++;

    if (!didWork) {
      vTaskDelay(pdMS_TO_TICKS(2));
    } else {
      vTaskDelay(1);
    }
  }
}
#endif

void onUpdateBegin() {
  if (bulbStateUpdater) {
    bulbStateUpdater->disable();
  }
}

void onUpdateEnd() {
  if (bulbStateUpdater) {
    bulbStateUpdater->enable();
  }
}

#ifdef ESP32
void scanSecondRadioPins();
#endif

void applySettings() {
#ifdef ESP32
  if (g_core0RadioTaskHandle != nullptr) {
    g_pauseCore0Radio = true;
    uint32_t waitStart = millis();
    while (!g_core0RadioPausedAck && (millis() - waitStart < 100)) {
      delay(1);
    }
  }
#endif
  if (milightClient) {
    delete milightClient;
  }
  if (mqttClient) {
    delete mqttClient;
    delete bulbStateUpdater;

    mqttClient = NULL;
    bulbStateUpdater = NULL;
  }
  if (stateStore) {
    delete stateStore;
  }
  if (packetSender) {
    delete packetSender;
  }
  if (radios) {
    delete radios;
    radios = nullptr;
  }
  if (rxRadios) {
    delete rxRadios;
    rxRadios = nullptr;
  }

  transitions.setDefaultPeriod(settings.defaultTransitionPeriod);
  radioFactory = MiLightRadioFactory::fromSettings(settings);

  if (radioFactory == NULL) {
    Serial.println(F("ERROR: unable to construct radio factory"));
  }

  stateStore = new GroupStateStore(MILIGHT_MAX_STATE_ITEMS, settings.stateFlushInterval);
  radios = new RadioSwitchboard(radioFactory, stateStore, settings);

#ifdef ESP32
  if (!g_radio2Scan.scanned) {
    scanSecondRadioPins();
  }
  if (g_radio2Scan.csnPin >= 0) {
    // Live Over-The-Air Loopback Calibration using Radio 1 (VSPI) -> Radio 2 (HSPI)!
    // Tests every safe GPIO & deterministic syncword byte order until Radio 2 physically receives Radio 1's Mi-Light frame!
    const uint8_t ceCandidates[] = { 4, 2, 16, 17, 27, 26, 25, 33, 32, 5 };
    uint8_t dummyFrame[9] = { 0x25, 0x12, 0x5C, 0x01, 0x00, 0x00, 0x00, 0x00, 0xAA };
    RF24PowerLevel savedPa = settings.rf24PowerLevel;
    settings.rf24PowerLevel = RF24PowerLevel::RF24_LOW;
    delete radios;
    radioFactory = MiLightRadioFactory::fromSettings(settings);
    radios = new RadioSwitchboard(radioFactory, stateStore, settings);

    int verifiedCe = -1;
    HspiNRF24MiLightRadio::reverseSyncwordOrder = false;
    for (int attempt = 0; attempt < 2 && verifiedCe < 0; attempt++) {
      if (attempt == 1) delay(15);
      for (uint8_t candCe : ceCandidates) {
        if (candCe == (uint8_t)g_radio2Scan.csnPin || candCe == settings.cePin || candCe == settings.csnPin || candCe == settings.ledPin) {
          continue;
        }
        // Pull all other candidates LOW so only candCe is HIGH
        for (uint8_t other : ceCandidates) {
          if (other == (uint8_t)g_radio2Scan.csnPin || other == settings.cePin || other == settings.csnPin || other == settings.ledPin) continue;
          pinMode(other, OUTPUT);
          digitalWrite(other, LOW);
        }

        auto testFactory = std::make_shared<HspiNRF24Factory>(candCe, (uint8_t)g_radio2Scan.csnPin);
        if (!testFactory->isReady()) break;

        auto testRx = testFactory->create(MiLightRadioConfig::ALL_CONFIGS[2]);
        testRx->begin(); // Sets Pipe 1 syncword, channel, and pulls candCe HIGH!
        delayMicroseconds(250);

        // Transmit 4 real V2 frames from Radio 1 (VSPI) across LOW/MID/HIGH channels
        radios->switchRadio(2);
        for (int burst = 0; burst < 4; burst++) {
          radios->write(dummyFrame, sizeof(dummyFrame));
        }
        delayMicroseconds(200);

        if (testRx->available()) {
          uint8_t rxBuf[12];
          size_t rxLen = sizeof(rxBuf);
          (rxLen = MILIGHT_MAX_PACKET_LENGTH, testRx->read(rxBuf, rxLen));
          verifiedCe = candCe;
          g_radio2Scan.cePin = candCe;
          break;
        }
        digitalWrite(candCe, LOW);
      }
    }

    // Release non-matching candidate pins back to INPUT
    for (uint8_t other : ceCandidates) {
      if (other == (uint8_t)g_radio2Scan.csnPin || other == settings.cePin || other == settings.csnPin || other == settings.ledPin) continue;
      if ((int)other != g_radio2Scan.cePin) {
        pinMode(other, INPUT);
      }
    }

    // Restore user's configured TX RF24 power level on Radio 1 after low-power loopback calibration
    if (settings.rf24PowerLevel != savedPa) {
      settings.rf24PowerLevel = savedPa;
      delete radios;
      radioFactory = MiLightRadioFactory::fromSettings(settings);
      radios = new RadioSwitchboard(radioFactory, stateStore, settings);
    }

    // Reset diagnostic counters after boot calibration burst
    HspiNRF24MiLightRadio::rawFifoHits = 0;
    HspiNRF24MiLightRadio::crcPassCount = 0;
    HspiNRF24MiLightRadio::crcFailCount = 0;

    if (g_radio2Scan.cePin >= 0) {
      rxRadioFactory = std::make_shared<HspiNRF24Factory>((uint8_t)g_radio2Scan.cePin, (uint8_t)g_radio2Scan.csnPin);
      if (rxRadioFactory->isReady()) {
        rxRadios = new RadioSwitchboard(rxRadioFactory, stateStore, settings);
      }
    }
  }
#endif
  packetSender = new PacketSender(*radios, settings, onPacketSentHandler);

  milightClient = new MiLightClient(
    *radios,
    *packetSender,
    stateStore,
    settings,
    transitions
  );
  milightClient->onUpdateBegin(onUpdateBegin);
  milightClient->onUpdateEnd(onUpdateEnd);

  if (initialized && settings.mqttServer().length() > 0) {
    mqttClient = new MqttClient(settings, milightClient);
    mqttClient->begin();
    mqttClient->onConnect([]() {
      RemoteRegistry::instance().publishDiscovery();
      if (settings.homeAssistantDiscoveryPrefix.length() > 0) {
        HomeAssistantDiscoveryClient discoveryClient(settings, mqttClient);
        discoveryClient.sendDiscoverableDevices(settings.groupIdAliases);
        discoveryClient.removeOldDevices(settings.deletedGroupIdAliases);

        settings.deletedGroupIdAliases.clear();
      }
    });

    bulbStateUpdater = new BulbStateUpdater(settings, *mqttClient, *stateStore);
  }

  RemoteRegistry::instance().begin(&mqttClient, &milightClient);
  RemoteRegistry::instance().setLocalPlumbHandler(handleStudioLocalPlumber);
  reloadStudioPlumbRules();
    if (mqttClient == NULL && settings.mqttServer().length() > 0) {
    mqttClient = new MqttClient(settings, milightClient);
    mqttClient->begin();
    mqttClient->onConnect([]() {
      RemoteRegistry::instance().publishDiscovery();
      if (settings.homeAssistantDiscoveryPrefix.length() > 0) {
        HomeAssistantDiscoveryClient discoveryClient(settings, mqttClient);
        discoveryClient.sendDiscoverableDevices(settings.groupIdAliases);
        discoveryClient.removeOldDevices(settings.deletedGroupIdAliases);
        settings.deletedGroupIdAliases.clear();
      }
    });
    if (bulbStateUpdater) {
      delete bulbStateUpdater;
    }
    bulbStateUpdater = new BulbStateUpdater(settings, *mqttClient, *stateStore);
  }
  initMilightUdpServers();

  if (ledStatus) {
    ledStatus->changePin(settings.ledPin);
    ledStatus->continuous(settings.ledModeOperating);
  }

  WiFi.hostname(settings.hostname);
#ifdef ESP8266
  WiFiPhyMode_t wifiPhyMode;
  switch (settings.wifiMode) {
    case WifiMode::B: wifiPhyMode = WIFI_PHY_MODE_11B; break;
    case WifiMode::G: wifiPhyMode = WIFI_PHY_MODE_11G; break;
    default:
    case WifiMode::N: wifiPhyMode = WIFI_PHY_MODE_11N; break;
  }
  WiFi.setPhyMode(wifiPhyMode);
#elif ESP32
  switch (settings.wifiMode) {
    case WifiMode::B: esp_wifi_set_protocol(WIFI_IF_STA, WIFI_PROTOCOL_11B); break;
    case WifiMode::G: esp_wifi_set_protocol(WIFI_IF_STA, WIFI_PROTOCOL_11G); break;
    default:
    case WifiMode::N: esp_wifi_set_protocol(WIFI_IF_STA, WIFI_PROTOCOL_11N); break;
  }
  esp_wifi_set_bandwidth(WIFI_IF_STA, WIFI_BW_HT20);
  g_pauseCore0Radio = false;
  if (g_core0EventQueue == nullptr) {
    g_core0EventQueue = xQueueCreate(32, sizeof(Core0RadioEvent));
  }
  if (g_core0RadioTaskHandle == nullptr && g_core0EventQueue != nullptr) {
    xTaskCreatePinnedToCore(
      core0RadioTask,
      "RadioCore0",
      6144,
      nullptr,
      3,
      &g_core0RadioTaskHandle,
      0
    );
  }
#endif
}

bool shouldRestart() {
  if (! settings.isAutoRestartEnabled()) {
    return false;
  }
  return settings.getAutoRestartPeriod()*60*1000 < millis();
}

void wifiExtraSettingsChange() {
  settings.wifiStaticIP = wifiStaticIP->getValue();
  settings.wifiStaticIPNetmask = wifiStaticIPNetmask->getValue();
  settings.wifiStaticIPGateway = wifiStaticIPGateway->getValue();
  settings.wifiMode = Settings::wifiModeFromString(wifiMode->getValue());
  settings.save();
  delay(1000);
  ESP.restart();
}

#ifdef ESP32

static uint8_t hspiReadReg(SPIClass& hspi, uint8_t csn, uint8_t reg) {
  hspi.beginTransaction(SPISettings(4000000, MSBFIRST, SPI_MODE0));
  digitalWrite(csn, LOW);
  delayMicroseconds(5);
  hspi.transfer(reg & 0x1F);
  uint8_t val = hspi.transfer(0xFF);
  digitalWrite(csn, HIGH);
  hspi.endTransaction();
  delayMicroseconds(5);
  return val;
}

static void hspiWriteReg(SPIClass& hspi, uint8_t csn, uint8_t reg, uint8_t val) {
  hspi.beginTransaction(SPISettings(4000000, MSBFIRST, SPI_MODE0));
  digitalWrite(csn, LOW);
  delayMicroseconds(5);
  hspi.transfer(0x20 | (reg & 0x1F));
  hspi.transfer(val);
  digitalWrite(csn, HIGH);
  hspi.endTransaction();
  delayMicroseconds(5);
}

static void hspiCmd(SPIClass& hspi, uint8_t csn, uint8_t cmd) {
  hspi.beginTransaction(SPISettings(4000000, MSBFIRST, SPI_MODE0));
  digitalWrite(csn, LOW);
  delayMicroseconds(5);
  hspi.transfer(cmd);
  digitalWrite(csn, HIGH);
  hspi.endTransaction();
  delayMicroseconds(5);
}

void scanSecondRadioPins() {
  const uint8_t rawCandidates[] = { 27, 26, 25, 33, 32, 15, 4, 5, 16, 17, 2 };
  std::vector<uint8_t> cands;
  for (uint8_t p : rawCandidates) {
    if (p == settings.cePin || p == settings.csnPin || p == settings.ledPin) continue;
    cands.push_back(p);
    pinMode(p, INPUT_PULLUP);
  }
  delay(2);

  SPIClass hspi(HSPI);
  hspi.begin(14, 12, 13, -1);

  for (uint8_t p : cands) {
    pinMode(p, OUTPUT);
    digitalWrite(p, HIGH);
    delayMicroseconds(10);

    hspiWriteReg(hspi, p, 0x05, 0x2A);
    uint8_t r1 = hspiReadReg(hspi, p, 0x05);
    hspiWriteReg(hspi, p, 0x05, 0x15);
    uint8_t r2 = hspiReadReg(hspi, p, 0x05);

    if (r1 == 0x2A && r2 == 0x15) {
      hspiWriteReg(hspi, p, 0x05, 0x02);
      g_radio2Scan.csnPin = p;
      digitalWrite(p, HIGH);
      break;
    }
    pinMode(p, INPUT_PULLUP);
  }

  if (g_radio2Scan.csnPin >= 0) {
    uint8_t csn = (uint8_t)g_radio2Scan.csnPin;
    for (uint8_t q : cands) {
      if (q != csn) pinMode(q, INPUT_PULLDOWN);
    }
    delay(2);

    hspiWriteReg(hspi, csn, 0x00, 0x0A); // PWR_UP=1, EN_CRC=1, PRIM_RX=0 (PTX)
    delay(5);                            // Crystal oscillator startup
    hspiWriteReg(hspi, csn, 0x01, 0x00); // EN_AA=0 (no ACK needed for TX_DS)
    hspiWriteReg(hspi, csn, 0x04, 0x00); // SETUP_RETR=0
    hspiWriteReg(hspi, csn, 0x05, 0x7C); // Channel 124 (2.524 GHz)
    hspiWriteReg(hspi, csn, 0x06, 0x00); // -18 dBm min power, 1 Mbps
    hspiCmd(hspi, csn, 0xE1);            // FLUSH_TX
    hspiWriteReg(hspi, csn, 0x07, 0x70); // Clear STATUS flags

    // Queue 4-byte dummy TX payload
    hspi.beginTransaction(SPISettings(4000000, MSBFIRST, SPI_MODE0));
    digitalWrite(csn, LOW);
    delayMicroseconds(5);
    hspi.transfer(0xA0);
    for (int i = 0; i < 4; i++) hspi.transfer(0x55);
    digitalWrite(csn, HIGH);
    hspi.endTransaction();

    delayMicroseconds(600);
    if (hspiReadReg(hspi, csn, 0x07) & 0x20) {
      g_radio2Scan.ceHardwiredHigh = true;
    } else {
      for (uint8_t q : cands) {
        if (q == csn) continue;
        pinMode(q, OUTPUT);
        digitalWrite(q, HIGH);
        delayMicroseconds(30);
        digitalWrite(q, LOW);
        delayMicroseconds(600);

        uint8_t st = hspiReadReg(hspi, csn, 0x07);
        uint8_t fifo = hspiReadReg(hspi, csn, 0x17);
        if ((st & 0x20) || (fifo & 0x10)) {
          g_radio2Scan.cePin = q;
          break;
        }
        pinMode(q, INPUT_PULLDOWN);
      }
    }

    // Power down cleanly & release unused test pins
    hspiCmd(hspi, csn, 0xE1);
    hspiWriteReg(hspi, csn, 0x07, 0x70);
    hspiWriteReg(hspi, csn, 0x00, 0x08);
    for (uint8_t q : cands) {
      if (q == csn) {
        pinMode(q, OUTPUT);
        digitalWrite(q, HIGH);
      } else if ((int)q == g_radio2Scan.cePin) {
        pinMode(q, OUTPUT);
        digitalWrite(q, LOW);
      } else {
        pinMode(q, INPUT);
      }
    }
  } else {
    for (uint8_t q : cands) pinMode(q, INPUT);
  }

  hspi.end();
  g_radio2Scan.scanned = true;
}
#endif
void aboutHandler(JsonDocument& json) {
  JsonObject mqtt = json.createNestedObject(FPSTR("mqtt"));
  mqtt[FPSTR("configured")] = (mqttClient != nullptr);

  if (mqttClient) {
    mqtt[FPSTR("connected")] = mqttClient->isConnected();
    mqtt[FPSTR("status")] = mqttClient->getConnectionStatusString();
  }
#ifdef ESP32
  JsonObject r2 = json.createNestedObject("radio2");
  r2["scanned"] = g_radio2Scan.scanned;
  r2["dual_rx_active"] = (rxRadios != nullptr);
  r2["csn_pin"] = g_radio2Scan.csnPin;
  r2["ce_pin"] = g_radio2Scan.cePin;
  r2["rev_syncword"] = HspiNRF24MiLightRadio::reverseSyncwordOrder;
  r2["patch_rev"] = "all-proto-v16-coldboot-fix";
    r2["last_crc_fail"] = (const char*)HspiNRF24MiLightRadio::lastCrcFailSample;
    r2["raw_fifo_hits"] = HspiNRF24MiLightRadio::rawFifoHits;
  r2["crc_pass"] = HspiNRF24MiLightRadio::crcPassCount;
  r2["crc_fail"] = HspiNRF24MiLightRadio::crcFailCount;
  r2["rx_packets_decoded"] = g_rxPacketsDecoded;
  r2["self_echo_ignored"] = g_rxSelfEchoIgnored;
  r2["unknown_frames"] = g_rxUnknownFrames;
    r2["last_unknown_rf"] = (const char*)g_lastUnknownRf;
        r2["last_sniffed"] = g_lastSniffedSummary;
  char safeCmdBuf[96] = {0};
  portENTER_CRITICAL(&g_clientCmdMux);
  size_t rawLen = strnlen(g_lastClientCmdSummary.c_str(), sizeof(safeCmdBuf) - 1);
  size_t outIdx = 0;
  for (size_t i = 0; i < rawLen && outIdx + 1 < sizeof(safeCmdBuf); i++) {
    uint8_t ch = (uint8_t)g_lastClientCmdSummary.c_str()[i];
    if (ch >= 0x20 && ch <= 0x7E) {
      safeCmdBuf[outIdx++] = (char)ch;
    }
  }
  safeCmdBuf[outIdx] = '\0';
  portEXIT_CRITICAL(&g_clientCmdMux);
  {
    String cleanCmd;
    cleanCmd.reserve(g_lastClientCmdSummary.length());
    for (size_t c = 0; c < g_lastClientCmdSummary.length(); c++) {
      uint8_t ch = (uint8_t)g_lastClientCmdSummary[c];
      if (ch >= 0x20 && ch <= 0x7E) {
        cleanCmd += (char)ch;
      }
    }
    r2["last_client_cmd"] = cleanCmd;
  }
  r2["core0_task_active"] = (g_core0RadioTaskHandle != nullptr);
  r2["core0_ticks"] = g_core0LoopTicks;
  r2["tx_coalesced"] = packetSender ? packetSender->coalescedPackets() : 0;
#endif
}

void onGroupDeleted(const BulbId& id) {
  if (mqttClient != NULL) {
    mqttClient->sendState(
      *MiLightRemoteConfig::fromType(id.deviceType),
      id.deviceId,
      id.groupId,
      ""
    );
  }
}


#ifndef EXPAND_AND_QUOTE
#define EXPAND_AND_QUOTE_STR(s) #s
#define EXPAND_AND_QUOTE(s) EXPAND_AND_QUOTE_STR(s)
#endif

void setupMdns() {
  String mdnsHost = settings.hostname.length() > 0 ? settings.hostname : "milight-hub";
  #ifdef ESP8266
    MDNS.close();
  #elif defined(ESP32)
    MDNS.end();
  #endif
  if (!MDNS.begin(mdnsHost.c_str())) {
    Serial.println(F("Error setting up MDNS responder"));
    return;
  }
  String espIdStr = String(getESPId());
  MDNS.addService("http", "tcp", 80);
  MDNS.addService("milight-hub", "tcp", 80);
  MDNS.addServiceTxt("milight-hub", "tcp", "version", EXPAND_AND_QUOTE(MILIGHT_HUB_VERSION));
  MDNS.addServiceTxt("milight-hub", "tcp", "id", espIdStr.c_str());
  #ifdef ESP32
    MDNS.addServiceTxt("milight-hub", "tcp", "variant", "esp32");
  #elif defined(ESP8266)
    MDNS.addServiceTxt("milight-hub", "tcp", "variant", "esp8266");
  #endif
}

void postConnectSetup() {
  if (initialized) return;
  initialized = true;
  applySettings();

  delete wifiManager;
  wifiManager = NULL;
  setupMdns();

  SSDP.setSchemaURL("description.xml");
  SSDP.setHTTPPort(80);
  SSDP.setName("ESP8266 MiLight Gateway");
  SSDP.setSerialNumber(getESPId());
  SSDP.setURL("/");
  SSDP.setDeviceType("upnp:rootdevice");
  SSDP.begin();

  httpServer = new MiLightHttpServer(settings, milightClient, stateStore, packetSender, radios, transitions);
  g_lastAppliedHwSig = computeHwSettingsSig(settings);
  httpServer->onSettingsSaved([]() {
    String nextSig = computeHwSettingsSig(settings);
    if (nextSig != g_lastAppliedHwSig) {
      g_lastAppliedHwSig = nextSig;
      g_pendingApplySettings = true;
    }
  });
  httpServer->onGroupDeleted(onGroupDeleted);
  httpServer->onAbout(aboutHandler);
  httpServer->on("/description.xml", HTTP_GET, []() {
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wdeprecated-declarations"
    SSDP.schema(httpServer->client());
#pragma GCC diagnostic pop
  });
  httpServer->begin();

  transitions.addListener(
      [](const BulbId& bulbId, GroupStateField field, uint16_t value) {
          StaticJsonDocument<100> buffer;
          const char* fieldName = GroupStateFieldHelpers::getFieldName(field);
          buffer[fieldName] = value;
          milightClient->prepare(bulbId.deviceType, bulbId.deviceId, bulbId.groupId);
          milightClient->update(buffer.as<JsonObject>());
      }
  );

  initMilightUdpServers();


  Serial.printf_P(PSTR("Setup complete (version %s)\n"), QUOTE(MILIGHT_HUB_VERSION));
}

void setup() {
  Serial.begin(9600);
#ifdef ESP32
  WiFi.mode(WIFI_STA); // init LwIP mbox before any Settings/HTTP/MQTT/WiFi calls
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);
  esp_task_wdt_init(15, true);
  esp_task_wdt_add(NULL);
#endif
  String ssid = "ESP" + String(getESPId());

  #ifdef ESP8266
    if (! ProjectFS.begin()) {
      Serial.println(F("Failed to mount file system"));
    }
  #else
    if (! ProjectFS.begin(true)) {
      Serial.println(F("Failed to mount file system"));
    }
  #endif

    pinMode(0, INPUT_PULLUP);
  delay(100);
  if (digitalRead(0) == LOW) {
    Serial.println(F("[SAFE-BOOT] BOOT button held! Deleting corrupt /config.json..."));
    ProjectFS.remove("/config.json");
    delay(1000);
  }
  Settings::load(settings);
  ESPMH_SETUP_WIFI(settings);
  // Radio 1 & Radio 2 (HSPI) init deferred to postConnectSetup() after Wi-Fi current spike settles!

  ledStatus = new LEDStatus(settings.ledPin);
  ledStatus->continuous(settings.ledModeWifiConfig);

  wifiManager = new WiFiManager();
  wifiManager->setBreakAfterConfig(true);
  wifiManager->setSaveConfigCallback(wifiExtraSettingsChange);
  wifiManager->setConfigPortalBlocking(false);
  wifiManager->setConnectTimeout(20);
  wifiManager->setConnectRetries(5);

  wifiStaticIP = new WiFiManagerParameter(
    "staticIP",
    "Static IP (Leave blank for dhcp)",
    settings.wifiStaticIP.c_str(),
    MAX_IP_ADDR_LEN
  );
  wifiManager->addParameter(wifiStaticIP);

  wifiStaticIPNetmask = new WiFiManagerParameter(
    "netmask",
    "Netmask (required if IP given)",
    settings.wifiStaticIPNetmask.c_str(),
    MAX_IP_ADDR_LEN
  );
  wifiManager->addParameter(wifiStaticIPNetmask);

  wifiStaticIPGateway = new WiFiManagerParameter(
    "gateway",
    "Default Gateway (optional, only used if static IP)",
    settings.wifiStaticIPGateway.c_str(),
    MAX_IP_ADDR_LEN
  );
  wifiManager->addParameter(wifiStaticIPGateway);

  wifiMode = new WiFiManagerParameter(
    "wifiMode",
    "WiFi Mode (b/g/n)",
    settings.wifiMode == WifiMode::B ? "b" : settings.wifiMode == WifiMode::G ? "g" : "n",
    1
  );
  wifiManager->addParameter(wifiMode);

  if (settings.wifiStaticIP.length() > 0) {
    Serial.printf_P(PSTR("We have a static IP: %s\n"), settings.wifiStaticIP.c_str());
    IPAddress _ip, _subnet, _gw;
    _ip.fromString(settings.wifiStaticIP);
    _subnet.fromString(settings.wifiStaticIPNetmask);
    _gw.fromString(settings.wifiStaticIPGateway);
    wifiManager->setSTAStaticIPConfig(_ip,_gw,_subnet);
  }

  wifiManager->setConfigPortalTimeout(180);
  wifiManager->setConfigPortalTimeoutCallback([]() {
      ledStatus->continuous(settings.ledModeWifiFailed);
      Serial.println(F("Wifi config portal timed out.  Restarting..."));
      delay(10000);
      ESP.restart();
  });

  if (wifiManager->autoConnect(ssid.c_str(), "milightHub")) {
    ledStatus->continuous(settings.ledModeOperating);
    Serial.println(F("Wifi connected succesfully\n"));
    WiFi.mode(WIFI_STA);
    postConnectSetup();
  }
}

void loop() {
#ifdef ESP32
  esp_task_wdt_reset();
  if (ESP.getFreeHeap() < 24000) {
    Serial.println(F("[SELF-HEAL] Critical low heap (<24KB) — restarting cleanly..."));
    ESP.restart();
  }
  static unsigned long wifiLostSince = 0;
  static unsigned long lastWifiRetry = 0;
  if (WiFi.getMode() == WIFI_STA) {
    if (WiFi.isConnected()) {
      wifiLostSince = 0;
    } else if (initialized) {
      unsigned long nowMs = millis();
      if (wifiLostSince == 0) wifiLostSince = nowMs;
      if (nowMs - lastWifiRetry >= 15000UL) {
        lastWifiRetry = nowMs;
        Serial.println(F("[SELF-HEAL] WiFi link dropped — triggering WiFi.reconnect()"));
        WiFi.reconnect();
      }
      if (nowMs - wifiLostSince >= 90000UL) {
        Serial.println(F("[SELF-HEAL] WiFi offline >90s — rebooting hub cleanly..."));
        ESP.restart();
      }
    }
  }
#endif
  ledStatus->handle();

  if (shouldRestart()) {
    Serial.println(F("Auto-restart triggered. Restarting..."));
    ESP.restart();
  }

  if (wifiManager) {
    wifiManager->process();
  }

  if (WiFi.getMode() == WIFI_STA && WiFi.isConnected()) {
    postConnectSetup();

    for (auto & udpServer : udpServers) {
      udpServer->handleClient();
    }
    #ifdef ESP8266
      MDNS.update();
      #endif
      httpServer->handleClient();

  if (g_pendingApplySettings) {
    g_pendingApplySettings = false;
    applySettings();
    setupMdns();
  }
    if (mqttClient) {
      mqttClient->handleClient();
      if (mqttClient->isConnected() && bulbStateUpdater) {
        bulbStateUpdater->loop();
      }
    }

    RemoteRegistry::instance().tick();

    if (discoveryServer) {
      discoveryServer->handleClient();
    }

#ifdef ESP32
    if (g_core0RadioTaskHandle != nullptr) {
      drainCore0RadioEvents();
    } else {
      pollRadioListenOnce();
      packetSender->loop();
    }
#else
    pollRadioListenOnce();
    packetSender->loop();
#endif
    stateStore->limitedFlush();
    transitions.loop();
  }
}

#endif
