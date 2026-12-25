import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Home,
  Lightbulb,
  Link2,
  Power,
  Radio,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Wifi,
  AlertTriangle,
  ChevronRight,
  X,
} from "lucide-react";
import { schemas } from "@/api/api-zod";
import { api } from "@/api";
import { useSettings } from "@/lib/settings";
import { useI18n } from "@/lib/i18n";
import { useWebSocketContext } from "@/lib/websocket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { allocateCollisionFreeSlot } from "@/components/light/guided-zone-modal";

type GatewayItem = z.infer<typeof schemas.GatewayListItem>;
type WizardPathId = "radio" | "remote" | "light" | "bridge" | null;

const STANDALONE_STORAGE_KEY = "mlrs_day_zero_standalone_v1";

// Strictly non-SPI MiBoxer models (excludes B6, C6, C9, C10)
const PICKABLE_REMOTE_MODELS = [
  { id: "FUT089", labelEn: "FUT089 · 8-Zone Handheld", labelZh: "FUT089 · 8区手持遥控", proto: "fut089", zones: 8 },
  { id: "B8", labelEn: "B8 · 8-Zone Glass Wall Panel", labelZh: "B8 · 8区玻璃墙面面板", proto: "fut089", zones: 8 },
  { id: "B4", labelEn: "B4 · 4-Zone Glass Wall Panel", labelZh: "B4 · 4区玻璃墙面面板", proto: "rgb_cct", zones: 4 },
  { id: "B0", labelEn: "B0 · 1-Zone Wall Panel", labelZh: "B0 · 单区墙面面板", proto: "fut089", zones: 1 },
  { id: "FUT092", labelEn: "FUT092 · 4-Zone RGB+CCT", labelZh: "FUT092 · 4区全彩遥控", proto: "rgb_cct", zones: 4 },
  { id: "K0S", labelEn: "K0S · 4-Zone Rotary Panel", labelZh: "K0S · 4区旋钮面板", proto: "fut089", zones: 4 },
  { id: "K6", labelEn: "K6 · Round LED Knob", labelZh: "K6 · 圆形数显旋钮", proto: "fut089", zones: 1 },
  { id: "S2-W", labelEn: "S2-W · Touch-Ring Puck", labelZh: "S2-W · 触控环旋钮", proto: "fut089", zones: 1 },
] as const;

const BULB_PROTOS = [
  { id: "fut089", labelEn: "RGB+CCT (8-Ch)", labelZh: "五路全彩+色温 (8通道)", descEn: "MiBoxer RGB+CCT bulbs, downlights, 5-in-1 strips", descZh: "全彩冷暖球泡、筒灯与五合一灯带" },
  { id: "cct", labelEn: "Dual White CCT", labelZh: "双色温白光 (CCT)", descEn: "2700K–6500K tunable white fixtures", descZh: "2700K–6500K 暖白冷白双色温灯具" },
  { id: "rgbw", labelEn: "RGBW (4-Ch)", labelZh: "四路彩光+白光 (RGBW)", descEn: "4-zone RGBW bulbs & strip controllers", descZh: "四分区 RGBW 灯泡与控制器" },
  { id: "rgb", labelEn: "Single / Dimmer", labelZh: "单色调光 / 开关", descEn: "Single-channel dimmers & smart switches", descZh: "单色灯带调光器或智能通断模块" },
] as const;

function extractDeviceId(msg: any): number {
  if (!msg) return 0;
  const raw = msg.device_id ?? msg.deviceId ?? msg.id;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const clean = raw.trim();
    const n = /^0x/i.test(clean) ? parseInt(clean, 16) : parseInt(clean, 10);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function fmtHex(id: number): string {
  if (!id || !Number.isFinite(id)) return "";
  return "0x" + (id & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function guessModelForProto(proto: string, zones: number): string {
  const p = (proto || "").toLowerCase();
  if (p === "fut089") return zones >= 8 ? "FUT089" : "B4";
  if (p === "rgb_cct") return "FUT092";
  if (p === "rgbw") return "FUT096";
  if (p === "cct") return "FUT007";
  return "FUT089";
}

function safeRenderModelSvg(modelId: string): string {
  try {
    const cat = (window as any).MiBoxerCatalog;
    if (!cat || typeof cat.renderModelSvg !== "function") return "";
    const models: any[] = Array.isArray(cat.MODELS) ? cat.MODELS : [];
    const hit = models.find((m) => String(m?.id || "").toUpperCase() === modelId.toUpperCase());
    if (!hit) return "";
    return String(cat.renderModelSvg(hit, { width: 88, height: 112, compact: true }) || "");
  } catch {
    return "";
  }
}

export interface DayZeroHubConciergeProps {
  lights: GatewayItem[];
  onRefreshLights?: () => void;
  onDismiss?: () => void;
  showDismiss?: boolean;
}

export const DayZeroHubConcierge: React.FC<DayZeroHubConciergeProps> = ({
  lights,
  onRefreshLights,
  onDismiss,
  showDismiss = false,
}) => {
  const { about, settings, reloadAbout, updateSettings } = useSettings();
  const { capturedFrames, wsConnected } = useWebSocketContext();
  const { lang } = useI18n();
  const { toast } = useToast();
  const isZh = lang === "zh-CN";

  const a: any = about || {};
  const s: any = settings || {};
  const p1 = a.pan211 || null;
  const p2 = a.pan211_r2 || null;
  const r2 = a.radio2 || null;
  const hostIp = a.ip_address || (typeof window !== "undefined" ? window.location.hostname : "milight-hub");
  const currentHost = (s.hostname && String(s.hostname).trim()) || "milight-hub";

  const [remotes, setRemotes] = useState<any[]>([]);
  const [remotesLoaded, setRemotesLoaded] = useState(false);
  const [activePath, setActivePath] = useState<WizardPathId>(null);
  const [standaloneDone, setStandaloneDone] = useState<boolean>(() => {
    try { return localStorage.getItem(STANDALONE_STORAGE_KEY) === "1"; } catch { return false; }
  });

  // Path 1: Radio & Hostname
  const [hostDraft, setHostDraft] = useState(currentHost);
  const [savingHost, setSavingHost] = useState(false);
  const [radioListening, setRadioListening] = useState(false);
  const radioStartSeqRef = useRef<number>(0);

  // Path 2: Sniff & Add Remote
  const [remListening, setRemListening] = useState(true);
  const remStartSeqRef = useRef<number>(0);
  const [remHex, setRemHex] = useState("");
  const [remProto, setRemProto] = useState("fut089");
  const [remZone, setRemZone] = useState(1);
  const [remModel, setRemModel] = useState("FUT089");
  const [remModelTouched, setRemModelTouched] = useState(false);
  const [remName, setRemName] = useState("");
  const [savingRem, setSavingRem] = useState(false);
  const [savedRemInfo, setSavedRemInfo] = useState<{ name: string; hex: string } | null>(null);

  // Path 3: Pair Light Zone (3 steps)
  const [lightStep, setLightStep] = useState<1 | 2 | 3>(1);
  const [lightProto, setLightProto] = useState("fut089");
  const [lightName, setLightName] = useState("");
  const [lightDevId, setLightDevId] = useState<number>(0);
  const [lightGrpId, setLightGrpId] = useState<number>(1);
  const [pairCountdown, setPairCountdown] = useState<number>(0);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairSent, setPairSent] = useState(false);

  useEffect(() => {
    if (s.hostname && String(s.hostname).trim()) setHostDraft(String(s.hostname).trim());
  }, [s.hostname]);

  const loadRemotes = () => {
    fetch("/api/remotes")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setRemotes(data);
        else if (data && Array.isArray(data.remotes)) setRemotes(data.remotes);
        else setRemotes([]);
      })
      .catch(() => setRemotes([]))
      .finally(() => setRemotesLoaded(true));
  };

  useEffect(() => {
    loadRemotes();
  }, []);

  // Live RF sniff capture for Path 2
  const latestFrame = capturedFrames.length ? capturedFrames[capturedFrames.length - 1] : null;
  useEffect(() => {
    if (activePath !== "remote" || !remListening || !latestFrame) return;
    if (latestFrame.seq <= remStartSeqRef.current) return;
    const m: any = latestFrame.msg || {};
    const did = extractDeviceId(m);
    if (!did) return;
    const proto = String(m.device_type || m.remote_type || m.type || "fut089").toLowerCase();
    const grp = Number(m.group_id ?? m.group ?? 1) || 1;
    setRemHex(fmtHex(did));
    setRemProto(proto);
    setRemZone(Math.max(1, Math.min(8, grp)));
    if (!remModelTouched) {
      setRemModel(guessModelForProto(proto, grp >= 5 ? 8 : 4));
    }
    if (!remName) {
      setRemName(isZh ? `遥控器 ${fmtHex(did)}` : `Remote ${fmtHex(did)}`);
    }
  }, [activePath, remListening, latestFrame, remName, remModelTouched, isZh]);

  // Pre-fill collision-free light slot only while on Step 1 before pairing
  useEffect(() => {
    if (activePath === "light" && lightStep === 1 && !pairSent) {
      const slot = allocateCollisionFreeSlot(lights, lightProto);
      setLightDevId(slot.device_id);
      setLightGrpId(slot.group_id);
    }
  }, [activePath, lightProto, lights, lightStep, pairSent]);

  // Pair 3s pulse countdown timer
  useEffect(() => {
    if (pairCountdown <= 0) return;
    const t = window.setTimeout(() => setPairCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [pairCountdown]);

  const radioNeedsConfig = Boolean(p1?.enabled && !p1?.initialized);
  const radioReady = Boolean(p1?.initialized || r2?.dual_rx_active || (!p1 && Boolean(s.radio_interface_type)));
  const dualRadio = Boolean(p1?.initialized && p2?.initialized);
  const loopbackOk = Boolean(p2?.loopback_r1_to_r2 && p2?.loopback_r2_to_r1);
  const mqttReady = Boolean(a.mqtt?.configured || (s.mqtt_server && String(s.mqtt_server).trim()));
  const bridgeDone = mqttReady || standaloneDone;

  const doneCount =
    (radioReady && !radioNeedsConfig ? 1 : 0) +
    (remotes.length > 0 ? 1 : 0) +
    (lights.length > 0 ? 1 : 0) +
    (bridgeDone ? 1 : 0);

  const openPath = (id: WizardPathId) => {
    setActivePath(id);
    const curSeq = capturedFrames.length ? capturedFrames[capturedFrames.length - 1].seq : 0;
    if (id === "radio") {
      radioStartSeqRef.current = curSeq;
    } else if (id === "remote") {
      remStartSeqRef.current = curSeq;
      setRemListening(true);
      setRemModelTouched(false);
      setSavedRemInfo(null);
    } else if (id === "light") {
      setLightStep(1);
      setPairSent(false);
    }
  };

  const handleSaveHost = async () => {
    const clean = hostDraft.trim();
    if (!clean) return;
    setSavingHost(true);
    try {
      await api.putSettings({ hostname: clean });
      updateSettings({ hostname: clean });
      toast({
        title: isZh ? "网关名称已保存" : "Hub name saved",
        description: clean,
      });
    } catch (e: any) {
      toast({
        title: isZh ? "保存失败" : "Save failed",
        description: e?.message || "HTTP error",
        variant: "destructive",
      });
    } finally {
      setSavingHost(false);
    }
  };

  const handleSaveRemote = async () => {
    const cleanHex = remHex.trim();
    const parsedId = /^0x/i.test(cleanHex) ? parseInt(cleanHex, 16) : parseInt(cleanHex, 10);
    if (!Number.isFinite(parsedId) || parsedId <= 0) {
      toast({
        title: isZh ? "请先抓包或填写有效 Hex ID" : "Enter or sniff a valid Hex ID",
        variant: "destructive",
      });
      return;
    }
    const label = remName.trim() || (isZh ? `遥控器 ${fmtHex(parsedId)}` : `Remote ${fmtHex(parsedId)}`);
    const modelMeta = PICKABLE_REMOTE_MODELS.find((m) => m.id === remModel) || PICKABLE_REMOTE_MODELS[0];
    setSavingRem(true);
    try {
      const resp = await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: parsedId,
          hex_id: fmtHex(parsedId),
          remote_type: remProto || modelMeta.proto,
          visual_model: modelMeta.id,
          name: label,
          num_zones: modelMeta.zones,
          active: true,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      setSavedRemInfo({ name: label, hex: fmtHex(parsedId) });
      loadRemotes();
      toast({
        title: isZh ? "遥控器已保存" : "Remote saved",
        description: `${label} (${fmtHex(parsedId)})`,
      });
    } catch (e: any) {
      toast({
        title: isZh ? "保存遥控器失败" : "Could not save remote",
        description: e?.message || "HTTP error",
        variant: "destructive",
      });
    } finally {
      setSavingRem(false);
    }
  };

  const handleLightPair = async () => {
    const finalName = lightName.trim() || (isZh ? `分区 ${lightGrpId}` : `Zone ${lightGrpId}`);
    const devId = lightDevId || allocateCollisionFreeSlot(lights, lightProto).device_id;
    const grpId = lightGrpId || 1;
    setPairingBusy(true);
    setPairCountdown(3);
    try {
      const aliasRes = await fetch("/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: finalName,
          device_id: devId,
          group_id: grpId,
          device_type: lightProto,
        }),
      });
      if (!aliasRes.ok) {
        const errTxt = await aliasRes.text().catch(() => "");
        throw new Error(`Alias HTTP ${aliasRes.status}${errTxt ? `: ${errTxt.slice(0, 80)}` : ""}`);
      }
      const pairRes = await fetch(`/gateways/${devId}/${lightProto}/${grpId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "pair" }),
      });
      if (!pairRes.ok) throw new Error(`HTTP ${pairRes.status}`);
      // Send a second confirm pulse within the 3-second link window
      window.setTimeout(() => {
        fetch(`/gateways/${devId}/${lightProto}/${grpId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command: "pair" }),
        }).catch(() => {});
      }, 900);
      setLightDevId(devId);
      setLightGrpId(grpId);
      setPairSent(true);
      onRefreshLights?.();
      toast({
        title: isZh ? "已发送 3 秒对码信号" : "Pair pulse sent",
        description: `${finalName} (${fmtHex(devId)} · Z${grpId})`,
      });
    } catch (e: any) {
      toast({
        title: isZh ? "对码发送失败" : "Pair failed",
        description: e?.message || "HTTP error",
        variant: "destructive",
      });
    } finally {
      setPairingBusy(false);
    }
  };

  const sendLightTest = async (payload: Record<string, any>) => {
    if (!lightDevId) return;
    try {
      await fetch(`/gateways/${lightDevId}/${lightProto}/${lightGrpId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      onRefreshLights?.();
    } catch {}
  };

  const handleCopyHubUrl = () => {
    const url = `http://${hostIp}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    toast({
      title: isZh ? "已复制网关地址" : "Hub URL copied",
      description: url,
    });
  };

  const handleStandalone = () => {
    setStandaloneDone(true);
    try { localStorage.setItem(STANDALONE_STORAGE_KEY, "1"); } catch {}
    toast({
      title: isZh ? "已设为独立本地网关模式" : "Standalone Hub mode enabled",
      description: isZh ? "可随时在 MQTT 设置中启用桥接。" : "You can enable MQTT or HA/HB linking anytime.",
    });
  };

  const radioRxSinceStart = useMemo(() => {
    if (!radioListening) return 0;
    return capturedFrames.filter((f) => f.seq > radioStartSeqRef.current).length;
  }, [capturedFrames, radioListening]);

  const modelSvgHtml = useMemo(() => safeRenderModelSvg(remModel), [remModel]);

  const glassCardCls =
    "rounded-2xl border border-cyan-500/28 dark:border-cyan-400/24 bg-white/82 dark:bg-slate-900/74 backdrop-blur-lg shadow-sm";

  return (
    <section
      data-day-zero-hub-concierge="1"
      className="w-full min-w-0 space-y-3 sm:space-y-4 overflow-x-hidden"
    >
      {/* 1. Live Day-Zero Readiness & Progress Header */}
      <div className={`${glassCardCls} p-4 sm:p-5`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
              {isZh ? "Mi-Boxer 网关新机引导设置" : "Mi-Boxer Hub Guided Setup"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              {isZh
                ? `已完成 ${doneCount} / 4 步 · 可立即添加首台设备或先测试双射频信号`
                : `${doneCount} of 4 Complete · Ready for First Device`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold border border-cyan-500/35 bg-cyan-500/12 text-cyan-900 dark:text-cyan-100 tabular-nums">
              {doneCount} / 4
            </span>
            {showDismiss && onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-[36px] px-2.5 rounded-full border border-slate-300/70 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                aria-label={isZh ? "收起向导" : "Dismiss setup guide"}
              >
                <X size={13} />
                <span>{isZh ? "收起" : "Hide"}</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Progress Bar Segments */}
        <div className="mt-3 h-2 w-full rounded-full bg-slate-200/85 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-600 to-sky-500 transition-all duration-300"
            style={{ width: `${Math.max(10, (doneCount / 4) * 100)}%` }}
          />
        </div>

        {/* 4 Auto-Detected Checklist Pills */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => (radioNeedsConfig ? (window.location.hash = "#/settings?tab=hardware") : openPath("radio"))}
            className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              radioNeedsConfig
                ? "border-amber-500/50 bg-amber-500/12 text-amber-900 dark:text-amber-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
            }`}
          >
            <span className="truncate">
              {radioNeedsConfig
                ? (isZh ? "1. 配置射频引脚 →" : "1. Configure Radio Pins →")
                : (isZh
                    ? `1. ${dualRadio ? "双射频在线" : "射频已就绪"} · ${hostIp}`
                    : `1. ${dualRadio ? "Dual-Radio Online" : "Radio Online"} · ${hostIp}`)}
            </span>
            {radioNeedsConfig ? <AlertTriangle size={14} className="shrink-0" /> : <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-300" />}
          </button>

          <button
            type="button"
            onClick={() => openPath("remote")}
            className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              remotes.length > 0
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                : "border-cyan-500/30 bg-white/75 dark:bg-slate-800/75 text-slate-800 dark:text-slate-100 hover:bg-cyan-500/10"
            }`}
          >
            <span className="truncate">
              {remotes.length > 0
                ? (isZh ? `2. 实体遥控 (${remotes.length} 个就绪)` : `2. Remote (${remotes.length} Ready)`)
                : (isZh ? "2. 实体遥控 (0 已学习)" : "2. Remote (0 Learned)")}
            </span>
            {remotes.length > 0 ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-300" /> : <ChevronRight size={14} className="shrink-0 opacity-70" />}
          </button>

          <button
            type="button"
            onClick={() => openPath("light")}
            className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              lights.length > 0
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                : "border-cyan-500/30 bg-white/75 dark:bg-slate-800/75 text-slate-800 dark:text-slate-100 hover:bg-cyan-500/10"
            }`}
          >
            <span className="truncate">
              {lights.length > 0
                ? (isZh ? `3. 2.4G 灯光 (${lights.length} 区已配对)` : `3. Lights (${lights.length} Paired)`)
                : (isZh ? "3. 2.4G 灯光 (0 已配对)" : "3. Lights (0 Paired)")}
            </span>
            {lights.length > 0 ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-300" /> : <ChevronRight size={14} className="shrink-0 opacity-70" />}
          </button>

          <button
            type="button"
            onClick={() => openPath("bridge")}
            className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              bridgeDone
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                : "border-cyan-500/30 bg-white/75 dark:bg-slate-800/75 text-slate-800 dark:text-slate-100 hover:bg-cyan-500/10"
            }`}
          >
            <span className="truncate">
              {mqttReady
                ? (isZh ? "4. 智能家居联动 (MQTT 已连接)" : "4. Smart Home (MQTT Connected)")
                : standaloneDone
                ? (isZh ? "4. 独立本地模式 (已确认)" : "4. Standalone Hub Confirmed")
                : (isZh ? "4. 连接 HA / HB (可选)" : "4. Smart Home Link (Standalone)")}
            </span>
            {bridgeDone ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-300" /> : <ChevronRight size={14} className="shrink-0 opacity-70" />}
          </button>
        </div>
      </div>

      {/* 2. Responsive Bento Grid: 4 Guided Paths (Left) + Live Hub Readiness (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-start">
        {/* LEFT: 4 Setup Path Cards OR Active Inline Wizard */}
        <div className="md:col-span-7 xl:col-span-8 space-y-3 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Path 1 */}
            <button
              type="button"
              data-day-zero-path="radio"
              onClick={() => openPath("radio")}
              className={`${glassCardCls} p-4 text-left min-h-[118px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${
                activePath === "radio" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-600/14 dark:bg-cyan-400/18 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Radio size={18} className="text-cyan-700 dark:text-cyan-300" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35 whitespace-nowrap">
                  {isZh ? "约 30 秒" : "30s"}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "验证双射频与网关名称" : "Verify Radio & Hub Identity"}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isZh ? "查看 R1/R2 状态与回环测试，设置友好的主机名并实时测试收包。" : "Check R1/R2 loopback health, rename your hub, and test live RF reception."}
                </div>
              </div>
            </button>

            {/* Path 2 */}
            <button
              type="button"
              data-day-zero-path="remote"
              onClick={() => openPath("remote")}
              className={`${glassCardCls} p-4 text-left min-h-[118px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${
                activePath === "remote" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-600/14 dark:bg-cyan-400/18 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Sliders size={18} className="text-cyan-700 dark:text-cyan-300" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 border border-cyan-500/35 whitespace-nowrap">
                  {isZh ? "推荐" : "Guided"}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "抓包添加首支实体遥控器" : "Sniff & Add Physical Remote"}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isZh ? "按一下实体按键，自动填充 Hex ID、协议与型号并生成手机二维码。" : "Press any key to auto-fill Hex ID, protocol, and 1:1 virtual phone twin."}
                </div>
              </div>
            </button>

            {/* Path 3 */}
            <button
              type="button"
              data-day-zero-path="light"
              onClick={() => openPath("light")}
              className={`${glassCardCls} p-4 text-left min-h-[118px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${
                activePath === "light" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-600/14 dark:bg-cyan-400/18 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Lightbulb size={18} className="text-cyan-700 dark:text-cyan-300" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-500/35 whitespace-nowrap">
                  {isZh ? "3 步完成" : "3 Steps"}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "配对首组 2.4GHz 灯具分区" : "Pair Your First 2.4G Light"}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isZh ? "选择灯具类型，上电 3 秒内发射对码脉冲并立即测试开关与暖白光。" : "Pick bulb protocol, send the 3-second link pulse, and blink-test live."}
                </div>
              </div>
            </button>

            {/* Path 4 */}
            <button
              type="button"
              data-day-zero-path="bridge"
              onClick={() => openPath("bridge")}
              className={`${glassCardCls} p-4 text-left min-h-[118px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${
                activePath === "bridge" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-600/14 dark:bg-cyan-400/18 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Home size={18} className="text-cyan-700 dark:text-cyan-300" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-200/85 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300/70 dark:border-slate-700 whitespace-nowrap">
                  {isZh ? "可选" : "Optional"}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "接入 Home Assistant / Homebridge" : "Connect HA or Homebridge"}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isZh ? "支持局域网 HTTP 直连或 MQTT 自动发现，也可保持独立本地运行。" : "Link via direct LAN HTTP or MQTT discovery, or run fully standalone."}
                </div>
              </div>
            </button>
          </div>

          {/* Active Inline Interactive Wizard Panel */}
          {activePath === "radio" && (
            <div data-day-zero-wizard="radio" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "射频自检与网关命名" : "Verify Radio & Hub Identity"}
                </h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />
                  {isZh ? "收起" : "Close"}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.05] p-3">
                  <div className="font-sans font-bold text-slate-900 dark:text-slate-100">Radio 1 (VSPI · TX)</div>
                  <div className="mt-1 text-slate-700 dark:text-slate-200">
                    {p1 ? `${p1.initialized ? "OK" : "ERR"} · ${p1.csn_pin}/${p1.sck_pin}/${p1.data_pin} · TX ${p1.tx_count ?? 0}` : (isZh ? "已启用" : "Active")}
                  </div>
                </div>
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.05] p-3">
                  <div className="font-sans font-bold text-slate-900 dark:text-slate-100">Radio 2 (HSPI · RX)</div>
                  <div className="mt-1 text-slate-700 dark:text-slate-200">
                    {p2 ? `${p2.initialized ? "OK" : "ERR"} · ${p2.csn_pin}/${p2.sck_pin}/${p2.data_pin} · RX ${p2.rx_ok ?? 0}` : (isZh ? "单射频模式" : "Single-radio")}
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={hostDraft}
                  onChange={(e) => setHostDraft(e.target.value)}
                  placeholder="milight-hub"
                  className="min-h-[44px] font-mono bg-white/90 dark:bg-slate-950/70"
                  aria-label={isZh ? "网关主机名" : "Hub hostname"}
                />
                <Button type="button" onClick={handleSaveHost} disabled={savingHost} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer shrink-0">
                  {savingHost ? (isZh ? "保存中..." : "Saving...") : (isZh ? "保存网关名称" : "Save Hub Name")}
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    radioStartSeqRef.current = capturedFrames.length ? capturedFrames[capturedFrames.length - 1].seq : 0;
                    setRadioListening((v) => !v);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer ${
                    radioListening
                      ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-900 dark:text-emerald-200"
                      : "bg-white/85 dark:bg-slate-800 border-cyan-500/35 text-slate-800 dark:text-slate-100"
                  }`}
                >
                  <Activity size={14} />
                  {radioListening
                    ? (isZh ? `正在监听 2.4GHz（已收到 ${radioRxSinceStart} 帧）` : `Listening Live (${radioRxSinceStart} frames)`)
                    : (isZh ? "开始实时 RF 收包检测" : "Start Live RF Listen Check")}
                </button>
                <a href="#/settings?tab=about" className="text-xs font-extrabold text-cyan-800 dark:text-cyan-200 underline underline-offset-2">
                  {isZh ? "查看完整健康状态 →" : "Full Hub Health →"}
                </a>
              </div>
            </div>
          )}

          {activePath === "remote" && (
            <div data-day-zero-wizard="remote" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "实时抓包添加实体遥控器" : "Sniff & Add Your First Physical Remote"}
                </h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />
                  {isZh ? "收起" : "Close"}
                </button>
              </div>
              <div className={`rounded-xl border p-3 text-xs font-bold flex items-center justify-between gap-2 ${
                remHex
                  ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-950 dark:text-emerald-100"
                  : "border-cyan-500/35 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100"
              }`}>
                <span>
                  {remHex
                    ? (isZh ? `已捕获遥控器 ${remHex} · 协议 ${remProto} · 分区 ${remZone}` : `Detected ${remHex} · ${remProto} · Zone ${remZone}`)
                    : (isZh ? "请按下您的实体 MiBoxer 遥控器任意按键..." : "Press any button on your MiBoxer remote...")}
                </span>
                <span className="font-mono text-[10.5px] shrink-0">
                  {wsConnected ? "WS:81" : "WAIT"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  value={remHex}
                  onChange={(e) => setRemHex(e.target.value)}
                  placeholder="Hex ID (e.g. 0x125C)"
                  className="min-h-[44px] font-mono bg-white/90 dark:bg-slate-950/70"
                />
                <Input
                  value={remName}
                  onChange={(e) => setRemName(e.target.value)}
                  placeholder={isZh ? "遥控器名称" : "Friendly name"}
                  className="min-h-[44px] bg-white/90 dark:bg-slate-950/70"
                />
                <select
                  value={remModel}
                  onChange={(e) => {
                    const id = e.target.value;
                    setRemModel(id);
                    setRemModelTouched(true);
                    const hit = PICKABLE_REMOTE_MODELS.find((m) => m.id === id);
                    if (hit && !remHex) setRemProto(hit.proto);
                  }}
                  aria-label={isZh ? "选择遥控器型号" : "Select remote model"}
                  className="min-h-[44px] rounded-md border border-input bg-white/90 dark:bg-slate-950/70 px-3 text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  {PICKABLE_REMOTE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{isZh ? m.labelZh : m.labelEn}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {modelSvgHtml ? (
                  <div
                    className="w-[88px] h-[112px] shrink-0 rounded-xl border border-cyan-500/25 bg-white/80 dark:bg-slate-800/70 flex items-center justify-center p-1 mx-auto sm:mx-0"
                    dangerouslySetInnerHTML={{ __html: modelSvgHtml }}
                  />
                ) : null}
                <div className="flex-1 flex flex-wrap gap-2">
                  <Button type="button" onClick={handleSaveRemote} disabled={savingRem} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer">
                    <Check size={14} className="mr-1.5" />
                    {savingRem ? (isZh ? "保存中..." : "Saving...") : (isZh ? "保存遥控器" : "Save Remote")}
                  </Button>
                  <a
                    href="#/remotes?view=stencils"
                    className="min-h-[44px] px-3.5 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 text-slate-900 dark:text-slate-100"
                  >
                    <Sparkles size={14} className="text-cyan-700 dark:text-cyan-300" />
                    {isZh ? "创建虚拟 / 贴膜遥控" : "Create Virtual / Stencil Remote"}
                  </a>
                  {savedRemInfo && (
                    <a
                      href="#/remotes?view=studio"
                      className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      {isZh ? "打开虚拟遥控 / 二维码 →" : "Open Virtual Remote / QR Twin →"}
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {activePath === "light" && (
            <div data-day-zero-wizard="light" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? `配对首组 2.4GHz 灯具 (${lightStep}/3)` : `Pair Your First 2.4G Light (${lightStep}/3)`}
                </h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />
                  {isZh ? "收起" : "Close"}
                </button>
              </div>

              {lightStep === 1 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {BULB_PROTOS.map((bp) => (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => setLightProto(bp.id)}
                        className={`min-h-[54px] p-3 rounded-xl border text-left cursor-pointer transition ${
                          lightProto === bp.id
                            ? "border-cyan-600 bg-cyan-500/14 text-slate-950 dark:text-white"
                            : "border-cyan-500/25 bg-white/75 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        <div className="text-xs font-extrabold">{isZh ? bp.labelZh : bp.labelEn}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{isZh ? bp.descZh : bp.descEn}</div>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={lightName}
                      onChange={(e) => setLightName(e.target.value)}
                      placeholder={isZh ? "例如：客厅主筒灯" : "e.g. Living Room Downlights"}
                      className="min-h-[44px] bg-white/90 dark:bg-slate-950/70"
                    />
                    <Button type="button" onClick={() => setLightStep(2)} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer shrink-0">
                      {isZh ? "下一步：3 秒对码 →" : "Next: 3s Link →"}
                    </Button>
                  </div>
                </div>
              )}

              {lightStep === 2 && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-semibold">
                    {isZh
                      ? "请将灯具断电再重新通电，在 3 秒内点击下方「发射对码脉冲」。灯具闪烁 3 次即表示成功。"
                      : "Power the bulb OFF, then ON now. Click Pair within 3 seconds — the bulb will blink 3 times to confirm."}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" onClick={handleLightPair} disabled={pairingBusy} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer">
                      <Link2 size={15} className="mr-1.5" />
                      {pairCountdown > 0
                        ? (isZh ? `正在对码 (${pairCountdown}s)...` : `Pairing (${pairCountdown}s)...`)
                        : (isZh ? "发射对码脉冲 (3s)" : "Pair Within 3s")}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setLightStep(3)} className="min-h-[44px] rounded-xl font-bold cursor-pointer">
                      {pairSent ? (isZh ? "去测试开关 →" : "Continue to Test →") : (isZh ? "跳过并测试" : "Skip to Test")}
                    </Button>
                    <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {lightDevId ? `${fmtHex(lightDevId)} · ${lightProto} · Z${lightGrpId}` : lightProto}
                    </span>
                  </div>
                </div>
              )}

              {lightStep === 3 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => sendLightTest({ state: "ON", level: 100 })} className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
                      <Power size={14} className="mr-1.5" />
                      {isZh ? "测试开启" : "Test ON"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => sendLightTest({ state: "OFF" })} className="min-h-[44px] rounded-xl font-bold cursor-pointer">
                      {isZh ? "测试关闭" : "Test OFF"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => sendLightTest({ state: "ON", level: 70, color_temp: 357 })} className="min-h-[44px] rounded-xl font-bold cursor-pointer">
                      <Sun size={14} className="mr-1.5" />
                      {isZh ? "暖白 2800K" : "Warm 2800K"}
                    </Button>
                    <Button type="button" onClick={() => { setActivePath(null); onRefreshLights?.(); }} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer">
                      {isZh ? "完成" : "Done"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activePath === "bridge" && (
            <div data-day-zero-wizard="bridge" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "连接 Home Assistant 或 Homebridge（可选）" : "Connect to Home Assistant or Homebridge"}
                </h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />
                  {isZh ? "收起" : "Close"}
                </button>
              </div>
              <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.06] p-3 space-y-2 text-xs">
                <div className="font-extrabold text-slate-900 dark:text-slate-100">
                  {isZh ? "方式 A：Smart Spaces Studio 局域网 HTTP 直连（推荐）" : "Option A: Direct LAN HTTP in Smart Spaces Studio"}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-950/70 border border-cyan-500/25 font-mono text-slate-900 dark:text-slate-100">
                    http://{hostIp}
                  </code>
                  <Button type="button" variant="outline" onClick={handleCopyHubUrl} className="min-h-[40px] rounded-xl font-bold cursor-pointer">
                    <Copy size={13} className="mr-1.5" />
                    {isZh ? "复制地址" : "Copy URL"}
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="#/settings?tab=mqtt"
                  className="min-h-[44px] px-4 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 text-slate-900 dark:text-slate-100"
                >
                  {isZh ? "配置 MQTT 自动发现 →" : "Configure MQTT Discovery →"}
                </a>
                <Button type="button" onClick={handleStandalone} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer">
                  <Check size={14} className="mr-1.5" />
                  {isZh ? "仅作独立本地网关使用" : "Use Standalone Hub Only"}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Live Hub & Dual-Radio Readiness Card */}
        <aside data-day-zero-radio-card="1" className={`${glassCardCls} md:col-span-5 xl:col-span-4 p-4 space-y-3 min-w-0`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-50 flex items-center gap-1.5 min-w-0">
              <ShieldCheck size={16} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
              <span className="truncate">{isZh ? "网关与双射频实时就绪状态" : "Live Hub & Radio Readiness"}</span>
            </h3>
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border shrink-0 ${
              wsConnected
                ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35"
                : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/70"
            }`}>
              {wsConnected ? (isZh ? "实时连接" : "LIVE") : (isZh ? "等待WS" : "WS")}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
              <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "主机名" : "Hostname"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">{currentHost}</dd>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
              <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "局域网 IP" : "IP Address"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{hostIp}</dd>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
              <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "Wi-Fi 信号" : "RSSI"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-1">
                <Wifi size={12} className="text-cyan-700 dark:text-cyan-300" />
                {typeof r2?.wifi_rssi === "number" ? `${r2.wifi_rssi} dBm` : "--"}
              </dd>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
              <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "可用内存" : "Free Heap"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {typeof a.free_heap === "number" ? `${Math.round(a.free_heap / 1024)} KB` : "--"}
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border border-cyan-500/22 bg-white/65 dark:bg-slate-950/45 p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Radio 1 (TX)</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {p1?.initialized ? `PAN211 OK (${p1.csn_pin}/${p1.sck_pin}/${p1.data_pin})` : (p1 ? "ERR" : "OK")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Radio 2 (RX)</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {p2?.initialized ? `PAN211 OK (${p2.csn_pin}/${p2.sck_pin}/${p2.data_pin})` : (r2?.dual_rx_active ? "ACTIVE" : "--")}
              </span>
            </div>
            {p2 && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{isZh ? "R1↔R2 回环" : "Loopback"}</span>
                <span className={`font-mono font-bold ${loopbackOk ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>
                  {loopbackOk ? `PASS (${p2.loopback_r1_to_r2_ok ?? 0}/${p2.loopback_r2_to_r1_ok ?? 0})` : "CHECK"}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <span className="font-semibold text-slate-600 dark:text-slate-300">{isZh ? "已解码 / CRC" : "Decoded / CRC"}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {r2?.rx_packets_decoded ?? 0} / {r2?.crc_pass ?? p2?.rx_ok ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">{isZh ? "监听信道" : "Listen CH"}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {Array.isArray(s.rf24_channels) && s.rf24_channels.length ? s.rf24_channels.join(", ") : (s.rf24_listen_channel || p1?.last_channel || "10")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href="#/settings?tab=rf"
              className="min-h-[44px] px-3 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 hover:bg-cyan-500/12 text-xs font-extrabold flex items-center justify-center gap-1.5 text-slate-900 dark:text-slate-100"
            >
              <Radio size={13} className="text-cyan-700 dark:text-cyan-300" />
              {isZh ? "射频诊断" : "RF Diagnostics"}
            </a>
            <a
              href="#/settings?tab=about"
              className="min-h-[44px] px-3 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <ShieldCheck size={13} />
              {isZh ? "关于网关" : "About Hub"}
            </a>
          </div>
          {remotesLoaded && (
            <button
              type="button"
              onClick={() => { reloadAbout(); loadRemotes(); }}
              className="w-full min-h-[36px] text-[11px] font-bold text-cyan-800 dark:text-cyan-200 hover:underline cursor-pointer"
            >
              {isZh ? "刷新实时遥测" : "Refresh live telemetry"}
            </button>
          )}
        </aside>
      </div>
    </section>
  );
};
