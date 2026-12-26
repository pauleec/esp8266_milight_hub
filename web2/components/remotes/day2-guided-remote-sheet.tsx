import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useWebSocketContext } from "@/lib/websocket";

export type Day2RemoteTab = "remap" | "purpose" | "failsafe" | "controls";
export type RemotePurposeMode = "hub_lights" | "hybrid" | "smart_home";

export interface Day2RemoteRecord {
  device_id: number;
  hex_id: string;
  remote_type: string;
  visual_model: string;
  base_model?: string;
  name: string;
  topic_prefix?: string;
  num_zones?: number;
  active?: boolean;
  purpose?: string;
  studio_ready?: boolean;
  routing_mode?: string;
  zone_bindings?: Record<string, string>;
  [k: string]: any;
}

export interface Day2LightOption {
  key: string;
  label: string;
}

export interface Day2GuidedRemoteSheetProps {
  open: boolean;
  onClose: () => void;
  remote: Day2RemoteRecord | null;
  lights: Day2LightOption[];
  initialTab?: Day2RemoteTab;
  isZh: boolean;
  onSaved?: (updated: Day2RemoteRecord) => void;
  onReplace?: (target: Day2RemoteRecord) => void;
}

function parseRfPacket(msg: any): { deviceId: number; groupId: number } | null {
  if (!msg || typeof msg !== "object") return null;
  const d = msg.d && typeof msg.d === "object" ? msg.d : null;
  const rawId = d?.di ?? msg.device_id ?? msg.deviceId ?? msg.id;
  const numId =
    typeof rawId === "number"
      ? rawId
      : /^0x/i.test(String(rawId || ""))
      ? parseInt(String(rawId), 16)
      : parseInt(String(rawId || ""), 10);
  if (!numId || !Number.isFinite(numId) || numId <= 0) return null;
  const rawG = Number(d?.gi ?? msg.group_id ?? msg.group ?? 0);
  return { deviceId: numId & 0xffff, groupId: Number.isFinite(rawG) ? Math.max(0, Math.min(8, rawG)) : 0 };
}

function directPairHint(modelId: string, isZh: boolean): string {
  const up = (modelId || "").toUpperCase();
  if (/^ESR2T/.test(up)) return isZh ? "上电 3 秒内连按 6 次开关配对灯具。" : "Power-cycle bulb & press paddle 6× within 3s.";
  if (/^PUSH/.test(up)) return isZh ? "上电 3 秒内短按 SET / S1-S3 3 次配对。" : "Power-cycle bulb & press SET / S1–S3 3× within 3s.";
  if (/^K0S?/.test(up)) return isZh ? "上电 3 秒内短按对应分区角键 3 次配对。" : "Power-cycle bulb & tap the corner zone button 3× within 3s.";
  return isZh ? "灯具重新上电 3 秒内连按目标分区 ON 键 3 次配对。" : "Power-cycle bulb & tap target Zone ON 3× within 3s.";
}

export const Day2GuidedRemoteSheet: React.FC<Day2GuidedRemoteSheetProps> = ({
  open,
  onClose,
  remote,
  lights,
  initialTab = "remap",
  isZh,
  onSaved,
  onReplace,
}) => {
  const { lastMessage, wsConnected } = useWebSocketContext();
  const [tab, setTab] = useState<Day2RemoteTab>(initialTab);
  const [bindings, setBindings] = useState<Record<string, string>>({});
  const [purpose, setPurpose] = useState<RemotePurposeMode>("hub_lights");
  const [routingMode, setRoutingMode] = useState<string>("shadow");
  const [childLockOn, setChildLockOn] = useState<boolean>(false);
  const [childLockTimeout, setChildLockTimeout] = useState<number>(300);
  const [childLockSeq, setChildLockSeq] = useState<string>("on_off_on");
  const [gestShort, setGestShort] = useState<boolean>(true);
  const [gestLong, setGestLong] = useState<boolean>(true);
  const [gestDouble, setGestDouble] = useState<boolean>(false);
  const [gestTriple, setGestTriple] = useState<boolean>(false);
  const [gestWindowMs, setGestWindowMs] = useState<number>(360);
  const [lastZonePressed, setLastZonePressed] = useState<number | null>(null);
  const [shadowConfirmed, setShadowConfirmed] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>("");

  useEffect(() => {
    if (!open || !remote) return;
    setTab(initialTab);
    setBindings(remote.zone_bindings && typeof remote.zone_bindings === "object" ? { ...remote.zone_bindings } : {});
    const p = String(remote.purpose || (remote.studio_ready ? "hybrid" : "hub_lights"));
    setPurpose(p === "smart_home" || p === "hybrid" ? p : "hub_lights");
    setRoutingMode(String(remote.routing_mode || "shadow"));
    const cl = remote.child_lock && typeof remote.child_lock === "object" ? remote.child_lock : {};
    setChildLockOn(Boolean(cl.enabled));
    setChildLockTimeout(Number(cl.timeout_sec) || 300);
    setChildLockSeq(String(cl.sequence || "on_off_on"));
    const gs = remote.gestures && typeof remote.gestures === "object" ? remote.gestures : {};
    setGestShort(gs.short !== false);
    setGestLong(gs.long !== false);
    setGestDouble(Boolean(gs.double));
    setGestTriple(Boolean(gs.triple));
    setGestWindowMs(Number(gs.window_ms) || 360);
    setLastZonePressed(null);
    setShadowConfirmed(false);
    setStatusMsg("");
  }, [open, remote, initialTab]);

  useEffect(() => {
    if (!open || !remote) return;
    const pkt = parseRfPacket(lastMessage);
    if (!pkt) return;
    if ((remote.device_id & 0xffff) === pkt.deviceId) {
      setLastZonePressed(pkt.groupId || 1);
      setShadowConfirmed(true);
    }
  }, [lastMessage, open, remote]);

  if (!open || !remote) return null;

  const zoneCount = Math.max(1, Math.min(8, Number(remote.num_zones) || (String(remote.remote_type).toLowerCase() === "fut089" ? 8 : 4)));

  const persistPatch = async (patch: Partial<Day2RemoteRecord>, doneLabel: string) => {
    setBusy(true);
    setStatusMsg("");
    const next: Day2RemoteRecord = { ...remote, ...patch };
    try {
      const res = await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatusMsg(doneLabel);
      if (onSaved) onSaved(next);
    } catch (e: any) {
      setStatusMsg(e?.message || (isZh ? "保存失败" : "Save failed"));
    } finally {
      setBusy(false);
    }
  };

  const applyPurpose = (nextP: RemotePurposeMode) => {
    setPurpose(nextP);
    const nextReady = nextP !== "hub_lights";
    void persistPatch(
      { purpose: nextP, studio_ready: nextReady },
      isZh ? "已更新用途并同步 Studio 状态" : "Purpose updated & studio_ready synced"
    );
  };

  const modalContent = (
    <div
      data-day2-remote-sheet="1"
      className="fixed inset-0 z-[2147483630] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-cyan-500/35 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold truncate">
              {remote.name || remote.visual_model}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isZh ? "日常向导配置：分区映射、用途切换与离线直控检查" : "Day-2 Guided Setup: re-map zones, switch purpose, or verify fail-safe shadow mode"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isZh ? "关闭" : "Close"}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="tablist">
          {([
            ["remap", isZh ? "分区映射" : "Re-Map"],
            ["purpose", isZh ? "用途模式" : "Purpose"],
            ["failsafe", isZh ? "离线直控" : "Fail-Safe"],
            ["controls", isZh ? "童锁与手势" : "Lock & Gestures"],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              data-day2-tab={k}
              onClick={() => setTab(k)}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-extrabold border cursor-pointer transition ${
                tab === k
                  ? "bg-cyan-700 text-white border-cyan-700"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {tab === "remap" && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              {wsConnected
                ? isZh
                  ? "● 按下实体遥控任意分区键，下方对应行将实时高亮"
                  : "● Press any physical zone button to highlight its row live"
                : isZh
                ? "○ 正在连接射频监听流..."
                : "○ Connecting to live RF stream..."}
            </div>
            <div className="space-y-1.5">
              {Array.from({ length: zoneCount }, (_, i) => i + 1).map((z) => {
                const isLive = lastZonePressed === z;
                return (
                  <div
                    key={z}
                    data-live-mirror-zone={isLive ? String(z) : undefined}
                    className={`rounded-xl border p-2 flex items-center gap-2 transition ${
                      isLive
                        ? "border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
                    }`}
                  >
                    <span className="min-w-[60px] text-xs font-extrabold">
                      {isZh ? `分区 ${z}` : `Zone ${z}`}
                      {isLive && <span className="ml-1 text-[10px] text-emerald-700 dark:text-emerald-300">● LIVE</span>}
                    </span>
                    <select
                      value={bindings[String(z)] || ""}
                      onChange={(e) => setBindings((prev) => ({ ...prev, [String(z)]: e.target.value }))}
                      className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold"
                    >
                      <option value="">{isZh ? "直控 / 未指定 Hub 灯具" : "Direct / Unassigned"}</option>
                      {lights.map((l) => (
                        <option key={l.key} value={l.key}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                persistPatch(
                  { zone_bindings: bindings },
                  isZh ? "分区映射已保存" : "Zone bindings saved"
                )
              }
              className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
            >
              {isZh ? "保存分区映射" : "Save Zone Mapping"}
            </button>
          </div>
        )}

        {tab === "purpose" && (
          <div className="space-y-2">
            {([
              {
                id: "hub_lights" as const,
                en: "Lighting Only",
                zh: "仅控制灯光",
                dEn: "Runs Hub lights locally (studio_ready = false).",
                dZh: "仅在射频主机内控制灯光（studio_ready = false）。",
              },
              {
                id: "hybrid" as const,
                en: "Hybrid (Lights + Smart Home)",
                zh: "混合模式（灯光 + 智能家居）",
                dEn: "Controls bulbs and syncs to Studio (studio_ready = true).",
                dZh: "同时控制灯光并推送至 Studio（studio_ready = true）。",
              },
              {
                id: "smart_home" as const,
                en: "Smart Home Studio",
                zh: "智能家居面板",
                dEn: "Dedicated HA / Homebridge scene & device controller (studio_ready = true).",
                dZh: "专用于 HA / Homebridge 场景与设备控制（studio_ready = true）。",
              },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={busy}
                data-purpose-option={opt.id}
                aria-pressed={purpose === opt.id}
                onClick={() => applyPurpose(opt.id)}
                className={`w-full min-h-[44px] p-3 rounded-xl border text-left cursor-pointer transition ${
                  purpose === opt.id
                    ? "border-cyan-600 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-950 dark:text-cyan-100"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40"
                }`}
              >
                <div className="text-xs font-extrabold">{isZh ? opt.zh : opt.en}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{isZh ? opt.dZh : opt.dEn}</div>
              </button>
            ))}
          </div>
        )}

        {tab === "failsafe" && (
          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1.5">
              <div className="font-extrabold text-emerald-950 dark:text-emerald-100">
                {isZh ? "离线直控 + 主机影子镜像模式" : "Direct-to-Bulb + Hub Shadow Mode"}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                {isZh
                  ? "即使 Wi-Fi 或 Home Assistant 离线，墙面开关依然能直接控制灯具；同时主机实时监听每一次按键并同步状态。"
                  : "Even when Wi-Fi or Home Assistant goes offline, your wall switch still controls room lights directly while the Hub shadows every press into smart home state."}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-extrabold">{isZh ? "步骤 1：实体直连对码" : "Step 1: Pair Direct to Bulbs"}</div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">{directPairHint(remote.visual_model || remote.base_model || "", isZh)}</div>
            </div>
            <div className={`rounded-xl border p-3 space-y-1 ${shadowConfirmed ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40" : "border-slate-200 dark:border-slate-800"}`}>
              <div className="font-extrabold">{isZh ? "步骤 2：按键影子跟踪验证" : "Step 2: Verify Hub Shadow Tracking"}</div>
              <div className="text-[11px]">
                {shadowConfirmed
                  ? isZh
                    ? `已确认主机实时捕获按键（分区 ${lastZonePressed || 1}）`
                    : `Hub Shadow Tracking Confirmed (Zone ${lastZonePressed || 1})`
                  : isZh
                  ? "请按一下该墙面开关，等待主机确认捕获..."
                  : "Press the wall switch once to confirm live Hub shadow tracking..."}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRoutingMode("shadow");
                void persistPatch(
                  { routing_mode: "shadow" },
                  isZh ? "已启用影子镜像防回声模式" : "Shadow mode saved (avoids duplicate RF echo)"
                );
              }}
              className={`w-full min-h-[44px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                routingMode === "shadow"
                  ? "bg-emerald-700 text-white border-emerald-600"
                  : "bg-slate-900 text-white border-slate-800"
              }`}
            >
              {isZh ? "步骤 3：保持影子镜像模式（防重复发射）" : "Step 3: Keep Shadow Mode (Prevent RF Echo)"}
            </button>
          </div>
        )}

        {tab === "controls" && (
          <div data-day2-controls-panel="1" className="space-y-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <label className="flex items-center justify-between gap-2 min-h-[44px] cursor-pointer">
                <span className="font-extrabold">{isZh ? "启用儿童误触锁" : "Enable Child Lock"}</span>
                <input
                  type="checkbox"
                  data-child-lock-toggle="1"
                  checked={childLockOn}
                  onChange={(e) => setChildLockOn(e.target.checked)}
                  className="h-5 w-5"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {isZh ? "自动上锁等待" : "Idle Auto-Lock"}
                  </span>
                  <select
                    data-child-lock-timeout="1"
                    value={childLockTimeout}
                    onChange={(e) => setChildLockTimeout(Number(e.target.value))}
                    className="w-full min-h-[44px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-xs font-bold"
                  >
                    <option value={60}>{isZh ? "1 分钟" : "1 min"}</option>
                    <option value={300}>{isZh ? "5 分钟" : "5 min"}</option>
                    <option value={900}>{isZh ? "15 分钟" : "15 min"}</option>
                    <option value={1800}>{isZh ? "30 分钟" : "30 min"}</option>
                    <option value={3600}>{isZh ? "1 小时" : "1 hour"}</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {isZh ? "解锁按键顺序" : "Unlock Sequence"}
                  </span>
                  <select
                    data-child-lock-seq="1"
                    value={childLockSeq}
                    onChange={(e) => setChildLockSeq(e.target.value)}
                    className="w-full min-h-[44px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-xs font-bold"
                  >
                    <option value="on_off_on">{isZh ? "开 → 关 → 开" : "ON → OFF → ON"}</option>
                    <option value="hold_z1">{isZh ? "长按分区 1" : "Hold Zone 1"}</option>
                    <option value="z1_z2_z3">{isZh ? "分区 1 → 2 → 3" : "Zone 1 → 2 → 3"}</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <div className="font-extrabold">{isZh ? "按键手势检测" : "Tap Gestures"}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  ["short", isZh ? "单击" : "Single Tap", gestShort, setGestShort, undefined],
                  ["long", isZh ? "长按" : "Long Hold", gestLong, setGestLong, undefined],
                  ["double", isZh ? "双击" : "Double Tap", gestDouble, setGestDouble, "1"],
                  ["triple", isZh ? "三击" : "Triple Tap", gestTriple, setGestTriple, undefined],
                ] as const).map(([id, lbl, val, setter, dt]) => (
                  <label key={id} className="flex items-center justify-between gap-2 min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <span className="font-bold">{lbl}</span>
                    <input
                      type="checkbox"
                      data-gesture-double-toggle={dt}
                      checked={val}
                      onChange={(e) => setter(e.target.checked)}
                      className="h-4 w-4"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {([
                  [240, isZh ? "快 (240ms)" : "Fast 240ms"],
                  [360, isZh ? "标准 (360ms)" : "Normal 360ms"],
                  [520, isZh ? "宽松 (520ms)" : "Relaxed 520ms"],
                ] as const).map(([ms, lbl]) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => setGestWindowMs(ms)}
                    className={`min-h-[40px] rounded-xl border text-[11px] font-bold cursor-pointer ${
                      gestWindowMs === ms
                        ? "bg-cyan-700 text-white border-cyan-700"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              data-save-controls-btn="1"
              disabled={busy}
              onClick={() =>
                persistPatch(
                  {
                    child_lock: { enabled: childLockOn, timeout_sec: childLockTimeout, sequence: childLockSeq },
                    gestures: { short: gestShort, long: gestLong, double: gestDouble, triple: gestTriple, window_ms: gestWindowMs },
                  },
                  isZh ? "童锁与手势设置已保存" : "Child-lock & gesture settings saved"
                )
              }
              className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
            >
              {isZh ? "保存童锁与手势" : "Save Lock & Gestures"}
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
            {statusMsg}
          </div>
        )}

        <details className="pt-2 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500">
          <summary className="min-h-[44px] flex items-center cursor-pointer font-bold">
            {isZh ? "查看技术标识" : "Technical ID"}
          </summary>
          <div className="font-mono pb-1">
            {remote.hex_id} · {String(remote.remote_type || "").toUpperCase()} · {remote.visual_model}
          </div>
        </details>
        {onReplace && (
          <button
            type="button"
            data-day2-replace-btn="1"
            onClick={() => onReplace(remote)}
            className="w-full min-h-[44px] rounded-xl border border-cyan-500/45 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-900 dark:text-cyan-100 text-xs font-extrabold cursor-pointer"
          >
            {isZh ? "🔁 替换或升级此实体遥控器" : "🔁 Replace Physical Remote"}
          </button>
        )}
      </div>
    </div>
  );
  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
};
