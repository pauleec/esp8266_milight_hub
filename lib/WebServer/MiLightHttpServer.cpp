#include "MiBoxerCatalogAsset.h"
#ifdef ESP32
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <esp_task_wdt.h>
#include <lwip/sockets.h>
#include <errno.h>
#include <esp_system.h>
static constexpr uint32_t WDT_BC_MAGIC = 0x57445436UL;
__NOINIT_ATTR static uint32_t s_wdtBcMagic;
__NOINIT_ATTR static char s_wdtBcBuf[24];
char g_lastWdtBreadcrumb[24] = "none";
volatile const char* g_wdtPhase = "loop_idle";
volatile uint32_t g_wdtPhaseMs = 0;
volatile bool g_wdtStallPrinted = false;
void initWdtBreadcrumbOnBoot() {
  const esp_reset_reason_t reason = esp_reset_reason();
  const bool isWdtOrPanic = (reason == ESP_RST_TASK_WDT || reason == ESP_RST_WDT || reason == ESP_RST_INT_WDT || reason == ESP_RST_PANIC);
  if (isWdtOrPanic && s_wdtBcMagic == WDT_BC_MAGIC) {
    size_t i = 0;
    for (; i < sizeof(g_lastWdtBreadcrumb) - 1; ++i) {
      const uint8_t ch = (uint8_t)s_wdtBcBuf[i];
      if (ch == 0) break;
      g_lastWdtBreadcrumb[i] = (ch >= 0x20 && ch <= 0x7E) ? (char)ch : '?';
    }
    g_lastWdtBreadcrumb[i] = '\0';
    if (i == 0) strcpy(g_lastWdtBreadcrumb, "unknown");
  } else {
    strcpy(g_lastWdtBreadcrumb, "none");
  }
  s_wdtBcMagic = WDT_BC_MAGIC;
  strncpy(s_wdtBcBuf, "boot", sizeof(s_wdtBcBuf) - 1);
  s_wdtBcBuf[sizeof(s_wdtBcBuf) - 1] = '\0';
}
void setWdtPhase(const char* p) {
  g_wdtPhaseMs = millis();
  g_wdtStallPrinted = false;
  __sync_synchronize();
  g_wdtPhase = p ? p : "none";
  if (p != nullptr) {
    strncpy(s_wdtBcBuf, p, sizeof(s_wdtBcBuf) - 1);
    s_wdtBcBuf[sizeof(s_wdtBcBuf) - 1] = '\0';
  }
}
static inline void setHttpWdtPhase(const char* p) {
  setWdtPhase(p);
}
#endif
#include "RemoteStudioAsset.h"
#include <FS.h>
#include <WiFiUdp.h>
#include <IntParsing.h>
#include <Settings.h>
#include <MiLightHttpServer.h>
#include <RemoteRegistry.h>
#include <MiLightRadioConfig.h>
#include <string.h>
#include <TokenIterator.h>
#include <AboutHelper.h>
#include <GroupAlias.h>
#include <ProjectFS.h>
#include <StreamUtils.h>

#include <index.html.gz.h>
#include <bundle.css.gz.h>
#include <bundle.js.gz.h>
#include <BackupManager.h>

#ifdef ESP32
  #include <SPIFFS.h>
  #include <Update.h>
#endif

using namespace std::placeholders;

void MiLightHttpServer::begin() {
#ifdef ESP32
  {
    const char* collectKeys[] = { "If-None-Match" };
    server.collectHeaders(collectKeys, 1);
    server.enableDelay(false);
  }
#endif
  static char indexEtag[48];
  static char catEtag[32];
  static char rsEtag[32];
  snprintf(indexEtag, sizeof(indexEtag), "\"idx-%u-%s\"", (unsigned)index_html_gz_len, QUOTE(MILIGHT_HUB_VERSION));
  snprintf(catEtag, sizeof(catEtag), "\"cat-%u\"", (unsigned)miboxer_catalog_js_gz_len);
  snprintf(rsEtag, sizeof(rsEtag), "\"rs-%u\"", (unsigned)remote_studio_js_gz_len);

  server
    .buildHandler("/")
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) {
      this->handleServe_P(index_html_gz, index_html_gz_len, "text/html", "no-cache", indexEtag);
    });

  server
    .buildHandler("/remotes-ui")
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) { server.sendHeader("Location", "/#/remotes", true); server.send(302, "text/plain", ""); });

  server
    .buildHandler("/miboxer_catalog.js")
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) {
      this->handleServe_P(miboxer_catalog_js_gz, miboxer_catalog_js_gz_len, "application/javascript", "public, max-age=86400", catEtag);
    });

  server
    .buildHandler("/remote-studio.js")
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) {
      this->handleServe_P(remote_studio_js_gz, remote_studio_js_gz_len, "application/javascript", "public, max-age=86400", rsEtag);
    });

  server
    .buildHandler("/remote_studio.js")
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) {
      this->handleServe_P(remote_studio_js_gz, remote_studio_js_gz_len, "application/javascript", "public, max-age=86400", rsEtag);
    });

  server
    .buildHandler("/api/remotes/download")
    .onSimple(HTTP_POST, [this](const UrlTokenBindings*) {
      String fn = server.arg("filename");
      if (fn.length() == 0) fn = "stencil_1to1.svg";
      String cleanFn = "";
      for (size_t i = 0; i < fn.length() && cleanFn.length() < 64; i++) {
        char c = fn.charAt(i);
        if (isalnum(c) || c == '.' || c == '_' || c == '-') cleanFn += c;
        else cleanFn += '_';
      }
      String content = server.arg("content");
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Content-Disposition", String("attachment; filename=\"") + cleanFn + "\"");
      server.sendHeader("Cache-Control", "no-store");
      server.send(200, "application/octet-stream", content);
    });

  server
    .buildHandler("/api/remotes/lock")
    .onSimple(HTTP_POST, [this](const UrlTokenBindings*) {
      StaticJsonDocument<256> doc;
      deserializeJson(doc, server.arg("plain"));
      uint16_t devId = doc["device_id"] | 0;
      bool lockNow = doc["locked"] | true;
      if (devId != 0) {
        RemoteRegistry::instance().setRemoteLockState(devId, lockNow);
      }
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.send(200, "application/json", "{\"ok\":true}");
    });

  server
    .buildHandler("/api/remotes")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleListRemotes, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleUpsertRemote, this, _1));

  server
    .buildHandler("/api/remotes/delete")
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleDeleteRemote, this, _1));

  server
    .buildHandler("/api/remotes/replace")
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleReplaceRemote, this, _1))
    .onSimple(HTTP_OPTIONS, [this](const UrlTokenBindings*) {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(204, "text/plain", "");
    });

  server
    .buildHandler("/api/remotes/last_seen")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleLastSeenRemote, this, _1));

  server
    .buildHandler("/api/remotes/events")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleRemoteEvents, this, _1))
    .onSimple(HTTP_OPTIONS, [this](const UrlTokenBindings*) { sendHttpOptions(); });

  server.on("/api/remotes/events/test_inject", HTTP_OPTIONS, [this]() { sendHttpOptions(); });
  server.on("/api/remotes/events/test_inject", HTTP_POST, [this]() { handleRemoteEventsInject(); });

  server
    .buildHandler("/api/remotes/virtual_send")
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleVirtualRemoteSend, this, _1));

  server
    .buildHandler("/api/remotes/studio_meta")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleStudioMetaGet, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleStudioMetaPost, this, _1))
    .onSimple(HTTP_OPTIONS, [this](const UrlTokenBindings*) {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(204, "text/plain", "");
    });

  server
    .buildHandler("/api/remotes/custom_models")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleCustomModelsGet, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleCustomModelsPost, this, _1))
    .onSimple(HTTP_OPTIONS, [this](const UrlTokenBindings*) {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(204, "text/plain", "");
    });

  server
    .buildHandler("/api/remotes/custom_models/delete")
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleCustomModelsDelete, this, _1))
    .onSimple(HTTP_OPTIONS, [this](const UrlTokenBindings*) {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(204, "text/plain", "");
    });

  static char cssEtag[64];
  static char jsEtag[64];
  snprintf(cssEtag, sizeof(cssEtag), "\"%s\"", bundle_css_filename);
  snprintf(jsEtag, sizeof(jsEtag), "\"%s\"", bundle_js_filename);
  server
    .buildHandler(bundle_css_filename)
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) {
      this->handleServe_P(bundle_css_gz, bundle_css_gz_len, "text/css", "public, max-age=31536000, immutable", cssEtag);
    });

  server
    .buildHandler(bundle_js_filename)
    .onSimple(HTTP_GET, [this](const UrlTokenBindings*) {
      this->handleServe_P(bundle_js_gz, bundle_js_gz_len, "application/javascript", "public, max-age=31536000, immutable", jsEtag);
    });

  server
    .buildHandler("/settings")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::serveSettings, this))
    .on(HTTP_PUT, std::bind(&MiLightHttpServer::handleUpdateSettings, this, _1))
    .on(
      HTTP_POST,
      std::bind(&MiLightHttpServer::handleUpdateSettingsPost, this, _1),
      std::bind(&MiLightHttpServer::handleUpdateFile, this, SETTINGS_FILE)
    );

  server
    .buildHandler("/backup")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleCreateBackup, this, _1))
    .on(
        HTTP_POST,
        std::bind(&MiLightHttpServer::handleRestoreBackup, this, _1),
        std::bind(&MiLightHttpServer::handleUpdateFile, this, BACKUP_FILE));

  server.on("/api/backup/export", HTTP_OPTIONS, [this]() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(204, "text/plain", "");
  });
  server.on("/api/backup/export", HTTP_GET, std::bind(&MiLightHttpServer::handleBackupExportJson, this));

  server.on("/api/backup/restore", HTTP_OPTIONS, [this]() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(204, "text/plain", "");
  });
  server.on("/api/backup/restore", HTTP_POST, std::bind(&MiLightHttpServer::handleBackupRestoreJson, this));

  server
    .buildHandler("/remote_configs")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleGetRadioConfigs, this, _1));

  server
    .buildHandler("/gateway_traffic")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleListenGateway, this, _1));
  server
    .buildHandler("/gateway_traffic/:type")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleListenGateway, this, _1));

  server
    .buildHandler("/gateways/:device_id/:type/:group_id")
    .on(HTTP_PUT, std::bind(&MiLightHttpServer::handleUpdateGroup, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleUpdateGroup, this, _1))
    .on(HTTP_DELETE, std::bind(&MiLightHttpServer::handleDeleteGroup, this, _1))
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleGetGroup, this, _1));

  server
    .buildHandler("/gateways/:device_alias")
    .on(HTTP_PUT, std::bind(&MiLightHttpServer::handleUpdateGroupAlias, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleUpdateGroupAlias, this, _1))
    .on(HTTP_DELETE, std::bind(&MiLightHttpServer::handleDeleteGroupAlias, this, _1))
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleGetGroupAlias, this, _1));

  server
    .buildHandler("/gateways")
    .onSimple(HTTP_GET, std::bind(&MiLightHttpServer::handleListGroups, this))
    .on(HTTP_PUT, std::bind(&MiLightHttpServer::handleBatchUpdateGroups, this, _1));

  server
    .buildHandler("/transitions/:id")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleGetTransition, this, _1))
    .on(HTTP_DELETE, std::bind(&MiLightHttpServer::handleDeleteTransition, this, _1));

  server
    .buildHandler("/transitions")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleListTransitions, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleCreateTransition, this, _1));

  server
    .buildHandler("/raw_commands/:type")
    .on(HTTP_ANY, std::bind(&MiLightHttpServer::handleSendRaw, this, _1));

  server.on("/about", HTTP_GET, [this]() {
    const uint32_t t0Us = micros();
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Expose-Headers", "X-About-Us");
    server.sendHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    DynamicJsonDocument doc(8192);
    AboutHelper::generateAboutObject(doc);
    if (this->aboutHandler) {
      this->aboutHandler(doc);
    }
    JsonObject queueStats = doc.createNestedObject("queue_stats");
    queueStats[F("length")] = packetSender->queueLength();
    queueStats[F("dropped_packets")] = packetSender->droppedPackets();
    String out;
    out.reserve(2048);
    serializeJson(doc, out);
    server.sendHeader("X-About-Us", String((unsigned long)(micros() - t0Us)));
    server.send(200, APPLICATION_JSON, out);
  });

  server.on("/api/radio/loopback_test", HTTP_OPTIONS, [this]() {
    sendHttpOptions();
  });
  server.on("/api/radio/loopback_test", HTTP_POST, [this]() {
    if (this->radioLoopbackHandler) {
      String out = this->radioLoopbackHandler();
      sendHttpJson(200, out.c_str());
    } else {
      sendHttpJson(501, "{\"ok\":false,\"error\":\"not_supported\"}");
    }
  });
  server.on("/api/radio/self_test", HTTP_OPTIONS, [this]() {
    sendHttpOptions();
  });
  server.on("/api/radio/self_test", HTTP_POST, [this]() {
    if (this->radioLoopbackHandler) {
      String out = this->radioLoopbackHandler();
      sendHttpJson(200, out.c_str());
    } else {
      sendHttpJson(501, "{\"ok\":false,\"error\":\"not_supported\"}");
    }
  });
  server.on("/api/radio/reset_stats", HTTP_OPTIONS, [this]() {
    sendHttpOptions();
  });
  server.on("/api/radio/reset_stats", HTTP_POST, [this]() {
    if (this->radioResetStatsHandler) {
      String out = this->radioResetStatsHandler();
      sendHttpJson(200, out.c_str());
    } else {
      sendHttpJson(501, "{\"ok\":false,\"error\":\"not_supported\"}");
    }
  });
  server.on("/api/system/compact_fs", HTTP_OPTIONS, [this]() {
    sendHttpOptions();
  });
  server.on("/api/system/compact_fs", HTTP_POST, [this]() {
    if (this->systemCompactFsHandler) {
      String out = this->systemCompactFsHandler();
      sendHttpJson(200, out.c_str());
    } else {
      sendHttpJson(501, "{\"ok\":false,\"error\":\"not_supported\"}");
    }
  });
  server.on("/api/system/test_button_hold", HTTP_OPTIONS, [this]() {
    sendHttpOptions();
  });
  server.on("/api/system/test_button_hold", HTTP_POST, [this]() {
    if (this->testButtonHoldHandler) {
      StaticJsonDocument<192> doc;
      String body = server.arg("plain");
      if (body.length() > 0) {
        deserializeJson(doc, body);
      }
      String out = this->testButtonHoldHandler(doc.as<JsonObject>());
      int code = (out.indexOf("\"ok\":false") >= 0) ? 400 : 200;
      sendHttpJson(code, out.c_str());
    } else {
      sendHttpJson(501, "{\"ok\":false,\"error\":\"not_supported\"}");
    }
  });
  server.on("/api/mqtt/discovery/rebroadcast", HTTP_OPTIONS, [this]() {
    sendHttpOptions();
  });
  server.on("/api/mqtt/discovery/rebroadcast", HTTP_POST, [this]() {
    if (this->mqttDiscoveryRebroadcastHandler) {
      String out;
      int code = this->mqttDiscoveryRebroadcastHandler(out);
      sendHttpJson(code, out.c_str());
    } else {
      sendHttpJson(501, "{\"success\":false,\"error\":\"not_supported\"}");
    }
  });

  server
    .buildHandler("/api/system/day-zero-reset")
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleDayZeroReset, this, _1))
    .onSimple(HTTP_OPTIONS, [this](const UrlTokenBindings*) {
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.sendHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
      server.send(204, "text/plain", "");
    });

  server
    .buildHandler("/system")
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleSystemPost, this, _1));

  server
    .buildHandler("/aliases")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::handleListAliases, this, _1))
    .on(HTTP_POST, std::bind(&MiLightHttpServer::handleCreateAlias, this, _1));

  server
    .buildHandler("/aliases.bin")
    .on(HTTP_GET, std::bind(&MiLightHttpServer::serveFile, this, ALIASES_FILE, APPLICATION_OCTET_STREAM))
    .on(HTTP_DELETE, std::bind(&MiLightHttpServer::handleDeleteAliases, this, _1))
    .on(
        HTTP_POST,
        std::bind(&MiLightHttpServer::handleUpdateAliases, this, _1),
        std::bind(&MiLightHttpServer::handleUpdateFile, this, ALIASES_FILE)
    );

  server
    .buildHandler("/aliases/:id")
    .on(HTTP_PUT, std::bind(&MiLightHttpServer::handleUpdateAlias, this, _1))
    .on(HTTP_DELETE, std::bind(&MiLightHttpServer::handleDeleteAlias, this, _1));

  server
    .buildHandler("/firmware")
    .on(
      HTTP_POST,
      [this](RequestContext&) { this->handleFirmwarePost(); },
      [this](RequestContext&) { this->handleFirmwareUpload(); }
    );

  server.clearBuilders();

  // set up web socket server
  wsServer.onEvent(
    [this](uint8_t num, WStype_t type, uint8_t * payload, size_t length) {
      handleWsEvent(num, type, payload, length);
    }
  );
  wsServer.begin();
  wsServer.enableHeartbeat(15000, 3000, 2);

#ifdef ESP32
  server.enableDelay(false);
#endif
  server.begin();
}

void MiLightHttpServer::onAbout(AboutHandler handler) {
  this->aboutHandler = handler;
}

void MiLightHttpServer::onRadioLoopbackTest(RadioActionHandler handler) {
  this->radioLoopbackHandler = handler;
}

void MiLightHttpServer::onRadioResetStats(RadioActionHandler handler) {
  this->radioResetStatsHandler = handler;
}

void MiLightHttpServer::onSystemCompactFs(RadioActionHandler handler) {
  this->systemCompactFsHandler = handler;
}

void MiLightHttpServer::onTestButtonHold(ButtonTestHandler handler) {
  this->testButtonHoldHandler = handler;
}

void MiLightHttpServer::onMqttDiscoveryRebroadcast(JsonStatusHandler handler) {
  this->mqttDiscoveryRebroadcastHandler = handler;
}

static int hexNibble(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

String MiLightHttpServer::urlDecodePathSegment(const String& raw) {
  String out;
  out.reserve(raw.length());
  const size_t n = raw.length();
  for (size_t i = 0; i < n; ++i) {
    char c = raw[i];
    if (c == '%' && (i + 2) < n) {
      int hi = hexNibble(raw[i + 1]);
      int lo = hexNibble(raw[i + 2]);
      if (hi >= 0 && lo >= 0) {
        out += static_cast<char>((hi << 4) | lo);
        i += 2;
        continue;
      }
    }
    out += c;
  }
  return out;
}

std::map<String, GroupAlias>::iterator MiLightHttpServer::findGroupAlias(const String& rawParam) {
  const String decoded = urlDecodePathSegment(rawParam);
  auto it = settings.groupIdAliases.find(decoded);
  if (it != settings.groupIdAliases.end()) {
    return it;
  }
  if (decoded != rawParam) {
    return settings.groupIdAliases.find(rawParam);
  }
  return it;
}

void MiLightHttpServer::handleClient() {
#ifdef ESP32
  setHttpWdtPhase("http_srv");
#endif
  server.handleClient();
#ifdef ESP32
  esp_task_wdt_reset();
  setHttpWdtPhase("ws_loop");
#endif
  wsServer.loop();
#ifdef ESP32
  esp_task_wdt_reset();
  setHttpWdtPhase("loop_idle");
#endif
}

WiFiClient MiLightHttpServer::client() {
  return server.client();
}

void MiLightHttpServer::on(const char *path, HTTPMethod method, THandlerFunction handler) {
  server.on(path, method, handler);
}

void MiLightHttpServer::handleSystemPost(RequestContext& request) {
  JsonObject requestBody = request.getJsonBody().as<JsonObject>();

  bool handled = false;

  if (requestBody.containsKey(GroupStateFieldNames::COMMAND)) {
    if (requestBody[GroupStateFieldNames::COMMAND] == "restart") {
      Serial.println(F("Restarting..."));
      if (this->stateStore) this->stateStore->flushAll();
      server.send_P(200, TEXT_PLAIN, PSTR("{\"success\": true}"));

      delay(100);

      ESP.restart();

      handled = true;
    } else if (requestBody[GroupStateFieldNames::COMMAND] == "clear_wifi_config") {
      Serial.println(F("Resetting Wifi and then Restarting..."));
      if (this->stateStore) this->stateStore->flushAll();
      server.send_P(200, TEXT_PLAIN, PSTR("{\"success\": true}"));

      delay(100);
#ifdef ESP8266
      ESP.eraseConfig();
#elif ESP32
      Serial.println(F("Wifi reset..."));
      WiFi.disconnect(true, true);
      delay(1000);
#endif
      delay(100);
      ESP.restart();

      handled = true;
    }
  }

  if (handled) {
    request.response.json["success"] = true;
  } else {
    request.response.json["success"] = false;
    request.response.json["error"] = "Unhandled command";
    request.response.setCode(400);
  }
}

void MiLightHttpServer::serveSettings() {
  // Save defaults only when settings file does not yet exist (avoid SPIFFS flash-cache stall on every GET)
  if (!ProjectFS.exists(SETTINGS_FILE)) {
    settings.save();
  }
  serveFile(SETTINGS_FILE, APPLICATION_JSON);
}

void MiLightHttpServer::onSettingsSaved(SettingsSavedHandler handler) {
  this->settingsSavedHandler = handler;
}

void MiLightHttpServer::onGroupDeleted(GroupDeletedHandler handler) {
  this->groupDeletedHandler = handler;
}

void MiLightHttpServer::handleAbout(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  AboutHelper::generateAboutObject(request.response.json);

  if (this->aboutHandler) {
    this->aboutHandler(request.response.json);
  }

  JsonObject queueStats = request.response.json.createNestedObject("queue_stats");
  queueStats[F("length")] = packetSender->queueLength();
  queueStats[F("dropped_packets")] = packetSender->droppedPackets();
}

void MiLightHttpServer::handleGetRadioConfigs(RequestContext& request) {
  JsonArray arr = request.response.json.to<JsonArray>();

  for (size_t i = 0; i < MiLightRemoteConfig::NUM_REMOTES; i++) {
    const MiLightRemoteConfig* config = MiLightRemoteConfig::ALL_REMOTES[i];
    arr.add(config->name);
  }
}

bool MiLightHttpServer::serveFile(const char* file, const char* contentType) {
  if (ProjectFS.exists(file)) {
    File f = ProjectFS.open(file, "r");
    server.streamFile(f, contentType);
    f.close();
    return true;
  }

  return false;
}

void MiLightHttpServer::handleUpdateFile(const char* filename) {
  HTTPUpload& upload = server.upload();

  if (upload.status == UPLOAD_FILE_START) {
      #ifdef ESP32
      vTaskDelay(1);
      #endif
    updateFile = ProjectFS.open(filename, "w");
  } else if(upload.status == UPLOAD_FILE_WRITE){
      #ifdef ESP32
      static uint16_t otaWdtChunkCount = 0;
      if ((++otaWdtChunkCount & 0x03) == 0) { vTaskDelay(1); }
      #endif
    if (updateFile.write(upload.buf, upload.currentSize) != upload.currentSize) {
      Serial.println(F("Error updating web file"));
    }
  } else if (upload.status == UPLOAD_FILE_END) {
    updateFile.close();
  }
}

void MiLightHttpServer::handleUpdateSettings(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  JsonObject parsedSettings = request.getJsonBody().as<JsonObject>();

  if (! parsedSettings.isNull()) {
    settings.patch(parsedSettings);
    saveSettings();

    request.response.json["success"] = true;
    Serial.println(F("Settings successfully updated"));
  }
}

void MiLightHttpServer::handleUpdateSettingsPost(RequestContext& request) {
  Settings::load(settings);

  if (this->settingsSavedHandler) {
    this->settingsSavedHandler();
  }

  request.response.json["success"] = true;
}

void MiLightHttpServer::handleFirmwarePost() {
  server.sendHeader("Access-Control-Allow-Origin", "*");

  if (Update.hasError()) {
    server.send_P(
      500,
      TEXT_PLAIN,
      PSTR("Failed updating firmware. Check serial logs for more information. You may need to re-flash the device.")
    );
  } else {
    server.send_P(
      200,
      TEXT_PLAIN,
      PSTR("Success. Device will now reboot.")
    );
  }

  if (this->stateStore) this->stateStore->flushAll();
  delay(1000);

  ESP.restart();
}

void MiLightHttpServer::handleFirmwareUpload() {
#ifdef ESP8266
  HTTPUpload& upload = server.upload();
  if(upload.status == UPLOAD_FILE_START){
    WiFiUDP::stopAll();
    uint32_t maxSketchSpace = (ESP.getFreeSketchSpace() - 0x1000) & 0xFFFFF000;
    if(!Update.begin(maxSketchSpace)){//start with max available size
      Update.printError(Serial);
    }
  } else if(upload.status == UPLOAD_FILE_WRITE){
    if(Update.write(upload.buf, upload.currentSize) != upload.currentSize){
      Update.printError(Serial);
    }
  } else if(upload.status == UPLOAD_FILE_END){
    if(Update.end(true)){ //true to set the size to the current progress
    } else {
      Update.printError(Serial);
    }
  }
  yield();
#elif ESP32
  extern volatile bool g_pauseCore0Radio;
  HTTPUpload &upload = server.upload();
  if (upload.status == UPLOAD_FILE_START) {
    esp_task_wdt_reset();
    setWdtPhase("ota_start");
    Serial.printf("Update: %s\n", upload.filename.c_str());
    g_pauseCore0Radio = true;
    wsServer.disconnect();
    delay(30);
    if (!Update.begin(UPDATE_SIZE_UNKNOWN, U_FLASH)) {
      Update.printError(Serial);
      g_pauseCore0Radio = false;
    }
  } else if (upload.status == UPLOAD_FILE_WRITE) {
    esp_task_wdt_reset();
    setWdtPhase("ota_write");
    if (upload.currentSize > 0) {
      if (Update.write(upload.buf, upload.currentSize) != upload.currentSize) {
        Update.printError(Serial);
      }
    }
    vTaskDelay(1); // Feed FreeRTOS IDLE watchdog during 1.82 MB flash sector erases
  } else if (upload.status == UPLOAD_FILE_END) {
    esp_task_wdt_reset();
    setWdtPhase("ota_end");
    if (Update.end(true)) {
      Serial.println("Update Success: Sending HTTP 200 before reboot...");
      // Let handleFirmwarePost() send 200 OK + Connection: close, then reboot cleanly!
    } else {
      Update.printError(Serial);
      g_pauseCore0Radio = false;
    }
  } else if (upload.status == UPLOAD_FILE_ABORTED) {
    esp_task_wdt_reset();
    setWdtPhase("ota_abort");
    Update.abort();
    g_pauseCore0Radio = false;
    Serial.println("Update was aborted");
  }
#endif
}


void MiLightHttpServer::handleListenGateway(RequestContext& request) {
  bool listenAll = !request.pathVariables.hasBinding("type");
  size_t configIx = 0;
  std::shared_ptr<MiLightRadio> radio = NULL;
  const MiLightRemoteConfig* remoteConfig = NULL;
  const MiLightRemoteConfig* tmpRemoteConfig = NULL;

  uint8_t packet[MILIGHT_MAX_PACKET_LENGTH];

  if (!listenAll) {
    String strType(request.pathVariables.get("type"));
    tmpRemoteConfig = MiLightRemoteConfig::fromType(strType);
    milightClient->prepare(tmpRemoteConfig, 0, 0);
  }

  if (tmpRemoteConfig == NULL && !listenAll) {
    request.response.setCode(400);
    request.response.json["error"] = "Unknown device type supplied";
    return;
  }

  if (tmpRemoteConfig != NULL) {
    radio = radios->switchRadio(tmpRemoteConfig);
  }

  while (remoteConfig == NULL) {
    if (!server.client().connected()) {
      return;
    }

    if (listenAll) {
      radio = radios->switchRadio(configIx++ % radios->getNumRadios());
    } else {
      radio->configure();
    }

    if (radios->available()) {
      size_t packetLen = radios->read(packet);
      remoteConfig = MiLightRemoteConfig::fromReceivedPacket(
        radio->config(),
        packet,
        packetLen
      );
    }

    yield();
  }

  char responseBody[200];
  char* responseBuffer = responseBody;

  responseBuffer += sprintf_P(
    responseBuffer,
    PSTR("\n%s packet received (%d bytes):\n"),
    remoteConfig->name.c_str(),
    remoteConfig->packetFormatter->getPacketLength()
  );
  remoteConfig->packetFormatter->format(packet, responseBuffer);

  request.response.json["packet_info"] = responseBody;
}

void MiLightHttpServer::sendGroupState(bool allowAsync, BulbId& bulbId, RichHttp::Response& response) {
  bool blockOnQueue = server.arg("blockOnQueue").equalsIgnoreCase("true");
  bool normalizedFormat = server.arg("fmt").equalsIgnoreCase("normalized");

  // Wait for packet queue to flush out.  State will not have been updated before that.
#ifdef ESP32
  if (blockOnQueue) {
    uint32_t waitStart = millis();
    while (packetSender->isSending() && (millis() - waitStart < 2000UL)) {
      esp_task_wdt_reset();
      vTaskDelay(1);
    }
  }
#else
  while (blockOnQueue && packetSender->isSending()) {
    packetSender->loop();
  }
#endif

  JsonObject obj = response.json.to<JsonObject>();
  GroupState* state = stateStore->get(bulbId);

  if (blockOnQueue || allowAsync) {
    if (state == nullptr) {
      obj[F("error")] = F("not found");
      response.setCode(404);
    } else {
      state->applyState(obj, bulbId, normalizedFormat ? NORMALIZED_GROUP_STATE_FIELDS : settings.groupStateFields);
      if (!obj.containsKey(GroupStateFieldNames::STATE)) {
        obj[GroupStateFieldNames::STATE] = F("OFF");
      }
    }
  } else {
    obj[F("success")] = true;
  }
}

void MiLightHttpServer::_handleGetGroup(bool allowAsync, BulbId bulbId, RequestContext& request) {
  sendGroupState(allowAsync, bulbId, request.response);
}

void MiLightHttpServer::handleGetGroupAlias(RequestContext& request) {
  auto it = findGroupAlias(request.pathVariables.get("device_alias"));

  if (it == settings.groupIdAliases.end()) {
    request.response.setCode(404);
    request.response.json[F("error")] = F("Device alias not found");
    return;
  }

  _handleGetGroup(true, it->second.bulbId, request);
}

void MiLightHttpServer::handleGetGroup(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  const String _deviceId = request.pathVariables.get(GroupStateFieldNames::DEVICE_ID);
  uint8_t _groupId = atoi(request.pathVariables.get(GroupStateFieldNames::GROUP_ID));
  const MiLightRemoteConfig* _remoteType = MiLightRemoteConfig::fromType(request.pathVariables.get("type"));

  if (_remoteType == NULL) {
    char buffer[40];
    sprintf_P(buffer, PSTR("Unknown device type\n"));
    request.response.setCode(400);
    request.response.json["error"] = buffer;
    return;
  }

  BulbId bulbId(parseInt<uint16_t>(_deviceId), _groupId, _remoteType->type);
  _handleGetGroup(true, bulbId, request);
}

void MiLightHttpServer::handleDeleteGroup(RequestContext& request) {
  const char* _deviceId = request.pathVariables.get("device_id");
  uint8_t _groupId = atoi(request.pathVariables.get(GroupStateFieldNames::GROUP_ID));
  const MiLightRemoteConfig* _remoteType = MiLightRemoteConfig::fromType(request.pathVariables.get("type"));

  if (_remoteType == NULL) {
    char buffer[40];
    sprintf_P(buffer, PSTR("Unknown device type\n"));
    request.response.setCode(400);
    request.response.json["error"] = buffer;
    return;
  }

  BulbId bulbId(parseInt<uint16_t>(_deviceId), _groupId, _remoteType->type);
  _handleDeleteGroup(bulbId, request);
}

void MiLightHttpServer::handleDeleteGroupAlias(RequestContext& request) {
  auto it = findGroupAlias(request.pathVariables.get("device_alias"));

  if (it == settings.groupIdAliases.end()) {
    request.response.setCode(404);
    request.response.json[F("error")] = F("Device alias not found");
    return;
  }

  _handleDeleteGroup(it->second.bulbId, request);
}

void MiLightHttpServer::_handleDeleteGroup(BulbId bulbId, RequestContext& request) {
  stateStore->clear(bulbId);

  if (groupDeletedHandler != NULL) {
    this->groupDeletedHandler(bulbId);
  }

  request.response.json["success"] = true;
}

void MiLightHttpServer::handleUpdateGroupAlias(RequestContext& request) {
  auto it = findGroupAlias(request.pathVariables.get("device_alias"));

  if (it == settings.groupIdAliases.end()) {
    request.response.setCode(404);
    request.response.json[F("error")] = F("Device alias not found");
    return;
  }

  BulbId& bulbId = it->second.bulbId;
  const MiLightRemoteConfig* config = MiLightRemoteConfig::fromType(bulbId.deviceType);

  if (config == NULL) {
    char buffer[40];
    sprintf_P(buffer, PSTR("Unknown device type: %s"), bulbId.deviceType);
    request.response.setCode(400);
    request.response.json["error"] = buffer;
    return;
  }

  milightClient->prepare(config, bulbId.deviceId, bulbId.groupId);
  handleRequest(request.getJsonBody().as<JsonObject>());
  sendGroupState(false, bulbId, request.response);
}

void MiLightHttpServer::handleUpdateGroup(RequestContext& request) {
  JsonObject reqObj = request.getJsonBody().as<JsonObject>();

  String _deviceIds = request.pathVariables.get(GroupStateFieldNames::DEVICE_ID);
  String _groupIds = request.pathVariables.get(GroupStateFieldNames::GROUP_ID);
  String _remoteTypes = request.pathVariables.get("type");
  char deviceIds[_deviceIds.length() + 1];
  char groupIds[_groupIds.length() + 1];
  char remoteTypes[_remoteTypes.length() + 1];
  strcpy(remoteTypes, _remoteTypes.c_str());
  strcpy(groupIds, _groupIds.c_str());
  strcpy(deviceIds, _deviceIds.c_str());

  TokenIterator deviceIdItr(deviceIds, _deviceIds.length());
  TokenIterator groupIdItr(groupIds, _groupIds.length());
  TokenIterator remoteTypesItr(remoteTypes, _remoteTypes.length());

  BulbId foundBulbId;
  size_t groupCount = 0;

  while (remoteTypesItr.hasNext()) {
    const char* _remoteType = remoteTypesItr.nextToken();
    const MiLightRemoteConfig* config = MiLightRemoteConfig::fromType(_remoteType);

    if (config == NULL) {
      char buffer[40];
      sprintf_P(buffer, PSTR("Unknown device type: %s"), _remoteType);
      request.response.setCode(400);
      request.response.json["error"] = buffer;
      return;
    }

    deviceIdItr.reset();
    while (deviceIdItr.hasNext()) {
      const uint16_t deviceId = parseInt<uint16_t>(deviceIdItr.nextToken());

      groupIdItr.reset();
      while (groupIdItr.hasNext()) {
        const uint8_t groupId = atoi(groupIdItr.nextToken());

        milightClient->prepare(config, deviceId, groupId);
        handleRequest(reqObj);
        foundBulbId = BulbId(deviceId, groupId, config->type);
        groupCount++;
      }
    }
  }

  if (groupCount == 1) {
    sendGroupState(false, foundBulbId, request.response);
  } else {
    request.response.json["success"] = true;
  }
}

void MiLightHttpServer::handleRequest(const JsonObject& request) {
  milightClient->setRepeatsOverride(
    settings.httpRepeatFactor * settings.packetRepeats
  );
  milightClient->update(request);
  milightClient->clearRepeatsOverride();
}

void MiLightHttpServer::handleSendRaw(RequestContext& request) {
  JsonObject requestBody = request.getJsonBody().as<JsonObject>();
  const MiLightRemoteConfig* config = MiLightRemoteConfig::fromType(request.pathVariables.get("type"));

  if (config == NULL) {
    char buffer[50];
    sprintf_P(buffer, PSTR("Unknown device type: %s"), request.pathVariables.get("type"));
    request.response.setCode(400);
    request.response.json["error"] = buffer;
    return;
  }

  uint8_t packet[MILIGHT_MAX_PACKET_LENGTH];
  const String& hexPacket = requestBody["packet"];
  hexStrToBytes<uint8_t>(hexPacket.c_str(), hexPacket.length(), packet, MILIGHT_MAX_PACKET_LENGTH);

  size_t numRepeats = settings.packetRepeats;
  if (requestBody.containsKey("num_repeats")) {
    numRepeats = requestBody["num_repeats"];
  }

  packetSender->enqueue(packet, config, numRepeats);

  // To make this response synchronous, wait for packet to be flushed
#ifdef ESP32
  {
    uint32_t waitStart = millis();
    while (packetSender->isSending() && (millis() - waitStart < 2000UL)) {
      esp_task_wdt_reset();
      vTaskDelay(1);
    }
  }
#else
  while (packetSender->isSending()) {
    packetSender->loop();
  }
#endif

  request.response.json["success"] = true;
}

void MiLightHttpServer::handleWsEvent(uint8_t num, WStype_t type, uint8_t *payload, size_t length) {
  switch (type) {
    case WStype_DISCONNECTED:
      if (numWsClients > 0) {
        numWsClients--;
      }
      break;

    case WStype_CONNECTED:
      numWsClients++;
      break;

    default:
      Serial.printf_P(PSTR("Unhandled websocket event: %d\n"), static_cast<uint8_t>(type));
      break;
  }
}

void MiLightHttpServer::handlePacketSent(uint8_t *packet, const MiLightRemoteConfig& config, const BulbId& bulbId, const JsonObject& result) {
  if (wsServer.connectedClients() > 0 || numWsClients > 0) {
    auto emitWsPacketFor = [&](const BulbId& targetBulb) {
      DynamicJsonDocument output(2048);
      output[F("t")] = F("packet");
      JsonObject uObj = output.createNestedObject(F("u"));
      for (JsonPair kv : result) {
        if (strcmp(kv.key().c_str(), "v2_dec") != 0) {
          uObj[kv.key()] = kv.value();
        }
      }

      JsonObject device = output.createNestedObject(F("d"));
      device[F("di")] = targetBulb.deviceId;
      device[F("gi")] = targetBulb.groupId;
      device[F("rt")] = MiLightRemoteTypeHelpers::remoteTypeToString(targetBulb.deviceType);

      JsonArray responsePacket = output.createNestedArray(F("p"));
      for (size_t i = 0; i < config.packetFormatter->getPacketLength(); ++i) {
        responsePacket.add(packet[i]);
      }

      const GroupState* bulbState = this->stateStore->get(targetBulb);
      if (bulbState != nullptr) {
        JsonObject state = output.createNestedObject(F("s"));
        bulbState->applyState(state, targetBulb, NORMALIZED_GROUP_STATE_FIELDS);
      }

      String serialized;
      serialized.reserve(384);
      serializeJson(output, serialized);
      wsServer.broadcastTXT(serialized);
    };

    // Always emit for the atomic / direct target bulb first
    emitWsPacketFor(bulbId);

    // Mirror onto every bridged Virtual Zone Group that contains this bulb!
    for (size_t i = 0; i < settings.zoneBridges.size(); i++) {
      const ZoneBridgeConfig& zb = settings.zoneBridges[i];
      if (zb.targetDeviceId == bulbId.deviceId &&
          zb.targetType == bulbId.deviceType &&
          zb.targetGroup == bulbId.groupId &&
          !(zb.sourceDeviceId == bulbId.deviceId && zb.sourceType == bulbId.deviceType && zb.sourceGroup == bulbId.groupId)) {
        emitWsPacketFor(BulbId(zb.sourceDeviceId, zb.sourceGroup, zb.sourceType));
      }
    }
  }
}

void MiLightHttpServer::broadcastWsText(const char* txt) {
  if (wsServer.connectedClients() > 0 || numWsClients > 0) {
    wsServer.broadcastTXT(txt);
  }
}

void MiLightHttpServer::sendHttpJson(int code, const char* body) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(code, "application/json", body);
}

void MiLightHttpServer::sendHttpOptions() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(204, "text/plain", "");
}

void MiLightHttpServer::streamHttpBegin(int code, const char* contentType) {
  server.setContentLength(CONTENT_LENGTH_UNKNOWN);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(code, contentType);
}

void MiLightHttpServer::streamHttpChunk(const char* s) {
  server.sendContent(s);
}

void MiLightHttpServer::streamHttpEnd() {
  server.sendContent("");
}

void MiLightHttpServer::handleServe_P(const char* data, size_t length, const char* contentType, const char* cacheControl, const char* etag) {
#ifdef ESP32
  
#endif
  const char* cc = (cacheControl && cacheControl[0]) ? cacheControl : "no-cache";
#ifdef ESP32
  if (etag && etag[0] && server.hasHeader("If-None-Match") && server.header("If-None-Match") == etag) {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Cache-Control", cc);
    server.sendHeader("ETag", etag);
    server.send(304, contentType, "");
    return;
  }
#endif
  server.setContentLength(length);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Content-Encoding", "gzip");
  server.sendHeader("Cache-Control", cc);
  if (etag && etag[0]) {
    server.sendHeader("ETag", etag);
  }
  server.send(200, contentType, "");

  WiFiClient client = server.client();

#ifdef ESP32
  client.setNoDelay(true);
  const int sockfd = client.fd();
  const size_t CHUNK_SIZE = 2872;
  size_t remaining = length;
  const unsigned long totalStartMs = millis();
  unsigned long lastProgressMs = totalStartMs;
  uint8_t chunksSinceYield = 0;
  int lastErr = 0;

  while (remaining > 0 && sockfd >= 0) {
    esp_task_wdt_reset();
    if (millis() - totalStartMs >= 30000UL) { lastErr = ETIMEDOUT; break; }
    size_t chunk = remaining > CHUNK_SIZE ? CHUNK_SIZE : remaining;
    int sent = ::send(sockfd, data, chunk, MSG_DONTWAIT);
    if (sent > 0) {
      data += sent;
      remaining -= static_cast<size_t>(sent);
      lastProgressMs = millis();
      lastErr = 0;
      if (++chunksSinceYield >= 6) {
        chunksSinceYield = 0;
        vTaskDelay(1);
      }
      continue;
    }
    if (sent < 0 && (errno == EAGAIN || errno == EWOULDBLOCK || errno == ENOMEM || errno == ENOBUFS || errno == EINTR)) {
      if (millis() - lastProgressMs >= 8000UL) { lastErr = errno; break; }
      fd_set wfds;
      FD_ZERO(&wfds);
      FD_SET(sockfd, &wfds);
      struct timeval tv;
      tv.tv_sec = 0;
      tv.tv_usec = 10000; // 10ms max wait only when send buffer is full
      int ready = ::select(sockfd + 1, nullptr, &wfds, nullptr, &tv);
      if (ready < 0 && errno != EINTR) { lastErr = errno; break; }
      if (ready == 0) vTaskDelay(1);
      continue;
    }
    lastErr = errno;
    break;
  }

  if (remaining > 0) {
    Serial.printf("[HTTP-SERVE-ERR] len=%u rem=%u err=%d\n", (unsigned)length, (unsigned)remaining, lastErr);
    client.stop();
  } else if (sockfd >= 0) {
    // Brief graceful half-close + peer-ACK drain (<=80ms) so LwIP flushes final segment with FIN instead of RST
    ::shutdown(sockfd, SHUT_WR);
    unsigned long drainStart = millis();
    char drainBuf[64];
    while (millis() - drainStart < 80UL) {
      esp_task_wdt_reset();
      fd_set rfds;
      FD_ZERO(&rfds);
      FD_SET(sockfd, &rfds);
      struct timeval dtv;
      dtv.tv_sec = 0;
      dtv.tv_usec = 10000;
      int rdy = ::select(sockfd + 1, &rfds, nullptr, nullptr, &dtv);
      if (rdy > 0) {
        int n = ::recv(sockfd, drainBuf, sizeof(drainBuf), MSG_DONTWAIT);
        if (n <= 0) break;
      } else if (rdy < 0 && errno != EINTR) {
        break;
      }
      vTaskDelay(1);
    }
    client.stop();
  }
#else
  const size_t CHUNK_SIZE = 2048;
  size_t remaining = length;
  unsigned long lastProgressMs = millis();
  while (remaining > 0 && client.connected()) {
    size_t chunk = remaining > CHUNK_SIZE ? CHUNK_SIZE : remaining;
    size_t written = client.write_P(data, chunk);
    if (written > 0) {
      data += written;
      remaining -= written;
      lastProgressMs = millis();
    } else {
      if (millis() - lastProgressMs >= 5000UL) break;
      delay(2);
    }
    yield();
  }
  client.stop();
#endif
}

void MiLightHttpServer::handleGetTransition(RequestContext& request) {
  size_t id = atoi(request.pathVariables.get("id"));
  auto transition = transitions.getTransition(id);

  if (transition == nullptr) {
    request.response.setCode(404);
    request.response.json["error"] = "Not found";
  } else {
    JsonObject response = request.response.json.to<JsonObject>();
    transition->serialize(response);
  }
}

void MiLightHttpServer::handleDeleteTransition(RequestContext& request) {
  size_t id = atoi(request.pathVariables.get("id"));
  bool success = transitions.deleteTransition(id);

  if (success) {
    request.response.json["success"] = true;
  } else {
    request.response.setCode(404);
    request.response.json["error"] = "Not found";
  }
}

void MiLightHttpServer::handleListTransitions(RequestContext& request) {
  auto current = transitions.getTransitions();
  JsonArray transitions = request.response.json.to<JsonObject>().createNestedArray(F("transitions"));

  while (current != nullptr) {
    JsonObject json = transitions.createNestedObject();
    current->data->serialize(json);
    current = current->next;
  }
}

void MiLightHttpServer::handleCreateTransition(RequestContext& request) {
  JsonObject body = request.getJsonBody().as<JsonObject>();

  if (! body.containsKey(GroupStateFieldNames::DEVICE_ID)
    || ! body.containsKey(GroupStateFieldNames::GROUP_ID)
    || (!body.containsKey(F("remote_type")) && !body.containsKey(GroupStateFieldNames::DEVICE_TYPE))) {
    char buffer[200];
    sprintf_P(buffer, PSTR("Must specify required keys: device_id, group_id, device_type"));

    request.response.setCode(400);
    request.response.json[F("error")] = buffer;
    return;
  }

  const String _deviceId = body[GroupStateFieldNames::DEVICE_ID];
  uint8_t _groupId = body[GroupStateFieldNames::GROUP_ID];
  const MiLightRemoteConfig* _remoteType = nullptr;

  if (body.containsKey(GroupStateFieldNames::DEVICE_TYPE)) {
    _remoteType = MiLightRemoteConfig::fromType(body[GroupStateFieldNames::DEVICE_TYPE].as<const char*>());
  } else if (body.containsKey(F("remote_type"))) {
    _remoteType = MiLightRemoteConfig::fromType(body[F("remote_type")].as<const char*>());
  }

  if (_remoteType == nullptr) {
    char buffer[40];
    sprintf_P(buffer, PSTR("Unknown device type\n"));
    request.response.setCode(400);
    request.response.json[F("error")] = buffer;
    return;
  }

  milightClient->prepare(_remoteType, parseInt<uint16_t>(_deviceId), _groupId);

  if (milightClient->handleTransition(request.getJsonBody().as<JsonObject>(), request.response.json)) {
    request.response.json[F("success")] = true;
  } else {
    request.response.setCode(400);
  }
}

void MiLightHttpServer::handleListAliases(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  uint8_t page = request.server.hasArg("page") ? request.server.arg("page").toInt() : 1;

  // at least 1 per page
  uint8_t perPage = request.server.hasArg("page_size")
    ? request.server.arg("page_size").toInt()
    : (request.server.hasArg("num_per_page") ? request.server.arg("num_per_page").toInt() : DEFAULT_PAGE_SIZE);
  perPage = perPage > 0 ? perPage : 1;

  uint8_t numPages = settings.groupIdAliases.empty() ? 1 : ceil(settings.groupIdAliases.size() / (float) perPage);

  // Buffer JSON in RAM and send via server.send() instead of RichHttpServer's
  // unbuffered byte-by-byte serializeJson(response.json, WiFiClient).
  DynamicJsonDocument doc(4096);
  String out;
  out.reserve(1024);

  // check bounds
  if (page < 1 || page > numPages) {
    doc[F("error")] = F("Page out of bounds");
    doc[F("page")] = page;
    doc[F("num_pages")] = numPages;
    serializeJson(doc, out);
    server.send(404, APPLICATION_JSON, out);
    return;
  }

  JsonArray aliases = doc.to<JsonObject>().createNestedArray(F("aliases"));
  doc[F("page")] = page;
  doc[F("count")] = settings.groupIdAliases.size();
  doc[F("num_pages")] = numPages;

  // Skip iterator to start of page
  auto it = settings.groupIdAliases.begin();
  std::advance(it, (page - 1) * perPage);

  for (size_t i = 0; i < perPage && it != settings.groupIdAliases.end(); i++, it++) {
    JsonObject alias = aliases.createNestedObject();
    alias[F("alias")] = it->first;
    alias[F("id")] = it->second.id;

    const BulbId& bulbId = it->second.bulbId;
    alias[F("device_id")] = bulbId.deviceId;
    alias[F("group_id")] = bulbId.groupId;
    alias[F("device_type")] = MiLightRemoteTypeHelpers::remoteTypeToString(bulbId.deviceType);
  }

  serializeJson(doc, out);
  server.send(200, APPLICATION_JSON, out);
}

void MiLightHttpServer::handleCreateAlias(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  JsonObject body = request.getJsonBody().as<JsonObject>();

  if (! body.containsKey(F("alias"))
    || ! body.containsKey(GroupStateFieldNames::DEVICE_ID)
    || ! body.containsKey(GroupStateFieldNames::GROUP_ID)
    || ! body.containsKey(GroupStateFieldNames::DEVICE_TYPE)) {
    char buffer[200];
    sprintf_P(buffer, PSTR("Must specify required keys: alias, device_id, group_id, device_type"));

    request.response.setCode(400);
    request.response.json[F("error")] = buffer;
    return;
  }

  const String alias = body[F("alias")];
  const uint16_t deviceId = body[GroupStateFieldNames::DEVICE_ID];
  const uint8_t groupId = body[GroupStateFieldNames::GROUP_ID];
  const MiLightRemoteType deviceType = MiLightRemoteTypeHelpers::remoteTypeFromString(body[GroupStateFieldNames::DEVICE_TYPE].as<const char*>());

  if (settings.groupIdAliases.find(alias) != settings.groupIdAliases.end()) {
    char buffer[200];
    sprintf_P(buffer, PSTR("Alias already exists: %s"), alias.c_str());

    request.response.setCode(400);
    request.response.json[F("error")] = buffer;
    return;
  }

  settings.addAlias(alias.c_str(), BulbId(deviceId, groupId, deviceType));
  saveSettings();

  request.response.json[F("success")] = true;
  request.response.json[F("id")] = settings.groupIdAliases[alias].id;
}

void MiLightHttpServer::handleDeleteAlias(RequestContext& request) {
  const size_t id = atoi(request.pathVariables.get("id"));

  if (settings.deleteAlias(id)) {
    saveSettings();
    request.response.json[F("success")] = true;
  } else {
    request.response.setCode(404);
    request.response.json[F("error")] = F("Alias not found");
    return;
  }
}

void MiLightHttpServer::handleUpdateAlias(RequestContext& request) {
  const size_t id = atoi(request.pathVariables.get("id"));
  auto alias = settings.findAliasById(id);

  if (alias == settings.groupIdAliases.end()) {
    request.response.setCode(404);
    request.response.json[F("error")] = F("Alias not found");
    return;
  } else {
    JsonObject body = request.getJsonBody().as<JsonObject>();
    GroupAlias updatedAlias(alias->second);

    if (body.containsKey(F("alias"))) {
      strncpy(updatedAlias.alias, body[F("alias")].as<const char*>(), MAX_ALIAS_LEN);
    }

    if (body.containsKey(GroupStateFieldNames::DEVICE_ID)) {
      updatedAlias.bulbId.deviceId = body[GroupStateFieldNames::DEVICE_ID];
    }

    if (body.containsKey(GroupStateFieldNames::GROUP_ID)) {
      updatedAlias.bulbId.groupId = body[GroupStateFieldNames::GROUP_ID];
    }

    if (body.containsKey(GroupStateFieldNames::DEVICE_TYPE)) {
      updatedAlias.bulbId.deviceType = MiLightRemoteTypeHelpers::remoteTypeFromString(body[GroupStateFieldNames::DEVICE_TYPE].as<const char*>());
    }

    // If alias was updated, delete the old mapping
    if (strcmp(alias->second.alias, updatedAlias.alias) != 0) {
      settings.deleteAlias(id);
    }

    settings.groupIdAliases[updatedAlias.alias] = updatedAlias;
    saveSettings();

    request.response.json[F("success")] = true;
  }
}

void MiLightHttpServer::handleDeleteAliases(RequestContext &request) {
  // buffer current aliases so we can mark them all as deleted
  std::vector<GroupAlias> aliases;
  for (auto & alias : settings.groupIdAliases) {
    aliases.push_back(alias.second);
  }

  ProjectFS.remove(ALIASES_FILE);
  Settings::load(settings);

  // mark all aliases as deleted
  for (auto & alias : aliases) {
    settings.deletedGroupIdAliases[alias.bulbId.getCompactId()] = alias.bulbId;
  }

  if (this->settingsSavedHandler) {
    this->settingsSavedHandler();
  }

  request.response.json[F("success")] = true;
}

void MiLightHttpServer::handleUpdateAliases(RequestContext& request) {
  // buffer current aliases so we can mark any that were removed as deleted
  std::vector<GroupAlias> aliases;
  for (auto & alias : settings.groupIdAliases) {
    aliases.push_back(alias.second);
  }

  Settings::load(settings);

  // mark any aliases that were removed as deleted
  for (auto & alias : aliases) {
    if (settings.groupIdAliases.find(alias.alias) == settings.groupIdAliases.end()) {
      settings.deletedGroupIdAliases[alias.bulbId.getCompactId()] = alias.bulbId;
    }
  }

  saveSettings();

  request.response.json[F("success")] = true;
}

void MiLightHttpServer::saveSettings() {
  settings.save();

  if (this->settingsSavedHandler) {
    this->settingsSavedHandler();
  }
}

extern void reloadStudioPlumbRules();
void MiLightHttpServer::handleRestoreBackup(RequestContext &request) {
  bool preservePins = true;
  if (server.hasArg("preserve_hardware_pins")) {
    String pp = server.arg("preserve_hardware_pins");
    pp.toLowerCase();
    if (pp == "0" || pp == "false" || pp == "no") {
      preservePins = false;
    }
  }
  File backupFile = ProjectFS.open(BACKUP_FILE, "r");
  if (!backupFile) {
    request.response.setCode(400);
    request.response.json[F("success")] = false;
    request.response.json[F("error")] = F("Backup upload missing");
    return;
  }
#ifdef ESP32
  esp_task_wdt_reset();
  extern volatile bool g_pauseCore0Radio;
  extern volatile bool g_core0RadioPausedAck;
  g_pauseCore0Radio = true;
  {
    uint32_t w0 = millis();
    while (!g_core0RadioPausedAck && (millis() - w0 < 150UL)) {
      vTaskDelay(1);
    }
  }
#endif
  auto status = BackupManager::restoreBackup(settings, backupFile, preservePins);
  backupFile.close();
  ProjectFS.remove(BACKUP_FILE);
  if (status == BackupManager::RestoreStatus::OK) {
    RemoteRegistry::instance().load();
    reloadStudioPlumbRules();
  }
  AboutHelper::refreshFlashUsageCache();
#ifdef ESP32
  g_pauseCore0Radio = false;
#endif

  if (status == BackupManager::RestoreStatus::OK) {
    if (this->settingsSavedHandler) {
      this->settingsSavedHandler();
    }
    request.response.json[F("success")] = true;
    request.response.json[F("message")] = F("Backup restored successfully");
    request.response.json[F("preserve_hardware_pins")] = preservePins;
    request.response.json[F("radio_interface_type")] = Settings::typeToString(settings.radioInterfaceType);
    request.response.json[F("lights")] = settings.groupIdAliases.size();
    request.response.json[F("remotes")] = RemoteRegistry::instance().remotes.size();
  } else {
    request.response.setCode(400);
    request.response.json[F("success")] = false;
    request.response.json[F("error")] = static_cast<uint8_t>(status);
  }
}

void MiLightHttpServer::handleCreateBackup(RequestContext &request) {
  File backupFile = ProjectFS.open(BACKUP_FILE, "w");

  if (!backupFile) {
    Serial.println(F("Failed to open backup file"));
    request.response.setCode(500);
    request.response.json[F("error")] = F("Failed to open backup file");
  }

  WriteBufferingStream bufferedStream(backupFile, 64);
  BackupManager::createBackup(settings, bufferedStream);
  bufferedStream.flush();
  backupFile.close();

  backupFile = ProjectFS.open(BACKUP_FILE, "r");
  Serial.printf_P(PSTR("Sending backup file of size %d\n"), backupFile.size());
  server.streamFile(backupFile, APPLICATION_OCTET_STREAM);

  ProjectFS.remove(BACKUP_FILE);
}


void MiLightHttpServer::handleListGroups() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  // ESP32_ATOMIC_LIST_GROUPS: avoid lwIP RST from server.client().stop() on chunked sockets
#ifndef ESP32
  this->stateStore->flush();
#endif
#ifdef ESP32
  DynamicJsonDocument outDoc(16384);
  JsonArray arr = outDoc.to<JsonArray>();
  for (auto & group : settings.groupIdAliases) {
    JsonObject item = arr.createNestedObject();
    JsonObject device = item.createNestedObject(F("device"));
    device[F("alias")] = group.first;
    device[F("id")] = group.second.id;
    device[F("device_id")] = group.second.bulbId.deviceId;
    device[F("group_id")] = group.second.bulbId.groupId;
    device[F("device_type")] = MiLightRemoteTypeHelpers::remoteTypeToString(group.second.bulbId.deviceType);
    GroupState* state = this->stateStore->get(group.second.bulbId);
    JsonObject outputState = item.createNestedObject(F("state"));
    if (state != nullptr) {
      state->applyState(outputState, group.second.bulbId, NORMALIZED_GROUP_STATE_FIELDS);
    }
    if (!outputState.containsKey(GroupStateFieldNames::STATE)) {
      outputState[GroupStateFieldNames::STATE] = F("OFF");
    }
  }
  String body;
  serializeJson(arr, body);
  server.send(200, "application/json", body);
  return;
#else
  server.setContentLength(CONTENT_LENGTH_UNKNOWN);
  server.send(200, "application/json");
  StaticJsonDocument<1024> stateBuffer;
  WiFiClient client = server.client();
  server.sendContent("[");
  bool firstGroup = true;
  for (auto & group : settings.groupIdAliases) {
    stateBuffer.clear();
    JsonObject device = stateBuffer.createNestedObject(F("device"));
    device[F("alias")] = group.first;
    device[F("id")] = group.second.id;
    device[F("device_id")] = group.second.bulbId.deviceId;
    device[F("group_id")] = group.second.bulbId.groupId;
    device[F("device_type")] = MiLightRemoteTypeHelpers::remoteTypeToString(group.second.bulbId.deviceType);
    GroupState* state = this->stateStore->get(group.second.bulbId);
    JsonObject outputState = stateBuffer.createNestedObject(F("state"));
    if (state != nullptr) {
      state->applyState(outputState, group.second.bulbId, NORMALIZED_GROUP_STATE_FIELDS);
    }
    client.printf("%zx\r\n", measureJson(stateBuffer)+(firstGroup ? 0 : 1));
    if (!firstGroup) client.print(',');
    serializeJson(stateBuffer, client);
    client.printf_P(PSTR("\r\n"));
    firstGroup = false;
    yield();
  }
  server.sendContent("]");
  server.sendContent("");
#endif
}

void MiLightHttpServer::handleBatchUpdateGroups(RequestContext& request) {
  JsonArray body = request.getJsonBody().as<JsonArray>();

  if (body.size() == 0) {
    request.response.setCode(400);
    request.response.json[F("error")] = F("Must specify an array of gateways and updates");
    return;
  }

  for (auto update : body) {
    JsonArray gateways = update[F("gateways")].as<JsonArray>();
    JsonObject stateUpdate = update[F("update")].as<JsonObject>();

    for (auto gateway : gateways) {
      uint16_t parsedDevId = 0;
      JsonVariant rawDev = gateway[F("device_id")];
      if (rawDev.is<const char*>()) {
        parsedDevId = parseInt<uint16_t>(rawDev.as<const char*>());
      } else {
        parsedDevId = rawDev.as<uint16_t>();
      }
      BulbId bulbId(
        parsedDevId,
        gateway[F("group_id")].as<uint8_t>(),
        MiLightRemoteTypeHelpers::remoteTypeFromString(gateway[F("device_type")].as<const char*>())
      );

      this->milightClient->prepare(
        bulbId.deviceType,
        bulbId.deviceId,
        bulbId.groupId
      );
      handleRequest(stateUpdate);
      // Let Core 0 RadioCore0 task (or ESP8266 loop) drain PacketSender thread-safely without cross-core SPI/queue corruption!
      #ifdef ESP32
        uint32_t waitStart = millis();
        while (this->packetSender->queueLength() >= 4 && (millis() - waitStart < 180)) {
          vTaskDelay(pdMS_TO_TICKS(12));
        }
      #else
        uint32_t waitStart = millis();
        while (this->packetSender->isSending() && (millis() - waitStart < 120)) {
          this->packetSender->loop();
          yield();
        }
      #endif
    }
  }

  request.response.json[F("success")] = true;
}

extern void reloadStudioPlumbRules();
static const char* STUDIO_META_FILE = "/studio_meta.json";
static const char* CUSTOM_MODELS_FILE = "/custom_models.json";

static void loadCustomModelsDoc(DynamicJsonDocument& cmDoc) {
  cmDoc.to<JsonArray>();
  if (ProjectFS.exists(CUSTOM_MODELS_FILE)) {
    File f = ProjectFS.open(CUSTOM_MODELS_FILE, "r");
    if (f) {
      DeserializationError err = deserializeJson(cmDoc, f);
      f.close();
      if (err || !cmDoc.is<JsonArray>()) {
        cmDoc.clear();
        cmDoc.to<JsonArray>();
      }
    }
  }
}

static bool saveCustomModelsDoc(const DynamicJsonDocument& cmDoc) {
  File f = ProjectFS.open(CUSTOM_MODELS_FILE, "w");
  if (!f) return false;
  serializeJson(cmDoc, f);
  f.close();
  AboutHelper::refreshFlashUsageCache();
  return true;
}

static String normalizeHexKey(uint16_t devId, const char* rawHex = nullptr) {
  if (devId > 0) {
    char buf[10];
    snprintf(buf, sizeof(buf), "0x%04X", devId);
    return String(buf);
  }
  if (rawHex && rawHex[0]) {
    uint32_t parsed = strtoul(rawHex, nullptr, 16);
    if (parsed > 0 && parsed <= 0xFFFF) {
      char buf[10];
      snprintf(buf, sizeof(buf), "0x%04X", (uint16_t)parsed);
      return String(buf);
    }
  }
  return String("");
}

static void loadStudioMetaDoc(DynamicJsonDocument& metaDoc) {
  metaDoc.to<JsonObject>();
  if (ProjectFS.exists(STUDIO_META_FILE)) {
    File f = ProjectFS.open(STUDIO_META_FILE, "r");
    if (f) {
      DeserializationError err = deserializeJson(metaDoc, f);
      f.close();
      if (err || !metaDoc.is<JsonObject>()) {
        metaDoc.clear();
        metaDoc.to<JsonObject>();
      }
    }
  }
}

static bool saveStudioMetaDoc(const DynamicJsonDocument& metaDoc) {
  File f = ProjectFS.open(STUDIO_META_FILE, "w");
  if (!f) return false;
  serializeJson(metaDoc, f);
  f.close();
  reloadStudioPlumbRules();
  AboutHelper::refreshFlashUsageCache();
  return true;
}

void MiLightHttpServer::handleListRemotes(RequestContext& request) {
#ifdef ESP32
  const size_t cap = std::max<size_t>(16384, RemoteRegistry::instance().remotes.size() * 1536 + 2048);
#else
  const size_t cap = 6144;
#endif
  DynamicJsonDocument doc(cap);
  JsonArray arr = doc.to<JsonArray>();
  RemoteRegistry::instance().serializeRemotes(arr);
  String out;
  out.reserve(RemoteRegistry::instance().remotes.size() * 900 + 64);
  serializeJson(doc, out);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, APPLICATION_JSON, out.c_str());
}

void MiLightHttpServer::handleUpsertRemote(RequestContext& request) {
  JsonObject body = request.getJsonBody().as<JsonObject>();
  uint16_t devId = body["device_id"] | (body["id"] | 0);
  if (devId == 0) {
    const char* hxStr = body["hex_id"] | (body["hex"] | "");
    if (hxStr && hxStr[0]) {
      devId = (uint16_t)strtoul(hxStr, nullptr, 16);
      if (devId > 0) body["device_id"] = devId;
    }
  }

  RegisteredRemote item;
  const RegisteredRemote* existing = nullptr;
  for (const auto& r : RemoteRegistry::instance().remotes) {
    if (r.deviceId == devId) { existing = &r; break; }
  }
  if (existing != nullptr) {
    item = *existing; // Preserve existing gestures & touch_zones if caller only updates name/model!
  }
  RemoteRegistry::parseRemoteFromJson(body, item);
  if (item.deviceId == 0 && devId > 0) item.deviceId = devId;

  bool ok = RemoteRegistry::instance().upsert(item);

  // Persist optional studio metadata (facia & calibration) alongside remote upsert
  if (ok && (body.containsKey("facia") || body.containsKey("calibration"))) {
    String hx = normalizeHexKey(item.deviceId);
    if (hx.length() > 0) {
      DynamicJsonDocument metaDoc(16384);
      loadStudioMetaDoc(metaDoc);
      JsonObject metaRoot = metaDoc.as<JsonObject>();
      JsonObject entry = metaRoot.containsKey(hx) ? metaRoot[hx].as<JsonObject>() : metaRoot.createNestedObject(hx);
      if (body.containsKey("facia")) {
        if (body["facia"].isNull()) entry.remove("facia");
        else entry["facia"] = body["facia"];
      }
      if (body.containsKey("calibration")) {
        if (body["calibration"].isNull()) entry.remove("calibration");
        else entry["calibration"] = body["calibration"];
      }
      saveStudioMetaDoc(metaDoc);
    }
  }

  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(ok ? 200 : 400, APPLICATION_JSON, ok ? "{\"success\":true}" : "{\"success\":false}");
}

void MiLightHttpServer::handleDeleteRemote(RequestContext& request) {
  JsonObject body = request.getJsonBody().as<JsonObject>();
  uint16_t devId = body["device_id"] | 0;
  if (devId == 0) {
    const char* hxStr = body["hex_id"] | (body["hex"] | "");
    if (hxStr && hxStr[0]) devId = (uint16_t)strtoul(hxStr, nullptr, 16);
  }
  bool ok = RemoteRegistry::instance().remove(devId);
  if (devId > 0) {
    String hx = normalizeHexKey(devId);
    DynamicJsonDocument metaDoc(16384);
    loadStudioMetaDoc(metaDoc);
    JsonObject metaRoot = metaDoc.as<JsonObject>();
    if (metaRoot.containsKey(hx)) {
      metaRoot.remove(hx);
      saveStudioMetaDoc(metaDoc);
    }
  }
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, APPLICATION_JSON, ok ? "{\"success\":true}" : "{\"success\":false}");
}

static String readSmallSpiffsJson(const char* path, const char* fallbackJson) {
  if (!ProjectFS.exists(path)) return String(fallbackJson);
  File f = ProjectFS.open(path, "r");
  if (!f || f.size() == 0) {
    if (f) f.close();
    return String(fallbackJson);
  }
  String s = f.readString();
  f.close();
  s.trim();
  return s.length() >= 2 ? s : String(fallbackJson);
}

static bool writeSmallSpiffsJson(const char* path, JsonVariantConst val) {
  File f = ProjectFS.open(path, "w");
  if (!f) return false;
  size_t w = serializeJson(val, f);
  f.flush();
  f.close();
  AboutHelper::refreshFlashUsageCache();
  return w >= 2;
}

static void streamSpiffsJsonChunked(WebServer& srv, const char* path, const char* fallbackJson) {
  if (!ProjectFS.exists(path)) {
    srv.sendContent(fallbackJson);
    return;
  }
  File f = ProjectFS.open(path, "r");
  if (!f || f.size() < 2) {
    if (f) f.close();
    srv.sendContent(fallbackJson);
    return;
  }
  char buf[513];
  size_t total = 0;
  while (f.available()) {
    size_t n = f.readBytes(buf, 512);
    if (n == 0) break;
    buf[n] = '\0';
    srv.sendContent(buf);
    total += n;
#ifdef ESP32
    esp_task_wdt_reset();
#endif
  }
  f.close();
  if (total < 2) {
    srv.sendContent(fallbackJson);
  }
}

void MiLightHttpServer::handleBackupExportJson() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  server.sendHeader("Content-Disposition", "attachment; filename=\"miboxer-hub-backup-v2.json\"");
  server.setContentLength(CONTENT_LENGTH_UNKNOWN);
  server.send(200, APPLICATION_JSON, "");

  {
    String hdr;
    hdr.reserve(256);
    hdr += "{\"backup_version\":2,\"firmware\":\"";
    hdr += QUOTE(FIRMWARE_NAME);
    hdr += "\",\"variant\":\"";
    hdr += QUOTE(FIRMWARE_VARIANT);
    hdr += "\",\"source_radio\":\"";
    hdr += Settings::typeToString(settings.radioInterfaceType);
    hdr += "\",\"counts\":{\"lights\":";
    hdr += String(settings.groupIdAliases.size());
    hdr += ",\"remotes\":";
    hdr += String(RemoteRegistry::instance().remotes.size());
    hdr += ",\"zone_bridges\":";
    hdr += String(settings.zoneBridges.size());
    hdr += ",\"has_mqtt\":";
    hdr += (settings._mqttServer.length() > 0 ? "true" : "false");
    hdr += "},\"settings\":";
    server.sendContent(hdr);
  }

  {
    String settingsStr;
    settingsStr.reserve(2560);
    struct StringPrint : public Print {
      String& s;
      explicit StringPrint(String& o) : s(o) {}
      size_t write(uint8_t c) override { s += static_cast<char>(c); return 1; }
      size_t write(const uint8_t* buffer, size_t size) override {
        for (size_t i = 0; i < size; i++) s += static_cast<char>(buffer[i]);
        return size;
      }
    } sp(settingsStr);
    settings.serialize(sp);
    server.sendContent(settingsStr);
  }

  server.sendContent(",\"aliases\":");
  {
    DynamicJsonDocument aDoc(8192);
    JsonArray aArr = aDoc.to<JsonArray>();
    for (const auto& kv : settings.groupIdAliases) {
      JsonObject o = aArr.createNestedObject();
      o["alias"] = kv.first;
      o["id"] = kv.second.id;
      o["device_id"] = kv.second.bulbId.deviceId;
      o["group_id"] = kv.second.bulbId.groupId;
      o["device_type"] = MiLightRemoteTypeHelpers::remoteTypeToString(kv.second.bulbId.deviceType);
    }
    String aliasesStr;
    aliasesStr.reserve(1024);
    serializeJson(aArr, aliasesStr);
    server.sendContent(aliasesStr);
  }

  server.sendContent(",\"group_states\":");
  if (this->stateStore != nullptr) {
    DynamicJsonDocument stDoc(8192);
    JsonArray stArr = stDoc.to<JsonArray>();
    for (const auto& kv : settings.groupIdAliases) {
      GroupState* gs = this->stateStore->get(kv.second.bulbId);
      if (gs == nullptr) continue;
      JsonObject o = stArr.createNestedObject();
      o["device_id"] = kv.second.bulbId.deviceId;
      o["group_id"] = kv.second.bulbId.groupId;
      o["device_type"] = MiLightRemoteTypeHelpers::remoteTypeToString(kv.second.bulbId.deviceType);
      JsonObject stObj = o.createNestedObject("state");
      gs->applyState(stObj, kv.second.bulbId, NORMALIZED_GROUP_STATE_FIELDS);
    }
    String statesStr;
    statesStr.reserve(1024);
    serializeJson(stArr, statesStr);
    server.sendContent(statesStr);
  } else {
    server.sendContent("[]");
  }

  server.sendContent(",\"remotes\":");
  if (ProjectFS.exists("/remotes.json")) {
    streamSpiffsJsonChunked(server, "/remotes.json", "[]");
  } else {
    server.sendContent("[");
    const auto& rems = RemoteRegistry::instance().remotes;
    for (size_t i = 0; i < rems.size(); i++) {
      if (i > 0) server.sendContent(",");
      DynamicJsonDocument itemDoc(4096);
      JsonObject obj = itemDoc.to<JsonObject>();
      RemoteRegistry::writeRemoteToJson(rems[i], obj, false);
      String rStr;
      serializeJson(obj, rStr);
      server.sendContent(rStr);
    }
    server.sendContent("]");
  }

  server.sendContent(",\"studio_meta\":");
  streamSpiffsJsonChunked(server, STUDIO_META_FILE, "{}");

  server.sendContent(",\"custom_models\":");
  streamSpiffsJsonChunked(server, CUSTOM_MODELS_FILE, "[]");

  server.sendContent("}");
  server.sendContent("");
}

void MiLightHttpServer::handleBackupRestoreJson() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store, no-cache, must-revalidate");

  String rawBody = server.arg("plain");
  if (rawBody.length() < 2) {
    server.send(400, APPLICATION_JSON, "{\"success\":false,\"error\":\"Empty backup payload\"}");
    return;
  }

  bool preservePins = true;
  bool disableMqtt = false;
  bool hasRemotes = false;
  bool remotesEmpty = false;
  bool parseOk = false;
  bool missingSettings = false;
  String parseErrStr = "";
  size_t docCapUsed = 0;
  size_t maxBlkSnap = 0;

  {
#ifdef ESP32
    maxBlkSnap = ESP.getMaxAllocHeap();
    size_t docCap = 24576;
    if (maxBlkSnap > 8192 && docCap > maxBlkSnap - 4096) {
      docCap = maxBlkSnap - 4096;
    }
    docCapUsed = docCap;
    DynamicJsonDocument doc(docCap);
#else
    docCapUsed = 8192;
    DynamicJsonDocument doc(8192);
#endif
    DeserializationError err = deserializeJson(doc, const_cast<char*>(rawBody.c_str()), rawBody.length());
    if (err) {
      parseErrStr = String(err.c_str());
    }
    if (!err && doc.is<JsonObject>()) {
      JsonObject root = doc.as<JsonObject>();
      JsonObject payload = (root.containsKey("backup") && root["backup"].is<JsonObject>())
        ? root["backup"].as<JsonObject>()
        : root;

      if (!payload.containsKey("settings") || !payload["settings"].is<JsonObject>()) {
        missingSettings = true;
      } else {
        parseOk = true;
        preservePins = root.containsKey("preserve_hardware_pins")
          ? root["preserve_hardware_pins"].as<bool>()
          : (payload.containsKey("preserve_hardware_pins") ? payload["preserve_hardware_pins"].as<bool>() : true);
        disableMqtt = root.containsKey("disable_mqtt") ? root["disable_mqtt"].as<bool>() : false;

#ifdef ESP32
        esp_task_wdt_reset();
        extern volatile bool g_pauseCore0Radio;
        extern volatile bool g_core0RadioPausedAck;
        g_pauseCore0Radio = true;
        {
          uint32_t w0 = millis();
          while (!g_core0RadioPausedAck && (millis() - w0 < 150UL)) {
            vTaskDelay(1);
          }
        }
#endif

        Settings hwSnap = settings;
        settings = Settings();
        settings.patch(payload["settings"].as<JsonObject>());
        if (preservePins) {
          settings.copyHardwarePinsFrom(hwSnap);
        }
        if (disableMqtt) {
          settings._mqttServer = "";
        }

        if (payload.containsKey("aliases") && payload["aliases"].is<JsonArray>()) {
          settings.groupIdAliases.clear();
          settings.deletedGroupIdAliases.clear();
          size_t maxId = 0;
          for (JsonObject a : payload["aliases"].as<JsonArray>()) {
            const char* aliasName = a["alias"] | "";
            if (!aliasName || !aliasName[0]) continue;
            size_t id = a["id"] | (maxId + 1);
            if (id > maxId) maxId = id;
            uint16_t devId = a["device_id"] | 0;
            uint8_t grpId = a["group_id"] | 0;
            const char* dt = a["device_type"] | "fut089";
            MiLightRemoteType rt = MiLightRemoteTypeHelpers::remoteTypeFromString(dt);
            settings.groupIdAliases[String(aliasName)] = GroupAlias(id, aliasName, BulbId(devId, grpId, rt));
          }
          settings.groupIdAliasNextId = maxId + 1;
        }

        if (this->stateStore != nullptr && payload.containsKey("group_states") && payload["group_states"].is<JsonArray>()) {
          for (JsonObject gsObj : payload["group_states"].as<JsonArray>()) {
            uint16_t devId = gsObj["device_id"] | 0;
            uint8_t grpId = gsObj["group_id"] | 0;
            const char* dt = gsObj["device_type"] | "fut089";
            if (devId == 0 || grpId == 0 || !gsObj["state"].is<JsonObject>()) continue;
            BulbId bid(devId, grpId, MiLightRemoteTypeHelpers::remoteTypeFromString(dt));
            GroupState* cur = this->stateStore->get(bid);
            if (cur != nullptr) {
              GroupState copy = *cur;
              copy.patch(gsObj["state"].as<JsonObject>());
              this->stateStore->set(bid, copy);
            }
          }
        }

        if (payload.containsKey("remotes") && payload["remotes"].is<JsonArray>()) {
          hasRemotes = true;
          JsonArray rArr = payload["remotes"].as<JsonArray>();
          remotesEmpty = (rArr.size() == 0);
          if (!remotesEmpty) {
            RemoteRegistry::instance().remotes.clear();
            for (JsonObject rObj : rArr) {
              RegisteredRemote item;
              RemoteRegistry::parseRemoteFromJson(rObj, item);
              if (item.deviceId != 0) {
                RemoteRegistry::instance().remotes.push_back(item);
              }
            }
          }
        }

        if (payload.containsKey("studio_meta") && payload["studio_meta"].is<JsonObject>()) {
          writeSmallSpiffsJson(STUDIO_META_FILE, payload["studio_meta"]);
        }
        if (payload.containsKey("custom_models") && payload["custom_models"].is<JsonArray>()) {
          writeSmallSpiffsJson(CUSTOM_MODELS_FILE, payload["custom_models"]);
        }
      }
    }
  } // Free DynamicJsonDocument BEFORE releasing rawBody and calling settings.save / RemoteRegistry::save!
  rawBody = "";

  if (!parseOk) {
    if (missingSettings) {
      server.send(400, APPLICATION_JSON, "{\"success\":false,\"error\":\"Missing settings object in backup\"}");
    } else {
      String errJson = "{\"success\":false,\"error\":\"Invalid JSON backup (";
      errJson += parseErrStr;
      errJson += ", cap=";
      errJson += String((unsigned)docCapUsed);
      errJson += ", maxBlk=";
      errJson += String((unsigned)maxBlkSnap);
      errJson += ", heap=";
      errJson += String((unsigned)ESP.getFreeHeap());
      errJson += ")\"}";
      server.send(400, APPLICATION_JSON, errJson);
    }
    return;
  }

  settings.save();
  if (hasRemotes) {
    if (remotesEmpty) {
      RemoteRegistry::instance().clearAll(true);
    } else {
      RemoteRegistry::instance().save();
    }
  }
  reloadStudioPlumbRules();

#ifdef ESP32
  extern volatile bool g_pauseCore0Radio;
  g_pauseCore0Radio = false;
  esp_task_wdt_reset();
#endif

  if (this->settingsSavedHandler) {
    this->settingsSavedHandler();
  }

  String resp;
  resp.reserve(256);
  resp += "{\"success\":true,\"preserve_hardware_pins\":";
  resp += (preservePins ? "true" : "false");
  resp += ",\"disable_mqtt\":";
  resp += (disableMqtt ? "true" : "false");
  resp += ",\"radio_interface_type\":\"";
  resp += Settings::typeToString(settings.radioInterfaceType);
  resp += "\",\"lights\":";
  resp += String(settings.groupIdAliases.size());
  resp += ",\"remotes\":";
  resp += String(RemoteRegistry::instance().remotes.size());
  resp += ",\"zone_bridges\":";
  resp += String(settings.zoneBridges.size());
  resp += ",\"mqtt_configured\":";
  resp += (settings._mqttServer.length() > 0 ? "true" : "false");
  resp += "}";
  server.send(200, APPLICATION_JSON, resp);
}

void MiLightHttpServer::handleReplaceRemote(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");

  JsonObject body = request.getJsonBody().as<JsonObject>();
  uint16_t oldDevId = body["old_device_id"] | 0;
  if (oldDevId == 0) {
    const char* ohx = body["old_hex_id"] | "";
    if (ohx && ohx[0]) oldDevId = (uint16_t)strtoul(ohx, nullptr, 0);
  }
  uint16_t newDevId = body["new_device_id"] | 0;
  if (newDevId == 0) {
    const char* nhx = body["new_hex_id"] | "";
    if (nhx && nhx[0]) newDevId = (uint16_t)strtoul(nhx, nullptr, 0);
  }

  if (oldDevId == 0 || newDevId == 0) {
    server.send(400, APPLICATION_JSON, "{\"success\":false,\"error\":\"old_device_id and new_device_id required\"}");
    return;
  }

  const RegisteredRemote* oldRem = RemoteRegistry::instance().find(oldDevId);
  if (oldRem == nullptr) {
    server.send(404, APPLICATION_JSON, "{\"success\":false,\"error\":\"Old remote not found\"}");
    return;
  }

  const bool keepStencil = body.containsKey("keep_stencil") ? body["keep_stencil"].as<bool>() : true;
  const bool retireOld = body.containsKey("retire_old") ? body["retire_old"].as<bool>() : true;

  RegisteredRemote nextItem = *oldRem;
  nextItem.deviceId = newDevId;
  const char* newRt = body["new_remote_type"] | "";
  if (newRt && newRt[0]) nextItem.remoteType = String(newRt);
  const char* newVm = body["new_visual_model"] | "";
  if (newVm && newVm[0]) nextItem.visualModel = String(newVm);
  const char* newNm = body["new_name"] | "";
  if (newNm && newNm[0]) nextItem.name = String(newNm);
  if (body.containsKey("new_num_zones") && body["new_num_zones"].as<int>() > 0) {
    nextItem.numZones = (uint8_t)constrain(body["new_num_zones"].as<int>(), 1, 16);
  }

  RemoteRegistry::instance().upsert(nextItem);

  size_t migratedBridges = 0;
  MiLightRemoteType nextSrcType = MiLightRemoteTypeHelpers::remoteTypeFromString(nextItem.remoteType);
  for (auto& b : settings.zoneBridges) {
    if (b.sourceDeviceId == oldDevId) {
      b.sourceDeviceId = newDevId;
      if (newRt && newRt[0] && nextSrcType != REMOTE_TYPE_UNKNOWN) {
        b.sourceType = nextSrcType;
      }
      migratedBridges++;
    }
  }
  if (migratedBridges > 0) {
    saveSettings();
  }

  String oldHex = normalizeHexKey(oldDevId);
  String newHex = normalizeHexKey(newDevId);
  bool migratedMeta = false;
  {
    DynamicJsonDocument metaDoc(16384);
    loadStudioMetaDoc(metaDoc);
    JsonObject metaRoot = metaDoc.as<JsonObject>();
    if (metaRoot.containsKey(oldHex) && oldHex != newHex) {
      JsonObject dst = metaRoot.createNestedObject(newHex);
      for (JsonPair kv : metaRoot[oldHex].as<JsonObject>()) {
        if (!keepStencil && strcmp(kv.key().c_str(), "facia") == 0) continue;
        dst[kv.key()] = kv.value();
      }
      if (retireOld) {
        metaRoot.remove(oldHex);
      }
      migratedMeta = true;
    } else if (!keepStencil && metaRoot.containsKey(newHex)) {
      metaRoot[newHex].as<JsonObject>().remove("facia");
      migratedMeta = true;
    }
    for (JsonPair kv : metaRoot) {
      if (!kv.value().is<JsonObject>()) continue;
      JsonObject entry = kv.value().as<JsonObject>();
      uint16_t lid = entry["linked_device_id"] | 0;
      if (lid == oldDevId) {
        entry["linked_device_id"] = newDevId;
        entry["linked_hex_id"] = newHex;
        migratedMeta = true;
      }
    }
    if (migratedMeta) {
      saveStudioMetaDoc(metaDoc);
    }
  }

  if (retireOld && oldDevId != newDevId) {
    RemoteRegistry::instance().remove(oldDevId);
  }

  DynamicJsonDocument outDoc(2048);
  outDoc["success"] = true;
  outDoc["old_hex"] = oldHex;
  outDoc["new_hex"] = newHex;
  outDoc["migrated_bridges"] = migratedBridges;
  outDoc["migrated_meta"] = migratedMeta;
  outDoc["retired_old"] = (retireOld && oldDevId != newDevId);
  JsonObject remObj = outDoc.createNestedObject("remote");
  RemoteRegistry::writeRemoteToJson(nextItem, remObj);
  String outStr;
  serializeJson(outDoc, outStr);
  server.send(200, APPLICATION_JSON, outStr);
}

void MiLightHttpServer::handleStudioMetaGet(RequestContext& request) {
  DynamicJsonDocument metaDoc(16384);
  loadStudioMetaDoc(metaDoc);
  String out;
  serializeJson(metaDoc, out);
  request.response.setCode(200);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, APPLICATION_JSON, out.c_str());
}


static String normalizeShellBase(const String& modelId) {
  if (modelId.endsWith("-B") && modelId.length() > 2) {
    return modelId.substring(0, modelId.length() - 2);
  }
  return modelId;
}

static bool areShellsCompatibleServer(const String& customVisualModel, const DynamicJsonDocument& cmDoc, uint16_t physDevId) {
  if (physDevId == 0) return true;
  String reqBase = "";
  if (customVisualModel == "CUST_B8_3D_ESTATE") reqBase = "B8";
  else if (customVisualModel == "CUST_B0_3D_SUITE") reqBase = "B0";
  else if (customVisualModel == "CUST_B4_3D_HYBRID") reqBase = "B4";
  if (reqBase.length() == 0 && cmDoc.is<JsonArray>()) {
    for (JsonObjectConst cm : cmDoc.as<JsonArrayConst>()) {
      if (String(cm["id"] | "") == customVisualModel) {
        reqBase = String(cm["base_model"] | "");
        break;
      }
    }
  }
  if (reqBase.length() == 0) return true;
  for (const auto& r : RemoteRegistry::instance().remotes) {
    if (r.deviceId == physDevId) {
      if (r.visualModel.startsWith("CUST_")) return false;
      return normalizeShellBase(reqBase) == normalizeShellBase(r.visualModel);
    }
  }
  return true;
}

void MiLightHttpServer::handleStudioMetaPost(RequestContext& request) {
  JsonVariant bodyVar = request.getJsonBody();
  DynamicJsonDocument metaDoc(16384);
  loadStudioMetaDoc(metaDoc);
  JsonObject metaRoot = metaDoc.as<JsonObject>();

  if (bodyVar.is<JsonObject>()) {
    JsonObject body = bodyVar.as<JsonObject>();
    size_t metaKeyUpdates = 0;
    for (JsonPair kv : body) {
      const char* k = kv.key().c_str();
      if (k && k[0] == '_') {
        if (kv.value().isNull()) metaRoot.remove(k);
        else metaRoot[k] = kv.value();
        metaKeyUpdates++;
      }
    }
    if (metaKeyUpdates > 0 && metaKeyUpdates == body.size()) {
      bool okOrg = saveStudioMetaDoc(metaDoc);
      server.sendHeader("Access-Control-Allow-Origin", "*");
      server.send(okOrg ? 200 : 500, APPLICATION_JSON, okOrg ? "{\"success\":true}" : "{\"success\":false}");
      return;
    }
    const char* singleHex = body["hex_id"] | (body["hex"] | "");
    uint16_t devId = body["device_id"] | 0;
    if ((singleHex && singleHex[0]) || devId > 0) {
      String hx = normalizeHexKey(devId, singleHex);
      if (hx.length() > 0) {
        JsonObject entry = metaRoot.containsKey(hx) ? metaRoot[hx].as<JsonObject>() : metaRoot.createNestedObject(hx);
        if (body.containsKey("facia")) {
          if (body["facia"].isNull()) entry.remove("facia");
          else entry["facia"] = body["facia"];
        }
        if (body.containsKey("calibration")) {
          if (body["calibration"].isNull()) entry.remove("calibration");
          else entry["calibration"] = body["calibration"];
        }
    if (body.containsKey("linked_device_id")) {
      uint16_t linkId = body["linked_device_id"] | 0;
      if (linkId == 0 || body["linked_device_id"].isNull()) {
        entry.remove("linked_device_id");
        entry.remove("linked_hex_id");
      } else {
        String cVis = "";
        for (const auto& r : RemoteRegistry::instance().remotes) {
          if (r.deviceId == devId || normalizeHexKey(r.deviceId, "") == hx) { cVis = r.visualModel; break; }
        }
        DynamicJsonDocument cmCheck(4096);
        loadCustomModelsDoc(cmCheck);
        if (!areShellsCompatibleServer(cVis, cmCheck, linkId)) {
          server.sendHeader("Access-Control-Allow-Origin", "*");
          server.send(400, APPLICATION_JSON, R"({"success":false,"error":"Incompatible physical remote shell for this custom stencil"})");
          return;
        }
        entry["linked_device_id"] = linkId;
        entry["linked_hex_id"] = String(body["linked_hex_id"] | "");
      }
    }
      }
    } else {
      // Bulk map merge: { "0x4542": { "facia": ..., "calibration": ... } }
      for (JsonPair kv : body) {
        String hx = normalizeHexKey(0, kv.key().c_str());
        if (hx.length() > 0 && kv.value().is<JsonObject>()) {
          JsonObject src = kv.value().as<JsonObject>();
          JsonObject entry = metaRoot.containsKey(hx) ? metaRoot[hx].as<JsonObject>() : metaRoot.createNestedObject(hx);
          if (src.containsKey("facia")) {
            if (src["facia"].isNull()) entry.remove("facia");
            else entry["facia"] = src["facia"];
          }
          if (src.containsKey("calibration")) {
            if (src["calibration"].isNull()) entry.remove("calibration");
            else entry["calibration"] = src["calibration"];
          }
        }
      }
    }
  }
  bool ok = saveStudioMetaDoc(metaDoc);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(ok ? 200 : 500, APPLICATION_JSON, ok ? "{\"success\":true}" : "{\"success\":false}");
}

void MiLightHttpServer::handleCustomModelsGet(RequestContext& request) {
  DynamicJsonDocument cmDoc(16384);
  loadCustomModelsDoc(cmDoc);
  String out;
  serializeJson(cmDoc, out);
  request.response.setCode(200);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, APPLICATION_JSON, out.c_str());
}

void MiLightHttpServer::handleCustomModelsPost(RequestContext& request) {
  JsonObject body = request.getJsonBody().as<JsonObject>();
  String id = String(body["id"] | "");
  String baseModel = String(body["base_model"] | (body["baseModel"] | ""));
  if (id.length() == 0 || baseModel.length() == 0 || !id.startsWith("CUST_")) {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.send(400, APPLICATION_JSON, "{\"success\":false,\"error\":\"Custom model id must start with CUST_ and specify base_model\"}");
    return;
  }

  DynamicJsonDocument cmDoc(16384);
  loadCustomModelsDoc(cmDoc);
  JsonArray arr = cmDoc.as<JsonArray>();

  bool updated = false;
  for (JsonObject item : arr) {
    if (String(item["id"] | "") == id) {
      item["name"] = body["name"] | id;
      item["base_model"] = baseModel;
      item["stencil_mode"] = body["stencil_mode"] | "full_panel";
      if (body.containsKey("facia")) item["facia"] = body["facia"];
      if (body.containsKey("touch_zones")) item["touch_zones"] = body["touch_zones"];
      updated = true;
      break;
    }
  }

  if (!updated) {
    JsonObject created = arr.createNestedObject();
    created["id"] = id;
    created["name"] = body["name"] | id;
    created["base_model"] = baseModel;
    created["stencil_mode"] = body["stencil_mode"] | "full_panel";
    if (body.containsKey("facia")) created["facia"] = body["facia"];
    if (body.containsKey("touch_zones")) created["touch_zones"] = body["touch_zones"];
  }

  bool ok = saveCustomModelsDoc(cmDoc);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(ok ? 200 : 500, APPLICATION_JSON, ok ? "{\"success\":true}" : "{\"success\":false}");
}

void MiLightHttpServer::handleCustomModelsDelete(RequestContext& request) {
  JsonObject body = request.getJsonBody().as<JsonObject>();
  String id = String(body["id"] | "");
  if (id.length() == 0 || !id.startsWith("CUST_")) {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.send(400, APPLICATION_JSON, "{\"success\":false,\"error\":\"Default factory models are read-only\"}");
    return;
  }

  DynamicJsonDocument cmDoc(16384);
  loadCustomModelsDoc(cmDoc);
  JsonArray arr = cmDoc.as<JsonArray>();

  String fallbackBase = "B8";
  bool removed = false;
  for (size_t i = 0; i < arr.size(); i++) {
    JsonObject item = arr[i].as<JsonObject>();
    if (String(item["id"] | "") == id) {
      fallbackBase = String(item["base_model"] | "B8");
      arr.remove(i);
      removed = true;
      break;
    }
  }

  if (removed) {
    saveCustomModelsDoc(cmDoc);
    // Safe Fallback: Revert any bound RegisteredRemote using this custom model back to its factory base_model!
    bool regChanged = false;
    for (auto& rem : RemoteRegistry::instance().remotes) {
      if (rem.visualModel == id) {
        rem.visualModel = fallbackBase;
        regChanged = true;
      }
    }
    if (regChanged) {
      RemoteRegistry::instance().save();
      RemoteRegistry::instance().publishDiscovery();
    }
  }

  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, APPLICATION_JSON, removed ? "{\"success\":true}" : "{\"success\":false}");
}

void MiLightHttpServer::handleLastSeenRemote(RequestContext& request) {
  StaticJsonDocument<2560> doc;
  JsonObject obj = doc.to<JsonObject>();
  RemoteRegistry::instance().serializeLastSeen(obj);
  String out;
  out.reserve(1024);
  serializeJson(doc, out);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, APPLICATION_JSON, out.c_str());
}

void MiLightHttpServer::handleRemoteEvents(RequestContext& request) {
  uint32_t sinceId = 0;
  String sArg = server.arg("since");
  if (sArg.length() > 0) {
    sinceId = (uint32_t)strtoul(sArg.c_str(), nullptr, 10);
  }
#ifdef ESP32
  DynamicJsonDocument doc(20480);
#else
  DynamicJsonDocument doc(4096);
#endif
  JsonObject obj = doc.to<JsonObject>();
  RemoteRegistry::instance().serializeEventsSince(sinceId, obj);
  String out;
  out.reserve(4096);
  serializeJson(doc, out);
  server.sendHeader("Connection", "close");
  sendHttpJson(200, out.c_str());
}

void MiLightHttpServer::handleRemoteEventsInject() {
  StaticJsonDocument<512> doc;
  String body = server.arg("plain");
  if (body.length() > 0) {
    deserializeJson(doc, body);
  }
  uint16_t devId = 0;
  if (doc["device_id"].is<const char*>()) {
    const char* s = doc["device_id"];
    devId = (uint16_t)strtoul(s, nullptr, 0);
  } else {
    devId = doc["device_id"] | 0;
  }
  if (devId == 0 && doc.containsKey("hex_id")) {
    const char* hx = doc["hex_id"] | "";
    if (hx && hx[0]) devId = (uint16_t)strtoul(hx, nullptr, 0);
  }
  if (devId == 0) {
    server.sendHeader("Connection", "close");
    sendHttpJson(400, "{\"ok\":false,\"error\":\"missing_device_id\"}");
    return;
  }
  const char* rt = doc["device_type"] | (doc["remote_type"] | "fut089");
  uint8_t gid = (uint8_t)(doc["group_id"] | 1);
  const char* cmd = doc["command"] | (doc["action"] | "button_press");
  const char* gest = doc["gesture"] | "single";
  int32_t val = doc["value"] | -1;
  int16_t bri = doc.containsKey("brightness") ? (int16_t)(doc["brightness"] | -1) : -1;
  int16_t kel = doc.containsKey("kelvin") ? (int16_t)(doc["kelvin"] | -1) : -1;
  int16_t hue = doc.containsKey("hue") ? (int16_t)(doc["hue"] | -1) : -1;
  int16_t sat = doc.containsKey("saturation") ? (int16_t)(doc["saturation"] | -1) : -1;
  int16_t md = doc.containsKey("mode") ? (int16_t)(doc["mode"] | -1) : -1;
  int16_t rfSeq = doc.containsKey("rf_seq") ? (int16_t)(doc["rf_seq"] | -1) : -1;
  int16_t rawCmd = doc.containsKey("raw_cmd") ? (int16_t)(doc["raw_cmd"] | -1) : -1;
  int16_t rawArg = doc.containsKey("raw_arg") ? (int16_t)(doc["raw_arg"] | -1) : -1;
  int16_t rawGrp = doc.containsKey("raw_grp") ? (int16_t)(doc["raw_grp"] | -1) : -1;
  uint8_t sceneId = doc.containsKey("scene_id") ? (uint8_t)(doc["scene_id"] | 0) : (doc.containsKey("scene") ? (uint8_t)(doc["scene"] | 0) : 0);
  bool longPress = doc["long_press"] | false;
  bool deduped = false;
  uint32_t evId = RemoteRegistry::instance().injectTestEvent(devId, String(rt), gid, String(cmd), String(gest), val, bri, kel, hue, sat, md, rfSeq, rawCmd, rawArg, rawGrp, sceneId, longPress, &deduped);
  char resp[160];
  snprintf(resp, sizeof(resp), "{\"ok\":true,\"event_id\":%lu,\"deduped\":%s,\"rf_seq\":%d,\"scene_id\":%u,\"long_press\":%s}",
    (unsigned long)evId, deduped ? "true" : "false", (int)rfSeq, (unsigned)sceneId, longPress ? "true" : "false");
  server.sendHeader("Connection", "close");
  sendHttpJson(200, resp);
}

void MiLightHttpServer::handleVirtualRemoteSend(RequestContext& request) {
  JsonObject body = request.getJsonBody().as<JsonObject>();

  uint16_t devId = 0x125C;
  if (body.containsKey("device_id") && !body["device_id"].isNull()) {
    if (body["device_id"].is<const char*>()) {
      const char* s = body["device_id"];
      devId = static_cast<uint16_t>(strtoul(s, nullptr, (strncmp(s, "0x", 2) == 0 || strncmp(s, "0X", 2) == 0) ? 16 : 10));
    } else {
      devId = body["device_id"].as<uint16_t>();
    }
  } else if (body.containsKey("hex") || body.containsKey("hex_id")) {
    const char* hexStr = body["hex"] | (body["hex_id"] | "");
    if (hexStr && hexStr[0] != '\0') {
      devId = static_cast<uint16_t>(strtoul(hexStr, nullptr, 16));
    }
  }

  String rType = "";
  if (body.containsKey("remote_type")) rType = body["remote_type"].as<String>();
  else if (body.containsKey("protocol")) rType = body["protocol"].as<String>();
  else if (body.containsKey("type")) rType = body["type"].as<String>();

  if (rType.length() == 0) {
    const RegisteredRemote* reg = RemoteRegistry::instance().find(devId);
    rType = (reg != nullptr && reg->remoteType.length() > 0) ? reg->remoteType : String("fut089");
  }

  uint8_t grp = 1;
  if (body.containsKey("group_id") && !body["group_id"].isNull()) {
    grp = body["group_id"].as<uint8_t>();
  } else if (body.containsKey("zone") && !body["zone"].isNull()) {
    grp = body["zone"].as<uint8_t>();
  }

  String action = body["action"] | (body["command"] | "on");
  int32_t val = body["value"] | (body["arg"] | 0);
  String padKey = body["pad_key"] | (body["slot"] | "");

  RemoteRegistry::instance().virtualSend(devId, rType, grp, action, val, padKey);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, APPLICATION_JSON, "{\"success\":true}");
}

static void clearGroupStateFiles() {
#ifdef ESP32
  std::vector<String> toRemove;
  File rootDir = ProjectFS.open("/");
  if (rootDir && rootDir.isDirectory()) {
    File f = rootDir.openNextFile();
    while (f) {
      String nm = String(f.name());
      if (nm.startsWith("/group_states/") || nm.startsWith("group_states/")) {
        toRemove.push_back(nm.startsWith("/") ? nm : (String("/") + nm));
      }
      f.close();
      f = rootDir.openNextFile();
    }
    rootDir.close();
  }
  for (const auto& p : toRemove) {
    ProjectFS.remove(p.c_str());
  }
#else
  Dir dir = ProjectFS.openDir("group_states/");
  while (dir.next()) {
    ProjectFS.remove(dir.fileName());
  }
#endif
}

void MiLightHttpServer::handleDayZeroReset(RequestContext& request) {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store, no-cache, must-revalidate");

  JsonVariant bodyVar = request.getJsonBody();
  JsonObject body = bodyVar.as<JsonObject>();
  const char* mode = body["mode"] | "";
  const char* confirm = body["confirm"] | "";

  const bool validMode = (strcmp(mode, "soft_day_zero") == 0 || strcmp(mode, "factory_wipe") == 0);
  if (!validMode || strcmp(confirm, "RESET") != 0) {
    server.send(400, APPLICATION_JSON, "{\"ok\":false,\"error\":\"Confirmation RESET and valid mode required\"}");
    return;
  }

  for (auto& kv : settings.groupIdAliases) {
    if (this->stateStore != nullptr) {
      this->stateStore->clear(kv.second.bulbId);
    }
  }
  if (this->stateStore != nullptr) {
    this->stateStore->clearAllPersisted();
  }
  clearGroupStateFiles();
#ifdef ESP32
  esp_task_wdt_reset();
  extern volatile bool g_pauseCore0Radio;
  extern volatile bool g_core0RadioPausedAck;
  g_pauseCore0Radio = true;
  {
    uint32_t w0 = millis();
    while (!g_core0RadioPausedAck && (millis() - w0 < 150UL)) {
      vTaskDelay(1);
    }
  }
#endif

  if (strcmp(mode, "soft_day_zero") == 0) {
    settings.groupIdAliases.clear();
    settings.deletedGroupIdAliases.clear();
    settings.deviceIds.clear();
    settings.zoneBridges.clear();
    settings.groupIdAliasNextId = 1;

    if (ProjectFS.exists(ALIASES_FILE)) ProjectFS.remove(ALIASES_FILE);
    if (ProjectFS.exists(STUDIO_META_FILE)) ProjectFS.remove(STUDIO_META_FILE);
    if (ProjectFS.exists(CUSTOM_MODELS_FILE)) ProjectFS.remove(CUSTOM_MODELS_FILE);
    reloadStudioPlumbRules();

    RemoteRegistry::instance().clearAll(true);
#ifdef ESP32
    esp_task_wdt_reset();
#endif
    saveSettings();
    AboutHelper::refreshFlashUsageCache();
#ifdef ESP32
    g_pauseCore0Radio = false;
#endif

    server.send(200, APPLICATION_JSON, "{\"ok\":true,\"mode\":\"soft_day_zero\",\"lights\":0,\"remotes\":0}");
    return;
  }

  // factory_wipe: erase config, backups, aliases, state files, Wi-Fi NVS, write [] to /remotes.json (avoid 0x125C re-seed), and reboot to setup AP
  if (ProjectFS.exists(SETTINGS_FILE)) ProjectFS.remove(SETTINGS_FILE);
  if (ProjectFS.exists(ALIASES_FILE)) ProjectFS.remove(ALIASES_FILE);
  if (ProjectFS.exists(BACKUP_FILE)) ProjectFS.remove(BACKUP_FILE);
  if (ProjectFS.exists(STUDIO_META_FILE)) ProjectFS.remove(STUDIO_META_FILE);
  if (ProjectFS.exists(CUSTOM_MODELS_FILE)) ProjectFS.remove(CUSTOM_MODELS_FILE);
  RemoteRegistry::instance().clearAll(true);

  server.send(200, APPLICATION_JSON, "{\"ok\":true,\"mode\":\"factory_wipe\",\"rebooting\":true}");
  wsServer.disconnect();
  delay(250);
#ifdef ESP8266
  ESP.eraseConfig();
#elif ESP32
  WiFi.disconnect(true, true);
  delay(500);
#endif
  ESP.restart();
}

// [MLRS_WEB2_BUILD_STAMP: 1797385699]
