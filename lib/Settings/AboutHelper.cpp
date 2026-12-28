#include <AboutHelper.h>
#include <ArduinoJson.h>
#include <Settings.h>

#ifdef ESP8266
#include <ESP8266WiFi.h>
#include <cont.h>
#elif ESP32

#include <WiFi.h>
#include <SPIFFS.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#endif

#include <ProjectFS.h>

#ifdef ESP8266
extern "C" {
  extern cont_t* g_pcont;
}
#endif

static uint32_t s_cachedFlashUsed = 0;
static uint32_t s_cachedFlashTotal = 0;
static bool s_flashCacheReady = false;

void AboutHelper::refreshFlashUsageCache() {
#ifdef ESP8266
  FSInfo fsInfo;
  ProjectFS.info(fsInfo);
  s_cachedFlashUsed = fsInfo.usedBytes;
  s_cachedFlashTotal = fsInfo.totalBytes;
  s_flashCacheReady = true;
#elif ESP32
  s_cachedFlashUsed = (uint32_t)ProjectFS.usedBytes();
  s_cachedFlashTotal = (uint32_t)ProjectFS.totalBytes();
  s_flashCacheReady = true;
#endif
}

uint32_t AboutHelper::getCachedFlashUsed() {
  if (!s_flashCacheReady || s_cachedFlashTotal == 0) refreshFlashUsageCache();
  return s_cachedFlashUsed;
}

uint32_t AboutHelper::getCachedFlashTotal() {
  if (!s_flashCacheReady || s_cachedFlashTotal == 0) refreshFlashUsageCache();
  return s_cachedFlashTotal;
}

uint8_t AboutHelper::getCachedFlashPctFree() {
  const uint32_t tot = getCachedFlashTotal();
  const uint32_t used = s_cachedFlashUsed;
  if (tot == 0 || used >= tot) return 0;
  return (uint8_t)(((tot - used) * 100ULL) / tot);
}

String AboutHelper::generateAboutString(bool abbreviated) {
  DynamicJsonDocument buffer(4096);

  generateAboutObject(buffer, abbreviated);

  String body;
  serializeJson(buffer, body);

  return body;
}

void AboutHelper::generateAboutObject(JsonDocument &obj, bool abbreviated) {
  obj[FPSTR("firmware")] = QUOTE(FIRMWARE_NAME);
  obj[FPSTR("version")] = QUOTE(MILIGHT_HUB_VERSION);
  obj[FPSTR("ip_address")] = WiFi.localIP().toString();
#ifdef ESP8266
  obj[FPSTR("reset_reason")] = ESP.getResetReason();
#elif ESP32
  obj[FPSTR("reset_reason")] = String(esp_reset_reason());
#endif

  if (!abbreviated) {
    obj[FPSTR("variant")] = QUOTE(FIRMWARE_VARIANT);
    obj[FPSTR("free_heap")] = ESP.getFreeHeap();
#ifdef ESP8266
    obj[FPSTR("arduino_version")] = ESP.getCoreVersion();
    obj[FPSTR("free_stack")] = cont_get_free_stack(g_pcont);
#elif ESP32
    String sdkVer = String(ESP.getSdkVersion());
    sdkVer.replace("-dirty", "");
    obj[FPSTR("arduino_version")] = sdkVer;
    obj[FPSTR("free_stack")] = uxTaskGetStackHighWaterMark(nullptr);
#endif

    const uint32_t fUsed = getCachedFlashUsed();
    const uint32_t fTotal = getCachedFlashTotal();
    obj[FPSTR("flash_used")] = fUsed;
    obj[FPSTR("flash_total")] = fTotal;
    obj[FPSTR("flash_pct_free")] = getCachedFlashPctFree();
  }
}