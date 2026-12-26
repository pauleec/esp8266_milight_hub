//
// Created by chris on 9/18/2023.
//

#include <BackupManager.h>
#ifdef ESP32
  #include <SPIFFS.h>
#endif
#include <ProjectFS.h>
#include <StreamUtils.h>

const uint8_t BackupManager::SETTINGS_BACKUP_V1 = 1;
const uint8_t BackupManager::SETTINGS_BACKUP_VERSION = 2;
const uint32_t BackupManager::SETTINGS_MAGIC_HEADER = 0x92A7C300 | SETTINGS_BACKUP_VERSION;

static constexpr uint32_t MAX_BACKUP_SECTION_BYTES = 49152UL;

static void writeLengthPrefixedBytes(Stream& stream, const uint8_t* data, uint32_t len) {
  stream.write(reinterpret_cast<const uint8_t*>(&len), sizeof(len));
  if (len > 0 && data != nullptr) {
    stream.write(data, len);
  }
}

static void writeSpiffsFileSection(Stream& stream, const char* path, const char* fallbackStr) {
  if (ProjectFS.exists(path)) {
    File f = ProjectFS.open(path, "r");
    if (f) {
      uint32_t sz = static_cast<uint32_t>(f.size());
      if (sz > 0 && sz <= MAX_BACKUP_SECTION_BYTES) {
        stream.write(reinterpret_cast<const uint8_t*>(&sz), sizeof(sz));
        uint8_t buf[256];
        uint32_t rem = sz;
        while (rem > 0) {
          size_t toRead = rem > sizeof(buf) ? sizeof(buf) : rem;
          size_t n = f.read(buf, toRead);
          if (n == 0) break;
          stream.write(buf, n);
          rem -= n;
        }
        f.close();
        return;
      }
      f.close();
    }
  }
  uint32_t fbLen = static_cast<uint32_t>(strlen(fallbackStr));
  writeLengthPrefixedBytes(stream, reinterpret_cast<const uint8_t*>(fallbackStr), fbLen);
}

static bool readLengthPrefixedToFile(Stream& stream, const char* path, bool required) {
  if (stream.available() < static_cast<int>(sizeof(uint32_t))) {
    return !required;
  }
  uint32_t len = 0;
  if (stream.readBytes(reinterpret_cast<char*>(&len), sizeof(len)) != sizeof(len)) {
    return !required;
  }
  if (len > MAX_BACKUP_SECTION_BYTES) {
    return false;
  }
  File f = ProjectFS.open(path, "w");
  if (!f) {
    return false;
  }
  uint8_t buf[256];
  uint32_t rem = len;
  while (rem > 0) {
    size_t want = rem > sizeof(buf) ? sizeof(buf) : rem;
    size_t got = stream.readBytes(reinterpret_cast<char*>(buf), want);
    if (got == 0) {
      f.close();
      return false;
    }
    f.write(buf, got);
    rem -= got;
  }
  f.flush();
  f.close();
  return true;
}

void BackupManager::createBackup(const Settings& settings, Stream& stream) {
  stream.write(reinterpret_cast<const char*>(&SETTINGS_MAGIC_HEADER), sizeof(SETTINGS_MAGIC_HEADER));

  GroupAlias::saveAliases(stream, settings.groupIdAliases);

  // Section 1: serialized settings JSON
  String settingsJson;
  settingsJson.reserve(2048);
  struct StringPrint : public Print {
    String& s;
    explicit StringPrint(String& out) : s(out) {}
    size_t write(uint8_t c) override { s += static_cast<char>(c); return 1; }
    size_t write(const uint8_t* buffer, size_t size) override {
      for (size_t i = 0; i < size; i++) s += static_cast<char>(buffer[i]);
      return size;
    }
  } sp(settingsJson);
  settings.serialize(sp);
  writeLengthPrefixedBytes(stream, reinterpret_cast<const uint8_t*>(settingsJson.c_str()), static_cast<uint32_t>(settingsJson.length()));

  // Sections 2..4: RemoteRegistry + Studio metadata + Custom models
  writeSpiffsFileSection(stream, "/remotes.json", "[]");
  writeSpiffsFileSection(stream, "/studio_meta.json", "{}");
  writeSpiffsFileSection(stream, "/custom_models.json", "[]");
}

BackupManager::RestoreStatus BackupManager::restoreBackup(Settings& settings, Stream& stream, bool preserveHardwarePins) {
  uint32_t magicHeader = 0;
  if (stream.readBytes(reinterpret_cast<char*>(&magicHeader), sizeof(magicHeader)) != sizeof(magicHeader)) {
    return BackupManager::RestoreStatus::INVALID_HEADER;
  }

  // Check upper 24 bits of magic header
  if ((magicHeader & 0xFFFFFF00) != (SETTINGS_MAGIC_HEADER & 0xFFFFFF00)) {
    Serial.printf_P(PSTR("ERROR: invalid backup file header. expected %08X but got %08X\n"), SETTINGS_MAGIC_HEADER & 0xFFFFFF00, magicHeader & 0xFFFFFF00);
    return BackupManager::RestoreStatus::INVALID_HEADER;
  }

  // Accept both legacy v1 and full v2 backups
  const uint8_t version = static_cast<uint8_t>(magicHeader & 0xFF);
  if (version != SETTINGS_BACKUP_V1 && version != SETTINGS_BACKUP_VERSION) {
    Serial.printf_P(PSTR("ERROR: invalid settings file version. expected 1 or %d but got %d\n"), SETTINGS_BACKUP_VERSION, version);
    return BackupManager::RestoreStatus::INVALID_VERSION;
  }

  // Snapshot active hardware pins/radio/static-IP before resetting settings
  Settings hwSnap = settings;

  // Reset settings to default
  settings = Settings();

  Serial.printf_P(PSTR("Restoring v%d %d byte backup (preservePins=%d)\n"), version, stream.available(), preserveHardwarePins ? 1 : 0);
  GroupAlias::loadAliases(stream, settings.groupIdAliases);

  // Consume optional trailing null terminator after last alias
  if (stream.available() && stream.peek() == 0) {
    stream.read();
  }

  // Persist restored aliases
  settings.save();

  if (version == SETTINGS_BACKUP_V1) {
    File f = ProjectFS.open(SETTINGS_FILE, "w");
    if (!f) {
      Serial.println(F("Opening settings file failed"));
      return BackupManager::RestoreStatus::INVALID_FILE;
    }
    WriteBufferingStream bufferedStream(f, 128);
    while (stream.available()) {
      bufferedStream.write(stream.read());
    }
    bufferedStream.flush();
    f.close();
  } else {
    if (!readLengthPrefixedToFile(stream, SETTINGS_FILE, true)) {
      return BackupManager::RestoreStatus::INVALID_SETTINGS;
    }
    if (!readLengthPrefixedToFile(stream, "/remotes.json", false)) {
      return BackupManager::RestoreStatus::INVALID_FILE;
    }
    if (ProjectFS.exists("/remotes.bak")) {
      ProjectFS.remove("/remotes.bak");
    }
    readLengthPrefixedToFile(stream, "/studio_meta.json", false);
    readLengthPrefixedToFile(stream, "/custom_models.json", false);
  }

  // Reload settings and re-apply hardware pins by default (safe cross-radio migration)
  Settings::load(settings);
  if (preserveHardwarePins) {
    settings.copyHardwarePinsFrom(hwSnap);
  }
  settings.save();

  return BackupManager::RestoreStatus::OK;
}
