import * as React from "react";
import { NavChildProps } from "@/components/ui/sidebar-pill-nav";
import { useSettings } from "@/lib/settings";
import { useI18n } from "@/lib/i18n";
import { FieldSection, FieldSections } from "./form-components";

export const RadioSettings: React.FC<NavChildProps<"radio">> = () => {
  const { about } = useSettings();
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const a: any = about || {};
  const isPan211 = Boolean(a?.pan211?.enabled);
  const isSingleTdd = a?.radio_topology === "single_tdd" || Boolean(a?.tdd_active);

  return (
    <FieldSections>
      {isPan211 && (
        <div className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
          isSingleTdd
            ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
            : "border-cyan-500/35 bg-cyan-500/10 text-cyan-900 dark:text-cyan-100"
        }`}>
          {isSingleTdd
            ? (isZh
                ? "PAN211x (单射频 3 线 SPI · CSN 5 / SCK 18 / SDA 23 · Fast-TDD)"
                : "PAN211x (Single-Radio 3-Wire SPI · CSN 5 / SCK 18 / SDA 23)")
            : (isZh
                ? "双路 PAN211x (VSPI R1 发射 + HSPI R2 监听)"
                : "Dual-PAN211x (VSPI R1 + HSPI R2)")}
        </div>
      )}
      <FieldSection
        title="📻 Device"
        fields={[
          "radio_interface_type",
          "rf24_power_level",
          "rf24_channels",
          "rf24_listen_channel",
        ]}
      />
      <FieldSection
        title="🔁 Repeats"
        fields={["packet_repeats", "packet_repeats_per_loop", "listen_repeats"]}
      />
      <FieldSection
        title="⏱️ Throttling"
        fields={[
          "packet_repeat_throttle_sensitivity",
          "packet_repeat_throttle_threshold",
          "packet_repeat_minimum",
        ]}
      />
    </FieldSections>
  );
};
