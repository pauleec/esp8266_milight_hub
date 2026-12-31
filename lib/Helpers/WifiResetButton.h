#pragma once

#include <Arduino.h>
#include <stdint.h>

struct WifiResetButtonController {
  static constexpr uint32_t BOOT_LOCKOUT_MS = 3000UL;
  static constexpr uint32_t ARM_UNPRESSED_MS = 250UL;
  static constexpr uint32_t CHATTER_IGNORE_MS = 35UL;
  static constexpr uint32_t CANCEL_RELEASE_MS = 60UL;
  static constexpr uint32_t TRIGGER_HOLD_MS = 10000UL;

  int8_t pin = -1;
  bool activeLow = true;
  bool bootLockoutDone = false;
  bool armed = false;
  bool unpressedTracking = false;
  uint32_t unpressedSinceMs = 0;

  bool holding = false;
  uint32_t pressStartMs = 0;
  bool releaseTracking = false;
  uint32_t releaseStartMs = 0;
  bool triggered = false;
  uint32_t lastSampleMs = 0;

  void configure(int8_t gpioPin, bool isActiveLow) {
    pin = gpioPin;
    activeLow = isActiveLow;
    bootLockoutDone = (millis() >= BOOT_LOCKOUT_MS);
    armed = false;
    unpressedTracking = false;
    unpressedSinceMs = 0;
    holding = false;
    releaseTracking = false;
    triggered = false;
    lastSampleMs = 0;
    if (pin < 0) return;
#ifdef ESP32
    if (pin >= 34 && pin <= 39) {
      pinMode((uint8_t)pin, INPUT);
    } else if (activeLow) {
      pinMode((uint8_t)pin, INPUT_PULLUP);
    } else {
      pinMode((uint8_t)pin, INPUT_PULLDOWN);
    }
#else
    pinMode((uint8_t)pin, activeLow ? INPUT_PULLUP : INPUT);
#endif
  }

  bool readRawPressed() const {
    if (pin < 0) return false;
    int lvl = digitalRead((uint8_t)pin);
    return activeLow ? (lvl == LOW) : (lvl == HIGH);
  }

  bool step(uint32_t nowMs, bool rawPressed, uint32_t& outHeldMs) {
    outHeldMs = 0;
    if (pin < 0 || triggered) return false;
    if (!bootLockoutDone) {
      if (nowMs < BOOT_LOCKOUT_MS) {
        unpressedTracking = false;
        holding = false;
        releaseTracking = false;
        return false;
      }
      bootLockoutDone = true;
    }
    if (!armed) {
      if (!rawPressed) {
        if (!unpressedTracking) {
          unpressedTracking = true;
          unpressedSinceMs = nowMs;
        } else if ((uint32_t)(nowMs - unpressedSinceMs) >= ARM_UNPRESSED_MS) {
          armed = true;
        }
      } else {
        unpressedTracking = false;
      }
      return false;
    }

    if (rawPressed) {
      releaseTracking = false;
      if (!holding) {
        holding = true;
        pressStartMs = nowMs;
      }
      outHeldMs = (uint32_t)(nowMs - pressStartMs);
      if (outHeldMs >= TRIGGER_HOLD_MS) {
        triggered = true;
        return true;
      }
      return false;
    }

    // Released
    if (!holding) return false;
    if (!releaseTracking) {
      releaseTracking = true;
      releaseStartMs = nowMs;
      outHeldMs = (uint32_t)(nowMs - pressStartMs);
      return false;
    }
    uint32_t relDur = (uint32_t)(nowMs - releaseStartMs);
    if (relDur < CHATTER_IGNORE_MS) {
      outHeldMs = (uint32_t)(nowMs - pressStartMs);
      return false;
    }
    if (relDur >= CANCEL_RELEASE_MS) {
      holding = false;
      releaseTracking = false;
      outHeldMs = 0;
      return false;
    }
    outHeldMs = (uint32_t)(nowMs - pressStartMs);
    return false;
  }

  bool pollHardware(uint32_t nowMs, uint32_t& outHeldMs) {
    outHeldMs = 0;
    if (pin < 0 || triggered) return false;
    if ((uint32_t)(nowMs - lastSampleMs) < 15UL) return false;
    lastSampleMs = nowMs;
    return step(nowMs, readRawPressed(), outHeldMs);
  }
};
