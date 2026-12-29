#include <GroupStatePersistence.h>
#include <AboutHelper.h>
#include <FS.h>
#ifdef ESP32
  #include <SPIFFS.h>
  #include <nvs.h>
  #include <cstddef>
  #include <cstring>
#endif
#include "ProjectFS.h"

#ifdef ESP8266
    static const char FILE_PREFIX[] = "group_states/";
#elif ESP32
    static const char FILE_PREFIX[] = "/group_states/";
    static const char NVS_NS[] = "ml_gstate";
    static const char NVS_KEY[] = "tbl";
    static constexpr size_t NVS_MAX_ENTRIES = 48;
    static constexpr uint32_t NVS_TABLE_MAGIC = 0x4D4C5331UL; // "MLS1"
    static constexpr uint16_t NVS_TABLE_VERSION = 1;

    struct NvsStateEntry {
      uint32_t cid;
      uint32_t raw0;
      uint32_t raw1;
    };

    struct NvsStateTable {
      uint32_t magic;
      uint16_t version;
      uint16_t count;
      NvsStateEntry entries[NVS_MAX_ENTRIES];
    };

    static NvsStateTable s_nvsTbl = { NVS_TABLE_MAGIC, NVS_TABLE_VERSION, 0, {} };
    static bool s_nvsLoaded = false;
    static bool s_nvsDirty = false;

    static void ensureNvsLoaded() {
      if (s_nvsLoaded) return;
      s_nvsLoaded = true;
      s_nvsTbl.magic = NVS_TABLE_MAGIC;
      s_nvsTbl.version = NVS_TABLE_VERSION;
      s_nvsTbl.count = 0;

      nvs_handle_t h;
      esp_err_t err = nvs_open(NVS_NS, NVS_READONLY, &h);
      if (err != ESP_OK) {
        if (err != ESP_ERR_NVS_NOT_FOUND) {
          Serial.printf("[NVS-GSTATE] open RO err=0x%x\n", (unsigned)err);
        }
        return;
      }

      size_t sz = sizeof(NvsStateTable);
      NvsStateTable tmp;
      memset(&tmp, 0, sizeof(tmp));
      err = nvs_get_blob(h, NVS_KEY, &tmp, &sz);
      nvs_close(h);

      const size_t hdrSz = offsetof(NvsStateTable, entries);
      if (err == ESP_OK && sz >= hdrSz &&
          tmp.magic == NVS_TABLE_MAGIC &&
          tmp.version == NVS_TABLE_VERSION &&
          tmp.count <= NVS_MAX_ENTRIES) {
        const size_t expected = hdrSz + (size_t)tmp.count * sizeof(NvsStateEntry);
        if (sz >= expected) {
          memcpy(&s_nvsTbl, &tmp, expected);
        }
      }
    }
#endif

void GroupStatePersistence::get(const BulbId &id, GroupState& state) {
#ifdef ESP32
  ensureNvsLoaded();
  const uint32_t cid = id.getCompactId();
  for (uint16_t i = 0; i < s_nvsTbl.count; i++) {
    if (s_nvsTbl.entries[i].cid == cid) {
      const uint32_t raw[2] = { s_nvsTbl.entries[i].raw0, s_nvsTbl.entries[i].raw1 };
      state.setRawData(raw);
      return;
    }
  }
  return;
#else
  char path[30];
  memset(path, 0, 30);
  buildFilename(id, path);

  if (ProjectFS.exists(path)) {
    File f = ProjectFS.open(path, "r");
    state.load(f);
    f.close();
  }
#endif
}

bool GroupStatePersistence::set(const BulbId &id, const GroupState& state) {
#ifdef ESP32
  ensureNvsLoaded();
  GroupState cleanCopy = state;
  cleanCopy.clearDirty();
  cleanCopy.clearMqttDirty();
  uint32_t raw[2] = { 0, 0 };
  cleanCopy.getRawData(raw);
  const uint32_t cid = id.getCompactId();

  for (uint16_t i = 0; i < s_nvsTbl.count; i++) {
    if (s_nvsTbl.entries[i].cid == cid) {
      if (s_nvsTbl.entries[i].raw0 == raw[0] && s_nvsTbl.entries[i].raw1 == raw[1]) {
        return false;
      }
      s_nvsTbl.entries[i].raw0 = raw[0];
      s_nvsTbl.entries[i].raw1 = raw[1];
      s_nvsDirty = true;
      return true;
    }
  }

  if (s_nvsTbl.count >= NVS_MAX_ENTRIES) {
    memmove(&s_nvsTbl.entries[0], &s_nvsTbl.entries[1], (NVS_MAX_ENTRIES - 1) * sizeof(NvsStateEntry));
    s_nvsTbl.count = NVS_MAX_ENTRIES - 1;
  }
  s_nvsTbl.entries[s_nvsTbl.count++] = { cid, raw[0], raw[1] };
  s_nvsDirty = true;
  return true;
#else
  char path[30];
  memset(path, 0, 30);
  buildFilename(id, path);

  // Skip writing unchanged 8-byte state files to avoid SPIFFS wear & fragmentation
  if (ProjectFS.exists(path)) {
    File rf = ProjectFS.open(path, "r");
    if (rf) {
      const size_t sz = rf.size();
      bool same = false;
      if (sz == 8) {
        GroupState existing;
        existing.load(rf);
        same = existing.isEqualIgnoreDirty(state);
      }
      rf.close();
      if (same) {
        return false;
      }
    }
  }

  File f = ProjectFS.open(path, "w");
  if (!f) return false;
  state.dump(f);
  f.flush();
  f.close();
  AboutHelper::refreshFlashUsageCache();
  return true;
#endif
}

bool GroupStatePersistence::commit() {
#ifdef ESP32
  if (!s_nvsDirty) return false;
  nvs_handle_t h;
  esp_err_t err = nvs_open(NVS_NS, NVS_READWRITE, &h);
  if (err != ESP_OK) {
    Serial.printf("[NVS-GSTATE] open RW err=0x%x\n", (unsigned)err);
    return false;
  }
  const size_t writeLen = offsetof(NvsStateTable, entries) + (size_t)s_nvsTbl.count * sizeof(NvsStateEntry);
  err = nvs_set_blob(h, NVS_KEY, &s_nvsTbl, writeLen);
  if (err == ESP_OK) {
    err = nvs_commit(h);
  }
  nvs_close(h);
  if (err != ESP_OK) {
    Serial.printf("[NVS-GSTATE] commit err=0x%x\n", (unsigned)err);
    return false;
  }
  s_nvsDirty = false;
  return true;
#else
  return false;
#endif
}

void GroupStatePersistence::clear(const BulbId &id) {
#ifdef ESP32
  ensureNvsLoaded();
  const uint32_t cid = id.getCompactId();
  for (uint16_t i = 0; i < s_nvsTbl.count; i++) {
    if (s_nvsTbl.entries[i].cid == cid) {
      if (i + 1 < s_nvsTbl.count) {
        memmove(&s_nvsTbl.entries[i], &s_nvsTbl.entries[i + 1], (s_nvsTbl.count - i - 1) * sizeof(NvsStateEntry));
      }
      s_nvsTbl.count--;
      s_nvsDirty = true;
      commit();
      return;
    }
  }
#else
  char path[30];
  buildFilename(id, path);

  if (ProjectFS.exists(path)) {
    ProjectFS.remove(path);
    AboutHelper::refreshFlashUsageCache();
  }
#endif
}

void GroupStatePersistence::clearAll() {
#ifdef ESP32
  s_nvsLoaded = true;
  s_nvsDirty = false;
  s_nvsTbl.magic = NVS_TABLE_MAGIC;
  s_nvsTbl.version = NVS_TABLE_VERSION;
  s_nvsTbl.count = 0;
  memset(s_nvsTbl.entries, 0, sizeof(s_nvsTbl.entries));

  nvs_handle_t h;
  esp_err_t err = nvs_open(NVS_NS, NVS_READWRITE, &h);
  if (err == ESP_OK) {
    nvs_erase_all(h);
    nvs_commit(h);
    nvs_close(h);
  }
#endif
}

char* GroupStatePersistence::buildFilename(const BulbId &id, char *buffer) {
  uint32_t compactId = id.getCompactId();
  return buffer + sprintf(buffer, "%s%x", FILE_PREFIX, compactId);
}
