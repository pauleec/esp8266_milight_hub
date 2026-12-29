#include <GroupState.h>
#include <GroupStateCache.h>
#include <GroupStatePersistence.h>

#ifndef _GROUP_STATE_STORE_H
#define _GROUP_STATE_STORE_H

class GroupStateStore {
public:
  typedef bool (*PersistFilterFn)(const BulbId&);
#ifdef ESP32
  static constexpr size_t MAX_PERSISTED_STATES = 48;
#else
  static constexpr size_t MAX_PERSISTED_STATES = 24;
#endif

  GroupStateStore(const size_t maxSize, const size_t flushRate);

  void setPersistFilter(PersistFilterFn fn);

  /*
   * Returns the state for the given BulbId.  If accessing state for a valid device
   * (i.e., NOT group 0) and no state exists, its state will be initialized with a
   * default.
   *
   * Otherwise, we return NULL.
   */
  GroupState* get(const BulbId& id);
  GroupState* get(const uint16_t deviceId, const uint8_t groupId, const MiLightRemoteType deviceType);

  /*
   * Sets the state for the given BulbId.  State will be marked as dirty and
   * flushed to persistent storage.
   */
  GroupState* set(const BulbId& id, const GroupState& state);
  GroupState* set(const uint16_t deviceId, const uint8_t groupId, const MiLightRemoteType deviceType, const GroupState& state);

  void clear(const BulbId& id);
  void clearAllPersisted();

  /*
   * Flushes one dirty state (ESP8266) or commits pending changes. Returns true
   * iff anything was flushed.
   */
  bool flush();

  /*
   * Flushes all dirty states and evicted IDs atomically.
   */
  bool flushAll();

  /*
   * Flushes at most one dirty state (or debounced batch on ESP32).
   */
  void limitedFlush();

private:
  GroupStateCache cache;
  GroupStatePersistence persistence;
  LinkedList<BulbId> evictedIds;
  PersistFilterFn persistFilter = nullptr;
  const size_t flushRate;
  unsigned long lastFlush;
  unsigned long lastChangeMs;

  void trackEviction();
};

#endif
