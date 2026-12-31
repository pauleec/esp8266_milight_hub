#include <Arduino.h>
#include <string.h>

#ifndef _LED_STATUS_H
#define _LED_STATUS_H

class LEDStatus {
  public:
    enum class LEDMode {
      Off,
      SlowToggle,
      FastToggle,
      SlowBlip,
      FastBlip,
      Flicker,
      On,
      Unknown
    };
    LEDStatus(int8_t ledPin, bool invert = false);
    void changePin(int8_t ledPin, bool invert = false);
    void continuous(LEDMode mode);
    void continuous(uint16_t ledOffMs, uint16_t ledOnMs);
    void oneshot(LEDMode mode, uint8_t count = 1);
    void oneshot(uint16_t ledOffMs, uint16_t ledOnMs, uint8_t count = 1);
    uint8_t blinkBlocking(uint8_t count, uint16_t onMs, uint16_t offMs, uint16_t preGapMs = 150);

    static String LEDModeToString(LEDMode mode);
    static LEDMode stringToLEDMode(String mode);
    static bool isSafeOutputPin(int8_t absPin);

    void handle();

  private:
    void _modeToTime(LEDMode mode, uint16_t& ledOffMs, uint16_t& ledOnMs);
    uint8_t _pinState(uint8_t val);
    uint8_t _ledPin;
    bool _inverse = false;
    bool _enabled = false;

    uint16_t _continuousOffMs = 1000;
    uint16_t _continuousOnMs = 0;
    bool _continuousCurrentlyOn = false;

    uint16_t _oneshotOffMs;
    uint16_t _oneshotOnMs;
    uint8_t _oneshotCountRemaining = 0;
    bool _oneshotCurrentlyOn = false;

    unsigned long _timer = 0;
};

#endif