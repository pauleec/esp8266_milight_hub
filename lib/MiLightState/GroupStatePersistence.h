#include <GroupState.h>

#ifndef _GROUP_STATE_PERSISTENCE_H
#define _GROUP_STATE_PERSISTENCE_H

class GroupStatePersistence {
public:
  void get(const BulbId& id, GroupState& state);
  bool set(const BulbId& id, const GroupState& state);
  bool commit();

  void clear(const BulbId& id);
  void clearAll();

private:

  static char* buildFilename(const BulbId& id, char* buffer);
};

#endif
