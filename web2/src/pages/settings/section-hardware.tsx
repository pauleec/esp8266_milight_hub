import * as React from "react";
import { useFormContext } from "react-hook-form";
import { NavChildProps } from "@/components/ui/sidebar-pill-nav";
import { useSettings } from "@/lib/settings";
import { useI18n } from "@/lib/i18n";
import { FieldSection, FieldSections, Settings } from "./form-components";

export const HardwareSettings: React.FC<NavChildProps<"hardware">> = () => {
  const form = useFormContext<Settings>();
  const { about } = useSettings();
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const radioType = form.watch("radio_interface_type");
  const watchedLedPin = Number(form.watch("led_pin") ?? 2);
  const absLedPin = watchedLedPin < -1 ? Math.abs(watchedLedPin) : watchedLedPin;
  const isUnsafeLedPin = absLedPin === 1 || absLedPin === 3 || (absLedPin >= 6 && absLedPin <= 11) || absLedPin >= 34;
  const isPan211 =
    radioType === "pan211" ||
    Boolean((about as any)?.pan211?.enabled && radioType !== "nRF24" && radioType !== "LT8900");
  const isSingleTdd =
    (about as any)?.radio_topology === "single_tdd" || Boolean((about as any)?.tdd_active);

  return (
    <FieldSections>
      {isPan211 ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-100">
            {isZh
              ? "⚠️ 请勿使用 ESP32 启动脚 GPIO 12 (MTDI)，否则可能导致模块无法正常启动。"
              : "⚠️ Never use ESP32 boot strap GPIO 12 (MTDI) for radio pins."}
          </div>
          {isSingleTdd && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-100">
              {isZh
                ? "PAN211x (单射频 3 线 SPI · CSN 5 / SCK 18 / SDA 23) — HSPI 引脚 27/14/13 未使用，可自由分配。"
                : "PAN211x (Single-Radio 3-Wire SPI · CSN 5 / SCK 18 / SDA 23) — HSPI pins 27/14/13 are unused & free."}
            </div>
          )}
          <FieldSection
            title={
              isSingleTdd
                ? (isZh ? "📡 Radio 1 (VSPI · 单射频 TX + 24/7 RX)" : "📡 Radio 1 (VSPI · Single-Radio TX + 24/7 RX)")
                : (isZh ? "📡 Radio 1 (VSPI · 主发射)" : "📡 Radio 1 (VSPI · Primary)")
            }
            fields={["pan211_csn_pin", "pan211_sck_pin", "pan211_data_pin"]}
            fieldNames={{
              pan211_csn_pin: "R1 CSN (default 5)",
              pan211_sck_pin: "R1 SCK (default 18)",
              pan211_data_pin: "R1 DATA (default 23)",
            }}
          />
          {!isSingleTdd && (
            <FieldSection
              title={isZh ? "📶 Radio 2 (HSPI · 连续监听)" : "📶 Radio 2 (HSPI · Listener)"}
              fields={["pan211_r2_csn_pin", "pan211_r2_sck_pin", "pan211_r2_data_pin"]}
              fieldNames={{
                pan211_r2_csn_pin: "R2 CSN (default 27)",
                pan211_r2_sck_pin: "R2 SCK (default 14)",
                pan211_r2_data_pin: "R2 DATA (default 13)",
              }}
            />
          )}
        </div>
      ) : (
        <FieldSection
          title="⚙️ Radio Pins"
          fields={["ce_pin", "csn_pin", "reset_pin"]}
          fieldNames={{
            ce_pin: "Chip Enable (CE) Pin",
            csn_pin: "Chip Select Not (CSN) Pin",
            reset_pin: "Reset Pin",
          }}
        />
      )}
      <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-950 dark:text-cyan-100">
        {isZh
          ? "长按 Wi-Fi 重置键 10 秒 -> 状态 LED 闪烁 3 次 -> 清除 Wi-Fi 并进入 AP 配网模式（保留全部已配对灯具与遥控器）。"
          : "Hold Reset Button 10s -> Status LED blinks 3x -> Clears Wi-Fi & enters AP Setup Mode (keeps all lights & remotes)."}
      </div>
      {isUnsafeLedPin && (
        <div
          data-unsafe-led-warning="1"
          className="rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-950 dark:text-amber-100"
        >
          {isZh
            ? `GPIO ${absLedPin} 不能作为 ESP32 状态 LED 输出（避开串口 1/3、Flash 6-11 及仅输入 34-39），固件将自动禁用 LED 输出。`
            : `GPIO ${absLedPin} is unsafe for ESP32 LED output (avoid UART 1/3, Flash 6-11, and input-only 34-39). Firmware automatically disables it.`}
        </div>
      )}
      <FieldSection
        title={isZh ? "🔘 Wi-Fi 重置按键" : "🔘 Wi-Fi Reset Button"}
        fields={["wifi_reset_button_pin", "wifi_reset_button_active_low"]}
        fieldNames={{
          wifi_reset_button_pin: isZh ? "重置按键 GPIO（0 = BOOT，-1 = 禁用）" : "Reset Button GPIO (0 = BOOT, -1 = Off)",
          wifi_reset_button_active_low: isZh ? "低电平有效上拉（按下接地）" : "Active-Low Pull-Up (Press to GND)",
        }}
      />
      <FieldSection
        title={isZh ? "💡 状态指示灯 (LED)" : "💡 Status LED"}
        fields={[
          "led_pin",
          "led_invert",
          "led_mode_operating",
          "led_mode_packet",
          "led_mode_wifi_config",
          "led_mode_wifi_failed",
          "led_mode_packet_count",
        ]}
        fieldNames={{
          led_pin: isZh ? "状态 LED GPIO（默认 2，-1 = 禁用）" : "Status LED GPIO (default 2, -1 = Off)",
          led_invert: isZh ? "反转 LED 极性（低电平点亮）" : "Invert LED Polarity (Active-Low)",
          led_mode_operating: "LED Mode: Idle",
          led_mode_packet: "LED Mode: Packet Sent/Received",
          led_mode_wifi_config: "LED Mode: WiFi in Config Mode",
          led_mode_wifi_failed: "LED Mode: WiFi Connection Failed",
          led_mode_packet_count: "LED Packet Blink Count",
        }}
      />
    </FieldSections>
  );
};
