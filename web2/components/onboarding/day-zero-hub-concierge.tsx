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
  Pencil,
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
type LightWizardMode = "pair_new" | "adopt_remote";
type RemotePurpose = "hub_lights" | "smart_home" | "hybrid";

interface ParsedRfFrame {
  deviceId: number;
  hexId: string;
  proto: string;
  groupId: number;
  summary: string;
}

const STANDALONE_STORAGE_KEY = "mlrs_day_zero_standalone_v1";
const SPI_EXCLUDED_MODELS = new Set(["B6", "C6", "C9", "C10", "VR6"]);
const BULB_CYCLE_ORDER = ["rgb_cct", "fut089", "cct", "rgbw", "fut020"] as const;
const BLACK_DEFAULT_BASES = new Set(["K0", "K0S", "K3", "K3S", "K3P", "K5", "K6", "C1", "C2", "C3", "C3P", "C4", "C5", "C8", "C12", "Y1", "Y2", "Y3"]);

type RemoteShapeFilter = "all" | "rotary" | "panel" | "inwall" | "handheld";

interface GroupedRemoteModel {
  baseKey: string;
  defaultId: string;
  defaultFinish: "black" | "white";
  whiteId: string;
  blackId: string;
  proto: string;
  zones: number;
  shape: Exclude<RemoteShapeFilter, "all">;
}

function getRemoteShape(id: string): Exclude<RemoteShapeFilter, "all"> {
  const up = (id || "").toUpperCase().replace(/-[BW]$/, "");
  if (/^PUSH[12](-3)?$/.test(up)) return "inwall";
  if (/^(K[012356]|S[12]|FUT087)/.test(up)) return "rotary";
  if (/^(B[0-8]|T[1-4]|U[1-3]|M4|K4|ESR2|PUSH3)/.test(up)) return "panel";
  return "handheld";
}

function humanRemoteSubtitle(baseKey: string, zones: number, isZh: boolean): string {
  const up = (baseKey || "").toUpperCase();
  if (up === "PUSH1") return isZh ? "AC 暗装模块 (S1/S2/S3)" : "AC In-Wall Puck (49mm)";
  if (up === "PUSH1-3") return isZh ? "AC 三区暗装模块 (Z1–Z3)" : "AC 3-Zone Puck (49mm)";
  if (up === "PUSH2") return isZh ? "电池迷你暗装 (CR2032)" : "Mini Battery Puck (39mm)";
  if (up === "PUSH2-3") return isZh ? "电池三区暗装 (Z1–Z3)" : "Mini 3-Zone Puck (39mm)";
  if (up === "ESR2T") return isZh ? "双路无线开关面板 (6×配对)" : "2-Gang Wireless Panel";
  if (up === "FUT100") return isZh ? "100区 LCD 屏手持遥控" : "100-Zone LCD Handheld";
  if (up === "FUT089S") return isZh ? "6区场景手持遥控" : "6-Zone Scene Handheld";
  if (up === "K0") return isZh ? "单区 4 场景墙面旋钮" : "4-Scene Wall Rotary";
  if (up === "K0S") return isZh ? "4区磁吸墙面旋钮" : "4-Zone Wall Rotary";
  if (up === "K4") return isZh ? "4路钢琴按键开关" : "4-Gang Wall Switch";
  if (up === "K5" || up === "K6") return isZh ? `${zones}区圆形数显旋钮` : `${zones}-Zone LED Dial`;
  if (up === "K2" || up === "K2S") return isZh ? "单区 5 键双色面板" : "1-Zone 5-Key CCT";
  if (up === "C12") return isZh ? "4区滚轮数显遥控" : "4-Zone Scroll Wheel";
  if (/^C[34]$|^C3P$/.test(up)) return isZh ? "单区纤薄滑条遥控" : "1-Zone Slim Wand";
  if (/^C[58]$/.test(up)) return isZh ? `${zones}区纤薄磁吸遥控` : `${zones}-Zone Slim Wand`;
  if (up === "PUSH3") return isZh ? "单路按压无线开关" : "1-Gang Push Switch";
  if (up === "PUSH3-2") return isZh ? "双路按压无线开关" : "2-Gang Push Switch";
  if (up === "FUT095") return isZh ? "4区圆键彩光遥控" : "4-Zone Button RGBW";
  if (/^(S1|S2)/.test(up)) return isZh ? `${zones}区触控圆环面板` : `${zones}-Zone Touch Ring`;
  if (up === "FUT087") return isZh ? "单区调光圆盘" : "1-Zone Dimmer Puck";
  const sh = getRemoteShape(up);
  if (sh === "rotary") return isZh ? `${zones}区旋钮控制器` : `${zones}-Zone Rotary Knob`;
  if (sh === "panel") return isZh ? `${zones}区玻璃墙面面板` : `${zones}-Zone Wall Panel`;
  return isZh ? `${zones}区手持遥控器` : `${zones}-Zone Handheld`;
}

const PICKABLE_REMOTE_MODELS = [
  { id: "FUT089", proto: "fut089", zones: 8 },
  { id: "B8", proto: "fut089", zones: 8 },
  { id: "FUT089S", proto: "fut089", zones: 6 },
  { id: "FUT100", proto: "fut089", zones: 100 },
  { id: "K0S", proto: "fut089", zones: 4 },
  { id: "K0", proto: "fut089", zones: 1 },
  { id: "B4", proto: "fut089", zones: 4 },
  { id: "FUT092", proto: "fut089", zones: 4 },
  { id: "K5", proto: "fut089", zones: 4 },
  { id: "K6", proto: "fut089", zones: 1 },
  { id: "K4", proto: "fut089", zones: 4 },
  { id: "K1", proto: "fut089", zones: 1 },
  { id: "T4", proto: "fut089", zones: 4 },
  { id: "C4", proto: "fut089", zones: 1 },
  { id: "C5", proto: "fut089", zones: 4 },
  { id: "C8", proto: "fut089", zones: 8 },
  { id: "C12", proto: "fut089", zones: 4 },
  { id: "FUT096", proto: "rgbw", zones: 4 },
  { id: "B3", proto: "fut089", zones: 4 },
  { id: "T3", proto: "fut089", zones: 4 },
  { id: "FUT095", proto: "rgbw", zones: 4 },
  { id: "FUT007", proto: "cct", zones: 4 },
  { id: "K2", proto: "fut089", zones: 1 },
  { id: "B2", proto: "fut089", zones: 4 },
  { id: "T2", proto: "fut089", zones: 4 },
  { id: "B0", proto: "fut089", zones: 1 },
  { id: "S2-W", proto: "fut089", zones: 1 },
  { id: "S2W+", proto: "fut089", zones: 4 },
  { id: "ESR2T", proto: "fut089", zones: 2 },
  { id: "PUSH1", proto: "fut089", zones: 1 },
  { id: "PUSH1-3", proto: "fut089", zones: 3 },
  { id: "PUSH2", proto: "fut089", zones: 1 },
  { id: "PUSH2-3", proto: "fut089", zones: 3 },
] as const;

const BULB_PROTOS = [
  { id: "rgb_cct", labelEn: "RGB+CCT (5-in-1)", labelZh: "五合一全彩+色温", descEn: "Standard 4-zone RGB+CCT bulbs & strips", descZh: "标准四区全彩冷暖球泡与灯带" },
  { id: "cct", labelEn: "Dual White CCT", labelZh: "双色温白光 (CCT)", descEn: "2700K–6500K tunable white fixtures", descZh: "2700K–6500K 暖白冷白灯具" },
  { id: "rgbw", labelEn: "RGBW (4-Ch)", labelZh: "四路彩光+白光", descEn: "4-zone RGBW bulbs & controllers", descZh: "四分区 RGBW 球泡与控制器" },
  { id: "fut020", labelEn: "Single / FUT020", labelZh: "单色 / FUT020", descEn: "Single-channel RGB / dimmer controllers", descZh: "单色 / 调光器控制器" },
] as const;

function parseHexOrDec(raw: any): number {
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

function summarizeRfUpdate(u: any, fallback: any): string {
  const src = u && typeof u === "object" ? u : fallback;
  if (!src || typeof src !== "object") return "RF";
  if (typeof src.state === "string") return src.state.toUpperCase();
  if (typeof src.command === "string") return src.command;
  if (typeof src.level === "number") return `level ${src.level}`;
  if (typeof src.brightness === "number") return `bri ${src.brightness}`;
  if (typeof src.kelvin === "number") return `kelvin ${src.kelvin}`;
  if (typeof src.color_temp === "number") return `cct ${src.color_temp}`;
  if (typeof src.hue === "number") return `hue ${src.hue}`;
  if (typeof src.saturation === "number") return `sat ${src.saturation}`;
  if (typeof src.mode === "number") return `mode ${src.mode}`;
  return "RF";
}

function parseWsRfFrame(msg: any): ParsedRfFrame | null {
  if (!msg || typeof msg !== "object") return null;
  const d = msg.d && typeof msg.d === "object" ? msg.d : null;
  const deviceId = parseHexOrDec(d?.di ?? msg.device_id ?? msg.deviceId ?? msg.id);
  if (!deviceId || deviceId <= 0) return null;
  const proto = String(d?.rt ?? msg.device_type ?? msg.remote_type ?? msg.protocol ?? msg.type ?? "fut089").toLowerCase();
  const groupRaw = Number(d?.gi ?? msg.group_id ?? msg.group ?? 0);
  const groupId = Number.isFinite(groupRaw) ? Math.max(0, Math.min(8, groupRaw)) : 0;
  return {
    deviceId,
    hexId: fmtHex(deviceId),
    proto,
    groupId,
    summary: summarizeRfUpdate(msg.u, msg),
  };
}

function humanFriendlyModelName(baseKey: string, zones: number, isZh: boolean): string {
  const sh = getRemoteShape(baseKey);
  if (sh === "rotary") return isZh ? `${baseKey} 旋钮` : `${baseKey} Rotary`;
  if (sh === "inwall") return isZh ? `${baseKey} 暗装模块` : `${baseKey} In-Wall Module`;
  if (sh === "panel") return isZh ? `${baseKey} 墙面面板` : `${baseKey} Wall Panel`;
  return isZh ? `${baseKey} ${zones}区遥控` : `${baseKey} Handheld`;
}

function formatHumanRfFromFrame(msg: any, isZh: boolean): string {
  try {
    const cat = typeof window !== "undefined" ? (window as any).MiBoxerCatalog : null;
    if (cat && typeof cat.describeRfPacketHuman === "function") {
      return String(cat.describeRfPacketHuman(msg, isZh ? "zh-CN" : "en") || "");
    }
  } catch {}
  const parsed = parseWsRfFrame(msg);
  if (!parsed) return isZh ? "已收到按键信号" : "Button Pressed";
  return parsed.groupId > 0
    ? (isZh ? `分区 ${parsed.groupId} 信号响应` : `Zone ${parsed.groupId} Signal`)
    : (isZh ? "遥控信号响应" : "Button Pressed");
}

function getSuggestedModelIds(proto: string, maxZone: number): string[] {
  const p = (proto || "").toLowerCase();
  if (p === "fut089" && maxZone >= 5) return ["FUT089", "B8", "FUT089-B", "FUT089S"];
  if (p === "rgb_cct" || p === "fut092" || p === "fut089") return ["K0S", "B4", "FUT092", "K5", "K1", "T4"];
  if (p === "rgbw") return ["FUT096", "B3", "T3", "FUT095"];
  if (p === "cct") return ["FUT007", "K2", "B2", "T2"];
  if (p === "fut091") return ["K0", "K0S", "K1", "K2"];
  return ["FUT089", "B8", "K0S", "B4"];
}

function safeRenderModelSvg(modelId: string, finish?: "black" | "white"): string {
  try {
    const cat = (window as any).MiBoxerCatalog;
    if (!cat || typeof cat.renderModelSvg !== "function") return "";
    const hit = typeof cat.getModel === "function"
      ? cat.getModel(modelId)
      : (Array.isArray(cat.MODELS) ? cat.MODELS : []).find((m: any) => String(m?.id || "").toUpperCase() === modelId.toUpperCase());
    if (!hit) return "";
    const raw = String(cat.renderModelSvg(hit, { size: "thumb", finish, uid: `dz_${modelId}_${finish || "d"}` }) || "");
    return raw.replace(/<svg\b([^>]*)>/i, (_all, attrs: string) => {
      let a = attrs.replace(/\s(?:width|height)="[^"]*"/gi, "");
      if (!/preserveAspectRatio=/i.test(a)) a += ' preserveAspectRatio="xMidYMid meet"';
      return `<svg${a}>`;
    });
  } catch {
    return "";
  }
}

export interface DayZeroHubConciergeProps {
  lights: GatewayItem[];
  onRefreshLights?: () => void;
  onDismiss?: () => void;
  onWizardActiveChange?: (active: boolean) => void;
  showDismiss?: boolean;
}

export const DayZeroHubConcierge: React.FC<DayZeroHubConciergeProps> = ({
  lights,
  onRefreshLights,
  onDismiss,
  onWizardActiveChange,
  showDismiss = false,
}) => {
  const conciergeRef = useRef<HTMLElement | null>(null);
  const catalogRetriedRef = useRef<boolean>(false);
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

  const [remotes, setRemotes] = useState<any[]>(() => {
    try {
      const c = typeof window !== "undefined" ? (window as any).__mlrsRemotesCache : null;
      if (Array.isArray(c)) return c;
      const s = typeof sessionStorage !== "undefined" ? JSON.parse(sessionStorage.getItem("mlrs_remotes_cache_v1") || "null") : null;
      return Array.isArray(s) ? s : [];
    } catch {
      return [];
    }
  });
  const [remotesLoaded, setRemotesLoaded] = useState<boolean>(() => {
    try {
      const c = typeof window !== "undefined" ? (window as any).__mlrsRemotesCache : null;
      if (Array.isArray(c)) return true;
      const s = typeof sessionStorage !== "undefined" ? JSON.parse(sessionStorage.getItem("mlrs_remotes_cache_v1") || "null") : null;
      return Array.isArray(s);
    } catch {
      return false;
    }
  });
  const [activePath, setActivePath] = useState<WizardPathId>(null);
  const [catalogRev, setCatalogRev] = useState(0);
  const [standaloneDone, setStandaloneDone] = useState<boolean>(() => {
    try { return localStorage.getItem(STANDALONE_STORAGE_KEY) === "1"; } catch { return false; }
  });

  // Hub hostname editor (shared between Path 1 & Readiness card)
  const [hostDraft, setHostDraft] = useState(currentHost);
  const [savingHost, setSavingHost] = useState(false);
  const [editingHostInline, setEditingHostInline] = useState(false);
  const [radioListening, setRadioListening] = useState(false);
  const radioStartSeqRef = useRef<number>(0);

  // Path 2: 3-Screen Progressive Remote Onboarding (1 Match Model -> 2 Live-Test & Confirm -> 3 Assign Controls)
  const remStartSeqRef = useRef<number>(0);
  const remLastProcessedSeqRef = useRef<number>(0);
  const remModelTouchedRef = useRef<boolean>(false);
  const remNameRef = useRef<string>("");
  const remNameTouchedRef = useRef<boolean>(false);
  const remHexRef = useRef<string>("");
  const remoteStageRef = useRef<1 | 2 | 3>(1);
  const observedMaxZoneRef = useRef<number>(0);
  const liveMirrorRef = useRef<HTMLDivElement | null>(null);
  const [remoteStage, setRemoteStage] = useState<1 | 2 | 3>(1);
  const [stage2VerifiedText, setStage2VerifiedText] = useState<string>("");
  const [assignChoice, setAssignChoice] = useState<"hub_lights" | "hybrid" | null>(null);
  const [zoneLightMap, setZoneLightMap] = useState<Record<number, string>>({});
  const [zonePairOpen, setZonePairOpen] = useState<number | null>(null);
  const [zonePairName, setZonePairName] = useState<string>("");
  const [zonePairProto, setZonePairProto] = useState<string>("rgb_cct");
  const [zonePairBusy, setZonePairBusy] = useState<boolean>(false);
  const [remHex, setRemHex] = useState("");
  const [remProto, setRemProto] = useState("fut089");
  const [sniffedProtocol, setSniffedProtocol] = useState<string | null>(null);
  const [remZone, setRemZone] = useState(0);
  const [observedMaxZone, setObservedMaxZone] = useState(0);
  const [lastRfSummary, setLastRfSummary] = useState("");
  const [remModel, setRemModel] = useState("FUT089");
  const [remModelTouched, setRemModelTouched] = useState(false);
  const [remNameTouched, setRemNameTouched] = useState(false);
  const [browseAllModels, setBrowseAllModels] = useState(false);
  const [shapeFilter, setShapeFilter] = useState<RemoteShapeFilter>("all");
  const [modelSearch, setModelSearch] = useState("");
  const [spiInfoOpen, setSpiInfoOpen] = useState(() => typeof window !== "undefined" && window.location.hash.includes("spi=1"));
  const [remName, setRemName] = useState("");
  const [remPurpose, setRemPurpose] = useState<RemotePurpose>("hub_lights");
  const [remHubLightRef, setRemHubLightRef] = useState("");
  const [savingRem, setSavingRem] = useState(false);
  const [savedRemInfo, setSavedRemInfo] = useState<{ name: string; hex: string; deviceId: number; proto: string; purpose: RemotePurpose; zones: number } | null>(null);

  // Path 3: Guided Light Wizard (Mode A pair_new | Mode B adopt_remote)
  const [lightMode, setLightMode] = useState<LightWizardMode>("pair_new");
  const [lightProto, setLightProto] = useState("rgb_cct");
  const [lightName, setLightName] = useState("");
  const [lightDevId, setLightDevId] = useState<number>(0);
  const [lightGrpId, setLightGrpId] = useState<number>(1);
  const [pairCountdown, setPairCountdown] = useState<number>(0);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairSent, setPairSent] = useState(false);
  const [lastAliasId, setLastAliasId] = useState<number | null>(null);
  const [lastAliasName, setLastAliasName] = useState<string>("");

  // Mode B (Adopt Existing Remote)
  const adoptStartSeqRef = useRef<number>(0);
  const adoptLastProcessedSeqRef = useRef<number>(0);
  const adoptNameRef = useRef<string>("");
  const [adoptHex, setAdoptHex] = useState("");
  const [adoptProto, setAdoptProto] = useState("fut089");
  const [adoptGrpId, setAdoptGrpId] = useState(1);
  const [adoptName, setAdoptName] = useState("");
  const [adoptSaving, setAdoptSaving] = useState(false);

  useEffect(() => {
    if (s.hostname && String(s.hostname).trim()) setHostDraft(String(s.hostname).trim());
  }, [s.hostname]);

  const loadRemotes = () => {
    fetch("/api/remotes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const list = Array.isArray(data) ? data : (Array.isArray(data.remotes) ? data.remotes : null);
        if (!list) return;
        setRemotes(list);
        try { (window as any).__mlrsRemotesCache = list; } catch {}
        try { sessionStorage.setItem("mlrs_remotes_cache_v1", JSON.stringify(list)); } catch {}
      })
      .catch(() => { /* Preserve last-known cached remotes on aborted/transient fetch */ })
      .finally(() => setRemotesLoaded(true));
  };

  useEffect(() => {
    loadRemotes();
  }, []);

  // Lazy-load /miboxer_catalog.js when Path 2 opens so 1:1 SVGs render (1 automatic cache-busted retry)
  useEffect(() => {
    if (activePath !== "remote" || typeof document === "undefined") return;
    const w = window as any;
    const hasCatalog = () => Array.isArray(w.MiBoxerCatalog?.MODELS) && w.MiBoxerCatalog.MODELS.length > 0;
    if (hasCatalog()) return;
    const loadScript = (src: string, isRetry: boolean) => {
      const sEl = document.createElement("script");
      sEl.src = src;
      sEl.async = true;
      sEl.setAttribute("data-mbx-catalog-loader", "1");
      sEl.onload = () => {
        if (hasCatalog()) {
          setCatalogRev((n) => n + 1);
        } else if (!isRetry && !catalogRetriedRef.current) {
          catalogRetriedRef.current = true;
          sEl.remove();
          loadScript(`/miboxer_catalog.js?r=${Date.now()}`, true);
        }
      };
      sEl.onerror = () => {
        if (!isRetry && !catalogRetriedRef.current) {
          catalogRetriedRef.current = true;
          sEl.remove();
          loadScript(`/miboxer_catalog.js?r=${Date.now()}`, true);
        }
      };
      document.head.appendChild(sEl);
    };
    const existing = document.querySelector('script[src*="miboxer_catalog.js"]') as HTMLScriptElement | null;
    if (!existing) {
      loadScript("/miboxer_catalog.js?v=w61", false);
    } else {
      let tries = 0;
      const iv = window.setInterval(() => {
        tries++;
        if (hasCatalog()) {
          setCatalogRev((n) => n + 1);
          window.clearInterval(iv);
        } else if (tries >= 25 && !catalogRetriedRef.current) {
          catalogRetriedRef.current = true;
          existing.remove();
          loadScript(`/miboxer_catalog.js?r=${Date.now()}`, true);
          window.clearInterval(iv);
        }
      }, 150);
      return () => window.clearInterval(iv);
    }
  }, [activePath]);

  const latestFrame = capturedFrames.length ? capturedFrames[capturedFrames.length - 1] : null;
  const latestParsed = useMemo(() => (latestFrame ? parseWsRfFrame(latestFrame.msg) : null), [latestFrame]);

  remModelTouchedRef.current = remModelTouched;
  remNameRef.current = remName;
  remNameTouchedRef.current = remNameTouched;
  remHexRef.current = remHex;
  remoteStageRef.current = remoteStage;
  observedMaxZoneRef.current = observedMaxZone;
  adoptNameRef.current = adoptName;

  const mirrorLivePacketOntoStage2 = (pkt: any) => {
    const human = formatHumanRfFromFrame(pkt, isZh);
    setStage2VerifiedText(human);
    const svgEl = liveMirrorRef.current?.querySelector("svg") as SVGElement | null;
    const cat = typeof window !== "undefined" ? (window as any).MiBoxerCatalog : null;
    if (svgEl && cat && typeof cat.applyLiveRfPacketToSvg === "function") {
      try {
        cat.applyLiveRfPacketToSvg(svgEl, pkt, { lang: isZh ? "zh-CN" : "en", holdMs: 1600 });
      } catch {}
    }
  };

  const applyIncomingRemotePacket = (rawMsg: any) => {
    const parsed = parseWsRfFrame(rawMsg);
    if (!parsed) return;
    // On Stage 2, ignore frames from a different remote once a hex is already locked
    if (remoteStageRef.current === 2 && remHexRef.current && parsed.hexId.toUpperCase() !== remHexRef.current.toUpperCase()) {
      return;
    }
    const nextMax = Math.max(observedMaxZoneRef.current, parsed.groupId || 1);
    if (!remHexRef.current || remoteStageRef.current === 1) {
      setRemHex(parsed.hexId);
    }
    if (!sniffedProtocol || remoteStageRef.current === 1) {
      setSniffedProtocol(parsed.proto);
      setRemProto(parsed.proto);
    }
    setRemZone(parsed.groupId || 1);
    setObservedMaxZone(nextMax);
    const human = formatHumanRfFromFrame(rawMsg, isZh);
    setLastRfSummary(human);
    if (!remModelTouchedRef.current && remoteStageRef.current === 1) {
      const suggested = getSuggestedModelIds(parsed.proto, nextMax);
      if (suggested[0]) {
        setRemModel(suggested[0]);
        if (!remNameTouchedRef.current) {
          const bk = suggested[0].toUpperCase().replace(/-[BW]$/, "");
          setRemName(humanFriendlyModelName(bk, nextMax, isZh));
        }
      }
    }
    if (remoteStageRef.current === 2) {
      mirrorLivePacketOntoStage2(rawMsg);
    }
  };

  // Live RF sniff capture for Path 2 (strictly once per WS frame seq)
  useEffect(() => {
    if (activePath !== "remote" || !latestFrame || !latestParsed) return;
    if (latestFrame.seq <= remStartSeqRef.current || latestFrame.seq <= remLastProcessedSeqRef.current) return;
    remLastProcessedSeqRef.current = latestFrame.seq;
    applyIncomingRemotePacket(latestFrame.msg);
  }, [activePath, latestFrame, latestParsed, isZh]);

  // Also listen for CustomEvent('mlrs-live-rf') for deterministic bench/Studio verification
  useEffect(() => {
    if (activePath !== "remote" || typeof window === "undefined") return;
    const onCustomRf = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail) applyIncomingRemotePacket(detail);
    };
    window.addEventListener("mlrs-live-rf", onCustomRf);
    return () => window.removeEventListener("mlrs-live-rf", onCustomRf);
  }, [activePath, isZh, sniffedProtocol]);

  // Live RF capture for Path 3 Mode B (strictly once per WS frame seq)
  useEffect(() => {
    if (activePath !== "light" || lightMode !== "adopt_remote" || !latestFrame || !latestParsed) return;
    if (latestFrame.seq <= adoptStartSeqRef.current || latestFrame.seq <= adoptLastProcessedSeqRef.current) return;
    adoptLastProcessedSeqRef.current = latestFrame.seq;
    setAdoptHex(latestParsed.hexId);
    setAdoptProto(latestParsed.proto);
    setAdoptGrpId(Math.max(1, latestParsed.groupId || 1));
    if (!adoptNameRef.current) {
      setAdoptName(isZh ? `灯光 Z${latestParsed.groupId || 1}` : `Light Z${latestParsed.groupId || 1}`);
    }
  }, [activePath, lightMode, latestFrame, latestParsed, isZh]);

  // Pre-fill collision-free light slot before pairing
  useEffect(() => {
    if (activePath === "light" && lightMode === "pair_new" && !pairSent) {
      const slot = allocateCollisionFreeSlot(lights, lightProto);
      setLightDevId(slot.device_id);
      setLightGrpId(slot.group_id);
    }
  }, [activePath, lightMode, lightProto, lights, pairSent]);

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
  const crcPassDisplay = Math.max(Number(r2?.crc_pass ?? 0), Number(r2?.rx_packets_decoded ?? 0), Number(p2?.rx_ok ?? 0));

  const doneCount =
    (radioReady && !radioNeedsConfig ? 1 : 0) +
    (remotes.length > 0 ? 1 : 0) +
    (lights.length > 0 ? 1 : 0) +
    (bridgeDone ? 1 : 0);

  const openPath = (id: WizardPathId) => {
    setActivePath(id);
    onWizardActiveChange?.(id !== null);
    const curSeq = capturedFrames.length ? capturedFrames[capturedFrames.length - 1].seq : 0;
    if (id === "radio") {
      radioStartSeqRef.current = curSeq;
    } else if (id === "remote") {
      remStartSeqRef.current = curSeq;
      remLastProcessedSeqRef.current = curSeq;
      setRemoteStage(1);
      setStage2VerifiedText("");
      setAssignChoice(null);
      setZoneLightMap({});
      setZonePairOpen(null);
      setRemModelTouched(false);
      setRemNameTouched(false);
      setBrowseAllModels(false);
      setShapeFilter("all");
      setModelSearch("");
      setSniffedProtocol(null);
      setObservedMaxZone(0);
      setLastRfSummary("");
      setSavedRemInfo(null);
    } else if (id === "light") {
      adoptStartSeqRef.current = curSeq;
      adoptLastProcessedSeqRef.current = curSeq;
      setPairSent(false);
      setLastAliasId(null);
      setLastAliasName("");
    }
    if (id !== null && typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        try {
          window.scrollTo({ top: 0, behavior: "auto" });
          conciergeRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
        } catch {}
      });
    }
  };

  useEffect(() => {
    const syncSpi = () => {
      if (typeof window !== "undefined" && window.location.hash.includes("spi=1")) {
        openPath("remote");
        setSpiInfoOpen(true);
      }
    };
    const onCmd = (ev: Event) => {
      const d = (ev as CustomEvent)?.detail;
      if (d?.action === "add-remote" && d?.spi) {
        openPath("remote");
        setSpiInfoOpen(true);
      }
    };
    syncSpi();
    window.addEventListener("hashchange", syncSpi);
    window.addEventListener("mlrs-hub-cmd", onCmd);
    return () => {
      window.removeEventListener("hashchange", syncSpi);
      window.removeEventListener("mlrs-hub-cmd", onCmd);
    };
  }, []);

  const handleSaveHost = async () => {
    const clean = hostDraft.trim();
    if (!clean) return;
    setSavingHost(true);
    try {
      await api.putSettings({ hostname: clean });
      updateSettings({ hostname: clean });
      setEditingHostInline(false);
      toast({ title: isZh ? "网关名称已保存" : "Hub name saved", description: clean });
    } catch (e: any) {
      toast({ title: isZh ? "保存失败" : "Save failed", description: e?.message || "HTTP error", variant: "destructive" });
    } finally {
      setSavingHost(false);
    }
  };

  const allGroupedModels = useMemo<GroupedRemoteModel[]>(() => {
    const raw: Array<{ id: string; proto: string; zones: number; finish?: string }> = [];
    const seenRaw = new Set<string>();
    const addRaw = (id: string, proto: string, zones: number, finish?: string, virtualOnly?: boolean, deviceRole?: string) => {
      const clean = String(id || "").trim();
      const up = clean.toUpperCase();
      if (!clean || /^CUST_/i.test(up) || SPI_EXCLUDED_MODELS.has(up) || virtualOnly || deviceRole === "receiver_switch" || seenRaw.has(up)) return;
      seenRaw.add(up);
      raw.push({ id: clean, proto: String(proto || "fut089").toLowerCase(), zones: Number(zones || 4), finish });
    };
    for (const pm of PICKABLE_REMOTE_MODELS) addRaw(pm.id, pm.proto, pm.zones);
    const catModels: any[] = typeof window !== "undefined" && Array.isArray((window as any).MiBoxerCatalog?.MODELS)
      ? (window as any).MiBoxerCatalog.MODELS
      : [];
    for (const cm of catModels) addRaw(cm?.id, cm?.proto, cm?.zones, cm?.finish, cm?.virtualOnly, cm?.deviceRole);

    const groups = new Map<string, GroupedRemoteModel>();
    for (const m of raw) {
      const up = m.id.toUpperCase();
      const baseKey = up.replace(/-[BW]$/, "");
      if (SPI_EXCLUDED_MODELS.has(baseKey)) continue;
      const isBlackDef = BLACK_DEFAULT_BASES.has(baseKey);
      let g = groups.get(baseKey);
      if (!g) {
        g = {
          baseKey,
          defaultId: isBlackDef ? (up.endsWith("-B") ? up : baseKey) : (up.endsWith("-W") ? up : baseKey),
          defaultFinish: isBlackDef ? "black" : "white",
          whiteId: up.endsWith("-B") ? `${baseKey}-W` : up,
          blackId: up.endsWith("-W") ? `${baseKey}-B` : (isBlackDef ? baseKey : `${baseKey}-B`),
          proto: m.proto,
          zones: m.zones,
          shape: getRemoteShape(baseKey),
        };
        groups.set(baseKey, g);
      } else {
        if (up.endsWith("-B")) g.blackId = up;
        else if (up.endsWith("-W")) g.whiteId = up;
        else if (isBlackDef) { g.defaultId = up; g.blackId = up; }
        else { g.defaultId = up; g.whiteId = up; }
      }
    }
    return Array.from(groups.values());
  }, [catalogRev]);

  const displayedModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    const useAll = browseAllModels || q.length > 0 || shapeFilter !== "all";
    let list = useAll ? allGroupedModels : (() => {
      const ids = getSuggestedModelIds(sniffedProtocol || remProto, observedMaxZone).map((x) => x.toUpperCase().replace(/-[BW]$/, ""));
      const uniqIds = Array.from(new Set(ids));
      const matched = uniqIds
        .map((bk) => allGroupedModels.find((g) => g.baseKey === bk))
        .filter(Boolean) as GroupedRemoteModel[];
      return matched.length > 0 ? matched : allGroupedModels.slice(0, 6);
    })();
    if (shapeFilter !== "all") list = list.filter((g) => g.shape === shapeFilter);
    if (q) list = list.filter((g) => g.baseKey.toLowerCase().includes(q) || humanRemoteSubtitle(g.baseKey, g.zones, isZh).toLowerCase().includes(q));
    return list;
  }, [browseAllModels, allGroupedModels, sniffedProtocol, remProto, observedMaxZone, shapeFilter, modelSearch, isZh]);

  const selectedBaseKey = remModel.toUpperCase().replace(/-[BW]$/, "");
  const selectedGroup = allGroupedModels.find((g) => g.baseKey === selectedBaseKey) || allGroupedModels[0];
  const selectedFinish: "black" | "white" = /-B$/i.test(remModel)
    ? "black"
    : (/-W(\+)?$/i.test(remModel) ? "white" : (selectedGroup?.defaultFinish || "white"));
  const selectedStencilMeta = useMemo(() => {
    const cat = typeof window !== "undefined" ? (window as any).MiBoxerCatalog : null;
    const editable = Boolean(cat?.isStencilEditable?.(remModel));
    const tier = cat?.getStencilCapability?.(remModel)?.tier || "non_stencil";
    return { editable, tier };
  }, [remModel, catalogRev]);

  const handleSetFinish = (nextFinish: "black" | "white") => {
    if (!selectedGroup) return;
    const nextId = nextFinish === "black" ? selectedGroup.blackId : selectedGroup.whiteId;
    setRemModel(nextId);
    setRemModelTouched(true);
  };

  const scrollConciergeTop = () => {
    if (typeof window === "undefined") return;
    const goTop = () => {
      try {
        window.scrollTo({ top: 0, behavior: "auto" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      } catch {}
    };
    goTop();
    window.requestAnimationFrame(goTop);
  };

  const handleSaveRemote = async (overridePurpose?: RemotePurpose, advanceToStage3 = true) => {
    let parsedId = parseHexOrDec(remHex);
    if (!parsedId || parsedId <= 0) {
      parsedId = 0xC100 + Math.floor(Math.random() * 0x1E00);
      setRemHex(fmtHex(parsedId));
    }
    const baseKey = remModel.toUpperCase().replace(/-[BW]$/, "");
    const zonesCount = Math.max(selectedGroup?.zones || 1, observedMaxZone || 1);
    const label = remName.trim() || humanFriendlyModelName(baseKey, zonesCount, isZh);
    const effectiveProto = sniffedProtocol || remProto || selectedGroup?.proto || "fut089";
    const effPurpose: RemotePurpose = overridePurpose || remPurpose;
    const studioReady = effPurpose === "smart_home" || effPurpose === "hybrid";
    setSavingRem(true);
    try {
      const resp = await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: parsedId,
          hex_id: fmtHex(parsedId),
          remote_type: effectiveProto,
          protocol: effectiveProto,
          visual_model: remModel,
          model_id: remModel,
          name: label,
          num_zones: zonesCount,
          active: true,
          purpose: effPurpose,
          studio_ready: studioReady,
          observed_zones: observedMaxZone || remZone || 1,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      setSavedRemInfo({
        name: label,
        hex: fmtHex(parsedId),
        deviceId: parsedId,
        proto: effectiveProto,
        purpose: effPurpose,
        zones: Math.max(1, Math.min(8, zonesCount)),
      });
      loadRemotes();
      toast({
        title: isZh ? "遥控器已注册到网关" : "Remote registered to Hub",
        description: `${label} · ${humanRemoteSubtitle(baseKey, zonesCount, isZh)}`,
      });
      if (advanceToStage3) {
        setRemoteStage(3);
        scrollConciergeTop();
      }
    } catch (e: any) {
      toast({ title: isZh ? "保存遥控器失败" : "Could not save remote", description: e?.message || "HTTP error", variant: "destructive" });
    } finally {
      setSavingRem(false);
    }
  };

  const handleAssignZoneBridge = async (zoneNum: number, refVal: string) => {
    setZoneLightMap((prev) => ({ ...prev, [zoneNum]: refVal }));
    if (!savedRemInfo) return;
    try {
      const setRes = await fetch("/settings", { cache: "no-store" });
      const settingsObj = await setRes.json();
      const curList: any[] = Array.isArray(settingsObj.zone_bridges) ? settingsObj.zone_bridges : [];
      const filtered = curList.filter(
        (b: any) => !(Number(b.source_device_id) === savedRemInfo.deviceId && Number(b.source_group) === zoneNum)
      );
      if (refVal) {
        const [tDevStr, tType, tGrpStr] = refVal.split(":");
        const tDev = Number(tDevStr);
        const tGrp = Number(tGrpStr || 1);
        if (tDev > 0 && tType) {
          filtered.push({
            source_device_id: savedRemInfo.deviceId,
            source_type: savedRemInfo.proto,
            source_group: zoneNum,
            target_device_id: tDev,
            target_type: tType,
            target_group: tGrp,
            white_mode: "pure_white_v2",
          });
        }
      }
      settingsObj.zone_bridges = filtered;
      await fetch("/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsObj),
      });
      toast({
        title: isZh ? `分区 ${zoneNum} 绑定已保存` : `Zone ${zoneNum} link saved`,
        description: refVal ? (isZh ? "已关联网关灯具" : "Linked to Hub light") : (isZh ? "已解除绑定" : "Unassigned"),
      });
    } catch {}
  };

  const handleInlinePairForZone = async (zoneNum: number) => {
    const slot = allocateCollisionFreeSlot(lights, zonePairProto);
    const name = zonePairName.trim() || (isZh ? `${savedRemInfo?.name || "遥控"} 分区 ${zoneNum}` : `${savedRemInfo?.name || "Remote"} Zone ${zoneNum}`);
    setZonePairBusy(true);
    try {
      await fetch("/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alias: name, device_id: slot.device_id, group_id: slot.group_id, device_type: zonePairProto }),
      });
      await fetch(`/gateways/${slot.device_id}/${zonePairProto}/${slot.group_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "pair" }),
      });
      const refVal = `${slot.device_id}:${zonePairProto}:${slot.group_id}`;
      await handleAssignZoneBridge(zoneNum, refVal);
      setZonePairOpen(null);
      setZonePairName("");
      onRefreshLights?.();
      toast({
        title: isZh ? `已为分区 ${zoneNum} 发送对码信号` : `Pair pulse sent for Zone ${zoneNum}`,
        description: name,
      });
    } catch (e: any) {
      toast({ title: isZh ? "对码失败" : "Pair failed", description: e?.message || "HTTP error", variant: "destructive" });
    } finally {
      setZonePairBusy(false);
    }
  };

  const handleTestZone = async (zoneNum: number) => {
    const refVal = zoneLightMap[zoneNum];
    if (refVal) {
      const [tDevStr, tType, tGrpStr] = refVal.split(":");
      await sendGatewayTest(Number(tDevStr), tType, Number(tGrpStr || 1), { state: "ON", level: 100 });
      toast({ title: isZh ? `已测试分区 ${zoneNum} 灯光` : `Tested Zone ${zoneNum} light` });
    } else if (savedRemInfo) {
      await sendGatewayTest(savedRemInfo.deviceId, savedRemInfo.proto, zoneNum, { state: "ON", level: 100 });
      toast({ title: isZh ? `已发送分区 ${zoneNum} 测试信号` : `Sent Zone ${zoneNum} test pulse` });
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
        body: JSON.stringify({ alias: finalName, device_id: devId, group_id: grpId, device_type: lightProto }),
      });
      if (!aliasRes.ok) {
        const errTxt = await aliasRes.text().catch(() => "");
        throw new Error(`Alias HTTP ${aliasRes.status}${errTxt ? `: ${errTxt.slice(0, 80)}` : ""}`);
      }
      const aliasJson = await aliasRes.json().catch(() => ({}));
      if (aliasJson && typeof aliasJson.id === "number") setLastAliasId(aliasJson.id);
      setLastAliasName(finalName);

      const pairRes = await fetch(`/gateways/${devId}/${lightProto}/${grpId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: "pair" }),
      });
      if (!pairRes.ok) throw new Error(`HTTP ${pairRes.status}`);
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
      toast({ title: isZh ? "已发送 3 秒对码信号" : "Pair pulse sent", description: `${finalName} (${fmtHex(devId)} · ${lightProto} · Z${grpId})` });
    } catch (e: any) {
      toast({ title: isZh ? "对码发送失败" : "Pair failed", description: e?.message || "HTTP error", variant: "destructive" });
    } finally {
      setPairingBusy(false);
    }
  };

  const handleTryNextBulbType = async () => {
    let deleteId = lastAliasId;
    if (deleteId === null && lastAliasName) {
      try {
        const listRes = await fetch("/aliases?page=1&page_size=200");
        if (listRes.ok) {
          const j = await listRes.json();
          const hit = (j.aliases || []).find((it: any) => it.alias === lastAliasName);
          if (hit && typeof hit.id === "number") deleteId = hit.id;
        }
      } catch {}
    }
    if (deleteId !== null) {
      await fetch(`/aliases/${deleteId}`, { method: "DELETE" }).catch(() => {});
    }
    const idx = BULB_CYCLE_ORDER.indexOf(lightProto as any);
    const nextProto = BULB_CYCLE_ORDER[(idx + 1) % BULB_CYCLE_ORDER.length];
    const nextSlot = allocateCollisionFreeSlot(lights, nextProto);
    setLightProto(nextProto);
    setLightDevId(nextSlot.device_id);
    setLightGrpId(nextSlot.group_id);
    setLastAliasId(null);
    setPairSent(false);
    onRefreshLights?.();
    toast({
      title: isZh ? `已切换为 ${nextProto}` : `Switched bulb protocol to ${nextProto}`,
      description: isZh ? "已清理上一个测试别名，可重新点击对码。" : "Previous test alias cleared. Ready to re-pair.",
    });
  };

  const handleSaveAndAnotherLight = () => {
    setLightName("");
    setPairSent(false);
    setLastAliasId(null);
    setLastAliasName("");
    const nextSlot = allocateCollisionFreeSlot(lights, lightProto);
    setLightDevId(nextSlot.device_id);
    setLightGrpId(nextSlot.group_id);
    onRefreshLights?.();
  };

  const sendGatewayTest = async (devId: number, proto: string, grpId: number, payload: Record<string, any>) => {
    if (!devId) return;
    try {
      await fetch(`/gateways/${devId}/${proto}/${grpId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      onRefreshLights?.();
    } catch {}
  };

  const handleAdoptSave = async () => {
    const devId = parseHexOrDec(adoptHex);
    if (!devId || devId <= 0) {
      toast({ title: isZh ? "请先按下遥控器或输入 Hex ID" : "Press a remote button or enter Hex ID", variant: "destructive" });
      return;
    }
    const finalName = adoptName.trim() || (isZh ? `已接管灯光 Z${adoptGrpId}` : `Adopted Light Z${adoptGrpId}`);
    setAdoptSaving(true);
    try {
      const res = await fetch("/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alias: finalName, device_id: devId, group_id: adoptGrpId || 1, device_type: adoptProto || "fut089" }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onRefreshLights?.();
      toast({ title: isZh ? "已保存为网关灯光分区" : "Saved as Hub Light Zone", description: `${finalName} (${fmtHex(devId)} · Z${adoptGrpId})` });
      setActivePath(null);
    } catch (e: any) {
      toast({ title: isZh ? "保存失败" : "Save failed", description: e?.message || "HTTP error", variant: "destructive" });
    } finally {
      setAdoptSaving(false);
    }
  };

  const handleCopyHubUrl = () => {
    const url = `http://${hostIp}`;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).catch(() => {});
    toast({ title: isZh ? "已复制网关地址" : "Hub URL copied", description: url });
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

  const glassCardCls =
    "rounded-2xl border border-cyan-500/28 dark:border-cyan-400/24 bg-white/82 dark:bg-slate-900/74 backdrop-blur-lg shadow-sm";

  const stepPills: Array<{ id: Exclude<WizardPathId, null>; num: number; en: string; zh: string; done: boolean }> = [
    { id: "radio", num: 1, en: "Radio", zh: "射频", done: radioReady && !radioNeedsConfig },
    { id: "remote", num: 2, en: "Remote", zh: "遥控", done: remotes.length > 0 },
    { id: "light", num: 3, en: "Lights", zh: "灯光", done: lights.length > 0 },
    { id: "bridge", num: 4, en: "Link", zh: "联动", done: bridgeDone },
  ];

  return (
    <section ref={conciergeRef} data-day-zero-hub-concierge="1" className="w-full min-w-0 space-y-3 sm:space-y-4 overflow-x-clip scroll-mt-2">
      {/* 1. Readiness & Progress Header (shown on Overview; replaced by compact Focused Bar when a step is open) */}
      {activePath === null && (
      <div className={`${glassCardCls} p-3.5 sm:p-5`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
              {isZh ? "Mi-Boxer 网关新机引导设置" : "Mi-Boxer Hub Guided Setup"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              {isZh ? `已完成 ${doneCount} / 4 步 · 可立即添加首台设备或先测试双射频信号` : `${doneCount} of 4 Complete · Ready for First Device`}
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

        <div className="mt-3 h-2 w-full rounded-full bg-slate-200/85 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-600 to-sky-500 transition-all duration-300"
            style={{ width: `${Math.max(10, (doneCount / 4) * 100)}%` }}
          />
        </div>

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
                : (isZh ? `1. ${dualRadio ? "双射频在线" : "射频已就绪"} · ${hostIp}` : `1. ${dualRadio ? "Dual-Radio Online" : "Radio Online"} · ${hostIp}`)}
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
                : !remotesLoaded
                ? (isZh ? "2. 实体遥控 (同步中...)" : "2. Remote (Syncing...)")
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
      )}

      {/* 2. Bento Grid: 4 Paths OR In-Place Focused Step Wizard at Top (Left) | Live Readiness Card (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-start">
        <div className="md:col-span-7 xl:col-span-8 space-y-3 min-w-0">
          {activePath !== null && (
            <div data-day-zero-focused-bar="1" className={`${glassCardCls} px-3 py-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`}>
              <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  data-day-zero-back="1"
                  onClick={() => openPath(null)}
                  className="min-h-[36px] px-2.5 rounded-xl border border-cyan-500/30 bg-white/85 dark:bg-slate-800 text-xs font-extrabold text-cyan-900 dark:text-cyan-100 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ArrowLeft size={13} />
                  <span>{isZh ? "返回 4 步" : "All 4 Steps"}</span>
                </button>
                {showDismiss && onDismiss && (
                  <button
                    type="button"
                    onClick={() => { openPath(null); onDismiss(); }}
                    className="sm:hidden min-h-[34px] min-w-[34px] px-2 rounded-full border border-slate-300/70 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1 cursor-pointer"
                    aria-label={isZh ? "收起向导" : "Dismiss setup guide"}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {stepPills.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    data-day-zero-step-pill={sp.id}
                    onClick={() => openPath(sp.id)}
                    className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition ${
                      activePath === sp.id
                        ? "bg-cyan-700 text-white border-cyan-700"
                        : sp.done
                        ? "bg-emerald-500/12 border-emerald-500/40 text-emerald-900 dark:text-emerald-200"
                        : "bg-white/80 dark:bg-slate-800 border-cyan-500/25 text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <span>{sp.num}</span>
                    <span className="hidden min-[360px]:inline">{isZh ? sp.zh : sp.en}</span>
                  </button>
                ))}
              </div>
              {showDismiss && onDismiss && (
                <button
                  type="button"
                  onClick={() => { openPath(null); onDismiss(); }}
                  className="hidden sm:inline-flex min-h-[34px] px-2 rounded-full border border-slate-300/70 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 items-center gap-1 cursor-pointer shrink-0"
                  aria-label={isZh ? "收起向导" : "Dismiss setup guide"}
                >
                  <X size={12} />
                  <span>{isZh ? "收起" : "Hide"}</span>
                </button>
              )}
            </div>
          )}

          {activePath === null && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-day-zero-path="radio"
              onClick={() => openPath("radio")}
              className={`${glassCardCls} p-4 text-left min-h-[112px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${activePath === "radio" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""}`}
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
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">{isZh ? "验证双射频与网关名称" : "Verify Radio & Hub Identity"}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{isZh ? "检查无线信号、命名主机并测试按键响应。" : "Check radio signal, rename hub, and run a live button check."}</div>
              </div>
            </button>

            <button
              type="button"
              data-day-zero-path="remote"
              onClick={() => openPath("remote")}
              className={`${glassCardCls} p-4 text-left min-h-[112px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${activePath === "remote" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-600/14 dark:bg-cyan-400/18 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Sliders size={18} className="text-cyan-700 dark:text-cyan-300" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-cyan-500/15 text-cyan-900 dark:text-cyan-100 border border-cyan-500/35 whitespace-nowrap">
                  {isZh ? "智能识别" : "Smart Sniff"}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">{isZh ? "抓包添加首支实体遥控器" : "Sniff & Add Physical Remote"}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{isZh ? "按下遥控器任意按键，自动识别型号并绑定。" : "Press any button on your remote to identify its model and link it."}</div>
              </div>
            </button>

            <button
              type="button"
              data-day-zero-path="light"
              onClick={() => openPath("light")}
              className={`${glassCardCls} p-4 text-left min-h-[112px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${activePath === "light" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-600/14 dark:bg-cyan-400/18 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Lightbulb size={18} className="text-cyan-700 dark:text-cyan-300" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-500/35 whitespace-nowrap">
                  {isZh ? "双模式" : "2 Modes"}
                </span>
              </div>
              <div className="mt-2.5">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">{isZh ? "配对或接管 2.4GHz 灯具" : "Pair or Adopt 2.4G Light"}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{isZh ? "对码新灯具并闪烁确认，或直接接管已有遥控分区。" : "3-second bulb link with blink check, or adopt an existing remote."}</div>
              </div>
            </button>

            <button
              type="button"
              data-day-zero-path="bridge"
              onClick={() => openPath("bridge")}
              className={`${glassCardCls} p-4 text-left min-h-[112px] flex flex-col justify-between transition cursor-pointer hover:border-cyan-500/60 ${activePath === "bridge" ? "ring-2 ring-cyan-500/70 bg-cyan-50/90 dark:bg-slate-800/90" : ""}`}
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
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">{isZh ? "接入 Home Assistant / Homebridge" : "Connect HA or Homebridge"}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">{isZh ? "支持局域网 HTTP 或 MQTT 自动发现，亦可独立运行。" : "Link via LAN HTTP or MQTT discovery, or run standalone."}</div>
              </div>
            </button>
          </div>
          )}

          {/* Path 1: Radio & Hub Identity */}
          {activePath === "radio" && (
            <div data-day-zero-wizard="radio" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">{isZh ? "射频自检与网关命名" : "Verify Radio & Hub Identity"}</h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />{isZh ? "收起" : "Close"}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.05] p-3">
                  <div className="font-bold text-slate-900 dark:text-slate-100">{isZh ? "发射无线电" : "Send Radio"}</div>
                  <div className="mt-1 text-slate-700 dark:text-slate-200 font-semibold">
                    {p1 ? (p1.initialized ? (isZh ? "● 就绪" : "● Ready") : (isZh ? "需检查" : "Check")) : (isZh ? "已启用" : "Active")}
                  </div>
                </div>
                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.05] p-3">
                  <div className="font-bold text-slate-900 dark:text-slate-100">{isZh ? "接收无线电" : "Listen Radio"}</div>
                  <div className="mt-1 text-slate-700 dark:text-slate-200 font-semibold">
                    {p2 ? (p2.initialized ? (isZh ? "● 就绪" : "● Ready") : (isZh ? "需检查" : "Check")) : (isZh ? "单射频模式" : "Single-radio")}
                  </div>
                </div>
              </div>
              <details className="text-[11px] text-slate-500 dark:text-slate-400">
                <summary className="cursor-pointer font-bold">{isZh ? "技术详情" : "Technical Details"}</summary>
                <div className="mt-1 font-mono space-y-0.5">
                  <div>Radio 1 (VSPI · TX): {p1 ? `${p1.initialized ? "OK" : "ERR"} · ${p1.csn_pin}/${p1.sck_pin}/${p1.data_pin} · TX ${p1.tx_count ?? 0}` : "—"}</div>
                  <div>Radio 2 (HSPI · RX): {p2 ? `${p2.initialized ? "OK" : "ERR"} · ${p2.csn_pin}/${p2.sck_pin}/${p2.data_pin} · RX ${p2.rx_ok ?? 0}` : "—"}</div>
                </div>
              </details>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={hostDraft} onChange={(e) => setHostDraft(e.target.value)} placeholder="milight-hub" className="min-h-[44px] font-mono bg-white/90 dark:bg-slate-950/70" aria-label={isZh ? "网关主机名" : "Hub hostname"} />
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

          {/* Path 2: 3-Screen Progressive Hub Remote Onboarding */}
          {activePath === "remote" && (
            <div data-day-zero-wizard="remote" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "添加实体遥控器" : "Add Physical Remote"}
                </h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />{isZh ? "收起" : "Close"}
                </button>
              </div>

              {/* Visible 3-Stage Sub-Stepper */}
              <div data-remote-sub-stepper="1" className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-200/60 dark:bg-slate-950/55 p-1">
                {([
                  { n: 1 as const, en: "1. Match", zh: "1. 匹配外观" },
                  { n: 2 as const, en: "2. Verify", zh: "2. 实测确认" },
                  { n: 3 as const, en: "3. Assign", zh: "3. 分配用途" },
                ]).map((st) => {
                  const isAct = remoteStage === st.n;
                  const isDone = remoteStage > st.n;
                  const canJump = st.n === 1 || (st.n === 2 && Boolean(remModel)) || (st.n === 3 && Boolean(savedRemInfo));
                  return (
                    <button
                      key={st.n}
                      type="button"
                      data-remote-stage-pill={st.n}
                      disabled={!canJump}
                      onClick={() => { if (canJump) { setRemoteStage(st.n); scrollConciergeTop(); } }}
                      className={`min-h-[34px] px-2 rounded-lg text-[11px] font-extrabold transition truncate ${
                        isAct
                          ? "bg-cyan-700 text-white shadow-xs"
                          : isDone
                          ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 cursor-pointer"
                          : canJump
                          ? "text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/60 cursor-pointer"
                          : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                      }`}
                    >
                      {isZh ? st.zh : st.en}
                    </button>
                  );
                })}
              </div>

              {/* Stage 1: Match Model (No Confirm Card stacked below!) */}
              {remoteStage === 1 && (
                <div data-remote-stage="1" className="space-y-3">
                  <div className={`rounded-xl border p-3 text-xs font-bold flex items-center justify-between gap-2 ${
                    remHex
                      ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-950 dark:text-emerald-100"
                      : "border-cyan-500/35 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100"
                  }`}>
                    <span className="break-words leading-snug min-w-0">
                      {remHex
                        ? (isZh
                            ? `已感应到遥控信号${lastRfSummary ? ` · ${lastRfSummary}` : ""} — 请点击与手中外观一致的型号`
                            : `Signal detected${lastRfSummary ? ` · ${lastRfSummary}` : ""} — tap the picture that matches your remote`)
                        : (isZh ? "请按下实体 MiBoxer 遥控器任意按键，或直接选择型号..." : "Press any button on your MiBoxer remote, or pick your model...")}
                    </span>
                    <span className="font-mono text-[10.5px] shrink-0">{wsConnected ? (isZh ? "实时" : "Live") : (isZh ? "连接中" : "WAIT")}</span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        {browseAllModels || modelSearch.trim() || shapeFilter !== "all"
                          ? (isZh ? `兼容遥控型号 (${displayedModels.length})` : `Compatible Remotes (${displayedModels.length})`)
                          : (isZh ? "推荐匹配外观" : "Matched Remote Shells")}
                      </span>
                      <button
                        type="button"
                        data-browse-other-models="1"
                        data-manual-remote-toggle="1"
                        onClick={() => { setBrowseAllModels((v) => !v); setShapeFilter("all"); setModelSearch(""); }}
                        className="min-h-[34px] px-2.5 rounded-lg border border-cyan-500/35 bg-white/85 dark:bg-slate-800 text-[11px] font-bold text-cyan-900 dark:text-cyan-100 hover:bg-cyan-500/10 cursor-pointer whitespace-nowrap"
                      >
                        {browseAllModels ? (isZh ? "仅看匹配" : "Show Matches Only") : (isZh ? `浏览全部 (${allGroupedModels.length})` : `Show All Models (${allGroupedModels.length})`)}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {([
                        ["all", "All", "全部"],
                        ["rotary", "Rotary", "旋钮"],
                        ["panel", "Wall Panels", "墙面面板"],
                        ["inwall", "In-Wall / Push", "暗装开关"],
                        ["handheld", "Handhelds", "手持"],
                      ] as const).map(([sk, en, zh]) => (
                        <button
                          key={sk}
                          type="button"
                          data-remote-shape-tab={sk}
                          onClick={() => setShapeFilter(sk)}
                          className={`min-h-[32px] px-2.5 rounded-full text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                            shapeFilter === sk
                              ? "bg-cyan-700 text-white border-cyan-700"
                              : "bg-white/80 dark:bg-slate-800 border-cyan-500/25 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {isZh ? zh : en}
                        </button>
                      ))}
                      <Input
                        data-remote-model-search="1"
                        value={modelSearch}
                        onChange={(e) => setModelSearch(e.target.value)}
                        placeholder={isZh ? "搜索型号 (B8, K0S...)" : "Search models (B8, K0S...)"}
                        className="h-8 text-xs flex-1 min-w-[150px] bg-white/90 dark:bg-slate-950/70"
                      />
                      <button
                        type="button"
                        data-spi-info-toggle="1"
                        onClick={() => setSpiInfoOpen((v) => !v)}
                        className={`min-h-[32px] px-2.5 rounded-full text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                          spiInfoOpen
                            ? "bg-amber-600 text-white border-amber-600"
                            : "bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-400/60"
                        }`}
                      >
                        {isZh ? "SPI (B6/C6/C9/C10)?" : "SPI (B6/C6/C9/C10)?"}
                      </button>
                    </div>

                    {(spiInfoOpen || /\b(spi|pixel|b6|c6|c9|c10|ws281\d?|addressable)\b|幻彩|像素/i.test(modelSearch)) && (
                      <div
                        data-spi-edu-card="1"
                        className="rounded-xl border border-amber-500/45 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs space-y-2"
                      >
                        <div className="font-extrabold text-amber-950 dark:text-amber-100">
                          {isZh
                            ? "标准 2.4 GHz PWM 射频主机不支持 SPI 幻彩像素遥控器（B6、C6、C9、C10）。"
                            : "SPI pixel remotes are not supported on standard 2.4 GHz PWM Hub zones (B6, C6, C9, C10)."}
                        </div>
                        <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                          {isZh
                            ? "SPI 幻彩灯带使用逐点地址数据线 IC（如 WS2812），与标准 2.4 GHz PWM 恒压调光分区协议不同。您可以改用兼容的 PWM 灯带控制器，或通过 B8/K0S 联动 Home Assistant WLED。"
                            : "Addressable SPI pixel strips use serial pixel IC protocols rather than 2.4 GHz PWM dimming zones. Use a compatible PWM LED strip controller, or pair a B8/K0S remote to control WLED via Home Assistant."}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPath("light")}
                            className="min-h-[38px] px-3 rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            {isZh ? "配对 PWM 灯带 (FUT035S–039S / WL5)" : "Pair PWM Strip (FUT035S–039S / WL5)"}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setSpiInfoOpen(false); setModelSearch("B8"); }}
                            className="min-h-[38px] px-3 rounded-lg border border-amber-500/50 bg-white dark:bg-slate-900 text-[11px] font-bold cursor-pointer"
                          >
                            {isZh ? "查看 B8 / K0S 替代方案" : "View B8 / K0S Alternative"}
                          </button>
                        </div>
                      </div>
                    )}

                    <div data-auto-narrow-models="1" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto pr-0.5">
                      {displayedModels.map((g) => {
                        const selected = selectedBaseKey === g.baseKey;
                        const renderFinish = selected ? selectedFinish : g.defaultFinish;
                        const renderId = renderFinish === "black" ? g.blackId : g.whiteId;
                        const svg = safeRenderModelSvg(renderId, renderFinish);
                        return (
                          <button
                            key={g.baseKey}
                            type="button"
                            data-remote-shell-id={g.defaultId}
                            onClick={() => {
                              const nextId = g.defaultFinish === "black" ? g.blackId : g.whiteId;
                              setRemModel(nextId);
                              setRemModelTouched(true);
                              if (!sniffedProtocol && !remHex) setRemProto(g.proto);
                              if (!remNameTouched) {
                                setRemName(humanFriendlyModelName(g.baseKey, g.zones, isZh));
                              }
                              setStage2VerifiedText("");
                              setRemoteStage(2);
                              scrollConciergeTop();
                            }}
                            className={`p-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                              selected
                                ? "border-cyan-600 bg-cyan-500/14 ring-1 ring-cyan-500/60"
                                : "border-cyan-500/22 bg-white/75 dark:bg-slate-800/70 hover:border-cyan-500/50"
                            }`}
                          >
                            <div className="w-full h-[116px] rounded-xl bg-slate-200/75 dark:bg-slate-900/75 border border-slate-300/65 dark:border-slate-700/65 p-1.5 flex items-center justify-center overflow-hidden [&_svg]:w-full [&_svg]:h-full [&_svg]:max-w-full [&_svg]:max-h-[104px] [&_svg]:block">
                              {svg ? (
                                <div className="w-full h-full flex items-center justify-center" dangerouslySetInnerHTML={{ __html: svg }} />
                              ) : (
                                <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-300">{g.baseKey}</span>
                              )}
                            </div>
                            <div className="text-[11.5px] font-extrabold text-slate-900 dark:text-slate-50 leading-tight">{g.baseKey}</div>
                            <div className="text-[10px] text-slate-600 dark:text-slate-300 leading-tight truncate max-w-full">{humanRemoteSubtitle(g.baseKey, g.zones, isZh)}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Stage 2: Live-Test & Confirm */}
              {remoteStage === 2 && selectedGroup && (
                <div data-remote-stage="2" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-remote-back-to-match="1"
                      onClick={() => { setRemoteStage(1); scrollConciergeTop(); }}
                      className="min-h-[34px] px-2.5 rounded-lg border border-cyan-500/30 bg-white/85 dark:bg-slate-800 text-xs font-bold text-cyan-900 dark:text-cyan-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft size={13} />
                      {isZh ? "更换其他型号" : "Pick Different Model"}
                    </button>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                      {selectedGroup.baseKey} · {humanRemoteSubtitle(selectedGroup.baseKey, selectedGroup.zones, isZh)} · {selectedFinish === "black" ? (isZh ? "黑色" : "Black") : (isZh ? "白色" : "White")}
                    </span>
                  </div>

                  {/* Live Status Verification Pill */}
                  <div
                    data-remote-live-status={stage2VerifiedText ? "verified" : "waiting"}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold flex items-center gap-2 transition ${
                      stage2VerifiedText
                        ? "border-emerald-500/50 bg-emerald-500/14 text-emerald-950 dark:text-emerald-100"
                        : "border-cyan-500/35 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100"
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${stage2VerifiedText ? "bg-emerald-500" : "bg-cyan-500 animate-pulse"}`} />
                    <span className="leading-snug min-w-0">
                      {stage2VerifiedText
                        ? (isZh ? `实时响应已确认：${stage2VerifiedText}` : `Live Response Verified: ${stage2VerifiedText}`)
                        : (isZh
                            ? `请按压或旋转手中的 ${selectedGroup.baseKey} — 下方虚拟遥控器将实时同步亮起`
                            : `Press buttons or twist the dial on your physical ${selectedGroup.baseKey} — watch it light up live`)}
                    </span>
                  </div>

                  {/* Large Centered Interactive Virtual Twin */}
                  <div data-remote-confirm-card="1" className="rounded-2xl border border-cyan-500/30 bg-cyan-500/[0.05] p-3 flex flex-col items-center gap-2.5">
                    <div
                      ref={liveMirrorRef}
                      data-remote-live-mirror-stage="1"
                      className="w-full max-w-[260px] h-[228px] rounded-2xl bg-slate-200/80 dark:bg-slate-900/85 border border-slate-300/75 dark:border-slate-700 p-2.5 flex items-center justify-center overflow-hidden [&_svg]:max-h-[208px] [&_svg]:h-full [&_svg]:w-auto [&_svg]:max-w-full [&_svg]:block"
                      dangerouslySetInnerHTML={{ __html: safeRenderModelSvg(remModel, selectedFinish) }}
                    />
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        data-finish-toggle="black"
                        onClick={() => handleSetFinish("black")}
                        className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold border cursor-pointer ${
                          selectedFinish === "black"
                            ? "bg-slate-900 text-white border-slate-700"
                            : "bg-white/85 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300/80 dark:border-slate-600"
                        }`}
                      >
                        {isZh ? "黑色" : "Black"}
                      </button>
                      <button
                        type="button"
                        data-finish-toggle="white"
                        onClick={() => handleSetFinish("white")}
                        className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold border cursor-pointer ${
                          selectedFinish === "white"
                            ? "bg-white text-slate-900 border-cyan-600 ring-1 ring-cyan-500/50"
                            : "bg-white/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300/80 dark:border-slate-600"
                        }`}
                      >
                        {isZh ? "白色" : "White"}
                      </button>
                    </div>
                  </div>

                  {/* Tailored Bilingual Pairing Helper for In-Wall Push Modules & ESR2T */}
                  {/^PUSH[12](-3)?$/.test(selectedBaseKey) && (
                    <div data-push-pairing-helper="1" className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                      <div className="font-extrabold text-cyan-900 dark:text-cyan-200 mb-0.5">
                        {isZh ? "暗装按压模块配对指引 (SET 3×)" : "In-Wall Push Module Pairing (SET 3×)"}
                      </div>
                      <div>
                        {isZh
                          ? <>按下模块背面的 <b>SET</b> 键 <b>3 次</b>（或点按外接开关 <b>S1</b>）即可与网关配对（<b>SET 5 次</b> 解绑）。</>
                          : <>Press the module&apos;s rear <b>SET</b> button <b>3×</b> (or tap wired switch <b>S1</b>) to link with the Hub (<b>5× SET</b> to unpair).</>}
                      </div>
                    </div>
                  )}
                  {selectedBaseKey === "ESR2T" && (
                    <div data-esr2t-pairing-helper="1" className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.08] p-2.5 text-xs leading-relaxed text-slate-900 dark:text-slate-100">
                      <strong className="text-cyan-900 dark:text-cyan-200">{isZh ? "ESR2T 双路无线面板: " : "ESR2T 2-Gang Wireless Panel: "}</strong>
                      {isZh
                        ? <>网关监听状态下，连续按压按键 <b>6 次</b> 完成配对。</>
                        : <>Press a paddle <b>6×</b> while the Hub is listening to pair this 2-gang wireless transmitter.</>}
                    </div>
                  )}

                  {/* Friendly Name + Collapsed Advanced RF Info */}
                  <div className="space-y-2">
                    <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      {isZh ? "遥控器名称" : "Remote Name"}
                      <Input
                        value={remName}
                        onChange={(e) => { setRemName(e.target.value); setRemNameTouched(true); }}
                        placeholder={humanFriendlyModelName(selectedGroup.baseKey, selectedGroup.zones, isZh)}
                        className="mt-1 min-h-[44px] bg-white/90 dark:bg-slate-950/70"
                      />
                    </label>
                    <details data-remote-advanced-rf="1" className="rounded-xl border border-cyan-500/22 bg-white/60 dark:bg-slate-950/40 px-3 py-2 text-xs">
                      <summary className="cursor-pointer font-bold text-slate-700 dark:text-slate-200 select-none">
                        {isZh ? "高级射频信息" : "Advanced RF Info"}
                      </summary>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <Input value={remHex} onChange={(e) => setRemHex(e.target.value)} placeholder="Hex ID (e.g. 0xE4D1)" className="min-h-[40px] font-mono bg-white/90 dark:bg-slate-950/70" />
                        <Input
                          value={sniffedProtocol || remProto}
                          onChange={(e) => {
                            const v = e.target.value.toLowerCase();
                            setSniffedProtocol(v || null);
                            setRemProto(v);
                          }}
                          placeholder="Protocol (fut089)"
                          className="min-h-[40px] font-mono bg-white/90 dark:bg-slate-950/70"
                          aria-label={isZh ? "协议" : "Protocol"}
                        />
                      </div>
                    </details>
                  </div>

                  {/* Full-width Primary CTA */}
                  <Button
                    type="button"
                    data-remote-confirm-register="1"
                    onClick={() => handleSaveRemote(remPurpose, true)}
                    disabled={savingRem}
                    className="w-full min-h-[48px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-sm font-extrabold cursor-pointer"
                  >
                    <Check size={16} className="mr-1.5" />
                    {savingRem
                      ? (isZh ? "正在注册到网关..." : "Registering to Hub...")
                      : (isZh ? `确认并将 ${selectedGroup.baseKey} 注册到网关 →` : `Confirm & Register ${selectedGroup.baseKey} to Hub →`)}
                  </Button>
                </div>
              )}

              {/* Stage 3: Assign Controls */}
              {remoteStage === 3 && savedRemInfo && (
                <div data-remote-stage="3" className="space-y-3">
                  <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/12 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5">
                        <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-300 shrink-0" />
                        <span className="truncate">{isZh ? `${savedRemInfo.name} 已注册到网关` : `${savedRemInfo.name} Registered to Hub`}</span>
                      </div>
                      <div className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 mt-0.5">
                        {isZh ? "请选择这支遥控器接下来要控制的设备类型" : "Choose what this remote should control"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setRemoteStage(2); scrollConciergeTop(); }}
                      className="min-h-[32px] px-2.5 rounded-lg border border-emerald-500/35 bg-white/80 dark:bg-slate-900 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer shrink-0"
                    >
                      {isZh ? "← 返回" : "← Back"}
                    </button>
                  </div>

                  {/* Two clear choice cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-assign-choice="hub_lights"
                      onClick={async () => {
                        setAssignChoice("hub_lights");
                        setRemPurpose("hub_lights");
                        await handleSaveRemote("hub_lights", false);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        assignChoice === "hub_lights"
                          ? "border-cyan-600 bg-cyan-500/14 ring-1 ring-cyan-500/60"
                          : "border-cyan-500/25 bg-white/80 dark:bg-slate-800/75 hover:border-cyan-500/50"
                      }`}
                    >
                      <div className="text-xs font-extrabold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                        <Lightbulb size={15} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
                        <span>{isZh ? "Mi-Boxer 网关灯光与灯组" : "Mi-Boxer Hub Lights & Light Groups"}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                        {isZh ? "直接将分区 1..N 绑定到网关灯具，支持现场配对新灯泡与一键亮灯测试。" : "Map Zones 1..N directly to Hub bulbs/groups, pair new bulbs inline, and test live."}
                      </div>
                    </button>

                    <button
                      type="button"
                      data-assign-choice="hybrid"
                      onClick={async () => {
                        setAssignChoice("hybrid");
                        setRemPurpose("hybrid");
                        await handleSaveRemote("hybrid", false);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        assignChoice === "hybrid"
                          ? "border-cyan-600 bg-cyan-500/14 ring-1 ring-cyan-500/60"
                          : "border-cyan-500/25 bg-white/80 dark:bg-slate-800/75 hover:border-cyan-500/50"
                      }`}
                    >
                      <div className="text-xs font-extrabold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                        <Home size={15} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
                        <span>{isZh ? "智能家居或混合遥控" : "Smart Home or Hybrid Remote"}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                        {isZh ? "推送到 HA / Homebridge Studio 收件箱，同时控制窗帘、风扇、场景与灯光。" : "Send to the Studio Inbox to control blinds, fans, scenes, and Mi-Boxer lights together."}
                      </div>
                    </button>
                  </div>

                  {/* Option A Expanded: Inline Zone 1..N Mapper */}
                  {assignChoice === "hub_lights" && (
                    <div data-zone-mapper="1" className="rounded-xl border border-cyan-500/30 bg-white/75 dark:bg-slate-950/50 p-3 space-y-2.5">
                      {selectedGroup?.baseKey === "FUT100" && (
                        <button
                          type="button"
                          data-open-fut100-banks="1"
                          onClick={() => window.dispatchEvent(new CustomEvent("mlrs-open-fut100-banks", { detail: { hexId: savedRemInfo.hex } }))}
                          className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {isZh ? "打开 FUT100 多分区组 (01–99) 映射器" : "Open FUT100 Multi-Zone Bank (01–99) Mapper"}
                        </button>
                      )}
                      <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        {isZh ? `分区 1–${savedRemInfo.zones} 灯光映射` : `Zone 1–${savedRemInfo.zones} Light Mapping`}
                      </div>
                      {Array.from({ length: savedRemInfo.zones }, (_, i) => i + 1).map((z) => (
                        <div key={z} data-zone-map-row={z} className="rounded-lg border border-cyan-500/20 bg-white/80 dark:bg-slate-900/70 p-2 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-cyan-900 dark:text-cyan-200 w-16 shrink-0">
                              {isZh ? `分区 ${z}` : `Zone ${z}`}
                            </span>
                            <select
                              value={zoneLightMap[z] || ""}
                              onChange={(e) => handleAssignZoneBridge(z, e.target.value)}
                              aria-label={isZh ? `分区 ${z} 目标灯具` : `Zone ${z} target light`}
                              className="flex-1 min-w-[140px] min-h-[38px] rounded-lg border border-input bg-white dark:bg-slate-950 px-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                            >
                              <option value="">{isZh ? "未分配" : "Unassigned"}</option>
                              {lights.map((l) => {
                                const dev: any = (l as any).device || l;
                                const dId = dev.device_id;
                                const gId = dev.group_id;
                                const dType = dev.device_type;
                                return (
                                  <option key={`${dId}-${gId}-${dType}`} value={`${dId}:${dType}:${gId}`}>
                                    {dev.alias || (isZh ? `灯具分区 ${gId}` : `Light Zone ${gId}`)}
                                  </option>
                                );
                              })}
                            </select>
                            <button
                              type="button"
                              data-zone-test-btn={z}
                              onClick={() => handleTestZone(z)}
                              className="min-h-[38px] px-2.5 rounded-lg border border-amber-500/45 bg-amber-500/12 text-amber-950 dark:text-amber-100 text-xs font-bold cursor-pointer shrink-0"
                            >
                              {isZh ? "测试" : "Test"}
                            </button>
                            <button
                              type="button"
                              data-zone-inline-pair={z}
                              onClick={() => {
                                setZonePairOpen(zonePairOpen === z ? null : z);
                                setZonePairName(isZh ? `${savedRemInfo.name} 分区 ${z}` : `${savedRemInfo.name} Zone ${z}`);
                              }}
                              className="min-h-[38px] px-2.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100 text-xs font-bold cursor-pointer shrink-0"
                            >
                              {isZh ? `+ 配对分区 ${z} 新灯` : `+ Pair New Bulb for Zone ${z}`}
                            </button>
                          </div>

                          {zonePairOpen === z && (
                            <div className="pt-2 border-t border-cyan-500/15 grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <Input
                                value={zonePairName}
                                onChange={(e) => setZonePairName(e.target.value)}
                                placeholder={isZh ? "灯具名称" : "Bulb name"}
                                className="min-h-[38px] text-xs bg-white dark:bg-slate-950"
                              />
                              <select
                                value={zonePairProto}
                                onChange={(e) => setZonePairProto(e.target.value)}
                                className="min-h-[38px] rounded-lg border border-input bg-white dark:bg-slate-950 px-2 text-xs font-semibold"
                              >
                                {BULB_PROTOS.map((bp) => (
                                  <option key={bp.id} value={bp.id}>{isZh ? bp.labelZh : bp.labelEn}</option>
                                ))}
                              </select>
                              <Button
                                type="button"
                                disabled={zonePairBusy}
                                onClick={() => handleInlinePairForZone(z)}
                                className="min-h-[38px] rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold cursor-pointer"
                              >
                                {zonePairBusy ? (isZh ? "发送中..." : "Sending...") : (isZh ? "发送 3 秒对码信号" : "Send 3s Pair Pulse")}
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}

                      <Button
                        type="button"
                        data-finish-view-remotes="1"
                        onClick={() => {
                          onDismiss?.();
                          window.location.hash = `#/remotes?highlight=${encodeURIComponent(savedRemInfo.hex)}`;
                        }}
                        className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        {isZh ? "完成并查看我的已注册遥控器" : "Finish & View My Registered Remotes"}
                      </Button>
                    </div>
                  )}

                  {/* Option B Expanded: Smart Home Studio Handoff */}
                  {assignChoice === "hybrid" && (
                    <div data-studio-handoff-card="1" className="rounded-xl border border-cyan-500/35 bg-cyan-500/[0.08] p-3.5 space-y-2.5">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                        <Sparkles size={13} />
                        {isZh ? "已就绪：可在 Smart Home Studio 收件箱中直接导入" : "Ready in Smart Home Studio Inbox"}
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        {isZh
                          ? "您的 Home Assistant 与 Homebridge Smart Spaces Studio 将自动识别这支遥控器，您可以自由将部分分区映射为网关灯光，其他分区控制窗帘、风扇或场景。"
                          : "Home Assistant and Homebridge Smart Spaces Studio will automatically show this remote in the Hub Inbox so you can map some zones to Mi-Boxer lights and others to blinds, fans, TVs, or Smart Scenes."}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <code className="px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-950/70 border border-cyan-500/25 font-mono">http://{hostIp}</code>
                        <button type="button" onClick={handleCopyHubUrl} className="min-h-[34px] px-2.5 rounded-lg border border-cyan-500/35 bg-white/85 dark:bg-slate-900 font-bold inline-flex items-center gap-1 cursor-pointer">
                          <Copy size={12} />{isZh ? "复制网关地址" : "Copy URL"}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-open-studio-handoff="1"
                          onClick={() => openPath("bridge")}
                          className="flex-1 min-h-[44px] px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
                        >
                          {mqttReady
                            ? (isZh ? "打开智能家居联动设置 →" : "Open Smart Home Studio →")
                            : (isZh ? "连接 Home Assistant / Homebridge →" : "Connect HA / Homebridge →")}
                        </button>
                        <button
                          type="button"
                          data-finish-view-remotes="1"
                          onClick={() => {
                            onDismiss?.();
                            window.location.hash = `#/remotes?highlight=${encodeURIComponent(savedRemInfo.hex)}`;
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 text-xs font-extrabold text-slate-900 dark:text-slate-100 cursor-pointer"
                        >
                          {isZh ? "查看网关遥控列表 →" : "View in Hub Remotes List →"}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedStencilMeta.editable && (
                    <a href="#/remotes?view=stencils" data-day-zero-stencil-cta="1" className="min-h-[40px] px-3.5 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                      <Sparkles size={14} className="text-cyan-700 dark:text-cyan-300" />
                      {selectedStencilMeta.tier === "cut_label"
                        ? (isZh ? "打开裁切标签工坊" : "Cut-Label Studio")
                        : (isZh ? "打开贴膜设计工坊" : "Stencil Studio")}
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Path 3: Hub-Centric Guided Light Wizard (Mode A & Mode B) */}
          {activePath === "light" && (
            <div data-day-zero-wizard="light" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "配对或接管 2.4GHz 灯具" : "Pair or Adopt a 2.4G Light"}
                </h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />{isZh ? "收起" : "Close"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-light-wizard-mode="pair_new"
                  onClick={() => setLightMode("pair_new")}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition ${
                    lightMode === "pair_new" ? "border-cyan-600 bg-cyan-500/15 text-slate-950 dark:text-white" : "border-cyan-500/22 bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {isZh ? "配对新灯具" : "Pair New Bulb"}
                </button>
                <button
                  type="button"
                  data-light-wizard-mode="adopt_remote"
                  onClick={() => {
                    adoptStartSeqRef.current = capturedFrames.length ? capturedFrames[capturedFrames.length - 1].seq : 0;
                    setLightMode("adopt_remote");
                  }}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-extrabold cursor-pointer transition ${
                    lightMode === "adopt_remote" ? "border-cyan-600 bg-cyan-500/15 text-slate-950 dark:text-white" : "border-cyan-500/22 bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {isZh ? "接管已有遥控器" : "Adopt Existing Remote"}
                </button>
              </div>

              {lightMode === "pair_new" && (
                <div className="space-y-3">
                  <Input
                    value={lightName}
                    onChange={(e) => setLightName(e.target.value)}
                    placeholder={isZh ? "例如：客厅主筒灯" : "Friendly zone name (e.g. Living Room)"}
                    className="min-h-[44px] bg-white/90 dark:bg-slate-950/70"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {BULB_PROTOS.map((bp) => (
                      <button
                        key={bp.id}
                        type="button"
                        data-bulb-proto={bp.id}
                        onClick={() => {
                          setLightProto(bp.id);
                          setPairSent(false);
                        }}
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
                  {!BULB_PROTOS.some((bp) => bp.id === lightProto) && (
                    <div className="rounded-xl border border-cyan-600/50 bg-cyan-500/12 px-3 py-1.5 text-xs font-bold text-cyan-950 dark:text-cyan-100">
                      {isZh ? `当前已切换协议：${lightProto} (8 通道 RGB+CCT)` : `Active cycled protocol: ${lightProto} (8-Ch RGB+CCT)`}
                    </div>
                  )}

                  <details data-advanced-hex-zone="1" className="rounded-xl border border-cyan-500/22 bg-white/60 dark:bg-slate-950/40 px-3 py-2 text-xs">
                    <summary className="cursor-pointer font-bold text-slate-700 dark:text-slate-200 select-none">
                      {isZh ? `高级 Hex / 分区地址（自动分配：${fmtHex(lightDevId)} · Z${lightGrpId}）` : `Advanced Hex / Zone (auto: ${fmtHex(lightDevId)} · Z${lightGrpId})`}
                    </summary>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Input
                        value={lightDevId ? fmtHex(lightDevId) : ""}
                        onChange={(e) => {
                          const v = parseHexOrDec(e.target.value);
                          if (v > 0) setLightDevId(v);
                        }}
                        placeholder="0x1001"
                        className="min-h-[40px] font-mono bg-white/90 dark:bg-slate-950/70"
                      />
                      <Input
                        type="number"
                        min={1}
                        max={8}
                        value={lightGrpId}
                        onChange={(e) => setLightGrpId(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
                        className="min-h-[40px] font-mono bg-white/90 dark:bg-slate-950/70"
                      />
                    </div>
                  </details>

                  <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3 text-xs text-slate-900 dark:text-slate-100 font-semibold">
                    {isZh
                      ? "将灯具断电后重新通电，并在 3 秒内点击下方「立即对码」。灯具闪烁 3 次表示配对成功。"
                      : "Power the bulb OFF then ON now, and click Link Bulb Now within 3 seconds. The bulb blinks 3 times when linked."}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" onClick={handleLightPair} disabled={pairingBusy} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer">
                      <Link2 size={15} className="mr-1.5" />
                      {pairCountdown > 0
                        ? (isZh ? `正在对码 (${pairCountdown}s)...` : `Linking (${pairCountdown}s)...`)
                        : (isZh ? "立即对码 (3 秒窗口)" : "Link Bulb Now (3s Window)")}
                    </Button>
                    {pairSent && (
                      <>
                        <Button type="button" onClick={() => sendGatewayTest(lightDevId, lightProto, lightGrpId, { state: "ON", level: 100 })} className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
                          <Power size={14} className="mr-1.5" />{isZh ? "闪烁测试 开" : "Blink Test ON"}
                        </Button>
                        <Button type="button" variant="outline" onClick={() => sendGatewayTest(lightDevId, lightProto, lightGrpId, { state: "OFF" })} className="min-h-[44px] rounded-xl font-bold cursor-pointer">
                          {isZh ? "测试关" : "Test OFF"}
                        </Button>
                        <Button type="button" variant="outline" onClick={() => sendGatewayTest(lightDevId, lightProto, lightGrpId, { state: "ON", level: 70, color_temp: 357 })} className="min-h-[44px] rounded-xl font-bold cursor-pointer">
                          <Sun size={14} className="mr-1.5" />{isZh ? "暖白 2800K" : "Warm 2800K"}
                        </Button>
                      </>
                    )}
                  </div>

                  {pairSent && (
                    <div className="flex flex-wrap gap-2 pt-1 border-t border-cyan-500/20">
                      <Button
                        type="button"
                        data-day-zero-finish-lights="1"
                        onClick={() => {
                          onRefreshLights?.();
                          openPath(null);
                          onDismiss?.();
                        }}
                        className="min-h-[42px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
                      >
                        {isZh ? "✅ 完成 — 前往我的灯光" : "✅ Done — Go to My Lights"}
                      </Button>
                      <Button type="button" variant="outline" onClick={handleSaveAndAnotherLight} className="min-h-[42px] rounded-xl text-xs font-bold cursor-pointer">
                        {isZh ? "➕ 保存并继续配对下一组" : "➕ Save & Pair Another Light"}
                      </Button>
                      <button
                        type="button"
                        data-try-next-bulb-type="1"
                        onClick={handleTryNextBulbType}
                        className="min-h-[42px] px-3 rounded-xl border border-amber-500/45 bg-amber-500/12 text-amber-950 dark:text-amber-100 text-xs font-bold cursor-pointer"
                      >
                        {isZh ? "没闪烁？尝试下一灯具协议" : "Didn't Blink? Try Next Bulb Type"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {lightMode === "adopt_remote" && (
                <div className="space-y-3">
                  <div className={`rounded-xl border p-3 text-xs font-bold font-mono flex items-center justify-between gap-2 ${
                    adoptHex ? "border-emerald-500/45 bg-emerald-500/12 text-emerald-950 dark:text-emerald-100" : "border-cyan-500/35 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100"
                  }`}>
                    <span className="truncate">
                      {adoptHex
                        ? `Captured ${adoptHex} · ${adoptProto} · Zone ${adoptGrpId}`
                        : (isZh ? "按下您现有遥控器对应的分区按键..." : "Press the target zone button on your existing remote...")}
                    </span>
                    <span className="shrink-0">{wsConnected ? (isZh ? "实时" : "Live") : (isZh ? "连接中" : "WAIT")}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <Input value={adoptHex} onChange={(e) => setAdoptHex(e.target.value)} placeholder="Hex ID" className="min-h-[42px] font-mono bg-white/90 dark:bg-slate-950/70" />
                    <Input value={adoptProto} onChange={(e) => setAdoptProto(e.target.value.toLowerCase())} placeholder="fut089" className="min-h-[42px] font-mono bg-white/90 dark:bg-slate-950/70" />
                    <Input type="number" min={1} max={8} value={adoptGrpId} onChange={(e) => setAdoptGrpId(Math.max(1, Math.min(8, Number(e.target.value) || 1)))} className="min-h-[42px] font-mono bg-white/90 dark:bg-slate-950/70" />
                    <Input value={adoptName} onChange={(e) => setAdoptName(e.target.value)} placeholder={isZh ? "分区名称" : "Zone name"} className="min-h-[42px] bg-white/90 dark:bg-slate-950/70" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => sendGatewayTest(parseHexOrDec(adoptHex), adoptProto, adoptGrpId, { state: "ON" })} className="min-h-[42px] rounded-xl text-xs font-bold cursor-pointer">
                      {isZh ? "测试开" : "Test ON"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => sendGatewayTest(parseHexOrDec(adoptHex), adoptProto, adoptGrpId, { state: "OFF" })} className="min-h-[42px] rounded-xl text-xs font-bold cursor-pointer">
                      {isZh ? "测试关" : "Test OFF"}
                    </Button>
                    <Button type="button" onClick={handleAdoptSave} disabled={adoptSaving} className="min-h-[42px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer">
                      {adoptSaving ? (isZh ? "保存中..." : "Saving...") : (isZh ? "保存为网关灯光分区" : "Save as Hub Light Zone")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Path 4: Connect HA or Homebridge */}
          {activePath === "bridge" && (
            <div data-day-zero-wizard="bridge" className={`${glassCardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-50">{isZh ? "连接 Home Assistant 或 Homebridge（可选）" : "Connect to Home Assistant or Homebridge"}</h3>
                <button type="button" onClick={() => setActivePath(null)} className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                  <ArrowLeft size={13} />{isZh ? "收起" : "Close"}
                </button>
              </div>
              <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.06] p-3 space-y-2 text-xs">
                <div className="font-extrabold text-slate-900 dark:text-slate-100">{isZh ? "方式 A：Smart Spaces Studio 局域网 HTTP 直连（推荐）" : "Option A: Direct LAN HTTP in Smart Spaces Studio"}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-950/70 border border-cyan-500/25 font-mono text-slate-900 dark:text-slate-100">http://{hostIp}</code>
                  <Button type="button" variant="outline" onClick={handleCopyHubUrl} className="min-h-[40px] rounded-xl font-bold cursor-pointer">
                    <Copy size={13} className="mr-1.5" />{isZh ? "复制地址" : "Copy URL"}
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="#/settings?tab=mqtt" className="min-h-[44px] px-4 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                  {isZh ? "配置 MQTT 自动发现 →" : "Configure MQTT Discovery →"}
                </a>
                <Button type="button" onClick={handleStandalone} className="min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold cursor-pointer">
                  <Check size={14} className="mr-1.5" />{isZh ? "仅作独立本地网关使用" : "Use Standalone Hub Only"}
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
              wsConnected ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35" : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/70"
            }`}>
              {wsConnected ? (isZh ? "实时连接" : "LIVE") : (isZh ? "等待WS" : "WS")}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5 col-span-2">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "主机名" : "Hostname"}</dt>
                <button
                  type="button"
                  onClick={() => setEditingHostInline((v) => !v)}
                  className="font-sans text-[10.5px] font-bold text-cyan-800 dark:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil size={11} />{editingHostInline ? (isZh ? "取消" : "Cancel") : (isZh ? "重命名" : "Rename")}
                </button>
              </div>
              {editingHostInline ? (
                <div className="mt-1.5 flex gap-1.5">
                  <Input value={hostDraft} onChange={(e) => setHostDraft(e.target.value)} className="h-8 text-xs font-mono bg-white dark:bg-slate-950" aria-label={isZh ? "快速重命名网关" : "Quick rename hub"} />
                  <Button type="button" size="sm" onClick={handleSaveHost} disabled={savingHost} className="h-8 px-2.5 text-xs bg-cyan-700 hover:bg-cyan-800 text-white cursor-pointer shrink-0">
                    {isZh ? "保存" : "Save"}
                  </Button>
                </div>
              ) : (
                <dd className="font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">{currentHost}</dd>
              )}
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
              <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "局域网 IP" : "IP Address"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">{hostIp}</dd>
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
              <dd className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{typeof a.free_heap === "number" ? `${Math.round(a.free_heap / 1024)} KB` : "--"}</dd>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-2.5">
              <dt className="font-sans text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{isZh ? "实时 WS 帧" : "WS RX Count"}</dt>
              <dd className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{capturedFrames.length}</dd>
            </div>
          </dl>

          {latestParsed && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 truncate">
              {isZh ? "最近动作: " : "Last Signal: "}{latestFrame ? formatHumanRfFromFrame(latestFrame.msg, isZh) : latestParsed.summary}
            </div>
          )}

          <div className="rounded-xl border border-cyan-500/22 bg-white/65 dark:bg-slate-950/45 p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Radio 1 (TX)</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {p1?.initialized ? `OK (${p1.csn_pin}/${p1.sck_pin}/${p1.data_pin})` : (p1 ? "ERR" : "OK")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Radio 2 (RX)</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {p2?.initialized ? `OK (${p2.csn_pin}/${p2.sck_pin}/${p2.data_pin})` : (r2?.dual_rx_active ? "ACTIVE" : "--")}
              </span>
            </div>
            {p2 && (() => {
              const l1 = Number(p2.loopback_r1_to_r2_ok ?? 0);
              const l2 = Number(p2.loopback_r2_to_r1_ok ?? 0);
              const lt = Number(p2.loopback_tested_per_dir ?? 100);
              const lm = Math.min(l1, l2);
              const ok = p2.loopback_status === "pass" || loopbackOk || (l1 >= Math.floor(lt * 0.9) && l2 >= Math.floor(lt * 0.9));
              return (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isZh ? "R1↔R2 回环" : "Loopback"}</span>
                  <span
                    title={`R1→R2: ${l1}/${lt} · R2→R1: ${l2}/${lt}`}
                    className={`font-mono font-bold ${ok ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}
                  >
                    {ok ? `${lm}/${lt} PASS` : `${lm}/${lt} CHECK`}
                  </span>
                </div>
              );
            })()}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <span className="font-semibold text-slate-600 dark:text-slate-300">{isZh ? "已解码 / CRC" : "Decoded / CRC"}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">{r2?.rx_packets_decoded ?? 0} / {crcPassDisplay}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">{isZh ? "监听信道" : "Listen CH"}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {Array.isArray(s.rf24_channels) && s.rf24_channels.length ? s.rf24_channels.join(", ") : (s.rf24_listen_channel || p1?.last_channel || "10")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a href="#/settings?tab=rf" className="min-h-[44px] px-3 rounded-xl border border-cyan-500/35 bg-white/85 dark:bg-slate-800 hover:bg-cyan-500/12 text-xs font-extrabold flex items-center justify-center gap-1.5 text-slate-900 dark:text-slate-100">
              <Radio size={13} className="text-cyan-700 dark:text-cyan-300" />{isZh ? "射频诊断" : "RF Diagnostics"}
            </a>
            <a href="#/settings?tab=about" className="min-h-[44px] px-3 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
              <ShieldCheck size={13} />{isZh ? "关于网关" : "About Hub"}
            </a>
          </div>
          {remotesLoaded && (
            <button type="button" onClick={() => { reloadAbout(); loadRemotes(); }} className="w-full min-h-[36px] text-[11px] font-bold text-cyan-800 dark:text-cyan-200 hover:underline cursor-pointer">
              {isZh ? "刷新实时遥测" : "Refresh live telemetry"}
            </button>
          )}
        </aside>
      </div>
    </section>
  );
};
