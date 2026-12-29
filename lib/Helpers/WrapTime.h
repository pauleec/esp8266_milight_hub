#pragma once
#include <stdint.h>

// Wrap-safe unsigned elapsed-time checks for 32-bit millis() and micros().
// Safe across both 2^31 (0x7FFFFFFF -> 0x80000000) and 2^32 (0xFFFFFFFF -> 0x00000000) boundaries.
static inline bool timeElapsedWithin(uint32_t now, uint32_t start, uint32_t duration) {
  return (uint32_t)(now - start) < duration;
}

static inline bool timeElapsedAtLeast(uint32_t now, uint32_t start, uint32_t duration) {
  return (uint32_t)(now - start) >= duration;
}
