import * as React from "react";
import { NavChildProps } from "@/components/ui/sidebar-pill-nav";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/lib/settings";
import { useI18n } from "@/lib/i18n";
import {
  Activity,
  Cpu,
  HardDrive,
  Radio,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Wifi,
  Archive,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

function decodeResetReason(reason: unknown, isZh: boolean): string {
  const code = Number(reason);
  const mapEn: Record<number, string> = {
    1: "Power-On Reset (1)",
    3: "Software Reset (3)",
    4: "Watchdog Reset (4)",
    5: "Deep Sleep Wake (5)",
    6: "SDIO Reset (6)",
    12: "Software CPU Reset (12)",
    14: "External Pin Reset (14)",
    15: "Brownout Reset (15)",
  };
  const mapZh: Record<number, string> = {
    1: "上电复位 (1)",
    3: "软件重启 (3)",
    4: "看门狗复位 (4)",
    5: "深度休眠唤醒 (5)",
    6: "SDIO 复位 (6)",
    12: "CPU 软件复位 (12)",
    14: "外部引脚复位 (14)",
    15: "欠压保护复位 (15)",
  };
  if (!Number.isFinite(code)) return reason ? String(reason) : (isZh ? "未知" : "Unknown");
  return (isZh ? mapZh[code] : mapEn[code]) || `${isZh ? "代码" : "Code"} ${code}`;
}

function rssiQuality(rssi: number | undefined, isZh: boolean): { label: string; cls: string } {
  if (typeof rssi !== "number" || !Number.isFinite(rssi)) {
    return { label: isZh ? "未上报" : "N/A", cls: "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-slate-700" };
  }
  if (rssi >= -60) {
    return { label: isZh ? "极佳" : "Excellent", cls: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40" };
  }
  if (rssi >= -72) {
    return { label: isZh ? "良好" : "Good", cls: "bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/40" };
  }
  return { label: isZh ? "偏弱" : "Weak", cls: "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/45" };
}

function formatUptimeFromTicks(ticks: unknown): string {
  const n = Number(ticks);
  if (!Number.isFinite(n) || n <= 0) return "--";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M ticks`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K ticks`;
  return `${Math.round(n)} ticks`;
}

export const AboutHubSection: React.FC<NavChildProps<"about">> = () => {
  const { about, settings, isLoadingAbout, reloadAbout } = useSettings();
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const [retestingLoop, setRetestingLoop] = React.useState(false);
  const [resettingStats, setResettingStats] = React.useState(false);
  const [compactingFs, setCompactingFs] = React.useState(false);
  const a: any = about || {};
  const s: any = settings || {};

  const p1 = a.pan211 || null;
  const p2 = a.pan211_r2 || null;
  const r2 = a.radio2 || null;
  const qStats = a.queue_stats || null;

  const hostIp = a.ip_address || (typeof window !== "undefined" ? window.location.hostname : "");
  const hostname = (s.hostname && String(s.hostname).trim()) || "milight-hub";
  const rssiVal = typeof r2?.wifi_rssi === "number" ? r2.wifi_rssi : undefined;
  const rssiMeta = rssiQuality(rssiVal, isZh);

  const freeHeap = typeof a.free_heap === "number" ? a.free_heap : null;
  const freeHeapKb = freeHeap !== null ? Math.round(freeHeap / 1024) : null;
  const flashFreePct = typeof a.flash_pct_free === "number" ? a.flash_pct_free : null;

  const cleanSdkVer = a.arduino_version ? String(a.arduino_version).replace(/-dirty\b/gi, "") : "";
  const r1Init = p1 ? Boolean(p1.initialized) : null;
  const r2Init = p2 ? Boolean(p2.initialized) : null;
  const loopR1R2 = Number(p2?.loopback_r1_to_r2_ok ?? 0);
  const loopR2R1 = Number(p2?.loopback_r2_to_r1_ok ?? 0);
  const loopTotal = Number(p2?.loopback_tested_per_dir ?? 100);
  const loopMin = Math.min(loopR1R2, loopR2R1);
  const loopbackStatus = String(
    p2?.loopback_status || (p2?.loopback_r1_to_r2 && p2?.loopback_r2_to_r1 ? "pass" : (loopR1R2 >= Math.floor(loopTotal * 0.9) && loopR2R1 === 0 ? "tx1_rx2_ready" : (loopMin >= 50 ? "degraded" : "fail")))
  );
  const loopbackOk = loopbackStatus === "pass" || (loopTotal > 0 && loopR1R2 >= Math.floor(loopTotal * 0.9) && loopR2R1 >= Math.floor(loopTotal * 0.9));
  const loopbackTx1Rx2 = !loopbackOk && (loopbackStatus === "tx1_rx2_ready" || (loopTotal > 0 && loopR1R2 >= Math.floor(loopTotal * 0.9) && loopR2R1 === 0));
  const loopPct1 = loopTotal > 0 ? Math.round((loopR1R2 * 100) / loopTotal) : 0;
  const loopTooltip = `R1→R2: ${loopR1R2}/${loopTotal} · R2→R1: ${loopR2R1}/${loopTotal}`;
  const dualRxActive = Boolean(r2?.dual_rx_active);
  const isSingleTdd = a.radio_topology === "single_tdd" || Boolean(a.tdd_active);
  const selfTestStatus = String(a.self_test_status || "pending");
  const selfTestOk = selfTestStatus === "pass";
  const selfTestCh = String(a.self_test_channels_ok || "3/3");
  const turnaroundUs = Number(a.turnaround_us ?? p1?.tx_to_rx_turnaround_us ?? 0);
  const rxDutyRaw = a.rx_duty_pct ?? p1?.rx_duty_pct;
  const rxDutyPct = typeof rxDutyRaw === "number" && Number.isFinite(rxDutyRaw) ? rxDutyRaw.toFixed(1) : "99.9";
  const radioType = isSingleTdd
    ? "PAN211x (Single-Radio TDD)"
    : p1?.enabled
    ? "PAN211x (3-Wire SPI)"
    : (s.radio_interface_type || "nRF24L01+ / LT8900");

  const retestLoopback = async () => {
    if (retestingLoop) return;
    setRetestingLoop(true);
    try {
      await fetch(isSingleTdd ? "/api/radio/self_test" : "/api/radio/loopback_test", { method: "POST" });
      await reloadAbout();
    } catch {}
    setRetestingLoop(false);
  };

  const resetRfStats = async () => {
    if (resettingStats) return;
    setResettingStats(true);
    try {
      await fetch("/api/radio/reset_stats", { method: "POST" });
      await reloadAbout();
    } catch {}
    setResettingStats(false);
  };

  const compactFlash = async () => {
    if (compactingFs) return;
    setCompactingFs(true);
    try {
      await fetch("/api/system/compact_fs", { method: "POST" });
      await reloadAbout();
    } catch {}
    setCompactingFs(false);
  };

  const launchDayZero = () => {
    try {
      localStorage.removeItem("mlrs_day_zero_dismissed_v1");
    } catch {}
    window.location.hash = "#/dashboard?guide=1";
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "open-day-zero" }));
    }, 140);
  };

  const cardCls =
    "rounded-2xl border border-cyan-500/25 dark:border-cyan-400/22 bg-white/80 dark:bg-slate-900/72 backdrop-blur-md p-4 shadow-sm";

  return (
    <div data-hub-about-health="1" className="space-y-4 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-cyan-500/20 dark:border-cyan-400/18">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
            {isZh ? "关于网关与实时健康状态" : "About & Live Hub Health"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            {isSingleTdd
              ? (isZh
                  ? "实时读取 ESP32 固件信息、单射频 PAN211x Fast-TDD 链路状态与内存健康度。"
                  : "Live telemetry from the ESP32 firmware, single-radio PAN211x Fast-TDD transceiver, and memory subsystem.")
              : (isZh
                  ? "实时读取 ESP32 固件信息、双射频 2.4 GHz 链路状态与内存健康度。"
                  : "Live telemetry from the ESP32 firmware, dual 2.4 GHz radio hardware, and memory subsystem.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => reloadAbout()}
            disabled={isLoadingAbout}
            className="min-h-[40px] rounded-xl border-cyan-500/35 bg-white/85 dark:bg-slate-800/85 font-bold cursor-pointer"
          >
            <RefreshCw size={14} className={isLoadingAbout ? "mr-1.5 animate-spin" : "mr-1.5"} />
            {isZh ? "刷新状态" : "Refresh"}
          </Button>
          <Button
            type="button"
            onClick={launchDayZero}
            className="min-h-[40px] rounded-xl !bg-cyan-700 hover:!bg-cyan-800 !text-white font-bold cursor-pointer"
          >
            <Rocket size={14} className="mr-1.5" />
            {isZh ? "启动新机引导向导" : "Launch Guided Setup"}
          </Button>
        </div>
      </div>

      {/* Primary Status Badges */}
      <div className="flex flex-wrap gap-2">
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
          r1Init === false
            ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/45"
            : "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40"
        }`}>
          {r1Init === false ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
          {r1Init === false
            ? (isZh ? "主射频待配置" : "Radio 1 Needs Setup")
            : (isZh ? "网关在线运行" : "Hub Online")}
        </span>
        {isSingleTdd ? (
          <>
            <span data-tdd-active-badge="1" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40">
              <Radio size={13} />
              {isZh ? "单射频收发一体 ACTIVE" : "Single-Radio TDD ACTIVE"}
            </span>
            <div className="inline-flex flex-wrap items-center gap-1.5">
              <span
                data-selftest-badge="1"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                  selfTestOk
                    ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40"
                    : "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/45"
                }`}
              >
                <ShieldCheck size={13} />
                {isZh
                  ? `R1 自检 ${selfTestCh} 信道${selfTestOk ? "通过" : "待检"} (${turnaroundUs} µs)`
                  : `R1 Self-Test ${selfTestCh} CH ${selfTestOk ? "PASS" : "CHECK"} (${turnaroundUs} µs)`}
              </span>
              <button
                type="button"
                data-retest-loopback="1"
                onClick={retestLoopback}
                disabled={retestingLoop}
                className="px-2.5 py-1 rounded-full text-xs font-bold border border-cyan-500/40 bg-white/85 dark:bg-slate-800/85 hover:bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 cursor-pointer disabled:opacity-60"
              >
                {retestingLoop ? (isZh ? "测试中..." : "Testing...") : (isZh ? "↻ 重测射频" : "↻ Re-Test Radio")}
              </button>
            </div>
          </>
        ) : (
          <>
            {dualRxActive && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 border-cyan-500/40">
                <Radio size={13} />
                {isZh ? "Dual-RX 双路监听运行中" : "Dual-RX ACTIVE"}
              </span>
            )}
            {p2 && (
              <div className="inline-flex flex-wrap items-center gap-1.5">
                <span
                  data-loopback-badge="1"
                  title={loopTooltip}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                    loopbackOk
                      ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40"
                      : loopbackTx1Rx2
                      ? "bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 border-cyan-500/40"
                      : "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/45"
                  }`}
                >
                  <ShieldCheck size={13} />
                  {loopbackOk
                    ? (isZh
                        ? `R1↔R2 ${loopR1R2}/${loopR2R1} 通过`
                        : `R1↔R2 ${loopR1R2}/${loopR2R1} PASS`)
                    : loopbackTx1Rx2
                    ? (isZh
                        ? `TX1→RX2 ${loopPct1}% 就绪 (R2 发射 0%)`
                        : `TX1→RX2 ${loopPct1}% READY (R2 TX 0%)`)
                    : (isZh
                        ? `R1→R2 ${loopR1R2}/${loopTotal} · R2→R1 ${loopR2R1}/${loopTotal} 待检`
                        : `R1→R2 ${loopR1R2}/${loopTotal} · R2→R1 ${loopR2R1}/${loopTotal} CHECK`)}
                </span>
                <button
                  type="button"
                  data-retest-loopback="1"
                  onClick={retestLoopback}
                  disabled={retestingLoop}
                  className="px-2.5 py-1 rounded-full text-xs font-bold border border-cyan-500/40 bg-white/85 dark:bg-slate-800/85 hover:bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 cursor-pointer disabled:opacity-60"
                >
                  {retestingLoop ? (isZh ? "测试中..." : "Testing...") : (isZh ? "↻ 重测回环" : "↻ Re-Test Loopback")}
                </button>
              </div>
            )}
          </>
        )}
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border-cyan-500/30 font-mono tabular-nums">
          <Wifi size={13} className="text-cyan-700 dark:text-cyan-300" />
          {hostIp || "--"}
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Card 1: Firmware & Hub Identity */}
        <section className={cardCls}>
          <div className="flex items-center gap-2 mb-3">
            <Cpu size={17} className="text-cyan-700 dark:text-cyan-300" />
            <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              {isZh ? "固件与设备标识" : "Firmware & Hub Identity"}
            </h3>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-xs sm:text-sm">
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "主机名" : "Hostname"}</dt>
              <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 break-all">{hostname}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "局域网 IP" : "IP Address"}</dt>
              <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">{hostIp || "--"}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "固件与变体" : "Firmware & Variant"}</dt>
              <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 break-words">
                {a.firmware || "milight-hub"} · {a.variant || "esp32"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "版本号" : "Version"}</dt>
              <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 break-words">
                {a.version || "UNKNOWN"}{cleanSdkVer ? ` (${cleanSdkVer})` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "Wi-Fi 信号" : "Wi-Fi RSSI"}</dt>
              <dd className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {rssiVal !== undefined ? `${rssiVal} dBm` : "--"}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${rssiMeta.cls}`}>
                  {rssiMeta.label}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "剩余堆内存" : "Free Heap"}</dt>
              <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {freeHeapKb !== null ? `${freeHeapKb} KB (${freeHeap?.toLocaleString()} B)` : "--"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "可用闪存 / 栈" : "Flash Free / Stack"}</dt>
              <dd className="flex flex-wrap items-center gap-2 font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                <span>
                  {flashFreePct !== null ? `${flashFreePct}%` : "--"}
                  {typeof a.free_stack === "number" ? ` · ${a.free_stack} B` : ""}
                </span>
                {flashFreePct !== null && flashFreePct < 50 && (
                  <button
                    type="button"
                    data-compact-fs="1"
                    onClick={compactFlash}
                    disabled={compactingFs}
                    className="px-2 py-0.5 rounded-full font-sans text-[11px] font-bold border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 cursor-pointer disabled:opacity-60"
                  >
                    {compactingFs ? (isZh ? "整理中..." : "Compacting...") : (isZh ? "整理闪存" : "Compact Flash")}
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "上次复位原因" : "Reset Reason"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100">
                {decodeResetReason(a.reset_reason, isZh)}
                {a.last_wdt_breadcrumb && a.last_wdt_breadcrumb !== "none" ? ` · ${String(a.last_wdt_breadcrumb)}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "运行计数 (RadioTask)" : "RadioTask Runtime"}</dt>
              <dd className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatUptimeFromTicks(r2?.core0_ticks)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "MQTT 桥接" : "MQTT Bridge"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100">
                {a.mqtt?.configured || s.mqtt_server
                  ? (isZh ? "已配置" : "Configured")
                  : (isZh ? "独立离线模式（未配置）" : "Standalone (Not configured)")}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400 font-semibold">{isZh ? "重置键 / 状态灯" : "Reset Btn / LED"}</dt>
              <dd data-about-btn-led="1" className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {(() => {
                  const btnPin = Number(a.reset_button_pin ?? s.wifi_reset_button_pin ?? 0);
                  const ledPin = Number(a.led_pin ?? s.led_pin ?? 2);
                  const ledInv = Boolean(a.led_invert ?? s.led_invert ?? false);
                  const btnTxt = btnPin < 0 ? (isZh ? "已禁用" : "Disabled") : `GPIO ${btnPin}`;
                  let ledTxt = "";
                  if (ledPin === -1 || ledPin === 0) {
                    ledTxt = isZh ? "已禁用" : "Disabled";
                  } else if (ledPin < -1) {
                    ledTxt = isZh ? `GPIO ${Math.abs(ledPin)} (低电平有效)` : `GPIO ${Math.abs(ledPin)} (Active-Low)`;
                  } else if (ledInv) {
                    ledTxt = isZh ? `GPIO ${ledPin} (低电平有效)` : `GPIO ${ledPin} (Active-Low)`;
                  } else {
                    ledTxt = `GPIO ${ledPin}`;
                  }
                  return `${btnTxt} · ${ledTxt}`;
                })()}
              </dd>
            </div>
          </dl>
        </section>

        {/* Card 2: 2.4 GHz Radio Hardware Health */}
        <section data-radio-health-card="1" className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Activity size={17} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
              <h3 data-radio-health-heading="1" className="text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                {isSingleTdd
                  ? (isZh ? "2.4 GHz 单射频硬件健康 (Fast-TDD)" : "2.4 GHz Single-Radio Health (Fast-TDD)")
                  : (isZh ? "2.4 GHz 双射频硬件健康" : "2.4 GHz Radio Hardware Health")}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-reset-rf-stats="1"
                onClick={resetRfStats}
                disabled={resettingStats}
                title={isZh ? "重置射频统计计数" : "Reset RF Stats"}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-cyan-500/35 bg-white/85 dark:bg-slate-800/85 hover:bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {resettingStats ? (isZh ? "重置中..." : "Resetting...") : (isZh ? "重置统计" : "Reset Stats")}
              </button>
              <span className="text-[11px] font-mono font-bold text-cyan-800 dark:text-cyan-200 whitespace-nowrap">
                {radioType}
              </span>
            </div>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            {isSingleTdd ? (
              <div data-radio1-tdd-card="1" className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] dark:bg-emerald-400/[0.05] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900 dark:text-slate-100">
                    {isZh
                      ? `Radio 1 (发射 + 24/7 监听 · Fast-TDD · VSPI ${p1?.csn_pin ?? 5}/${p1?.sck_pin ?? 18}/${p1?.data_pin ?? 23})`
                      : `Radio 1 (TX + 24/7 RX · Fast-TDD · VSPI ${p1?.csn_pin ?? 5}/${p1?.sck_pin ?? 18}/${p1?.data_pin ?? 23})`}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                    r1Init === false
                      ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/45"
                      : "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40"
                  }`}>
                    {p1?.initialized
                      ? (isZh ? "TDD 收发已就绪" : "Fast-TDD Active")
                      : (p1?.init_error || (isZh ? "初始化失败" : "Init Error"))}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11.5px] tabular-nums text-slate-700 dark:text-slate-200">
                  <div><span className="text-slate-500 dark:text-slate-400 block">SPI</span>{p1 ? `${p1.csn_pin}/${p1.sck_pin}/${p1.data_pin}` : "5/18/23"}</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">TX</span>{p1?.tx_count ?? 0}</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">RX OK</span>{p1?.rx_ok ?? r2?.crc_pass ?? 0}</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">Decoded</span>{p1?.decoded_rx ?? r2?.rx_packets_decoded ?? 0}</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">CRC Err</span>{p1?.rx_crc_err ?? r2?.crc_fail ?? 0}</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">{isZh ? "噪声过滤" : "Noise"}</span>{p1?.noise_filtered ?? r2?.noise_filtered ?? 0}</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">{isZh ? "切换耗时" : "TX→RX"}</span>{turnaroundUs} µs</div>
                  <div><span className="text-slate-500 dark:text-slate-400 block">{isZh ? "RX 占空比" : "RX Duty"}</span>{rxDutyPct}%</div>
                </div>
              </div>
            ) : (
              <>
            {/* Radio 1 */}
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.05] dark:bg-cyan-400/[0.06] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-slate-900 dark:text-slate-100">
                  {isZh ? "Radio 1 (发射与主控 · VSPI)" : "Radio 1 (TX / Primary · VSPI)"}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                  r1Init === false
                    ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/45"
                    : "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40"
                }`}>
                  {p1
                    ? (p1.initialized ? (isZh ? "PAN211x 已就绪" : "Initialized") : (p1.init_error || (isZh ? "初始化失败" : "Init Error")))
                    : (isZh ? "标准射频驱动" : "Active")}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11.5px] tabular-nums text-slate-700 dark:text-slate-200">
                <div><span className="text-slate-500 dark:text-slate-400 block">SPI</span>{p1 ? `${p1.csn_pin}/${p1.sck_pin}/${p1.data_pin}` : `CSN ${s.csn_pin ?? "--"}`}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">TX</span>{p1?.tx_count ?? 0}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">CH</span>{p1?.last_channel ?? s.rf24_listen_channel ?? "--"}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">SPI µs</span>{p1?.spi_half_cycle_us ?? "--"}</div>
              </div>
            </div>

            {/* Radio 2 */}
            <div data-radio2-card="1" className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.05] dark:bg-cyan-400/[0.06] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-slate-900 dark:text-slate-100">
                  {isZh ? "Radio 2 (连续监听 · HSPI)" : "Radio 2 (RX / Listener · HSPI)"}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                  p2 && !p2.initialized
                    ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/45"
                    : p2?.initialized || dualRxActive
                    ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/40"
                    : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-slate-700"
                }`}>
                  {p2
                    ? (p2.initialized ? (isZh ? "PAN211x 已就绪" : "Initialized") : (p2.init_error || (isZh ? "初始化失败" : "Init Error")))
                    : dualRxActive
                    ? (isZh ? "监听在线" : "Listening")
                    : (isZh ? "未启用副射频" : "Single-Radio Mode")}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11.5px] tabular-nums text-slate-700 dark:text-slate-200">
                <div><span className="text-slate-500 dark:text-slate-400 block">SPI</span>{p2 ? `${p2.csn_pin}/${p2.sck_pin}/${p2.data_pin}` : `CSN ${r2?.csn_pin ?? "--"}`}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">RX OK</span>{p2?.rx_ok ?? r2?.crc_pass ?? 0}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">CRC Err</span>{p2?.rx_crc_err ?? r2?.crc_fail ?? 0}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">{isZh ? "噪声过滤" : "Noise"}</span>{p2?.noise_filtered ?? r2?.noise_filtered ?? 0}</div>
                <div><span className="text-slate-500 dark:text-slate-400 block">Decoded</span>{r2?.rx_packets_decoded ?? 0}</div>
              </div>
            </div>
              </>
            )}

            {/* RadioTask Queue Latency */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 font-mono text-[11.5px] tabular-nums">
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-slate-500 dark:text-slate-400 font-sans text-[11px] font-semibold">
                  {isZh ? "当前延迟" : "Last Latency"}
                </div>
                <div className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">{r2?.last_latency_ms ?? 0} ms</div>
              </div>
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-slate-500 dark:text-slate-400 font-sans text-[11px] font-semibold">
                  {isZh ? "平均延迟" : "Avg Latency"}
                </div>
                <div className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">{r2?.avg_latency_ms ?? 0} ms</div>
              </div>
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-slate-500 dark:text-slate-400 font-sans text-[11px] font-semibold">
                  {isZh ? "峰值延迟" : "Max Latency"}
                </div>
                <div className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">{r2?.max_latency_ms ?? 0} ms</div>
              </div>
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-slate-500 dark:text-slate-400 font-sans text-[11px] font-semibold">
                  {isZh ? "队列水位" : "Queue Peak"}
                </div>
                <div className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">{r2?.queue_high_water ?? 0}</div>
              </div>
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/50 p-2.5">
                <div className="text-slate-500 dark:text-slate-400 font-sans text-[11px] font-semibold">
                  {isZh ? "丢包计数" : "Drops"}
                </div>
                <div className="font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
                  {(qStats?.dropped_packets ?? 0) + (r2?.queue_full_drops ?? 0)}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <a
          href="#/settings?tab=rf"
          className="min-h-[48px] px-4 py-3 rounded-xl border border-cyan-500/30 bg-white/80 dark:bg-slate-900/72 hover:bg-cyan-500/10 flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 transition"
        >
          <Radio size={16} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
          <span>{isZh ? "打开 2.4 GHz 射频诊断" : "Open RF Diagnostics"}</span>
        </a>
        <a
          href="#/settings?tab=system"
          className="min-h-[48px] px-4 py-3 rounded-xl border border-cyan-500/30 bg-white/80 dark:bg-slate-900/72 hover:bg-cyan-500/10 flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 transition"
        >
          <Archive size={16} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
          <span>{isZh ? "备份 / 恢复与固件升级" : "Backup / Restore Settings"}</span>
        </a>
        <button
          type="button"
          onClick={launchDayZero}
          className="min-h-[48px] px-4 py-3 rounded-xl border border-cyan-500/35 bg-cyan-600/12 dark:bg-cyan-500/15 hover:bg-cyan-600/20 flex items-center gap-2.5 text-sm font-bold text-cyan-950 dark:text-cyan-100 transition cursor-pointer text-left"
        >
          <HardDrive size={16} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
          <span>{isZh ? "重新打开新机引导向导" : "Day-Zero Guided Setup"}</span>
        </button>
      </div>
    </div>
  );
};
