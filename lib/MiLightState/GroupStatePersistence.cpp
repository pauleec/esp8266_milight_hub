#include <GroupStatePersistence.h>
#include <AboutHelper.h>
#include <FS.h>
#ifdef ESP32
  #include <SPIFFS.h>
#endif
#include "ProjectFS.h"

#ifdef ESP8266
    static const char FILE_PREFIX[] = "group_states/";
#elif ESP32
    static const char FILE_PREFIX[] = "/group_states/";
#endif

void GroupStatePersistence::get(const BulbId &id, GroupState& state) {
  char path[30];
  memset(path, 0, 30);
  buildFilename(id, path);

  if (ProjectFS.exists(path)) {
    File f = ProjectFS.open(path, "r");
    state.load(f);
    f.close();
  }
}

bool GroupStatePersistence::set(const BulbId &id, const GroupState& state) {
#ifdef ESP32
  const uint32_t tot = AboutHelper::getCachedFlashTotal();
  const uint32_t used = AboutHelper::getCachedFlashUsed();
  if (tot > 0 && (used >= tot || (tot - used) < 16384UL)) {
    return false;
  }
#endif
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
}

void GroupStatePersistence::clear(const BulbId &id) {
  char path[30];
  buildFilename(id, path);

  if (ProjectFS.exists(path)) {
    ProjectFS.remove(path);
    AboutHelper::refreshFlashUsageCache();
  }
}

char* GroupStatePersistence::buildFilename(const BulbId &id, char *buffer) {
  uint32_t compactId = id.getCompactId();
  return buffer + sprintf(buffer, "%s%x", FILE_PREFIX, compactId);
}
