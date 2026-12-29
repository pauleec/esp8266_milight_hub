#include <GroupStateStore.h>
#include <MiLightRemoteConfig.h>

GroupStateStore::GroupStateStore(const size_t maxSize, const size_t flushRate)
  : cache(GroupStateCache(maxSize)),
    flushRate(flushRate),
    lastFlush(0),
    lastChangeMs(0)
{ }

void GroupStateStore::setPersistFilter(PersistFilterFn fn) {
  this->persistFilter = fn;
}

GroupState* GroupStateStore::get(const BulbId& id) {
  GroupState* state = cache.get(id);

  if (state == NULL) {
#if STATE_DEBUG
    printf(
      "Couldn't fetch state for 0x%04X / %d / %s in the cache, getting it from persistence\n",
      id.deviceId,
      id.groupId,
      MiLightRemoteConfig::fromType(id.deviceType)->name.c_str()
    );
#endif
    trackEviction();
    GroupState loadedState = GroupState::defaultState(id.deviceType);

    const MiLightRemoteConfig* remoteConfig = MiLightRemoteConfig::fromType(id.deviceType);

    if (remoteConfig == NULL) {
      return NULL;
    }

    persistence.get(id, loadedState);
    state = cache.set(id, loadedState);
  }

  return state;
}

GroupState* GroupStateStore::get(const uint16_t deviceId, const uint8_t groupId, const MiLightRemoteType deviceType) {
  BulbId bulbId(deviceId, groupId, deviceType);
  return get(bulbId);
}

GroupState* GroupStateStore::set(const BulbId &id, const GroupState& state) {
  BulbId otherId(id);
  GroupState* storedState = get(id);
  storedState->patch(state);
  lastChangeMs = millis();

  if (id.groupId == 0) {
    const MiLightRemoteConfig* remote = MiLightRemoteConfig::fromType(id.deviceType);

#ifdef STATE_DEBUG
    Serial.printf_P(PSTR("Fanning out group 0 state for device ID 0x%04X (%d groups in total)\n"), id.deviceId, remote->numGroups);
    state.debugState("group 0 state = ");
#endif

    for (size_t i = 1; i <= remote->numGroups; i++) {
      otherId.groupId = i;

      GroupState* individualState = get(otherId);
      individualState->patch(state);
    }
  } else {
    otherId.groupId = 0;
    GroupState* group0State = get(otherId);

    group0State->clearNonMatchingFields(state);
  }

  return storedState;
}

GroupState* GroupStateStore::set(const uint16_t deviceId, const uint8_t groupId, const MiLightRemoteType deviceType, const GroupState& state) {
  BulbId bulbId(deviceId, groupId, deviceType);
  return set(bulbId, state);
}

void GroupStateStore::clear(const BulbId& bulbId) {
  GroupState* state = get(bulbId);

  if (state != NULL) {
    state->initFields();
    state->patch(GroupState::defaultState(bulbId.deviceType));
    lastChangeMs = millis();
  }
}

void GroupStateStore::clearAllPersisted() {
  ListNode<GroupCacheNode*>* curr = cache.getHead();
  while (curr != NULL) {
    curr->data->state.initFields();
    curr->data->state.patch(GroupState::defaultState(curr->data->id.deviceType));
    curr->data->state.clearDirty();
    curr = curr->next;
  }
  while (evictedIds.size() > 0) {
    evictedIds.shift();
  }
  lastChangeMs = 0;
  persistence.clearAll();
}

void GroupStateStore::trackEviction() {
  if (cache.isFull()) {
    evictedIds.add(cache.getLru());

#ifdef STATE_DEBUG
    BulbId bulbId = evictedIds.getLast();
    printf(
      "Evicting from cache: 0x%04X / %d / %s\n",
      bulbId.deviceId,
      bulbId.groupId,
      MiLightRemoteConfig::fromType(bulbId.deviceType)->name.c_str()
    );
#endif
  }
}

bool GroupStateStore::flush() {
  ListNode<GroupCacheNode*>* curr = cache.getHead();
  bool anythingFlushed = false;

  while (curr != NULL && !anythingFlushed) {
    if (curr->data->state.isDirty()) {
      if (persistFilter && !persistFilter(curr->data->id)) {
        curr->data->state.clearDirty();
        curr = curr->next;
        continue;
      }
      const bool wrote = persistence.set(curr->data->id, curr->data->state);
      curr->data->state.clearDirty();

      if (wrote) {
        anythingFlushed = true;
        break;
      }
    }
    curr = curr->next;
  }

  while (evictedIds.size() > 0 && !anythingFlushed) {
    persistence.clear(evictedIds.shift());
    anythingFlushed = true;
  }

#ifdef ESP32
  if (anythingFlushed) {
    persistence.commit();
  }
#endif
  return anythingFlushed;
}

bool GroupStateStore::flushAll() {
  ListNode<GroupCacheNode*>* curr = cache.getHead();
  bool stagedAny = false;

  while (curr != NULL) {
    if (curr->data->state.isDirty()) {
      if (persistFilter && !persistFilter(curr->data->id)) {
        curr->data->state.clearDirty();
      } else {
        if (persistence.set(curr->data->id, curr->data->state)) {
          stagedAny = true;
        }
        curr->data->state.clearDirty();
      }
    }
    curr = curr->next;
  }

  while (evictedIds.size() > 0) {
    persistence.clear(evictedIds.shift());
    stagedAny = true;
  }

  lastChangeMs = 0;
#ifdef ESP32
  const bool committed = persistence.commit();
  return stagedAny || committed;
#else
  return stagedAny;
#endif
}

void GroupStateStore::limitedFlush() {
  unsigned long now = millis();
#ifdef ESP32
  if (lastChangeMs != 0 &&
      (uint32_t)(now - lastChangeMs) >= 2000UL &&
      (lastFlush == 0 || (uint32_t)(now - lastFlush) >= 2000UL)) {
    if (flushAll()) {
      lastFlush = now;
    }
  }
#else
  if ((uint32_t)(now - lastFlush) >= flushRate) {
    if (flush()) {
      lastFlush = now;
    }
  }
#endif
}
