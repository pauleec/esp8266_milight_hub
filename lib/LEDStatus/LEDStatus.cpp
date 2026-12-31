#include <LEDStatus.h>

#ifdef ESP32
#include <esp_task_wdt.h>
#endif

bool LEDStatus::isSafeOutputPin(int8_t absPin) {
  if (absPin <= 0) return false;
#ifdef ESP32
  // Disallow UART0 (1, 3), SPI flash (6..11), and input-only pins (34..39)
  if (absPin == 1 || absPin == 3 || (absPin >= 6 && absPin <= 11) || absPin >= 34) {
    return false;
  }
#endif
  return true;
}

// constructor defines which pin the LED is attached to
LEDStatus::LEDStatus(int8_t ledPin, bool invert) {
  int8_t candidate = 0;
  bool candInverse = invert;
  if (ledPin < -1) {
    // Legacy negative-pin convention (e.g. -2 => GPIO 2 active-low)
    candidate = (int8_t)(-ledPin);
    candInverse = true;
  } else if (ledPin >= 1) {
    candidate = ledPin;
  }
  if (isSafeOutputPin(candidate)) {
    _ledPin = (uint8_t)candidate;
    _inverse = candInverse;
    _enabled = true;
  } else {
    _enabled = false;
    _ledPin = 0;
    _inverse = invert;
  }
  if (_enabled) {
    pinMode(_ledPin, OUTPUT);
    digitalWrite(_ledPin, _pinState(LOW));
  }
  _timer = millis();
}

// change pin at runtime
void LEDStatus::changePin(int8_t ledPin, bool invert) {
  bool nextEnabled = false;
  uint8_t nextPin = 0;
  bool nextInverse = invert;
  int8_t candidate = 0;

  if (ledPin < -1) {
    candidate = (int8_t)(-ledPin);
    nextInverse = true;
  } else if (ledPin >= 1) {
    candidate = ledPin;
    nextInverse = invert;
  }
  if (isSafeOutputPin(candidate)) {
    nextPin = (uint8_t)candidate;
    nextEnabled = true;
  }

  if ((nextEnabled != _enabled) || (nextPin != _ledPin) || (nextInverse != _inverse)) {
    if (_enabled) {
      digitalWrite(_ledPin, _pinState(LOW));
    }
    _enabled = nextEnabled;
    _ledPin = nextPin;
    _inverse = nextInverse;
    if (_enabled) {
      pinMode(_ledPin, OUTPUT);
      digitalWrite(_ledPin, _pinState(LOW));
    }
  }
}


// identify how to flash the LED by mode, continuously until changed
void LEDStatus::continuous(LEDStatus::LEDMode mode) {
  uint16_t ledOffMs, ledOnMs;
  _modeToTime(mode, ledOffMs, ledOnMs);
  continuous(ledOffMs, ledOnMs);
}

// identify how to flash the LED by on/off times (in ms), continuously until changed
void LEDStatus::continuous(uint16_t ledOffMs, uint16_t ledOnMs) {
  _continuousOffMs = ledOffMs;
  _continuousOnMs = ledOnMs;
  _continuousCurrentlyOn = false;
  // reset LED to off
  if (_enabled) {
    digitalWrite(_ledPin, _pinState(LOW));
  }
  // restart timer
  _timer = millis();
}

// identify a one-shot LED action (overrides continuous until done) by mode
void LEDStatus::oneshot(LEDStatus::LEDMode mode, uint8_t count) {
  uint16_t ledOffMs, ledOnMs;
  _modeToTime(mode, ledOffMs, ledOnMs);
  oneshot(ledOffMs, ledOnMs, count);
}

// identify a one-shot LED action (overrides continuous until done) by times (in ms)
void LEDStatus::oneshot(uint16_t ledOffMs, uint16_t ledOnMs, uint8_t count) {
  _oneshotOffMs = ledOffMs;
  _oneshotOnMs = ledOnMs;
  _oneshotCountRemaining = count;
  _oneshotCurrentlyOn = false;
  // reset LED to off
  if (_enabled) {
    digitalWrite(_ledPin, _pinState(LOW));
  }
  // restart timer
  _timer = millis();
}

uint8_t LEDStatus::blinkBlocking(uint8_t count, uint16_t onMs, uint16_t offMs, uint16_t preGapMs) {
  auto sleepFeed = [](uint16_t ms) {
    uint32_t t0 = millis();
    while ((uint32_t)(millis() - t0) < ms) {
#ifdef ESP32
      esp_task_wdt_reset();
#endif
      delay(10);
    }
  };
  if (_enabled) {
    digitalWrite(_ledPin, _pinState(LOW));
  }
  if (preGapMs > 0) sleepFeed(preGapMs);
  for (uint8_t i = 0; i < count; ++i) {
    if (_enabled) digitalWrite(_ledPin, _pinState(HIGH));
    sleepFeed(onMs);
    if (_enabled) digitalWrite(_ledPin, _pinState(LOW));
    sleepFeed(offMs);
  }
  _timer = millis();
  return count;
}

// call this function in your loop - it will return quickly after calculating if any changes need to
// be made to the pin to flash the LED
void LEDStatus::LEDStatus::handle() {
  // is a pin defined?
  if (!_enabled || _ledPin == 0) {
    return;
  }

  const unsigned long now = millis();
  // are we currently running a one-shot?
  if (_oneshotCountRemaining > 0) {
      if (_oneshotCurrentlyOn) {
          if ((unsigned long)(now - _timer) >= _oneshotOnMs) {
              if (_oneshotOffMs > 0) {
                  digitalWrite(_ledPin, _pinState(LOW));
              }
              _oneshotCurrentlyOn = false;
              --_oneshotCountRemaining;
              if (_oneshotCountRemaining == 0) {
                  _continuousCurrentlyOn = false;
              }
              _timer = now;
          }
      } else {
          if ((unsigned long)(now - _timer) >= _oneshotOffMs) {
            if (_oneshotOnMs > 0) {
                digitalWrite(_ledPin, _pinState(HIGH));
            }
            _oneshotCurrentlyOn = true;
            _timer = now;
          }
      }
  } else {
    // operate using continuous
    if (_continuousCurrentlyOn) {
      if ((unsigned long)(now - _timer) >= _continuousOnMs) {
        if (_continuousOffMs > 0) {
          digitalWrite(_ledPin, _pinState(LOW));
        }
        _continuousCurrentlyOn = false;
        _timer = now;
      }
    } else {
      if ((unsigned long)(now - _timer) >= _continuousOffMs) {
        if (_continuousOnMs > 0) {
          digitalWrite(_ledPin, _pinState(HIGH));
        }
        _continuousCurrentlyOn = true;
        _timer = now;
      }
    }
  }
}

// helper function to convert an LEDMode enum to a string
String LEDStatus::LEDModeToString(LEDStatus::LEDMode mode) {
  switch (mode) {
    case LEDStatus::LEDMode::Off:
      return "Off";
    case LEDStatus::LEDMode::SlowToggle:
      return "Slow toggle";
    case LEDStatus::LEDMode::FastToggle:
      return "Fast toggle";
    case LEDStatus::LEDMode::SlowBlip:
      return "Slow blip";
    case LEDStatus::LEDMode::FastBlip:
      return "Fast blip";
    case LEDStatus::LEDMode::Flicker:
      return "Flicker";
    case LEDStatus::LEDMode::On:
      return "On";
    default:
      return "Unknown";
  }
}

// helper function to convert a string to an LEDMode enum (note, mismatch returns LedMode::Unknown)
LEDStatus::LEDMode LEDStatus::stringToLEDMode(String mode) {
  if (mode == "Off")
    return LEDStatus::LEDMode::Off;
  if (mode == "Slow toggle")
    return LEDStatus::LEDMode::SlowToggle;
  if (mode == "Fast toggle")
    return LEDStatus::LEDMode::FastToggle;
  if (mode == "Slow blip")
    return LEDStatus::LEDMode::SlowBlip;
  if (mode == "Fast blip")
    return LEDStatus::LEDMode::FastBlip;
  if (mode == "Flicker")
    return LEDStatus::LEDMode::Flicker;
  if (mode == "On")
    return LEDStatus::LEDMode::On;
  // unable to match...
  return LEDStatus::LEDMode::Unknown;
}


// private helper converts mode to on/off times in ms
void LEDStatus::_modeToTime(LEDStatus::LEDMode mode, uint16_t& ledOffMs, uint16_t& ledOnMs) {
  switch (mode) {
    case LEDMode::Off:
      ledOffMs = 1000;
      ledOnMs = 0;
      break;
    case LEDMode::SlowToggle:
      ledOffMs = 1000;
      ledOnMs = 1000;
      break;
    case LEDMode::FastToggle:
      ledOffMs = 100;
      ledOnMs = 100;
      break;
    case LEDMode::SlowBlip:
      ledOffMs = 1500;
      ledOnMs = 50;
      break;
    case LEDMode::FastBlip:
      ledOffMs = 333;
      ledOnMs = 50;
      break;
    case LEDMode::On:
      ledOffMs = 0;
      ledOnMs = 1000;
      break;
    case LEDMode::Flicker:
      ledOffMs = 50;
      ledOnMs = 30;
      break;
    default:
      Serial.printf_P(PSTR("LEDStatus::_modeToTime: Uknown LED mode %d\n"), mode);
      ledOffMs = 500;
      ledOnMs = 2000;
      break;
  }
}

// private helper to optionally inverse the LED
uint8_t LEDStatus::_pinState(uint8_t val) {
  if (_inverse) {
    return (val == LOW) ? HIGH : LOW;
  }
  return val;
}

