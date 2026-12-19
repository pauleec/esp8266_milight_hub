import React, { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import Wheel from "@uiw/react-color-wheel";
import { hsvaToRgba, rgbaToHsva } from "@uiw/color-convert";
import {
  Sun,
  Sparkles,
  Plus,
  Minus,
  Layers,
  LayoutGrid,
  List,
  Trash2,
  Pencil,
  Power,
  CheckCircle2,
  Link2,
  Unlink2,
  LampCeiling,
  Sliders,
  Settings2,
  Check,
  X,
} from "lucide-react";
import { schemas } from "@/api/api-zod";
import { api } from "@/lib/api";
import { useLightState } from "@/lib/light-state";
import { useWebSocketContext } from "@/lib/websocket";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ConfirmationDialog from "@/components/confirmation-dialog";
import {
  GuidedZoneWizardModal,
  GuidedZoneSavePayload,
  ConsensusGroupMasterTile,
  CustomGroupBuilderModal,
  GroupConsensusSnapshot,
  evaluateGroupConsensus,
} from "./guided-zone-modal";
import {
  HardwareModeStyleTag,
  InspectorHardwareEffectsPanel,
  TileCompactModeControls,
  computeModeCycleDurationSec,
  extractActiveHardwareMode,
  getHardwareModeSpec,
} from "./hardware-modes";
import { LightList } from "./light-list";
import { RemoteTypeCapabilities } from "./remote-data";
import { FixtureCatalogGrid } from "./fixture-catalog-grid";
import { ENRICHED_24GHZ_CATALOG, EnrichedCatalogFixture } from "./offline-catalog-thumbs";
import { StudioLang } from "./catalog-i18n";
import {
  AREA_ICON_CATALOG,
  AREA_ACCENT_THEMES,
  CRYSTAL_DOCK_BAR_CLS,
  CRYSTAL_ALL_ACTIVE_CLS,
  CRYSTAL_ALL_IDLE_CLS,
  AreaAccentKey,
  HouseAreaDef,
  HouseOrgConfig,
  CustomZoneGroupDef,
  inferAreaStyleFromName,
  normalizeHouseOrg,
  formatZoneCountLabel,
  stackHasMultiModeController,
  getReceiverLedMeta,
  ReceiverLedMode,
  ZoneFixtureBrowserModal,
  DashboardLinkWizardModal,
  localizeAreaName,
} from "@/lib/house-org-sync";

type GatewayItem = z.infer<typeof schemas.GatewayListItem>;
type GroupStateUpdate = z.infer<typeof schemas.NormalizedGroupState>;
type TrackMode = "bri" | "cct" | "hue" | "sat";

export interface ZoneFixtureEntry {
  sku: string;
  qty: number;
}

export interface CustomZonePreset {
  id: string;
  name: string;
  mode: "cct" | "rgb";
  level: number;
  kelvin?: number;
  h?: number;
  s?: number;
}

const ZONE_STACK_STORAGE_KEY = "miboxer_zone_fixture_stack_v3";
const LEGACY_SKU_MAP_KEY = "miboxer_zone_fixture_sku_v2";
const CUSTOM_PRESETS_KEY = "miboxer_zone_custom_presets_v1";

function loadZoneStacks(): Record<string, ZoneFixtureEntry[]> {
  try {
    const raw = localStorage.getItem(ZONE_STACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
    const legacy = JSON.parse(localStorage.getItem(LEGACY_SKU_MAP_KEY) || "{}");
    const migrated: Record<string, ZoneFixtureEntry[]> = {};
    for (const [k, sku] of Object.entries(legacy)) {
      if (typeof sku === "string" && sku) migrated[k] = [{ sku: sku.toUpperCase(), qty: 1 }];
    }
    return migrated;
  } catch {
    return {};
  }
}

function saveZoneStacks(next: Record<string, ZoneFixtureEntry[]>) {
  try {
    localStorage.setItem(ZONE_STACK_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("miboxer-stacks-updated", { detail: next }));
    fetch("/api/remotes/studio_meta")
      .then((r) => (r.ok ? r.json() : {}))
      .then((meta: any) => {
        const curOrg = (meta && typeof meta === "object" && meta._house_org) ? meta._house_org : {};
        return fetch("/api/remotes/studio_meta", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ _house_org: { ...curOrg, zone_stacks: next } }),
        });
      })
      .catch(() => {});
  } catch {}
}

function loadCustomPresets(): Record<string, CustomZonePreset[]> {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_PRESETS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function saveCustomPresets(next: Record<string, CustomZonePreset[]>) {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(next));
  } catch {}
}

// Instant bilingual hook synced to MainNav's LanguageSwitcher (mlrs_ui_lang_v1 & html[lang])
function useHubLocale(): StudioLang {
  const readLang = (): StudioLang => {
    try {
      const htmlLang = document.documentElement.getAttribute("lang") || "";
      const stored =
        localStorage.getItem("mlrs_ui_lang_v1") ||
        localStorage.getItem("milight_studio_lang") ||
        "";
      if (/^zh/i.test(stored) || /^zh/i.test(htmlLang)) return "zh-CN";
    } catch {}
    return "en";
  };

  const [lang, setLang] = useState<StudioLang>(readLang);

  useEffect(() => {
    const sync = () => setLang((prev) => {
      const next = readLang();
      return prev === next ? prev : next;
    });
    window.addEventListener("storage", sync);
    window.addEventListener("click", () => window.setTimeout(sync, 20));
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "class"] });
    const iv = window.setInterval(sync, 350);
    return () => {
      window.removeEventListener("storage", sync);
      obs.disconnect();
      window.clearInterval(iv);
    };
  }, []);

  return lang;
}

function makeZoneKey(dev: GatewayItem["device"]): string {
  const normDi = typeof dev.device_id === "string" && /^0x/i.test(dev.device_id) ? parseInt(dev.device_id, 16) : Number(dev.device_id);
  return `${String(dev.device_type).toLowerCase()}:${normDi}:${Number(dev.group_id)}`;
}

function formatHexId(id: number): string {
  return "0x" + Number(id || 0).toString(16).toUpperCase().padStart(4, "0");
}

function parseNumericSpec(str?: string): number {
  if (!str) return 0;
  const m = str.replace(/\s+/g, "").match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

// === MLRS_POLAR_HUESAT_COIN_START ===
export function PolarHueSatCoin({
  hue,
  sat,
  isRgb,
  disabled,
  onChange,
}: {
  hue: number;
  sat: number;
  isRgb: boolean;
  disabled?: boolean;
  onChange: (nextH: number, nextS: number) => void;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const draggingRef = React.useRef(false);
  const effS = isRgb ? Math.max(0, Math.min(100, sat)) : 0;
  const rad = (((hue || 0) - 90) * Math.PI) / 180;
  const rNorm = (effS / 100) * 0.43;
  const dotLeft = `${(50 + Math.cos(rad) * rNorm * 100).toFixed(1)}%`;
  const dotTop = `${(50 + Math.sin(rad) * rNorm * 100).toFixed(1)}%`;

  const pick = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el || disabled) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxR = Math.max(1, rect.width / 2 - 2);
    const nextS = Math.max(0, Math.min(100, Math.round((Math.hypot(dx, dy) / maxR) * 100)));
    let nextH = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90);
    nextH = ((nextH % 360) + 360) % 360;
    onChange(nextH, nextS);
  };

  return (
    <div
      ref={ref}
      data-no-card-select="1"
      title="2D Hue (angle) + Saturation (center = pure white 0%, rim = vivid 100% RGB)"
      onPointerDown={(e) => {
        if (disabled) return;
        e.stopPropagation();
        e.preventDefault();
        draggingRef.current = true;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        pick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        pick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        pick(e.clientX, e.clientY);
      }}
      onPointerCancel={() => { draggingRef.current = false; }}
      style={{
        width: 38,
        height: 38,
        background:
          "radial-gradient(circle, #ffffff 0%, rgba(255,255,255,0.88) 17%, rgba(255,255,255,0.38) 46%, rgba(255,255,255,0) 72%), conic-gradient(from 0deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)",
      }}
      className={`relative rounded-full shrink-0 border border-slate-300 dark:border-slate-600 shadow-inner select-none touch-none ${
        disabled ? "opacity-35 cursor-not-allowed" : "cursor-crosshair"
      }`}
    >
      <span
        style={{
          left: dotLeft,
          top: dotTop,
          backgroundColor: effS < 12 ? "#ffffff" : `hsl(${hue || 0}, ${Math.max(40, effS)}%, 52%)`,
        }}
        className="absolute w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ring-1 ring-slate-900/60 pointer-events-none"
      />
    </div>
  );
}
// === MLRS_POLAR_HUESAT_COIN_END ===

function kelvinToRgbAndLabel(kelvinPct?: number): {
  k: number;
  r: number;
  g: number;
  b: number;
  shortEn: string;
  shortZh: string;
} {
  const p = typeof kelvinPct === "number" ? Math.max(0, Math.min(100, kelvinPct)) : 50;
  const k = Math.round((6500 - (p / 100) * 3800) / 50) * 50;
  let r: number, g: number, b: number;
  if (p <= 50) {
    const t = p / 50;
    r = Math.round(186 + (255 - 186) * t);
    g = Math.round(230 + (246 - 230) * t);
    b = Math.round(253 + (224 - 253) * t);
  } else {
    const t = (p - 50) / 50;
    r = Math.round(255 + (251 - 255) * t);
    g = Math.round(246 + (169 - 246) * t);
    b = Math.round(224 + (44 - 224) * t);
  }
  const shortEn = k <= 3100 ? "Warm" : k <= 4600 ? "Neutral" : "Day";
  const shortZh = k <= 3100 ? "暖白" : k <= 4600 ? "自然" : "日光";
  return { k, r, g, b, shortEn, shortZh };
}

interface TactilePillTrackProps {
  onCommitFinal?: (finalVal: number) => void;
  value: number;
  max: number;
  fillBackground?: string;
  trackBackground: string;
  thumbMode?: "fill" | "indicator";
  leftLabel: string;
  rightLabel: string;
  compact?: boolean;
  onChange: (nextVal: number) => void;
}

const TactilePillTrack: React.FC<TactilePillTrackProps> = ({
  value,
  max,
  fillBackground,
  trackBackground,
  thumbMode = "fill",
  leftLabel,
  rightLabel,
  compact = false,
  onChange,
  onCommitFinal,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const axisRef = useRef<"none" | "horiz" | "vert">("none");

  const calcFromClientX = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onChange(Math.round(ratio * max));
  };

  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));

  return (
    <div
      ref={ref}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") {
          draggingRef.current = true;
          axisRef.current = "horiz";
          e.currentTarget.setPointerCapture(e.pointerId);
          calcFromClientX(e.clientX);
        } else {
          // Touch: defer capture until 10px hysteresis confirms |dx| > |dy| (scroll-safe pan-y!)
          startPtRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
          axisRef.current = "none";
          draggingRef.current = false;
        }
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) {
          calcFromClientX(e.clientX);
          return;
        }
        const st = startPtRef.current;
        if (!st || axisRef.current === "vert") return;
        const dx = e.clientX - st.x;
        const dy = e.clientY - st.y;
        if (Math.hypot(dx, dy) < 10) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          axisRef.current = "vert";
          startPtRef.current = null;
          return;
        }
        axisRef.current = "horiz";
        draggingRef.current = true;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        calcFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        if (draggingRef.current) {
          draggingRef.current = false;
          try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
          const el = ref.current;
          if (el) {
            const rect = el.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const exact = Math.round(ratio * max);
            if (onCommitFinal) onCommitFinal(exact);
            else onChange(exact);
          }
        } else if (startPtRef.current && axisRef.current === "none") {
          // Clean tap on track sets value without hijacking scroll
          const el = ref.current;
          if (el) {
            const rect = el.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const exact = Math.round(ratio * max);
            onChange(exact);
            if (onCommitFinal) onCommitFinal(exact);
          }
        }
        startPtRef.current = null;
        axisRef.current = "none";
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        startPtRef.current = null;
        axisRef.current = "none";
      }}
      tabIndex={0}
      role="slider"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      onKeyDown={(e) => {
        const step = Math.max(1, Math.round(max * 0.05));
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = Math.min(max, Math.round(value + step));
          onChange(next);
          onCommitFinal?.(next);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = Math.max(0, Math.round(value - step));
          onChange(next);
          onCommitFinal?.(next);
        }
      }}
      data-no-card-select="1"
      style={{ background: trackBackground, touchAction: "pan-y" }}
      className={`relative ${
        compact ? "h-9 sm:h-[26px]" : "h-11 sm:h-9"
      } w-full rounded-lg overflow-hidden select-none cursor-ew-resize border border-black/10 dark:border-white/10 shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500`}
    >
      {thumbMode === "fill" ? (
        <div
          style={{
            transform: `scaleX(${pct / 100})`,
            transformOrigin: "left center",
            background: fillBackground || "rgba(251, 191, 36, 0.85)",
          }}
          className="absolute inset-0 will-change-transform"
        />
      ) : (
        <div
          style={{ left: `calc(${pct}% - 6px)` }}
          className="absolute top-0.5 bottom-0.5 w-3 rounded bg-white shadow-md border-2 border-slate-900/80 pointer-events-none"
        />
      )}
      <div className="relative z-10 h-full px-2.5 flex items-center justify-between text-[10.5px] font-extrabold pointer-events-none">
        <span className="text-slate-900 dark:text-white drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)] dark:drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
          {leftLabel}
        </span>
        <span className="text-slate-900 dark:text-white drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)] dark:drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] tabular-nums">
          {rightLabel}
        </span>
      </div>
    </div>
  );
};

interface BuiltInPreset {
  id: string;
  nameEn: string;
  nameZh: string;
  swatch: string;
  needsColor?: boolean;
  needsCct?: boolean;
  patch: Record<string, any>;
  optimistic: Partial<GroupStateUpdate>;
  h?: number;
  s?: number;
}

// Concise, scannable bilingual preset labels so ALL chips fit on the tile with ZERO horizontal scrollbar!
const HUB_BUILT_IN_PRESETS: BuiltInPreset[] = [
  {
    id: "relax",
    nameEn: "2700K",
    nameZh: "暖光",
    swatch: "#f59e0b",
    needsCct: true,
    patch: { state: "ON", level: 65, kelvin: 95 },
    optimistic: { state: "ON", level: 65, kelvin: 95, color_mode: "color_temp" as any },
  },
  {
    id: "read",
    nameEn: "Read",
    nameZh: "阅读",
    swatch: "#fde047",
    needsCct: true,
    patch: { state: "ON", level: 85, kelvin: 55 },
    optimistic: { state: "ON", level: 85, kelvin: 55, color_mode: "color_temp" as any },
  },
  {
    id: "day",
    nameEn: "Day",
    nameZh: "日光",
    swatch: "#7dd3fc",
    needsCct: true,
    patch: { state: "ON", level: 100, kelvin: 5 },
    optimistic: { state: "ON", level: 100, kelvin: 5, color_mode: "color_temp" as any },
  },
  {
    id: "sunset",
    nameEn: "Sunset",
    nameZh: "落日",
    swatch: "#fb7185",
    needsColor: true,
    h: 14,
    s: 88,
    patch: { state: "ON", level: 75, color: { r: 255, g: 82, b: 30 } },
    optimistic: { state: "ON", level: 75, color: { r: 255, g: 82, b: 30 }, color_mode: "rgb" as any },
  },
  {
    id: "ocean",
    nameEn: "Ocean",
    nameZh: "深海",
    swatch: "#38bdf8",
    needsColor: true,
    h: 202,
    s: 88,
    patch: { state: "ON", level: 70, color: { r: 30, g: 175, b: 255 } },
    optimistic: { state: "ON", level: 70, color: { r: 30, g: 175, b: 255 }, color_mode: "rgb" as any },
  },
  {
    id: "night",
    nameEn: "Night",
    nameZh: "夜灯",
    swatch: "#6366f1",
    patch: { command: "night_mode" },
    optimistic: { state: "ON", level: 1 },
  },
];

export function SmartLightingStudio({ embeddedCockpit = false, sectionMode }: { embeddedCockpit?: boolean; sectionMode?: "zones" | "groups" } = {}) {
  const [studioAreaId, setStudioAreaId] = useState<string>("all");
  const [leftSectionTab, setLeftSectionTab] = useState<"zones" | "groups">("zones");
  const [adminMenuOpen, setAdminMenuOpen] = useState<boolean>(false);
  const [showTechIds, setShowTechIds] = useState<boolean>(() => {
    try { return localStorage.getItem("mlrs_show_tech_ids_v1") === "1"; } catch { return false; }
  });
  useEffect(() => {
    const syncTech = () => {
      try { setShowTechIds(localStorage.getItem("mlrs_show_tech_ids_v1") === "1"); } catch {}
    };
    window.addEventListener("mlrs-tech-ids-changed", syncTech);
    return () => window.removeEventListener("mlrs-tech-ids-changed", syncTech);
  }, []);
  const [rawHouseOrg, setRawHouseOrg] = useState<any>(null);
  const [dashAreaModalOpen, setDashAreaModalOpen] = useState<boolean>(false);
  const [dashEditingAreaId, setDashEditingAreaId] = useState<string | null>(null);
  const [dashNewAreaDraft, setDashNewAreaDraft] = useState<string>("");
  const [dashSetupMode, setDashSetupMode] = useState<boolean>(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState<boolean>(false);
  const [dashLinkTarget, setDashLinkTarget] = useState<GatewayItem | null>(null);
  const [dashLinkInitialMode, setDashLinkInitialMode] = useState<"pair" | "unpair">("pair");
  const [hbSyncModalOpen, setHbSyncModalOpen] = useState<boolean>(false);
  const triggerSmartHomeDiscoverySync = async (silent = false) => {
    try {
      const sRes = await fetch("/settings", { cache: "no-store" });
      if (sRes.ok) {
        const cur = await sRes.json();
        const cleanPrefix = String(cur.home_assistant_discovery_prefix || "homeassistant").replace(/\/+$/, "") || "homeassistant";
        await fetch("/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            home_assistant_discovery_prefix: cleanPrefix,
          }),
        });
      }
      if (!silent) {
        toast.toast({
          title: isZh ? "已重发 MQTT / HA 自动发现" : "Re-broadcasted HA & HB Discovery",
          description: isZh ? "Home Assistant 与 Mi-Light Studio Hub 已收到最新分区名称" : "Updated zone names published to broker",
        });
      }
    } catch {}
  };
  const openDashLinkWizard = (lightItem: GatewayItem, mode: "pair" | "unpair" = "pair") => {
    setDashLinkInitialMode(mode);
    setDashLinkTarget(lightItem);
  };

  const describeLiveLightSwatch = (auraObj: ReturnType<typeof computeLivingAura>) => {
    const toHex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).toUpperCase().padStart(2, "0");
    const hex = `#${toHex2(auraObj.rgb.r)}${toHex2(auraObj.rgb.g)}${toHex2(auraObj.rgb.b)}`;
    if (auraObj.isOn && (auraObj as any).modeSpec) {
      const ms = (auraObj as any).modeSpec;
      return {
        hex: ms.accentHex,
        fillCss: ms.accentHex,
        name: `${ms.code} · ${isZh ? ms.shortZh : ms.shortEn}`,
        sub: isZh ? `动态模式 · 速度 ${(auraObj as any).speedStep ?? 5}/9` : `Dynamic · Spd ${(auraObj as any).speedStep ?? 5}/9`,
      };
    }
    if (!auraObj.isOn) {
      return {
        hex: "#334155",
        fillCss: "#475569",
        name: isZh ? "已关闭" : "Off",
        sub: isZh ? "待机" : "Standby",
      };
    }
    if (!auraObj.isRgb) {
      const k = auraObj.cct?.k || 4000;
      const cctName =
        k <= 2900 ? (isZh ? "烛光暖白" : "Candle Warm") :
        k <= 3600 ? (isZh ? "温馨暖白" : "Warm White") :
        k <= 4800 ? (isZh ? "自然柔白" : "Neutral White") :
        k <= 5700 ? (isZh ? "清亮日光" : "Daylight") :
                    (isZh ? "冷白晴空" : "Cool Daylight");
      return {
        hex,
        fillCss: auraObj.solidCss,
        name: cctName,
        sub: `${k}K`,
      };
    }
    const h = ((auraObj.hsv.h % 360) + 360) % 360;
    const s = auraObj.hsv.s;
    if (s <= 14) {
      return {
        hex,
        fillCss: auraObj.solidCss,
        name: isZh ? "冰晶纯白" : "Soft Ice",
        sub: `S${s}%`,
      };
    }
    const pastel = s <= 56;
    const hueName =
      h < 16 || h >= 345 ? (isZh ? (pastel ? "珊瑚粉红" : "绯红赤焰") : (pastel ? "Coral Blush" : "Crimson Red")) :
      h < 42             ? (isZh ? (pastel ? "蜜桃暖橙" : "琥珀金橙") : (pastel ? "Peach Glow" : "Amber Gold")) :
      h < 68             ? (isZh ? (pastel ? "柠檬柔黄" : "暖阳金黄") : (pastel ? "Soft Lemon" : "Sunburst Yellow")) :
      h < 150            ? (isZh ? (pastel ? "薄荷浅绿" : "翡翠鲜绿") : (pastel ? "Mint Mist" : "Emerald Green")) :
      h < 195            ? (isZh ? (pastel ? "浅海青蓝" : "极光青碧") : (pastel ? "Aqua Mist" : "Cyan Lagoon")) :
      h < 252            ? (isZh ? (pastel ? "晴空粉蓝" : "皇家深蓝") : (pastel ? "Sky Periwinkle" : "Royal Blue")) :
      h < 292            ? (isZh ? (pastel ? "薰衣草紫" : "星云电紫") : (pastel ? "Lavender" : "Electric Violet")) :
                           (isZh ? (pastel ? "樱花粉紫" : "霓虹洋红") : (pastel ? "Rose Petal" : "Hot Magenta"));
    return {
      hex,
      fillCss: auraObj.solidCss,
      name: hueName,
      sub: `H${Math.round(h)}°·S${Math.round(s)}%`,
    };
  };
  const [dashFixtureTarget, setDashFixtureTarget] = useState<GatewayItem | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/remotes/studio_meta")
      .then((r) => (r.ok ? r.json() : null))
      .then((meta: any) => {
        if (!alive || !meta || typeof meta !== "object") return;
        if (meta._house_org) {
          setRawHouseOrg(meta._house_org);
          if (meta._house_org.zone_stacks && typeof meta._house_org.zone_stacks === "object") {
            setStacksByZone((prev) => {
              const merged = { ...meta._house_org.zone_stacks, ...prev };
              try { localStorage.setItem(ZONE_STACK_STORAGE_KEY, JSON.stringify(merged)); } catch {}
              return merged;
            });
          }
        }
      })
      .catch(() => {});
    const onExternalStacks = (ev: any) => {
      if (ev?.detail && typeof ev.detail === "object") setStacksByZone(ev.detail);
    };
    window.addEventListener("miboxer-stacks-updated", onExternalStacks as any);
    return () => {
      alive = false;
      window.removeEventListener("miboxer-stacks-updated", onExternalStacks as any);
    };
  }, []);
  const { lightStates, dispatch } = useLightState();
  const { lastMessage } = useWebSocketContext();
  const toast = useToast();
  const lang = useHubLocale();
  const isZh = lang === "zh-CN";

  const [viewMode, setViewMode] = useState<"tiles" | "classic">("tiles");
  const [stacksByZone, setStacksByZone] = useState<Record<string, ZoneFixtureEntry[]>>(loadZoneStacks);
  const [customPresetsByZone, setCustomPresetsByZone] = useState<Record<string, CustomZonePreset[]>>(loadCustomPresets);
  const [activePresetByZone, setActivePresetByZone] = React.useState<Record<string, string>>({});
  const [trackModeByZone, setTrackModeByZone] = useState<Record<string, TrackMode>>({});
  const [hsvByZone, setHsvByZone] = useState<Record<string, { h: number; s: number }>>({});
  const [modeSpeedByZone, setModeSpeedByZone] = useState<Record<string, number>>({});
  const [groupSpeedByKey, setGroupSpeedByKey] = useState<Record<string, number>>({});

  const [inspectedZoneKey, setInspectedZoneKey] = useState<string | null>(null);
  const [aliasDraft, setAliasDraft] = useState<string>("");

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogTargetZoneKey, setCatalogTargetZoneKey] = useState<string>("");
  const [catalogAddMode, setCatalogAddMode] = useState<"replace" | "append">("append");

  const [addZoneOpen, setAddZoneOpen] = useState(false);
  const [zoneToEdit, setZoneToEdit] = useState<GatewayItem | null>(null);
  const [groupTrackMode, setGroupTrackMode] = useState<Record<string, TrackMode>>({});
  const [groupActivationStamp, setGroupActivationStamp] = useState<Record<string, { active: boolean; sigByZone: Record<string, string> }>>({});
  const [inspectedGroupKey, setInspectedGroupKey] = useState<string | null>(null);
  const [customGroupModalOpen, setCustomGroupModalOpen] = useState<boolean>(false);
  const [editingCustomGroup, setEditingCustomGroup] = useState<CustomZoneGroupDef | null>(null);
  const groupInFlightRef = useRef<Record<string, boolean>>({});
  const optimisticLockUntilRef = useRef<Record<string, { until: number; targetState?: string }>>({});
  const groupPendingRef = useRef<Record<string, { devices: GatewayItem['device'][]; update: Record<string, any>; useNormalized: boolean }>>({});
  const [lightToDelete, setLightToDelete] = useState<GatewayItem | null>(null);

  // Single-in-flight coalescing + velocity dead-reckoning queues (prevents TCP socket exhaustion & eliminates bulb catch-up lag!)
  const inFlightZoneRef = useRef<Record<string, boolean>>({});
  const pendingPatchRef = useRef<Record<string, { patch: Record<string, any>; useNormalized: boolean; light: GatewayItem } | null>>({});
  const velocityTrackerRef = useRef<Record<string, { val: number; ts: number; vel: number }>>({});

  useEffect(() => {
    if (lastMessage && lastMessage.t === "packet" && lastMessage.d) {
      const normWsDi = typeof lastMessage.d.di === "string" && /^0x/i.test(lastMessage.d.di) ? parseInt(lastMessage.d.di, 16) : Number(lastMessage.d.di);
      const wsZk = `${String(lastMessage.d.rt).toLowerCase()}:${normWsDi}:${Number(lastMessage.d.gi)}`;
      const rawU: any = (lastMessage as any).u || {};
      const rawCmd = String(rawU.command || "").toLowerCase();
      if (rawCmd === "mode_speed_up") {
        setModeSpeedByZone((p) => ({ ...p, [wsZk]: Math.min(9, (p[wsZk] ?? 5) + 1) }));
      } else if (rawCmd === "mode_speed_down") {
        setModeSpeedByZone((p) => ({ ...p, [wsZk]: Math.max(1, (p[wsZk] ?? 5) - 1) }));
      }
      const lockEntry = optimisticLockUntilRef.current[wsZk];
      if (lockEntry && Date.now() < lockEntry.until) {
        const incomingSt = String((lastMessage.s as any)?.state ?? (lastMessage.s as any)?.status ?? "").toUpperCase();
        if (lockEntry.targetState && incomingSt && incomingSt !== lockEntry.targetState) {
          // Suppress stale mid-batch WebSocket echo that contradicts in-flight group ON/OFF target!
          return;
        }
      } else {
        setGroupActivationStamp({});
      }
      dispatch({
        type: "UPDATE_STATE",
        device: {
          device_id: lastMessage.d.di,
          group_id: lastMessage.d.gi,
          device_type: lastMessage.d.rt,
        },
        payload: lastMessage.s,
      });
    }
  }, [lastMessage, dispatch]);

  const catalogBySku = useMemo(() => {
    const map = new Map<string, EnrichedCatalogFixture>();
    for (const item of ENRICHED_24GHZ_CATALOG) map.set(item.sku.toUpperCase(), item);
    return map;
  }, []);

  const lights = lightStates.lights || [];
  const activeOnCount = lights.filter((l) => l.state.state === "ON").length;

  const zoneOptions = useMemo(
    () =>
      lights.map((l) => ({
        zoneKey: makeZoneKey(l.device),
        title: l.device.alias,
        label: `${l.device.alias} (${l.device.device_type.toUpperCase()} · ${isZh ? "通道" : "Ch"} ${l.device.group_id})`,
        remoteType: l.device.device_type,
        groupId: l.device.group_id,
      })),
    [lights, isZh]
  );

  const inspectedLight = useMemo(
    () => lights.find((l) => makeZoneKey(l.device) === inspectedZoneKey) || null,
    [lights, inspectedZoneKey]
  );

  // Wave 7A (T09): Smooth Fade Transition duration (Instant / 1s / 3s / 10s) wired to POST /transitions
  const [fadeDurationSec, setFadeDurationSec] = useState<number>(0);
  const triggerSmoothFade = async (targetLight: GatewayItem, endLevel: number, durSec: number) => {
    const startVal = Math.max(0, Math.min(100, Math.round(Number(targetLight.state.level ?? (targetLight.state.state === "ON" ? 80 : 0)))));
    const endVal = Math.max(0, Math.min(100, Math.round(endLevel)));
    if (durSec <= 0) {
      sendZoneCommand(targetLight, { state: endVal > 0 ? "ON" : "OFF", level: endVal }, { state: endVal > 0 ? "ON" : "OFF", level: endVal });
      return;
    }
    try {
      await fetch("/transitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field: "level",
          start_value: startVal,
          end_value: endVal,
          duration: durSec,
          period: 200,
          id: targetLight.device.device_id,
          group_id: targetLight.device.group_id,
          device_type: targetLight.device.device_type,
        }),
      });
      sendZoneCommand(targetLight, { state: endVal > 0 ? "ON" : "OFF", level: endVal }, { state: endVal > 0 ? "ON" : "OFF", level: endVal });
    } catch (_) {
      sendZoneCommand(targetLight, { state: endVal > 0 ? "ON" : "OFF", level: endVal }, { state: endVal > 0 ? "ON" : "OFF", level: endVal });
    }
  };

  useEffect(() => {
    if (inspectedLight) {
      setAliasDraft(inspectedLight.device.alias);
      setInspectedGroupKey(null);
    }
  }, [inspectedLight]);

  const getZoneHsv = (light: GatewayItem): { h: number; s: number } => {
    const zKey = makeZoneKey(light.device);
    if (hsvByZone[zKey]) return hsvByZone[zKey];
    if (light.state.color) {
      const conv = rgbaToHsva({ ...light.state.color, a: 1 });
      return { h: Math.round(conv.h), s: Math.round(conv.s) };
    }
    return { h: 28, s: 85 };
  };

  // Predictive velocity-lead helper: projects +55ms ahead while scrubbing so physical bulbs track finger motion in real time, then snaps to exact final value on release
  const applyVelocityLead = (zKey: string, field: string, rawVal: number, minV: number, maxV: number, isFinalRelease = false): number => {
    const now = performance.now();
    const prev = velocityTrackerRef.current[zKey + ":" + field];
    if (isFinalRelease || !prev || now - prev.ts > 220) {
      velocityTrackerRef.current[zKey + ":" + field] = { val: rawVal, ts: now, vel: 0 };
      return rawVal;
    }
    const dt = Math.max(8, now - prev.ts);
    const instVel = (rawVal - prev.val) / dt; // units per ms
    const smoothVel = prev.vel * 0.45 + instVel * 0.55;
    velocityTrackerRef.current[zKey + ":" + field] = { val: rawVal, ts: now, vel: smoothVel };
    // Project 55ms ahead during active mid-scrubbing (clamped to safe bounds & max 12% lead)
    const maxLead = (maxV - minV) * 0.12;
    const lead = Math.max(-maxLead, Math.min(maxLead, smoothVel * 55));
    return Math.round(Math.max(minV, Math.min(maxV, rawVal + lead)));
  };

  const flushZoneQueue = async (zKey: string) => {
    if (inFlightZoneRef.current[zKey]) return;
    const nextItem = pendingPatchRef.current[zKey];
    if (!nextItem) return;

    pendingPatchRef.current[zKey] = null;
    inFlightZoneRef.current[zKey] = true;

    const { light, patch, useNormalized } = nextItem;
    const url = `/gateways/${light.device.device_id}/${light.device.device_type}/${light.device.group_id}${
      useNormalized ? "?fmt=normalized" : ""
    }`;

    const ctl = new AbortController();
    const tId = window.setTimeout(() => ctl.abort(), 1500);
    try {
      await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
        signal: ctl.signal,
      });
    } catch {
      // Ignore transient network drops; latest state always wins on next frame
    } finally {
      window.clearTimeout(tId);
      inFlightZoneRef.current[zKey] = false;
      // Immediately dispatch the newest coalesced target if user kept scrubbing while previous packet was in flight!
      if (pendingPatchRef.current[zKey]) {
        flushZoneQueue(zKey);
      }
    }
  };

  const sendZoneCommand = (
    light: GatewayItem,
    patch: Record<string, any>,
    optimistic?: Partial<GroupStateUpdate>,
    useNormalized = true
  ) => {
    const zKey = makeZoneKey(light.device);
    const explicitSt = (optimistic as any)?.state ?? patch.state ?? patch.status;
    if (explicitSt === "ON" || explicitSt === "OFF") {
      lockDevicesOptimistically([light.device], String(explicitSt), 2600);
    }
    setGroupActivationStamp({});
    if (optimistic) {
      dispatch({
        type: "UPDATE_STATE",
        device: light.device,
        payload: optimistic as GroupStateUpdate,
      });
    }

    const outgoing = { ...patch };
    const zProfMode = rawHouseOrg?.zone_profiles?.[`${light.device.device_id}:${light.device.group_id}`]?.mode;
    if (zProfMode === "rgbw" && outgoing.kelvin !== undefined) {
      delete outgoing.kelvin;
      outgoing.command = "set_white";
    }
    if (typeof outgoing.level === "number" && outgoing.level > 0 && outgoing.level < 100) {
      outgoing.level = applyVelocityLead(zKey, "level", outgoing.level, 1, 100, Boolean(outgoing.__final));
    }
    if (typeof outgoing.kelvin === "number") {
      outgoing.kelvin = applyVelocityLead(zKey, "kelvin", outgoing.kelvin, 0, 100, Boolean(outgoing.__final));
    }
    delete outgoing.__final;

    // Merge into latest pending slot (overwrites stale intermediate drag steps!)
    const prevPending = pendingPatchRef.current[zKey]?.patch || {};
    pendingPatchRef.current[zKey] = {
      light,
      useNormalized,
      patch: { ...prevPending, ...outgoing },
    };
    flushZoneQueue(zKey);
  };

  const lockDevicesOptimistically = (devices: GatewayItem["device"][], targetState?: string, ms = 3500) => {
    const until = Date.now() + ms;
    const up = targetState ? String(targetState).toUpperCase() : undefined;
    for (const d of devices) {
      optimisticLockUntilRef.current[makeZoneKey(d)] = { until, targetState: up };
    }
  };

  const dispatchReliableMultiZoneHttp = async (
    devices: GatewayItem["device"][],
    rawUpdate: Record<string, any>,
    useNormalized: boolean
  ) => {
    if (!devices.length) return;
    const payload: Record<string, any> = { ...rawUpdate };
    if (payload.state && !payload.status) payload.status = payload.state;
    if (payload.status && !payload.state) payload.state = payload.status;
    const qs = useNormalized ? "?fmt=normalized" : "";

    // Group target devices by (device_id, device_type) to check if ALL paired zones on that remote are targeted!
    const byRemote = new Map<string, GatewayItem["device"][]>();
    for (const d of devices) {
      const rk = `${d.device_id}:${d.device_type}`;
      byRemote.set(rk, [...(byRemote.get(rk) || []), d]);
    }

    for (const [rk, remDevs] of byRemote.entries()) {
      const [devIdStr, devType] = rk.split(":");
      const totalPairedForRemote = lights.filter(
        (l) => String(l.device.device_id) === devIdStr && l.device.device_type === devType
      ).length;

      // Fast-path: if controlling ALL paired zones of a multi-zone remote (>= 4 zones, e.g. all 8 zones of 0x125C),
      // transmit native Mi-Light Group 0 Master Broadcast FIRST so all physical bulbs switch simultaneously in 25ms!
      if (totalPairedForRemote >= 4 && remDevs.length === totalPairedForRemote) {
        try {
          await fetch(`/gateways/${devIdStr}/${devType}/0${qs}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          await new Promise((r) => window.setTimeout(r, 65));
        } catch {}
      }

      // Pace per-zone updates 55ms apart so ESP32's single RF transceiver & stateStore commit 100% of zones without queue overflow!
      for (let i = 0; i < remDevs.length; i++) {
        const d = remDevs[i];
        try {
          await fetch(`/gateways/${d.device_id}/${d.device_type}/${d.group_id}${qs}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        } catch {}
        if (i < remDevs.length - 1) {
          await new Promise((r) => window.setTimeout(r, 55));
        }
      }
    }
  };

  const applyMasterScene = (update: Record<string, any>, optimisticPatch: Partial<GroupStateUpdate>) => {
    if (!lights.length) return;
    const allDevs = lights.map((l) => l.device);
    const tgtSt = String((optimisticPatch as any)?.state ?? update.state ?? update.status ?? "");
    lockDevicesOptimistically(allDevs, tgtSt, 3800);
    dispatch({ type: "UPDATE_ALL_STATE", payload: optimisticPatch as GroupStateUpdate });
    setGroupActivationStamp({});
    groupPendingRef.current["__master__"] = {
      devices: allDevs,
      update: { ...update },
      useNormalized: true,
    };
    flushGroupGatewayQueue("__master__");
  };

  const flushGroupGatewayQueue = (gKey: string) => {
    if (groupInFlightRef.current[gKey] || !groupPendingRef.current[gKey]) return;
    const job = groupPendingRef.current[gKey];
    delete groupPendingRef.current[gKey];
    groupInFlightRef.current[gKey] = true;
    const tgtSt = String(job.update?.state ?? job.update?.status ?? "");
    lockDevicesOptimistically(job.devices, tgtSt, 3800);
    dispatchReliableMultiZoneHttp(job.devices, job.update, job.useNormalized)
      .catch(() => {})
      .finally(() => {
        groupInFlightRef.current[gKey] = false;
        if (groupPendingRef.current[gKey]) {
          flushGroupGatewayQueue(gKey);
        }
      });
  };

  const applyGroupTileCommand = (
    gKey: string,
    members: GatewayItem[],
    update: Record<string, any>,
    optimisticPatch: Partial<GroupStateUpdate>,
    hsvOverride?: { h: number; s: number },
    useNormalized = true
  ) => {
    if (!members.length) return;

    const turningOn = (optimisticPatch.state ?? update.state) !== "OFF";
    const unifiedUpdate: Record<string, any> = { ...update };
    const unifiedOptimistic: Record<string, any> = { ...optimisticPatch };

    if (useNormalized && turningOn && typeof unifiedUpdate.level !== "number" && !unifiedUpdate.command) {
      const activeLevels = members
        .filter((m) => m.state.state === "ON" && typeof m.state.level === "number" && (m.state.level as number) > 0)
        .map((m) => Math.round(m.state.level as number));
      const targetLevel =
        activeLevels.length > 0
          ? Math.max(10, Math.min(100, Math.round(activeLevels.reduce((a, b) => a + b, 0) / activeLevels.length)))
          : 100;
      unifiedUpdate.level = targetLevel;
      unifiedOptimistic.level = targetLevel;
    }

    const prevPending =
      groupPendingRef.current[gKey]?.useNormalized === useNormalized
        ? groupPendingRef.current[gKey]?.update || {}
        : {};
    groupPendingRef.current[gKey] = {
      devices: members.map((l) => l.device),
      update: { ...prevPending, ...unifiedUpdate },
      useNormalized,
    };
    flushGroupGatewayQueue(gKey);

    if (hsvOverride) {
      setHsvByZone((prev) => {
        const next = { ...prev };
        for (const m of members) {
          next[makeZoneKey(m.device)] = { h: hsvOverride.h, s: hsvOverride.s };
        }
        return next;
      });
    }
    lockDevicesOptimistically(members.map((m) => m.device), turningOn ? "ON" : "OFF", 3800);
    if (Object.keys(unifiedOptimistic).length > 0) {
      dispatch({
        type: "UPDATE_SUBSET_STATE",
        devices: members.map((m) => m.device),
        payload: unifiedOptimistic as GroupStateUpdate,
      });
    }

    if (!turningOn) {
      setGroupActivationStamp((prev) => ({ ...prev, [gKey]: { active: false, sigByZone: {} } }));
      return;
    }
    const sigByZone: Record<string, string> = {};
    for (const m of members) {
      const mergedLight: GatewayItem = {
        ...m,
        state: { ...m.state, ...(unifiedOptimistic as any) },
      };
      const zk = `${m.device.device_type}:${m.device.device_id}:${m.device.group_id}`;
      const nextHsv = hsvOverride || getZoneHsv(mergedLight);
      const isRgb = (unifiedOptimistic as any).color_mode
        ? (unifiedOptimistic as any).color_mode === "rgb"
        : mergedLight.state.color_mode === "rgb";
      const lvl = typeof mergedLight.state.level === "number" ? Math.round(mergedLight.state.level) : 100;
      const kv = mergedLight.state.kelvin ?? 50;
      const mStamp = extractActiveHardwareMode(mergedLight.state as any) ?? 0;
      sigByZone[zk] = `1|${lvl}|${mStamp ? `M${mStamp}` : isRgb ? "rgb" : "cct"}|${kv}|${nextHsv.h}|${nextHsv.s}`;
    }
    setGroupActivationStamp((prev) => ({ ...prev, [gKey]: { active: true, sigByZone } }));
  };

  const activateZoneHardwareMode = (targetLight: GatewayItem, modeNum: number) => {
    const zKey = makeZoneKey(targetLight.device);
    const curLevel =
      typeof targetLight.state.level === "number" && targetLight.state.level > 0
        ? Math.round(targetLight.state.level)
        : 100;
    setModeSpeedByZone((p) => ({ ...p, [zKey]: p[zKey] ?? 5 }));
    sendZoneCommand(
      targetLight,
      { state: "ON", mode: modeNum, level: curLevel },
      { state: "ON", level: curLevel, bulb_mode: "scene", mode: modeNum, color_mode: "brightness" as any } as any,
      false
    );
  };

  const stepZoneHardwareSpeed = (targetLight: GatewayItem, delta: -1 | 1) => {
    const zKey = makeZoneKey(targetLight.device);
    setModeSpeedByZone((p) => ({
      ...p,
      [zKey]: Math.max(1, Math.min(9, (p[zKey] ?? 5) + delta)),
    }));
    sendZoneCommand(
      targetLight,
      { state: "ON", command: delta > 0 ? "mode_speed_up" : "mode_speed_down" },
      undefined,
      false
    );
  };

  const activateGroupHardwareMode = (gKey: string, members: GatewayItem[], modeNum: number) => {
    if (!members.length) return;
    const spd = groupSpeedByKey[gKey] ?? 5;
    setModeSpeedByZone((prev) => {
      const next = { ...prev };
      for (const m of members) next[makeZoneKey(m.device)] = spd;
      return next;
    });
    const lvlList = members
      .filter((m) => m.state.state === "ON" && typeof m.state.level === "number" && (m.state.level as number) > 0)
      .map((m) => Math.round(m.state.level as number));
    const targetLvl = lvlList.length > 0 ? Math.round(lvlList.reduce((a, b) => a + b, 0) / lvlList.length) : 100;

    applyGroupTileCommand(
      gKey,
      members,
      { state: "ON", mode: modeNum, level: targetLvl },
      { state: "ON", level: targetLvl, bulb_mode: "scene", mode: modeNum, color_mode: "brightness" as any } as any,
      undefined,
      false
    );
  };

  const stepGroupHardwareSpeed = (gKey: string, members: GatewayItem[], delta: -1 | 1) => {
    if (!members.length) return;
    const nextSpd = Math.max(1, Math.min(9, (groupSpeedByKey[gKey] ?? 5) + delta));
    setGroupSpeedByKey((p) => ({ ...p, [gKey]: nextSpd }));
    setModeSpeedByZone((prev) => {
      const next = { ...prev };
      for (const m of members) next[makeZoneKey(m.device)] = nextSpd;
      return next;
    });
    fetch("/gateways", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        {
          gateways: members.map((m) => m.device),
          update: { state: "ON", command: delta > 0 ? "mode_speed_up" : "mode_speed_down" },
        },
      ]),
    }).catch(() => {});
  };

  const handleGuidedZoneSave = async (payload: GuidedZoneSavePayload, isEdit: boolean): Promise<GatewayItem | null> => {
    let savedItem: GatewayItem | null = null;
    if (isEdit && zoneToEdit) {
      const oldDev = zoneToEdit.device;
      const oldZKey = makeZoneKey(oldDev);
      const oldProfKey = `${oldDev.device_id}:${oldDev.group_id}`;

      await api.putAliasesId(
        {
          alias: payload.alias,
          device_id: payload.device_id,
          device_type: payload.device_type,
          group_id: payload.group_id,
        } as any,
        { params: { id: oldDev.id } }
      );

      const nextDevice = {
        id: oldDev.id,
        alias: payload.alias,
        device_id: payload.device_id,
        device_type: payload.device_type,
        group_id: payload.group_id,
      };
      dispatch({ type: "UPDATE_LIGHT_FULL", oldDevice: oldDev, nextDevice });

      const newZKey = makeZoneKey(nextDevice);
      const newProfKey = `${payload.device_id}:${payload.group_id}`;

      // Migrate or update fixture stack
      const nextStacks = { ...stacksByZone };
      if (payload.selected_sku) {
        nextStacks[newZKey] = [{ sku: payload.selected_sku.toUpperCase(), qty: payload.selected_qty || 1 }];
        if (oldZKey !== newZKey) delete nextStacks[oldZKey];
      } else if (oldZKey !== newZKey && nextStacks[oldZKey]) {
        nextStacks[newZKey] = nextStacks[oldZKey];
        delete nextStacks[oldZKey];
      }
      setStacksByZone(nextStacks);
      saveZoneStacks(nextStacks);

      // Update area & receiver LED mode profile
      const nextProfiles = { ...dashHouseOrg.zone_profiles };
      if (oldProfKey !== newProfKey) delete nextProfiles[oldProfKey];
      nextProfiles[newProfKey] = { mode: payload.led_mode, area_id: payload.area_id };
      await persistDashHouseOrg({ ...dashHouseOrg, zone_profiles: nextProfiles });

      if (inspectedZoneKey === oldZKey) setInspectedZoneKey(newZKey);
      triggerSmartHomeDiscoverySync(true);
      toast.toast({
        title: isZh ? "分区已更新" : "Zone Updated",
        description: `${payload.alias} (${payload.device_type.toUpperCase()} · Ch${payload.group_id})`,
      });
      savedItem = { device: nextDevice, state: zoneToEdit.state };
    } else {
      const res = await api.postAliases({
        alias: payload.alias,
        device_id: payload.device_id,
        device_type: payload.device_type,
        group_id: payload.group_id,
      });
      const createdDev = {
        id: res.id!,
        alias: payload.alias,
        device_id: payload.device_id,
        device_type: payload.device_type,
        group_id: payload.group_id,
      };
      dispatch({ type: "ADD_LIGHT", device: createdDev });

      const newZKey = makeZoneKey(createdDev);
      if (payload.selected_sku) {
        const nextStacks = {
          ...stacksByZone,
          [newZKey]: [{ sku: payload.selected_sku.toUpperCase(), qty: payload.selected_qty || 1 }],
        };
        setStacksByZone(nextStacks);
        saveZoneStacks(nextStacks);
      }

      const newProfKey = `${payload.device_id}:${payload.group_id}`;
      await persistDashHouseOrg({
        ...dashHouseOrg,
        zone_profiles: {
          ...dashHouseOrg.zone_profiles,
          [newProfKey]: { mode: payload.led_mode, area_id: payload.area_id },
        },
      });
      triggerSmartHomeDiscoverySync(true);
      toast.toast({
        title: isZh ? "新灯光分区已创建" : "New Lighting Zone Created",
        description: `${payload.alias} · ${payload.device_type.toUpperCase()} Ch${payload.group_id}`,
      });
      savedItem = { device: createdDev, state: { state: "OFF" } as any };
    }
    return savedItem;
  };

  const getEffectiveCaps = (light: GatewayItem, resolvedHw: EnrichedCatalogFixture[]) => {
    const dt = String(light.device.device_type || "").toLowerCase();
    if (dt === "fut020" || dt === "dimmer" || dt === "single" || dt === "mono") {
      return { brightness: true, colorTemp: false, color: false };
    }
    if (dt === "cct" || dt === "fut091") {
      return { brightness: true, colorTemp: true, color: false };
    }
    const base = RemoteTypeCapabilities[light.device.device_type] || {
      brightness: true,
      colorTemp: true,
      color: true,
    };
    if (!resolvedHw.length) return base;
    const allCaps = new Set(resolvedHw.flatMap((h) => h.capabilities));
    const hwSupportsColor = allCaps.has("rgb_cct") || allCaps.has("rgbw") || allCaps.has("rgb") || allCaps.has("spi_ddp");
    const hwSupportsCct = allCaps.has("rgb_cct") || allCaps.has("cct");
    return {
      brightness: base.brightness,
      color: base.color && hwSupportsColor,
      colorTemp: base.colorTemp && (hwSupportsCct || !allCaps.size),
    };
  };

  const updateZoneHueSat = (light: GatewayItem, nextH: number, nextS: number) => {
    const zKey = makeZoneKey(light.device);
    const clampedH = ((Math.round(nextH) % 360) + 360) % 360;
    const clampedS = Math.max(0, Math.min(100, Math.round(nextS)));
    setHsvByZone((prev) => ({ ...prev, [zKey]: { h: clampedH, s: clampedS } }));
    const rgba = hsvaToRgba({ h: clampedH, s: clampedS, v: 100, a: 1 });
    sendZoneCommand(
      light,
      { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b } },
      { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any }
    );
  };

  const handleSaveCustomPreset = (light: GatewayItem) => {
    const zKey = makeZoneKey(light.device);
    const defaultLabel =
      light.state.color_mode === "rgb"
        ? `H${getZoneHsv(light).h}°`
        : `${kelvinToRgbAndLabel(light.state.kelvin).k}K`;
    const name = window.prompt(
      isZh ? "输入此预设的简短名称（最多8字）：" : "Short preset name (max 10 chars):",
      defaultLabel
    );
    if (!name || !name.trim()) return;
    const hsv = getZoneHsv(light);
    const entry: CustomZonePreset = {
      id: `${Date.now()}`,
      name: name.trim().slice(0, 10),
      mode: light.state.color_mode === "rgb" ? "rgb" : "cct",
      level: typeof light.state.level === "number" ? Math.round(light.state.level) : 100,
      kelvin: typeof light.state.kelvin === "number" ? light.state.kelvin : 50,
      h: hsv.h,
      s: hsv.s,
    };
    const existing = customPresetsByZone[zKey] || [];
    const nextZone = [...existing.slice(-2), entry];
    const nextAll = { ...customPresetsByZone, [zKey]: nextZone };
    setCustomPresetsByZone(nextAll);
    saveCustomPresets(nextAll);
  };

  const applyCustomPreset = (light: GatewayItem, preset: CustomZonePreset) => {
    const zKey = makeZoneKey(light.device);
    if (preset.mode === "rgb") {
      const h = preset.h ?? 30;
      const s = preset.s ?? 85;
      setHsvByZone((prev) => ({ ...prev, [zKey]: { h, s } }));
      const rgba = hsvaToRgba({ h, s, v: 100, a: 1 });
      sendZoneCommand(
        light,
        { state: "ON", level: preset.level, color: { r: rgba.r, g: rgba.g, b: rgba.b } },
        {
          state: "ON",
          level: preset.level,
          color: { r: rgba.r, g: rgba.g, b: rgba.b },
          color_mode: "rgb" as any,
        }
      );
    } else {
      const kv = preset.kelvin ?? 50;
      sendZoneCommand(
        light,
        { state: "ON", level: preset.level, kelvin: kv },
        { state: "ON", level: preset.level, kelvin: kv, color_mode: "color_temp" as any }
      );
    }
  };

  const removeCustomPreset = (zKey: string, id: string) => {
    const nextZone = (customPresetsByZone[zKey] || []).filter((p) => p.id !== id);
    const nextAll = { ...customPresetsByZone, [zKey]: nextZone };
    setCustomPresetsByZone(nextAll);
    saveCustomPresets(nextAll);
  };

  const openCatalog = (zoneKey: string, mode: "replace" | "append" = "append") => {
    setCatalogTargetZoneKey(zoneKey);
    setCatalogAddMode(mode);
    setCatalogOpen(true);
  };

  const handleAssignFixture = (fixture: any, targetZone?: string) => {
    const zKey = targetZone || catalogTargetZoneKey || zoneOptions[0]?.zoneKey;
    if (!zKey || !fixture?.sku) return;
    const sku = String(fixture.sku).toUpperCase();
    const cur = stacksByZone[zKey] || [];
    let nextStack: ZoneFixtureEntry[];
    if (catalogAddMode === "replace" || cur.length === 0) {
      nextStack = [{ sku, qty: 1 }];
    } else {
      const idx = cur.findIndex((e) => e.sku === sku);
      nextStack = idx >= 0 ? cur.map((e, i) => (i === idx ? { ...e, qty: e.qty + 1 } : e)) : [...cur, { sku, qty: 1 }];
    }
    const nextAll = { ...stacksByZone, [zKey]: nextStack };
    setStacksByZone(nextAll);
    saveZoneStacks(nextAll);
    setCatalogOpen(false);
    toast.toast({
      title: isZh ? `已绑定 ${sku}` : `Assigned ${sku}`,
      description: isZh ? fixture.cleanNameZh || fixture.cleanName || sku : fixture.cleanName || sku,
    });
  };

  const adjustFixtureQty = (zKey: string, sku: string, delta: number) => {
    const nextStack = (stacksByZone[zKey] || [])
      .map((e) => (e.sku === sku ? { ...e, qty: e.qty + delta } : e))
      .filter((e) => e.qty > 0);
    const nextAll = { ...stacksByZone, [zKey]: nextStack };
    setStacksByZone(nextAll);
    saveZoneStacks(nextAll);
  };

  const primarySkuMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [zk, list] of Object.entries(stacksByZone)) {
      if (list && list[0]) m[zk] = list[0].sku;
    }
    return m;
  }, [stacksByZone]);

  const computeLivingAura = (light: GatewayItem) => {
    const isOn = light.state.state === "ON";
    const rawLvl = typeof light.state.level === "number" ? Math.round(light.state.level) : isOn ? 100 : 0;
    const level = isOn && rawLvl === 0 && String((light.state as any).bulb_mode || "") === "scene" ? 100 : rawLvl;
    const hsv = getZoneHsv(light);
    const isRgb = light.state.color_mode === "rgb";
    const cct = kelvinToRgbAndLabel(light.state.kelvin);

    const rgb = isRgb ? hsvaToRgba({ h: hsv.h, s: hsv.s, v: 100, a: 1 }) : { r: cct.r, g: cct.g, b: cct.b };
    const solidCss = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    const surfaceAlpha = isOn ? (0.09 + (level / 100) * 0.16).toFixed(3) : "0";
    const glowAlpha = isOn ? (0.2 + (level / 100) * 0.28).toFixed(3) : "0";

    // Crisp, abbreviated bilingual status readout
    const statusSummary = !isOn
      ? isZh
        ? "已关"
        : "Off"
      : isRgb
      ? isZh
        ? `${level}% · 色相${hsv.h}° · 饱和${hsv.s}%`
        : `${level}% · H${hsv.h}° · S${hsv.s}%`
      : `${level}% · ${cct.k}K ${isZh ? cct.shortZh : cct.shortEn}`;

    const zKeyForMode = makeZoneKey(light.device);
    const activeMode = extractActiveHardwareMode(light.state as any);
    const modeSpec = getHardwareModeSpec(activeMode);
    const speedStep = modeSpeedByZone[zKeyForMode] ?? 5;
    const modeDurationSec = modeSpec ? computeModeCycleDurationSec(modeSpec, speedStep) : 3.5;
    const finalStatusSummary =
      isOn && modeSpec
        ? isZh
          ? `${level}% · ${modeSpec.code} ${modeSpec.shortZh} · 速度${speedStep}`
          : `${level}% · ${modeSpec.code} ${modeSpec.shortEn} · Spd ${speedStep}`
        : statusSummary;

    return {
      isOn,
      level,
      hsv,
      isRgb,
      cct,
      rgb,
      solidCss,
      surfaceAlpha,
      glowAlpha,
      statusSummary: finalStatusSummary,
      activeMode,
      modeSpec,
      speedStep,
      modeDurationSec,
    };
  };

  // Reusable Inspector Body (renders as a docked right column on lg+ desktops, and as a clean slide-up modal on portrait/mobile!)
  const flipZoneColorMode = (targetLight: GatewayItem, aura: ReturnType<typeof computeLivingAura>, targetMode?: "white" | "rgb") => {
    const goWhite = targetMode ? targetMode === "white" : aura.isRgb;
    if (goWhite) {
      const kv = typeof targetLight.state.kelvin === "number" ? targetLight.state.kelvin : 50;
      sendZoneCommand(
        targetLight,
        { state: "ON", kelvin: kv, command: "set_white" },
        { state: "ON", kelvin: kv, color_mode: "color_temp" as any }
      );
    } else {
      updateZoneHueSat(targetLight, aura.hsv.h || 30, Math.max(25, aura.hsv.s || 80));
    }
  };

  const renderInspectorCard = (targetLight: GatewayItem) => {
    const zKey = makeZoneKey(targetLight.device);
    const aura = computeLivingAura(targetLight);
    const resolvedStack = (stacksByZone[zKey] || [])
      .map((entry) => ({ entry, hw: catalogBySku.get(entry.sku.toUpperCase()) }))
      .filter((x) => Boolean(x.hw)) as Array<{ entry: ZoneFixtureEntry; hw: EnrichedCatalogFixture }>;
    const caps = getEffectiveCaps(targetLight, resolvedStack.map((x) => x.hw));

    const zProfInsp = dashHouseOrg.zone_profiles[`${targetLight.device.device_id}:${targetLight.device.group_id}`] || { mode: "rgb_cct", area_id: "" };
    const hasMultiInsp = stackHasMultiModeController(resolvedStack);
    const effCaps = hasMultiInsp
      ? {
          brightness: true,
          color: zProfInsp.mode !== "cct" && zProfInsp.mode !== "dimmer",
          colorTemp: zProfInsp.mode === "rgb_cct" || zProfInsp.mode === "cct",
        }
      : caps;

    const inspectorStyle: React.CSSProperties = aura.isOn
      ? {
          backgroundImage: `radial-gradient(135% 120% at 0% 0%, rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, ${aura.surfaceAlpha}) 0%, rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.04) 68%, transparent 100%)`,
          borderColor: `rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.62)`,
          boxShadow: `0 8px 24px -6px rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, ${aura.glowAlpha})`,
        }
      : {};

    const capKind = effCaps.color && effCaps.colorTemp ? "rgb_cct" : effCaps.color ? "rgbw" : effCaps.colorTemp ? "cct" : "dimmer";
    const kToHubPct = (k: number) => Math.max(0, Math.min(100, Math.round(((6500 - k) / (6500 - 2700)) * 100)));

    return (
      <div
        style={inspectorStyle}
        data-cap-kind={capKind}
        className="lg-sheet rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-xl overflow-hidden transition-all duration-200"
      >
        <div style={{ height: "5px", background: aura.isOn ? aura.solidCss : "#94a3b8" }} />
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                {isZh ? "分区精调与硬件配置" : "Zone Studio Inspector"}
              </div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {targetLight.device.alias}
              </h2>
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5 js-hub-insp-sub">
                <span
                  className="w-2 h-2 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: aura.isOn ? aura.solidCss : "#94a3b8" }}
                />
                <span>{aura.statusSummary}</span>
                <span className="text-slate-400">·</span>
                <span className="text-[10.5px] text-slate-600 dark:text-slate-300">
                  {targetLight.device.device_type.toUpperCase()} {formatHexId(targetLight.device.device_id)} {isZh ? "通道" : "Ch"}{targetLight.device.group_id}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Switch
                checked={aura.isOn}
                onCheckedChange={(checked) =>
                  sendZoneCommand(
                    targetLight,
                    { state: checked ? "ON" : "OFF" },
                    { state: checked ? "ON" : "OFF" }
                  )
                }
              />
              <button
                type="button"
                data-sheet-close="1"
                aria-label={isZh ? "关闭面板" : "Close Inspector"}
                onClick={() => setInspectedZoneKey(null)}
                className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                title={isZh ? "关闭面板" : "Close Inspector"}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Explicit WhiteCCT vs RGBColourSat Mode Indicator & 1-Tap Switcher */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/70 px-2.5 py-1.5">
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
              {isZh ? "发光模式" : "Light Mode"}
            </span>
            {effCaps.color && effCaps.colorTemp ? (
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-950 p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => flipZoneColorMode(targetLight, aura, "white")}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold cursor-pointer transition ${
                    !aura.isRgb
                      ? "bg-amber-500/25 text-amber-950 dark:text-amber-100 border border-amber-500/45 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  ☀ {isZh ? "色温白光" : "CCT"}
                </button>
                <button
                  type="button"
                  onClick={() => flipZoneColorMode(targetLight, aura, "rgb")}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold cursor-pointer transition ${
                    aura.isRgb
                      ? "bg-cyan-500/22 text-cyan-950 dark:text-cyan-100 border border-cyan-500/45 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  🎨 {isZh ? "全彩光" : "RGB + Sat"}
                </button>
              </div>
            ) : (
              <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold border ${
                effCaps.color
                  ? "bg-cyan-500/18 text-cyan-950 dark:text-cyan-100 border-cyan-500/40"
                  : effCaps.colorTemp
                  ? "bg-amber-500/20 text-amber-950 dark:text-amber-100 border-amber-500/40"
                  : "bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
              }`}>
                {effCaps.color
                  ? (isZh ? "🎨 全彩模式" : "🎨 RGB Color + Sat")
                  : effCaps.colorTemp
                  ? (isZh ? "☀ 双色温白光" : "☀ White CCT")
                  : (isZh ? "🔅 单色调光 (Dimmer)" : "🔅 Single Dimmer")}
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="space-y-1">
              <TactilePillTrack
                compact
                value={aura.isOn ? aura.level : 0}
                max={100}
                trackBackground="rgba(148, 163, 184, 0.22)"
                fillBackground={
                  aura.isOn
                    ? `linear-gradient(90deg, rgba(${aura.rgb.r},${aura.rgb.g},${aura.rgb.b},0.45), rgba(${aura.rgb.r},${aura.rgb.g},${aura.rgb.b},0.95))`
                    : "rgba(148, 163, 184, 0.4)"
                }
                leftLabel={isZh ? "亮度" : "Brightness"}
                rightLabel={`${aura.isOn ? aura.level : 0}%`}
                onChange={(v) =>
                  triggerSmoothFade(targetLight, v, fadeDurationSec)
                }
              />
              <input
                type="range"
                data-sheet-bri="1"
                aria-label={isZh ? "亮度精细调节" : "Brightness slider"}
                min={0}
                max={100}
                value={aura.isOn ? aura.level : 0}
                onChange={(e) => triggerSmoothFade(targetLight, Number(e.target.value), fadeDurationSec)}
                className="sr-only"
              />
            </div>

            {/* 1-Tap Nightlight (5% Warm) & White (W) Restore */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-sheet-night="1"
                onClick={() =>
                  sendZoneCommand(
                    targetLight,
                    { state: "ON", command: "night_mode" },
                    { state: "ON", level: 5, kelvin: 95, color_mode: "color_temp" as any }
                  )
                }
                className="min-h-[38px] px-2.5 rounded-xl text-[11px] font-extrabold border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-950 dark:text-cyan-100 cursor-pointer transition"
              >
                🌙 {isZh ? "夜灯 · 5% 暖光" : "Night · 5% Warm"}
              </button>
              <button
                type="button"
                data-sheet-white="1"
                onClick={() => {
                  const kv = typeof targetLight.state.kelvin === "number" ? targetLight.state.kelvin : 50;
                  sendZoneCommand(
                    targetLight,
                    { state: "ON", command: "set_white", kelvin: kv, level: Math.max(25, aura.level || 85) },
                    { state: "ON", kelvin: kv, level: Math.max(25, aura.level || 85), color_mode: "color_temp" as any }
                  );
                }}
                className="min-h-[38px] px-2.5 rounded-xl text-[11px] font-extrabold border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-950 dark:text-amber-100 cursor-pointer transition"
              >
                ☀ {isZh ? "还原白光 (W)" : "White (W)"}
              </button>
            </div>

            {/* Wave 7A (T09): Smooth Fade Transition Duration Pills wired to /transitions */}
            <div className="flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 bg-cyan-500/[0.06] dark:bg-cyan-950/30 border border-cyan-500/25">
              <span className="text-[10.5px] font-extrabold text-cyan-900 dark:text-cyan-200 whitespace-nowrap">
                ⏱ {isZh ? "平滑渐变" : "Smooth Fade"}
              </span>
              <div className="flex items-center gap-1">
                {([0, 1, 3, 10] as const).map((sec) => {
                  const active = fadeDurationSec === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setFadeDurationSec(sec);
                        if (sec > 0) triggerSmoothFade(targetLight, aura.isOn ? Math.max(15, aura.level) : 85, sec);
                      }}
                      className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                        active
                          ? "bg-cyan-700 text-white border-cyan-400 shadow-xs"
                          : "bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-300/70 dark:border-slate-600/70 hover:bg-cyan-500/15"
                      }`}
                    >
                      {sec === 0 ? (isZh ? "即时" : "Instant") : `${sec}s`}
                    </button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const inspSw = describeLiveLightSwatch(aura);
              return effCaps.color ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                  <div className="w-full flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    <span>{isZh ? "2D 色盘与实时光色样片" : "2D Wheel & Actual Light Swatch"}</span>
                    <span className="font-mono text-[10.5px] text-slate-500">
                      {isZh ? `色相:${aura.hsv.h}° · 饱和:${aura.hsv.s}%` : `H:${aura.hsv.h}° · S:${aura.hsv.s}%`}
                    </span>
                  </div>

                  <div className="flex items-center justify-center gap-3">
                    <div className="shrink-0" data-sheet-wheel="1">
                      <Wheel
                        width={124}
                        height={124}
                        color={{ h: aura.hsv.h, s: aura.hsv.s, v: 100, a: 1 }}
                        onChange={(col) => updateZoneHueSat(targetLight, col.hsva.h, col.hsva.s)}
                      />
                    </div>

                    {/* Clean Unobstructed Live Output Color Swatch Patch */}
                    <div className="flex-1 min-w-[104px] rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 flex flex-col items-center text-center shadow-2xs">
                      <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                        {isZh ? "当前实际发光" : "Actual Color"}
                      </div>
                      <div
                        className="w-full h-14 rounded-lg border-2 border-black/10 dark:border-white/15 transition-all duration-150"
                        style={
                                aura.isOn && aura.modeSpec
                                  ? { animation: `${aura.modeSpec.keyframe} ${aura.modeDurationSec}s ${aura.modeSpec.timingFn} infinite` }
                                  : {
                                      backgroundColor: inspSw.fillCss,
                                      boxShadow: aura.isOn ? `0 0 8px rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.65)` : "none",
                                    }
                              }
                      />
                      <div className="mt-1.5 font-extrabold text-[11px] leading-tight text-slate-900 dark:text-white truncate max-w-full">
                        {inspSw.name}
                      </div>
                      <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        {aura.isOn ? `${aura.level}% · ${inspSw.sub}` : (isZh ? "电源关闭" : "Light Off")}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {[
                      { h: 10, s: 85, bg: "#ff5436", name: "Coral" },
                      { h: 32, s: 92, bg: "#ff8c1a", name: "Sunset" },
                      { h: 142, s: 82, bg: "#22c55e", name: "Emerald" },
                      { h: 195, s: 85, bg: "#0ea5e9", name: "Ocean 195° S85%" },
                      { h: 224, s: 88, bg: "#2563eb", name: "Cobalt" },
                      { h: 312, s: 84, bg: "#d946ef", name: "Magenta" },
                    ].map((sw) => (
                      <button
                        key={sw.name}
                        type="button"
                        data-sw-hs={`${sw.h},${sw.s}`}
                        title={sw.name}
                        onClick={() => updateZoneHueSat(targetLight, sw.h, sw.s)}
                        style={{ backgroundColor: sw.bg }}
                        className="w-7 h-7 rounded-full border-2 border-white shadow-xs cursor-pointer transition hover:scale-110"
                      />
                    ))}
                  </div>
                  <TactilePillTrack
                    compact
                    value={aura.hsv.s}
                    max={100}
                    thumbMode="indicator"
                    trackBackground={`linear-gradient(90deg, #ffffff 0%, hsl(${aura.hsv.h}, 100%, 50%) 100%)`}
                    leftLabel={isZh ? "饱和度" : "Saturation"}
                    rightLabel={`${aura.hsv.s}%`}
                    onChange={(nextS) => updateZoneHueSat(targetLight, aura.hsv.h, nextS)}
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-2.5 flex items-center gap-3">
                  <div
                    className="w-12 h-10 rounded-lg border border-black/15 shrink-0"
                    style={{
                      backgroundColor: inspSw.fillCss,
                      boxShadow: aura.isOn ? `0 4px 12px -2px rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.55)` : "none",
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {isZh ? "当前实际发光色块" : "Actual Light Swatch"}
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {inspSw.name}
                    </div>
                  </div>
                </div>
              );
            })()}

            {effCaps.colorTemp && (
              <div className="space-y-1.5" data-sheet-cct-wrap="1">
                <TactilePillTrack
                  compact
                  value={targetLight.state.kelvin ?? 50}
                  max={100}
                  thumbMode="indicator"
                  trackBackground="linear-gradient(90deg, #bae6fd 0%, #fff8e7 50%, #f59e0b 100%)"
                  leftLabel={isZh ? "白光色温" : "White Kelvin"}
                  rightLabel={`${aura.cct.k}K`}
                  onChange={(kv) =>
                    sendZoneCommand(
                      targetLight,
                      { state: "ON", kelvin: kv },
                      { state: "ON", kelvin: kv, color_mode: "color_temp" as any }
                    )
                  }
                />
                <input
                  type="range"
                  data-sheet-cct="1"
                  aria-label={isZh ? "色温调节" : "Kelvin warmth slider"}
                  min={2700}
                  max={6500}
                  step={50}
                  value={aura.cct.k}
                  onChange={(e) => {
                    const kv = kToHubPct(Number(e.target.value));
                    sendZoneCommand(targetLight, { state: "ON", kelvin: kv, command: "set_white" }, { state: "ON", kelvin: kv, color_mode: "color_temp" as any });
                  }}
                  className="sr-only"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[2700, 2900, 4000, 6500].map((kPreset) => (
                    <button
                      key={kPreset}
                      type="button"
                      data-k-preset={kPreset}
                      onClick={() => {
                        const kv = kToHubPct(kPreset);
                        sendZoneCommand(targetLight, { state: "ON", kelvin: kv, command: "set_white" }, { state: "ON", kelvin: kv, color_mode: "color_temp" as any });
                      }}
                      className="min-h-[34px] rounded-xl text-[10.5px] font-extrabold border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-950 dark:text-amber-100 cursor-pointer"
                    >
                      {kPreset}K
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* MiBoxer Dynamic Effects M1..M9 (Named & Animated) */}
          {effCaps.color && (
            <InspectorHardwareEffectsPanel
              isZh={isZh}
              activeMode={aura.activeMode}
              speedStep={aura.speedStep}
              onSelectMode={(mNum) => activateZoneHardwareMode(targetLight, mNum)}
              onStepSpeed={(delta) => stepZoneHardwareSpeed(targetLight, delta)}
            />
          )}

          {/* Multi-Light Zone Stack */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                {isZh ? "灯具硬件配置" : "Zone Hardware"}
              </span>
              <button
                type="button"
                onClick={() => openCatalog(zKey, "append")}
                className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                {isZh ? "+ 添加灯具" : "+ Add Light"}
              </button>
            </div>

            {resolvedStack.length === 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openCatalog(zKey, "append")}
                className="w-full h-8 text-xs font-bold border-dashed"
              >
                {isZh ? "从 2.4GHz 目录绑定灯具" : "Assign Fixture from Catalog"}
              </Button>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                {resolvedStack.map(({ entry, hw }) => (
                  <div
                    key={entry.sku}
                    className="flex items-center justify-between gap-2 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={hw.imageUrl || hw.thumb}
                        alt={hw.sku}
                        className="w-8 h-8 rounded bg-white p-0.5 border border-slate-200 object-contain shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                          {hw.sku} · {hw.keySpecs?.power || "2.4G"}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {isZh ? hw.cleanNameZh || hw.cleanName : hw.cleanName}
                        </div>
                      </div>
                    </div>
                    <div className="order-2 xl:order-none justify-self-end flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustFixtureQty(zKey, entry.sku, -1)}
                        className="w-5 h-5 rounded border border-slate-300 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Minus size={10} />
                      </button>
                      <span className="w-5 text-center text-[11px] font-extrabold">{entry.qty}×</span>
                      <button
                        type="button"
                        onClick={() => adjustFixtureQty(zKey, entry.sku, 1)}
                        className="w-5 h-5 rounded border border-slate-300 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Plus size={10} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Titled Zone / Device Name + RF Pair / Unpair / Delete */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isZh ? "设备 / 分区名称" : "Device / Zone Name"}
                </label>
                <span className="text-[9.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {isZh ? "自动同步至 HB / HA" : "Syncs to HB & HA"}
                </span>
              </div>
              <div className="flex gap-1.5">
                <Input
                  value={aliasDraft}
                  onChange={(e) => setAliasDraft(e.target.value)}
                  className="h-7 text-xs font-semibold"
                  placeholder={isZh ? "输入灯具或分区名称..." : "Enter light or zone name..."}
                />
                <Button
                  size="sm"
                  title={isZh ? "保存名称并同步至智能家居" : "Save name & sync to Smart Home"}
                  onClick={async () => {
                    const trimmed = aliasDraft.trim();
                    if (!trimmed) return;
                    await api.putAliasesId({ alias: trimmed }, { params: { id: targetLight.device.id } });
                    dispatch({ type: "UPDATE_LIGHT_NAME", device: targetLight.device, name: trimmed });
                    triggerSmartHomeDiscoverySync(true);
                    toast.toast({
                      title: isZh ? "名称已保存并同步" : "Zone name saved & synced",
                      description: trimmed,
                    });
                  }}
                  className="h-7 px-2 cursor-pointer"
                >
                  <Check size={13} />
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
                            <div className="flex gap-1.5">
                <Button
                  size="sm"
                  onClick={() => openDashLinkWizard(targetLight, "pair")}
                  className="h-7 px-2.5 text-[11px] font-bold gap-1 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  <Link2 size={12} />
                  {isZh ? "对码绑定" : "Pair"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openDashLinkWizard(targetLight, "unpair")}
                  className="h-7 px-2.5 text-[11px] font-bold gap-1 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700 hover:bg-rose-500/15 cursor-pointer"
                >
                  <Unlink2 size={12} />
                  {isZh ? "清除绑定" : "Unpair"}
                </Button>
              </div>

              <button
                type="button"
                onClick={() => setLightToDelete(targetLight)}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                title={isZh ? "删除分区" : "Delete zone"}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const dashAliasList = lights.map((l) => ({
    alias: l.device.alias || `Zone ${l.device.group_id}`,
    device_id: Number(l.device.device_id),
    zone: Number(l.device.group_id),
    device_type: String(l.device.device_type || "fut089"),
  }));
  const dashHouseOrg: HouseOrgConfig = normalizeHouseOrg(rawHouseOrg, dashAliasList, isZh);
  const persistDashHouseOrg = async (nextOrg: HouseOrgConfig) => {
    setRawHouseOrg(nextOrg);
    try {
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ _house_org: nextOrg }),
      });
    } catch {}
  };
  const setDashZoneProfile = (devId: number, groupId: number, patch: { mode?: ReceiverLedMode; area_id?: string }) => {
    const zk = `${devId}:${groupId}`;
    const cur = dashHouseOrg.zone_profiles[zk] || { mode: "rgb_cct", area_id: "" };
    persistDashHouseOrg({
      ...dashHouseOrg,
      zone_profiles: { ...dashHouseOrg.zone_profiles, [zk]: { ...cur, ...patch } },
    });
  };
  const zoneAreaByProfileKey: Record<string, string> = {};
  for (const [pk, prof] of Object.entries(dashHouseOrg.zone_profiles || {})) {
    if (prof?.area_id) zoneAreaByProfileKey[pk] = prof.area_id;
  }

  interface DashboardGroupDescriptor {
    key: string;
    kind: "all" | "area" | "custom";
    badgeEn: string;
    badgeZh: string;
    titleEn: string;
    titleZh: string;
    members: GatewayItem[];
    areaId?: string;
    customDef?: CustomZoneGroupDef;
  }

  const allDashboardGroups: DashboardGroupDescriptor[] = [];
  if (lights.length >= 2) {
    allDashboardGroups.push({
      key: "group:all",
      kind: "all",
      badgeEn: "All",
      badgeZh: "全屋",
      titleEn: "All Lights",
      titleZh: "全屋所有灯光",
      members: lights,
    });
  }
  for (const ar of dashHouseOrg.areas) {
    const arMembers = lights.filter(
      (l) => dashHouseOrg.zone_profiles[`${l.device.device_id}:${l.device.group_id}`]?.area_id === ar.id
    );
    if (arMembers.length >= 2) {
      const arNameEn = localizeAreaName(ar, false);
      const arNameZh = localizeAreaName(ar, true);
      allDashboardGroups.push({
        key: `group:area:${ar.id}`,
        kind: "area",
        badgeEn: "Area",
        badgeZh: "区域",
        titleEn: arNameEn.toLowerCase().endsWith("lights") ? arNameEn : `${arNameEn} Lights`,
        titleZh: `${arNameZh}总控`,
        members: arMembers,
        areaId: ar.id,
      });
    }
  }
  for (const cg of dashHouseOrg.custom_groups || []) {
    const keySet = new Set(cg.member_keys || []);
    const cgMembers = lights.filter((l) => keySet.has(makeZoneKey(l.device)));
    if (cgMembers.length >= 1) {
      allDashboardGroups.push({
        key: `group:custom:${cg.id}`,
        kind: "custom",
        badgeEn: "Group",
        badgeZh: "自定义组",
        titleEn: cg.name,
        titleZh: cg.name,
        members: cgMembers,
        customDef: cg,
      });
    }
  }

  const visibleDashboardGroups = allDashboardGroups.filter((g) => {
    if (studioAreaId === "all") return true;
    if (studioAreaId.startsWith("custom:")) {
      return g.kind === "custom" && `custom:${g.customDef?.id}` === studioAreaId;
    }
    if (g.kind === "area") return g.areaId === studioAreaId;
    if (g.kind === "custom") {
      return g.members.some(
        (m) => dashHouseOrg.zone_profiles[`${m.device.device_id}:${m.device.group_id}`]?.area_id === studioAreaId
      );
    }
    return false;
  });

  const inspectedGroup = inspectedGroupKey
    ? allDashboardGroups.find((g) => g.key === inspectedGroupKey) || null
    : null;

  const handleSaveCustomGroup = async (grp: CustomZoneGroupDef) => {
    const prevList = dashHouseOrg.custom_groups || [];
    const exists = prevList.some((x) => x.id === grp.id);
    const nextList = exists ? prevList.map((x) => (x.id === grp.id ? grp : x)) : [...prevList, grp];
    await persistDashHouseOrg({ ...dashHouseOrg, custom_groups: nextList });
    toast.toast({
      title: isZh ? (exists ? "群组已更新" : "新群组磁贴已创建") : (exists ? "Group Tile Updated" : "Custom Group Tile Created"),
      description: `${grp.name} (${grp.member_keys.length} ${isZh ? "个分区 · 自动同步至 HomeKit & Alexa" : "zones · auto-syncs to Homebridge/Siri/Alexa"})`,
    });
  };

  const handleDeleteCustomGroup = async (groupId: string) => {
    const prevList = dashHouseOrg.custom_groups || [];
    const target = prevList.find((x) => x.id === groupId);
    const nextList = prevList.filter((x) => x.id !== groupId);
    if (inspectedGroupKey === `group:custom:${groupId}`) setInspectedGroupKey(null);
    await persistDashHouseOrg({ ...dashHouseOrg, custom_groups: nextList });
    toast.toast({
      title: isZh ? "自定义群组已移除" : "Custom Group Removed",
      description: target?.name || groupId,
    });
  };

  const copyStateToTargetGroup = (
    targetGroupKey: string,
    sourceSnapshot: {
      sourceLabel: string;
      isOn: boolean;
      level: number;
      isRgb: boolean;
      kelvin: number;
      h: number;
      s: number;
    }
  ) => {
    const target = allDashboardGroups.find((g) => g.key === targetGroupKey);
    if (!target || !target.members.length) return;

    if (!sourceSnapshot.isOn) {
      applyGroupTileCommand(target.key, target.members, { state: "OFF" }, { state: "OFF" });
    } else if (sourceSnapshot.isRgb) {
      const lvl = Math.max(1, Math.min(100, Math.round(sourceSnapshot.level || 80)));
      const rgba = hsvaToRgba({ h: sourceSnapshot.h, s: sourceSnapshot.s, v: 100, a: 1 });
      applyGroupTileCommand(
        target.key,
        target.members,
        { state: "ON", level: lvl, color: { r: rgba.r, g: rgba.g, b: rgba.b } },
        { state: "ON", level: lvl, color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any },
        { h: sourceSnapshot.h, s: sourceSnapshot.s }
      );
    } else {
      const lvl = Math.max(1, Math.min(100, Math.round(sourceSnapshot.level || 80)));
      const kv = typeof sourceSnapshot.kelvin === "number" ? sourceSnapshot.kelvin : 50;
      applyGroupTileCommand(
        target.key,
        target.members,
        { state: "ON", level: lvl, kelvin: kv },
        { state: "ON", level: lvl, kelvin: kv, color_mode: "color_temp" as any }
      );
    }

    toast.toast({
      title: isZh ? `已同步应用至「${target.titleZh}」` : `Applied to "${target.titleEn}"`,
      description: isZh
        ? `已将「${sourceSnapshot.sourceLabel}」的亮度与光色复制至 ${target.members.length} 个分区`
        : `Copied "${sourceSnapshot.sourceLabel}" state & brightness across ${target.members.length} zones`,
    });
  };

  const renderGroupInspectorCard = (grp: DashboardGroupDescriptor) => {
    const consensus = evaluateGroupConsensus(
      grp.members,
      computeLivingAura,
      groupActivationStamp[grp.key] || null
    );
    const isUni = consensus.status === "unified_on";
    const anyOn = consensus.onCount > 0;
    const gSupportsColor = grp.members.some((l) => {
      const rs = (stacksByZone[makeZoneKey(l.device)] || [])
        .map((e) => catalogBySku.get(e.sku.toUpperCase()))
        .filter(Boolean) as EnrichedCatalogFixture[];
      return getEffectiveCaps(l, rs).color;
    });
    const gSupportsCct = grp.members.some((l) => {
      const rs = (stacksByZone[makeZoneKey(l.device)] || [])
        .map((e) => catalogBySku.get(e.sku.toUpperCase()))
        .filter(Boolean) as EnrichedCatalogFixture[];
      return getEffectiveCaps(l, rs).colorTemp;
    });

    const inspGrpModeSpec = isUni ? getHardwareModeSpec(consensus.activeMode) : null;
    const synthAura = {
      isOn: anyOn,
      level: consensus.level || 80,
      activeMode: isUni ? consensus.activeMode ?? null : null,
      modeSpec: inspGrpModeSpec,
      speedStep: groupSpeedByKey[grp.key] ?? 5,
      modeDurationSec: inspGrpModeSpec ? computeModeCycleDurationSec(inspGrpModeSpec, groupSpeedByKey[grp.key] ?? 5) : 3.5,
      hsv: { h: consensus.h, s: consensus.s },
      isRgb: consensus.isRgb,
      cct: kelvinToRgbAndLabel(consensus.kelvin),
      rgb: consensus.rgb,
      solidCss: `rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b})`,
      surfaceAlpha: "0.18",
      glowAlpha: "0.35",
      statusSummary: "",
    };
    const grpSw = describeLiveLightSwatch(synthAura);
    const otherGroupTargets = allDashboardGroups
      .filter((g) => g.key !== grp.key)
      .map((g) => ({ groupKey: g.key, label: isZh ? g.titleZh : g.titleEn }));

    const inspectorStyle: React.CSSProperties = isUni
      ? {
          backgroundImage: `radial-gradient(135% 120% at 0% 0%, rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.22) 0%, rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.04) 68%, transparent 100%)`,
          borderColor: `rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.62)`,
          boxShadow: `0 8px 24px -6px rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.38)`,
        }
      : {};

    return (
      <div
        style={inspectorStyle}
        className="rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden transition-all duration-200"
      >
        <div style={{ height: "5px", background: isUni ? `rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b})` : "#94a3b8" }} />
        <div className="p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {isZh ? "群组总控精调面板 · Siri & Alexa 灯名同步" : "Group Studio Inspector · Siri & Alexa Light"}
              </div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {isZh ? grp.titleZh : grp.titleEn}
              </h2>
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: isUni ? `rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b})` : "#94a3b8" }}
                />
                <span>
                  {isUni
                    ? isZh
                      ? `${grpSw.name} · ${consensus.level}%`
                      : `${grpSw.name} · ${consensus.level}%`
                    : consensus.status === "diverged"
                    ? isZh
                      ? `状态不一 · ${consensus.onCount}/${consensus.totalCount} 开启`
                      : `Mixed · ${consensus.onCount}/${consensus.totalCount} On`
                    : isZh
                    ? `全部关闭 · 0/${consensus.totalCount}`
                    : `All Off · 0/${consensus.totalCount}`}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-[10.5px] text-slate-500">
                  {grp.members.length} {isZh ? "个成员分区" : "member zones"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Switch
                checked={isUni || anyOn}
                onCheckedChange={(checked) =>
                  applyGroupTileCommand(
                    grp.key,
                    grp.members,
                    { state: checked ? "ON" : "OFF" },
                    { state: checked ? "ON" : "OFF" }
                  )
                }
              />
              <button
                type="button"
                onClick={() => setInspectedGroupKey(null)}
                className="p-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                title={isZh ? "关闭面板" : "Close Inspector"}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {gSupportsColor && gSupportsCct && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/70 px-2.5 py-1.5">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                {isZh ? "群组发光模式" : "Group Light Mode"}
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-950 p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() =>
                    applyGroupTileCommand(
                      grp.key,
                      grp.members,
                      { state: "ON", kelvin: consensus.kelvin, command: "set_white" },
                      { state: "ON", kelvin: consensus.kelvin, color_mode: "color_temp" as any }
                    )
                  }
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold cursor-pointer transition ${
                    isUni && !consensus.isRgb
                      ? "bg-amber-500/25 text-amber-950 dark:text-amber-100 border border-amber-500/45 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  ☀ {isZh ? "色温白光" : "CCT"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const h = consensus.h || 30;
                    const s = Math.max(25, consensus.s || 80);
                    const rgba = hsvaToRgba({ h, s, v: 100, a: 1 });
                    applyGroupTileCommand(
                      grp.key,
                      grp.members,
                      { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b } },
                      { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any },
                      { h, s }
                    );
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-extrabold cursor-pointer transition ${
                    isUni && consensus.isRgb
                      ? "bg-cyan-500/22 text-cyan-950 dark:text-cyan-100 border border-cyan-500/45 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  🎨 {isZh ? "全彩光" : "RGB + Sat"}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <TactilePillTrack
              compact
              value={anyOn ? consensus.level : 0}
              max={100}
              trackBackground="rgba(148, 163, 184, 0.22)"
              fillBackground={
                isUni
                  ? `linear-gradient(90deg, rgba(${consensus.rgb.r},${consensus.rgb.g},${consensus.rgb.b},0.45), rgba(${consensus.rgb.r},${consensus.rgb.g},${consensus.rgb.b},0.95))`
                  : "rgba(100, 116, 139, 0.45)"
              }
              leftLabel={isZh ? "统一亮度" : "Unified Brightness"}
              rightLabel={isUni ? `${consensus.level}%` : anyOn ? `${isZh ? "均值" : "Avg"} ${consensus.level}%` : "0%"}
              onChange={(v) =>
                applyGroupTileCommand(
                  grp.key,
                  grp.members,
                  { state: v > 0 ? "ON" : "OFF", level: v },
                  { state: v > 0 ? "ON" : "OFF", level: v }
                )
              }
            />

            {gSupportsColor && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                <div className="w-full flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <span>{isZh ? "群组 2D 色盘与同步光色" : "Group 2D Wheel & Live Swatch"}</span>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    H:{consensus.h}° · S:{consensus.s}%
                  </span>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <div className="shrink-0">
                    <Wheel
                      width={142}
                      height={142}
                      color={{ h: consensus.h, s: consensus.s, v: 100, a: 1 }}
                      onChange={(col) => {
                        const nextH = ((Math.round(col.hsva.h) % 360) + 360) % 360;
                        const nextS = Math.max(0, Math.min(100, Math.round(col.hsva.s)));
                        const rgba = hsvaToRgba({ h: nextH, s: nextS, v: 100, a: 1 });
                        applyGroupTileCommand(
                          grp.key,
                          grp.members,
                          { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b } },
                          { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any },
                          { h: nextH, s: nextS }
                        );
                      }}
                    />
                  </div>

                  <div className="flex-1 min-w-[104px] rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 flex flex-col items-center text-center shadow-2xs">
                    <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                      {isZh ? "群组发光状态" : "Group Color"}
                    </div>
                    <div
                      className="w-full h-14 rounded-lg border-2 border-black/10 dark:border-white/15 transition-all duration-150"
                      style={{
                        backgroundColor: isUni ? grpSw.fillCss : "#94a3b8",
                        boxShadow: isUni ? `0 6px 18px -4px rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.65)` : "none",
                      }}
                    />
                    <div className="mt-1.5 font-extrabold text-[11px] leading-tight text-slate-900 dark:text-white truncate max-w-full">
                      {isUni ? grpSw.name : consensus.status === "diverged" ? (isZh ? "状态不一" : "Mixed State") : (isZh ? "全部关闭" : "All Off")}
                    </div>
                    <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {isUni ? `${consensus.level}% · ${grpSw.sub}` : `${consensus.onCount}/${consensus.totalCount} On`}
                    </div>
                  </div>
                </div>

                <TactilePillTrack
                  compact
                  value={consensus.s}
                  max={100}
                  thumbMode="indicator"
                  trackBackground={`linear-gradient(90deg, #ffffff 0%, hsl(${consensus.h}, 100%, 50%) 100%)`}
                  leftLabel={isZh ? "饱和度" : "Saturation"}
                  rightLabel={isUni ? `${consensus.s}%` : isZh ? "统一饱和" : "Unify Sat"}
                  onChange={(nextS) => {
                    const rgba = hsvaToRgba({ h: consensus.h, s: nextS, v: 100, a: 1 });
                    applyGroupTileCommand(
                      grp.key,
                      grp.members,
                      { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b } },
                      { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any },
                      { h: consensus.h, s: nextS }
                    );
                  }}
                />
              </div>
            )}

            {gSupportsCct && (
              <TactilePillTrack
                compact
                value={consensus.kelvin}
                max={100}
                thumbMode="indicator"
                trackBackground="linear-gradient(90deg, #bae6fd 0%, #fff8e7 50%, #f59e0b 100%)"
                leftLabel={isZh ? "白光色温" : "White Kelvin"}
                rightLabel={isUni && !consensus.isRgb ? `${consensus.kelvinLabelK}K` : isZh ? "统一色温" : "Unify CCT"}
                onChange={(kv) =>
                  applyGroupTileCommand(
                    grp.key,
                    grp.members,
                    { state: "ON", kelvin: kv },
                    { state: "ON", kelvin: kv, color_mode: "color_temp" as any }
                  )
                }
              />
            )}
          </div>

          {gSupportsColor && (
            <InspectorHardwareEffectsPanel
              isZh={isZh}
              isGroup
              activeMode={isUni ? consensus.activeMode ?? null : null}
              speedStep={groupSpeedByKey[grp.key] ?? 5}
              onSelectMode={(mNum) => activateGroupHardwareMode(grp.key, grp.members, mNum)}
              onStepSpeed={(delta) => stepGroupHardwareSpeed(grp.key, grp.members, delta)}
            />
          )}

          {otherGroupTargets.length > 0 && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                {isZh ? "复制到其他群组" : "Copy State to Group"}
              </span>
              <select
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  copyStateToTargetGroup(val, {
                    sourceLabel: isZh ? grp.titleZh : grp.titleEn,
                    isOn: anyOn,
                    level: consensus.level || 80,
                    isRgb: consensus.isRgb,
                    kelvin: consensus.kelvin,
                    h: consensus.h,
                    s: consensus.s,
                  });
                }}
                className="min-h-[36px] h-9 px-2.5 rounded-lg border border-indigo-400/50 bg-indigo-500/10 text-indigo-900 dark:text-indigo-200 text-xs font-extrabold cursor-pointer"
              >
                <option value="">{isZh ? "应用至 ▾" : "Apply to ▾"}</option>
                {otherGroupTargets.map((t) => (
                  <option key={t.groupKey} value={t.groupKey} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    → {t.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                {isZh ? `包含分区 (${grp.members.length})` : `Member Zones (${grp.members.length})`}
              </span>
              {grp.kind === "custom" && grp.customDef && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCustomGroup(grp.customDef!);
                    setCustomGroupModalOpen(true);
                  }}
                  className="text-[11px] font-extrabold text-indigo-600 hover:underline cursor-pointer"
                >
                  {isZh ? "编辑成员..." : "Edit Members..."}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {grp.members.map((m) => {
                const ma = computeLivingAura(m);
                const mzk = makeZoneKey(m.device);
                return (
                  <button
                    key={mzk}
                    type="button"
                    onClick={() => setInspectedZoneKey(mzk)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-rose-400 cursor-pointer"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: ma.isOn ? ma.solidCss : "#94a3b8" }}
                    />
                    <span>{m.device.alias}</span>
                    <span className="text-[9.5px] text-slate-400">{ma.isOn ? `${ma.level}%` : "Off"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const inspectedZoneKeyRef = React.useRef<string>("");
  inspectedZoneKeyRef.current = inspectedZoneKey || "";
  useEffect(() => { if (sectionMode) setLeftSectionTab(sectionMode); }, [sectionMode]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("mlrs-hub-area", { detail: studioAreaId }));
  }, [studioAreaId]);
  useEffect(() => {
    const onHubCmd = (e: any) => {
      const act = String(e?.detail || "");
      if (act === "add-zone") { setZoneToEdit(null); setAddZoneOpen(true); }
      else if (act === "add-group") { setEditingCustomGroup(null); setCustomGroupModalOpen(true); }
      else if (act === "setup-link") { setDashSetupMode((v) => !v); }
      else if (act === "sync-hb") { setHbSyncModalOpen(true); }
      else if (act === "catalog") { openCatalog(inspectedZoneKeyRef.current, "append"); }
      else if (act === "manage-areas") { setDashAreaModalOpen(true); }
      else if (act === "refresh-all") { window.location.reload(); }
    };
    window.addEventListener("mlrs-hub-cmd", onHubCmd as EventListener);
    return () => window.removeEventListener("mlrs-hub-cmd", onHubCmd as EventListener);
  }, []);

  const activeCustomFilterGrp = studioAreaId.startsWith("custom:")
    ? (dashHouseOrg.custom_groups || []).find((cg) => `custom:${cg.id}` === studioAreaId) || null
    : null;
  const areaFilteredLights = studioAreaId === "all"
    ? lights
    : activeCustomFilterGrp
    ? lights.filter((l) => (activeCustomFilterGrp.member_keys || []).includes(makeZoneKey(l.device)))
    : lights.filter((l) => dashHouseOrg.zone_profiles[`${l.device.device_id}:${l.device.group_id}`]?.area_id === studioAreaId);
  const activeDashArea = studioAreaId !== "all" ? dashHouseOrg.areas.find((a) => a.id === studioAreaId) || null : null;
  const activeDashTheme = activeDashArea ? AREA_ACCENT_THEMES[(activeDashArea.accent as AreaAccentKey) || "sky"] : null;
  const ActiveDashWatermark = activeDashArea?.icon ? (AREA_ICON_CATALOG[activeDashArea.icon] || AREA_ICON_CATALOG.home) : null;

  return (
    <div className={`${embeddedCockpit ? "xl:h-[calc(100vh-88px)] flex flex-col bg-transparent px-1 py-0.5 space-y-2 mlrs-compact-zones " + (showTechIds ? "mlrs-show-tech" : "mlrs-hide-tech") : "px-1 sm:px-4 lg:px-6 2xl:px-8 py-1.5 sm:py-3 space-y-2.5 sm:space-y-3"} relative overflow-hidden rounded-2xl transition-colors duration-300 w-full ${activeDashTheme ? activeDashTheme.panelTintCls : ""}`}>
      {ActiveDashWatermark && activeDashTheme && (
        <div className={`pointer-events-none select-none fixed bottom-2 right-4 z-0 ${activeDashTheme.watermarkCls}`}>
          <ActiveDashWatermark className="w-44 h-44 stroke-[1.25]" />
        </div>
      )}
      <HardwareModeStyleTag />
      {/* [MLRS_MOBILE_NO_HSCROLL_LOCK] */}
      <style>{`
        html, body { max-width: 100vw; overflow-x: hidden; }
        article select, section select, [data-no-card-select="1"] select, select[data-tile-select="1"] {
          padding-top: 0px !important;
          padding-bottom: 0px !important;
          padding-left: 6px !important;
          padding-right: 18px !important;
          height: 24px !important;
          min-height: 24px !important;
          line-height: 22px !important;
          font-size: 10.5px !important;
        }
      `}</style>
      {embeddedCockpit && (
        <style>{`
          .mlrs-compact-zones article, .mlrs-compact-zones [data-zone-tile] { padding: 10px 12px !important; }
          .mlrs-compact-zones .space-y-3 { gap: 8px !important; }
          .mlrs-compact-zones h3 { font-size: 13px !important; line-height: 1.25 !important; }
          .mlrs-hide-tech .font-mono, .mlrs-hide-tech [title*="0x"], .mlrs-hide-tech [data-tech-spec="1"] { display: none !important; }
        `}</style>
      )}

      {/* 1. Full-Bleed Responsive Command Header — Compact single-strip on mobile so Zone Cards start immediately above the fold */}
      <header className={`rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2.5 transition-all ${CRYSTAL_DOCK_BAR_CLS}`}>
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {!embeddedCockpit ? (
              <>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider bg-gradient-to-b from-cyan-600 to-teal-700 text-white">
                  MIBOXER
                </span>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
                  {isZh ? "智能灯光控制台" : "Lighting Studio"}
                </h1>
              </>
            ) : (
              <div className="inline-flex items-center rounded-xl border border-slate-300/80 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-900/80 p-0.5 gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setLeftSectionTab("zones")}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center whitespace-nowrap transition cursor-pointer ${
                    leftSectionTab === "zones"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  }`}
                >
                  💡 {isZh ? `灯具分区 (${areaFilteredLights.length})` : `Zone Lights (${areaFilteredLights.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setLeftSectionTab("groups")}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center whitespace-nowrap transition cursor-pointer ${
                    leftSectionTab === "groups"
                      ? "backdrop-blur-sm bg-indigo-500/18 text-indigo-900 dark:text-indigo-100 border border-indigo-400/50 shadow-2xs"
                      : "text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10"
                  }`}
                >
                  ✨ {isZh ? `灯光群组 (${visibleDashboardGroups.length})` : `Light Groups (${visibleDashboardGroups.length})`}
                </button>
              </div>
            )}
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <span className={`w-1.5 h-1.5 rounded-full ${activeOnCount > 0 ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
              {isZh ? `${activeOnCount}/${lights.length} 开启` : `${activeOnCount}/${lights.length} On`}
            </span>

            {lights.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap sm:ml-2 sm:pl-2.5 sm:border-l border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => applyGroupTileCommand(`group:${studioAreaId}`, areaFilteredLights, { state: "ON" }, { state: "ON" })}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer hover:opacity-90"
                >
                  <Power size={10} />
                  {isZh ? "全开" : "All On"}
                </button>
                <button
                  type="button"
                  onClick={() => applyGroupTileCommand(`group:${studioAreaId}`, areaFilteredLights, { state: "OFF" }, { state: "OFF" })}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer hover:opacity-90"
                >
                  <Power size={10} />
                  {isZh ? "全关" : "All Off"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyGroupTileCommand(
                      `group:${studioAreaId}`,
                      areaFilteredLights,
                      { state: "ON", level: 70, kelvin: 95 },
                      { state: "ON", level: 70, kelvin: 95, color_mode: "color_temp" as any }
                    )
                  }
                  className="hidden sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 cursor-pointer hover:opacity-90"
                >
                  <Sun size={10} />
                  {isZh ? "全屋暖光" : "2700K"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyGroupTileCommand(
                      `group:${studioAreaId}`,
                      areaFilteredLights,
                      { state: "ON", level: 100, kelvin: 5 },
                      { state: "ON", level: 100, kelvin: 5, color_mode: "color_temp" as any }
                    )
                  }
                  className="hidden sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70 cursor-pointer hover:opacity-90"
                >
                  <Sparkles size={10} />
                  {isZh ? "全屋日光" : "Daylight"}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap ml-auto">
            <Button
              variant="outline"
              size="sm"
              style={{ display: embeddedCockpit && leftSectionTab !== "groups" ? "none" : undefined }}
              onClick={() => {
                setEditingCustomGroup(null);
                setCustomGroupModalOpen(true);
              }}
              title={isZh ? "创建自定义多分区联动总控磁贴（同时导出为 Siri / Alexa 灯光）" : "Create a custom multi-zone Group Tile (also exposed as a Light to Siri & Alexa)"}
              className="min-h-[34px] h-8 px-3 text-xs gap-1 whitespace-nowrap border-indigo-300 dark:border-indigo-800 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-900 dark:text-indigo-200 font-bold"
            >
              <Layers size={12} />
              {isZh ? "+ 群组" : "+ Group"}
            </Button>
            <Button
              size="sm"
              style={{ display: embeddedCockpit ? "none" : undefined }}
              onClick={() => { setZoneToEdit(null); setAddZoneOpen(true); }}
              className="min-h-[34px] h-8 px-3 text-xs gap-1 whitespace-nowrap bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 text-white font-bold"
            >
              <Plus size={13} />
              {isZh ? "+ 分区" : "+ Zone"}
            </Button>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100/80 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setViewMode("tiles")}
                className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer ${
                  viewMode === "tiles" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500"
                }`}
              >
                <LayoutGrid size={12} />
                {isZh ? "磁贴" : "Tiles"}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("classic")}
                className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer ${
                  viewMode === "classic" ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500"
                }`}
              >
                <List size={12} />
                {isZh ? "列表" : "List"}
              </button>
            </div>

            <div className={embeddedCockpit ? "hidden" : "relative"} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setAdminMenuOpen((v) => !v)}
                className={`h-7 px-2.5 rounded-lg text-xs font-extrabold border inline-flex items-center gap-1 cursor-pointer transition ${
                  dashSetupMode || adminMenuOpen
                    ? "backdrop-blur-sm bg-sky-500/16 text-sky-900 dark:text-sky-100 border-sky-400/55 border-slate-900"
                    : "bg-white/85 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400"
                }`}
              >
                <Settings2 size={12} />
                <span>{isZh ? "工具 ▾" : "Tools ▾"}</span>
              </button>
              {adminMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 z-50 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setDashSetupMode((v) => !v); setAdminMenuOpen(false); }}
                    className={`h-8 px-2.5 rounded-lg text-xs font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition ${
                      dashSetupMode
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-white/80 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400"
                    }`}
                  >
                    <Settings2 size={13} />
                    {isZh ? (dashSetupMode ? "完成配置" : "分区配置 / 对码") : (dashSetupMode ? "Done Setup" : "Setup & Link")}
                  </button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setAdminMenuOpen(false); setHbSyncModalOpen(true); }}
                    title={isZh ? "更新 Mi-Light Studio Hub (HB) 与 Home Assistant 配置" : "Update HB Plugin Configuration & HA Discovery"}
                    className="h-8 px-2.5 text-xs justify-start gap-1.5 border-cyan-400/50 dark:border-cyan-700 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-900 dark:text-cyan-200 font-bold"
                  >
                    🔄 {isZh ? "更新 HB / HA 配置" : "Update HB Config"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setAdminMenuOpen(false); openCatalog(inspectedZoneKey || zoneOptions[0]?.zoneKey || "", "append"); }}
                    className="h-8 px-2.5 text-xs justify-start gap-1.5 border-sky-300 dark:border-sky-800 text-sky-800 dark:text-sky-300 font-bold"
                  >
                    <Layers size={13} />
                    {isZh ? `灯具库 (${ENRICHED_24GHZ_CATALOG.length})` : `Catalog (${ENRICHED_24GHZ_CATALOG.length})`}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="md:mt-2 md:pt-2 md:border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-1.5">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar w-full py-0.5">
            {lights.length > 0 && (
              <div className="flex md:hidden items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => applyGroupTileCommand(`group:${studioAreaId}`, areaFilteredLights, { state: "ON" }, { state: "ON" })}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs whitespace-nowrap font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35 cursor-pointer"
                >
                  <Power size={11} />
                  {isZh ? "全开" : "All On"}
                </button>
                <button
                  type="button"
                  onClick={() => applyGroupTileCommand(`group:${studioAreaId}`, areaFilteredLights, { state: "OFF" }, { state: "OFF" })}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs whitespace-nowrap font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300/60 dark:border-slate-700 cursor-pointer"
                >
                  <Power size={11} />
                  {isZh ? "全关" : "Off"}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setStudioAreaId("all")}
              className={`min-h-[36px] inline-flex items-center shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                studioAreaId === "all" ? CRYSTAL_ALL_ACTIVE_CLS : CRYSTAL_ALL_IDLE_CLS
              }`}
            >
              💡 {isZh ? "全部区域" : "All Areas"} ({lights.length})
            </button>
            <div className={`${embeddedCockpit ? "inline-flex md:hidden" : "inline-flex"} items-center rounded-xl border border-slate-300/80 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-900/80 p-0.5 gap-0.5 shrink-0`}>
              <button
                type="button"
                onClick={() => setLeftSectionTab("zones")}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center whitespace-nowrap transition cursor-pointer ${
                  leftSectionTab === "zones"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                💡 {isZh ? `灯具分区 (${areaFilteredLights.length})` : `Zone Lights (${areaFilteredLights.length})`}
              </button>
              <button
                type="button"
                onClick={() => setLeftSectionTab("groups")}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center whitespace-nowrap transition cursor-pointer ${
                  leftSectionTab === "groups"
                    ? "backdrop-blur-sm bg-cyan-500/20 text-cyan-950 dark:text-cyan-100 border border-cyan-500/50 shadow-2xs"
                    : "text-cyan-800 dark:text-cyan-300 hover:bg-cyan-500/10"
                }`}
              >
                ✨ {isZh ? `灯光群组 (${visibleDashboardGroups.length})` : `Light Groups (${visibleDashboardGroups.length})`}
              </button>
            </div>
            {dashHouseOrg.areas.map((ar) => {
              const zCnt = lights.filter((l) => dashHouseOrg.zone_profiles[`${l.device.device_id}:${l.device.group_id}`]?.area_id === ar.id).length;
              const active = studioAreaId === ar.id;
              const IconComp = AREA_ICON_CATALOG[ar.icon || "home"] || AREA_ICON_CATALOG.home;
              const theme = AREA_ACCENT_THEMES[(ar.accent as AreaAccentKey) || "sky"];
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setStudioAreaId(ar.id)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer ${
                    active ? theme.tabActiveCls : theme.tabIdleCls
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-none">{localizeAreaName(ar, isZh)}{zCnt > 0 ? ` · ${formatZoneCountLabel(zCnt, isZh)}` : ""}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setDashAreaModalOpen(true)}
              style={{ display: embeddedCockpit ? "none" : undefined }}
              className="min-h-[34px] inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-lg text-xs font-bold border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {isZh ? "+ 管理群组" : "+ Groups"}
            </button>
          </div>
        </div>
      </header>

      <div className={embeddedCockpit ? "mlrs-left-scroll-body flex-1 min-h-0 overflow-y-auto pr-1 space-y-3" : "space-y-3"}>
      
      <style id="mlrs-hue-responsive-tile-css">{`
        :root { --mlrs-zone-cols: repeat(auto-fill, minmax(min(100%, 265px), 1fr)); }
        @media (max-width: 740px) {
          :root { --mlrs-zone-cols: repeat(2, minmax(0, 1fr)); }
          .mlrs-hue-live-grid { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 8px !important; }
        }
        @media (min-width: 741px) and (max-width: 1199px) {
          :root { --mlrs-zone-cols: repeat(3, minmax(0, 1fr)); }
          .mlrs-hue-live-grid { display: grid !important; grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 10px !important; }
        }
        @media (pointer: coarse) {
          select[data-tile-select="1"], select[data-no-card-select="1"] {
            min-height: 38px !important;
            font-size: 16px !important;
            padding-left: 8px !important;
            padding-right: 22px !important;
          }
        }
      `}</style>
      {/* 2. Adaptive Full-Screen Grid (Scales from 1-col Mobile Portrait -> 2/3-col Landscape/Tablet -> 4-col HD -> 5/6-col 4K!) */}
      {viewMode === "classic" ? (
        <LightList />
      ) : lightStates.isLoading ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "var(--mlrs-zone-cols, repeat(auto-fill, minmax(min(100%, 265px), 1fr)))",
            gap: "12px",
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Skeleton key={n} className="h-[168px] w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/85 dark:border-slate-800/90 bg-white/55 dark:bg-slate-950/45 backdrop-blur-md p-2.5 sm:p-3.5 shadow-xs">
          <div
            className={`grid gap-3.5 items-start ${
              inspectedLight || inspectedGroup
                ? "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_344px] xl:grid-cols-[minmax(0,1fr)_368px]"
                : "grid-cols-1"
            }`}
          >
            <div className="space-y-4 min-w-0">
              {/* SECTION A: DEDICATED LIGHT GROUPS COMMAND DECK (Visually Separated from Individual Zones!) */}
              {leftSectionTab === "groups" && (
                <section className="rounded-2xl border border-indigo-200/75 dark:border-indigo-900/55 bg-gradient-to-br from-indigo-500/[0.05] via-slate-500/[0.02] to-sky-500/[0.04] p-2.5 sm:p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md backdrop-blur-sm bg-indigo-500/18 text-indigo-900 dark:text-indigo-100 border border-indigo-400/50 shadow-2xs">
                        <Layers size={12} />
                      </span>
                      <h2 className="text-xs sm:text-[13px] font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                        {isZh ? "灯光群组总控" : "Light Groups"}
                      </h2>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        · {visibleDashboardGroups.length} {isZh ? "个群组 · 多分区同步总控" : "groups · multi-zone master control"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCustomGroup(null);
                        setCustomGroupModalOpen(true);
                      }}
                      className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} />
                      {isZh ? "新建群组" : "New Group"}
                    </button>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 272px), 1fr))",
                      gap: "12px",
                    }}
                  >
            {visibleDashboardGroups.map((grp) => {
              const gKey = grp.key;
              const gMode: TrackMode = groupTrackMode[gKey] || "bri";
              const consensus = evaluateGroupConsensus(
                grp.members,
                computeLivingAura,
                groupActivationStamp[gKey] || null
              );
              const gSupportsColor = grp.members.some((l) => {
                const rs = (stacksByZone[makeZoneKey(l.device)] || [])
                  .map((e) => catalogBySku.get(e.sku.toUpperCase()))
                  .filter(Boolean) as EnrichedCatalogFixture[];
                return getEffectiveCaps(l, rs).color;
              });
              const gSupportsCct = grp.members.some((l) => {
                const rs = (stacksByZone[makeZoneKey(l.device)] || [])
                  .map((e) => catalogBySku.get(e.sku.toUpperCase()))
                  .filter(Boolean) as EnrichedCatalogFixture[];
                return getEffectiveCaps(l, rs).colorTemp;
              });
              const subsetApplyTargets =
                grp.kind !== "all"
                  ? allDashboardGroups
                      .filter((other) => other.key !== grp.key)
                      .map((other) => ({ groupKey: other.key, label: isZh ? other.titleZh : other.titleEn }))
                  : [];

              const grpActiveModeSpec = consensus.status === "unified_on" ? getHardwareModeSpec(consensus.activeMode) : null;
              const tileGrpSwatch = describeLiveLightSwatch({
                isOn: consensus.onCount > 0,
                level: consensus.level || 80,
                activeMode: consensus.activeMode ?? null,
                modeSpec: grpActiveModeSpec,
                speedStep: groupSpeedByKey[gKey] ?? 5,
                modeDurationSec: grpActiveModeSpec ? computeModeCycleDurationSec(grpActiveModeSpec, groupSpeedByKey[gKey] ?? 5) : 3.5,
                hsv: { h: consensus.h, s: consensus.s },
                isRgb: consensus.isRgb,
                cct: kelvinToRgbAndLabel(consensus.kelvin),
                rgb: consensus.rgb,
                solidCss: `rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b})`,
                surfaceAlpha: "0.18",
                glowAlpha: "0.35",
                statusSummary: "",
              });

              return (
                <ConsensusGroupMasterTile
                  key={gKey}
                  groupKey={gKey}
                  titleEn={grp.titleEn}
                  titleZh={grp.titleZh}
                  swatchName={tileGrpSwatch.name}
                  swatchFillCss={tileGrpSwatch.fillCss}
                  isZh={isZh}
                  isInspected={inspectedGroupKey === gKey}
                  onInspectToggle={() => {
                    setInspectedZoneKey(null);
                    setInspectedGroupKey((prev) => (prev === gKey ? null : gKey));
                  }}
                  isCustom={grp.kind === "custom"}
                  onEditCustomGroup={
                    grp.customDef
                      ? () => {
                          setEditingCustomGroup(grp.customDef!);
                          setCustomGroupModalOpen(true);
                        }
                      : undefined
                  }
                  onDeleteCustomGroup={
                    grp.customDef ? () => handleDeleteCustomGroup(grp.customDef!.id) : undefined
                  }
                  applyTargets={subsetApplyTargets}
                  onApplyToGroup={(targetKey) =>
                    copyStateToTargetGroup(targetKey, {
                      sourceLabel: isZh ? grp.titleZh : grp.titleEn,
                      isOn: consensus.onCount > 0,
                      level: consensus.level || 80,
                      isRgb: consensus.isRgb,
                      kelvin: consensus.kelvin,
                      h: consensus.h,
                      s: consensus.s,
                    })
                  }
                  members={grp.members}
                  consensus={consensus}
                  supportsColor={gSupportsColor}
                  supportsCct={gSupportsCct}
                  speedStep={groupSpeedByKey[gKey] ?? 5}
                  onSelectGroupMode={(mNum) => activateGroupHardwareMode(gKey, grp.members, mNum)}
                  onStepGroupSpeed={(delta) => stepGroupHardwareSpeed(gKey, grp.members, delta)}
                  trackMode={gMode}
                  onTrackModeChange={(m) => setGroupTrackMode((p) => ({ ...p, [gKey]: m }))}
                  onApplyGroupCommand={(patch, opt, hsvOvr) =>
                    applyGroupTileCommand(gKey, grp.members, patch, opt, hsvOvr)
                  }
                  presets={HUB_BUILT_IN_PRESETS}
                  renderSliderTrack={({ trackMode: tm, consensus: cs }) => {
                    const isUni = cs.status === "unified_on";
                    if (tm === "cct") {
                      return (
                        <TactilePillTrack
                          compact
                          value={cs.kelvin}
                          max={100}
                          thumbMode="indicator"
                          trackBackground="linear-gradient(90deg, #bae6fd 0%, #fff8e7 50%, #f59e0b 100%)"
                          leftLabel={isZh ? "色温" : "CCT"}
                          rightLabel={isUni && !cs.isRgb ? `${cs.kelvinLabelK}K` : `${cs.kelvinLabelK}K`}
                          onChange={(kv) =>
                            applyGroupTileCommand(
                              gKey,
                              grp.members,
                              { state: "ON", kelvin: kv },
                              { state: "ON", kelvin: kv, color_mode: "color_temp" as any }
                            )
                          }
                        />
                      );
                    }
                    if (tm === "hue") {
                      return (
                        <TactilePillTrack
                          compact
                          value={cs.h}
                          max={360}
                          thumbMode="indicator"
                          trackBackground="linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)"
                          leftLabel={isZh ? "光谱色相" : "Hue"}
                          rightLabel={isUni ? `${cs.h}°` : isZh ? "统一色相" : "Unify Hue"}
                          onChange={(nextH) => {
                            const rgba = hsvaToRgba({ h: nextH, s: cs.s || 85, v: 100, a: 1 });
                            applyGroupTileCommand(
                              gKey,
                              grp.members,
                              { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b } },
                              { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any },
                              { h: nextH, s: cs.s || 85 }
                            );
                          }}
                        />
                      );
                    }
                    if (tm === "sat") {
                      return (
                        <TactilePillTrack
                          compact
                          value={cs.s}
                          max={100}
                          thumbMode="indicator"
                          trackBackground={`linear-gradient(90deg, #ffffff 0%, hsl(${cs.h}, 100%, 50%) 100%)`}
                          leftLabel={isZh ? "色彩饱和" : "Sat"}
                          rightLabel={isUni ? `${cs.s}%` : isZh ? "统一饱和" : "Unify Sat"}
                          onChange={(nextS) => {
                            const rgba = hsvaToRgba({ h: cs.h, s: nextS, v: 100, a: 1 });
                            applyGroupTileCommand(
                              gKey,
                              grp.members,
                              { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b } },
                              { state: "ON", color: { r: rgba.r, g: rgba.g, b: rgba.b }, color_mode: "rgb" as any },
                              { h: cs.h, s: nextS }
                            );
                          }}
                        />
                      );
                    }
                    return (
                      <TactilePillTrack
                        compact
                        value={cs.onCount > 0 ? cs.level : 0}
                        max={100}
                        trackBackground="rgba(148, 163, 184, 0.22)"
                        fillBackground={
                          isUni
                            ? `linear-gradient(90deg, rgba(${cs.rgb.r},${cs.rgb.g},${cs.rgb.b},0.45), rgba(${cs.rgb.r},${cs.rgb.g},${cs.rgb.b},0.95))`
                            : "rgba(100, 116, 139, 0.45)"
                        }
                        leftLabel={isZh ? "亮度" : "Bri"}
                        rightLabel={
                          isUni
                            ? `${cs.level}%`
                            : cs.onCount > 0
                            ? `${isZh ? "均值" : "Avg"} ${cs.level}%`
                            : "0%"
                        }
                        onChange={(v) =>
                          applyGroupTileCommand(
                            gKey,
                            grp.members,
                            { state: v > 0 ? "ON" : "OFF", level: v },
                            { state: v > 0 ? "ON" : "OFF", level: v }
                          )
                        }
                      />
                    );
                  }}
                />
              );
            })}
                  </div>
                </section>
              )}

              {/* SECTION B: INDIVIDUAL LIGHTING ZONES */}
              {/* [MLRS_EXCLUSIVE_ZONES_SECTION_GATE] */}
              {leftSectionTab !== "groups" && (
              <section className="space-y-2">
                <div style={{ display: leftSectionTab === "groups" ? "none" : undefined }} className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <LampCeiling size={14} className="text-cyan-700 dark:text-cyan-300" />
                    <h2 className="text-xs sm:text-[13px] font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                      {isZh ? "独立灯光分区" : "Lighting Zones"}
                    </h2>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      · {formatZoneCountLabel(areaFilteredLights.length, isZh)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setZoneToEdit(null); setAddZoneOpen(true); }}
                    className="lg-pill min-h-[36px] px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap backdrop-blur-md bg-white/80 dark:bg-slate-800/80 text-cyan-900 dark:text-cyan-100 border border-white/85 dark:border-cyan-400/35 hover:bg-cyan-500/15 transition cursor-pointer"
                    title={isZh ? "新建并配对 2.4 GHz 灯具分区" : "Add & Pair a new 2.4 GHz Mi-Light bulb zone"}
                  >
                    <span>{isZh ? "＋ 配对新灯" : "+ Pair Light"}</span>
                  </button>
                </div>

                {lights.length === 0 && (
                  <div className="lg-tile rounded-2xl border border-cyan-500/35 bg-white/80 dark:bg-slate-900/75 p-4 space-y-3">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      ✨ {isZh ? "欢迎使用 Mi-Boxer 2.4GHz 空间工坊 — 选择起步方式" : "Welcome to Mi-Boxer Hub — Choose Your Starting Path"}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => { setZoneToEdit(null); setAddZoneOpen(true); }}
                        className="min-h-[44px] text-left p-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 transition cursor-pointer"
                      >
                        <div className="text-xs font-extrabold text-cyan-900 dark:text-cyan-200">💡 {isZh ? "1. 配对 2.4G 灯具分区" : "1. Pair 2.4G Bulb Zone"}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{isZh ? "通电 3 秒内点击对码，快速接管灯光" : "Link a Mi-Light bulb in 3 seconds with blink confirmation"}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => { window.location.hash = "#/remotes"; }}
                        className="min-h-[44px] text-left p-3 rounded-xl border border-cyan-500/40 bg-white/80 dark:bg-slate-800/80 hover:bg-cyan-500/15 transition cursor-pointer"
                      >
                        <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">📡 {isZh ? "2. 抓包配对实体遥控器" : "2. Sniff Physical Remote"}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{isZh ? "按一下实体按键，自动识别 Hex ID 与型号" : "Press any key on a physical B8/FUT089 to auto-detect ID"}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => { window.location.hash = "#/remotes?view=stencils"; }}
                        className="min-h-[44px] text-left p-3 rounded-xl border border-cyan-500/40 bg-white/80 dark:bg-slate-800/80 hover:bg-cyan-500/15 transition cursor-pointer"
                      >
                        <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">✨ {isZh ? "3. 创建虚拟遥控贴膜" : "3. Create Virtual Stencil"}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{isZh ? "无需实体硬件，立即设计并测试专属面板贴膜" : "Design & dry-run a custom panel stencil before hardware arrives"}</div>
                      </button>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: embeddedCockpit ? "repeat(auto-fill, minmax(min(100%, 216px), 1fr))" : "repeat(auto-fill, minmax(min(100%, 256px), 1fr))",
                    gap: embeddedCockpit ? "9px" : "12px",
                  }}
                 className="mlrs-hue-live-grid">
            {areaFilteredLights.map((light) => {
              const zKey = makeZoneKey(light.device);
              const isInspected = inspectedZoneKey === zKey;
              const aura = computeLivingAura(light);

              const resolvedStack = (stacksByZone[zKey] || [])
                .map((entry) => ({ entry, hw: catalogBySku.get(entry.sku.toUpperCase()) }))
                .filter((x) => Boolean(x.hw)) as Array<{ entry: ZoneFixtureEntry; hw: EnrichedCatalogFixture }>;

              const primaryHw = resolvedStack[0]?.hw;
              const totalQty = resolvedStack.reduce((s, x) => s + x.entry.qty, 0);
              const totalWatts = resolvedStack.reduce(
                (s, x) => s + parseNumericSpec(x.hw.keySpecs?.power) * x.entry.qty,
                0
              );

              const rawCaps = getEffectiveCaps(light, resolvedStack.map((x) => x.hw));
              const zProf = dashHouseOrg.zone_profiles[`${light.device.device_id}:${light.device.group_id}`] || { mode: "rgb_cct", area_id: "" };
              const hasMultiCtrl = stackHasMultiModeController(resolvedStack);
              const caps = hasMultiCtrl
                ? {
                    brightness: true,
                    color: zProf.mode !== "cct" && zProf.mode !== "dimmer",
                    colorTemp: zProf.mode === "rgb_cct" || zProf.mode === "cct",
                  }
                : rawCaps;
              const rawTrackMode = trackModeByZone[zKey] || "bri";
              const trackMode: TrackMode =
                rawTrackMode === "cct" && !caps.colorTemp
                  ? "bri"
                  : (rawTrackMode === "hue" || rawTrackMode === "sat") && !caps.color
                  ? "bri"
                  : rawTrackMode;

              const availableBuiltIns = HUB_BUILT_IN_PRESETS.filter((p) => {
                if (p.needsColor && !caps.color) return false;
                if (p.needsCct && !caps.colorTemp) return false;
                return true;
              });
              const userPresets = customPresetsByZone[zKey] || [];

              const cardStyle: React.CSSProperties = aura.isOn
                ? {
                    backgroundImage: `radial-gradient(130% 115% at 0% 0%, rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, ${aura.surfaceAlpha}) 0%, rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.03) 68%, transparent 100%)`,
                    borderColor: isInspected
                      ? "#0e7490"
                      : `rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.58)`,
                    boxShadow: `inset 0 2px 1.5px rgba(255,255,255,0.84), 0 8px 20px -6px rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, ${aura.glowAlpha})`,
                  }
                : {
                    borderColor: isInspected ? "#0e7490" : undefined,
                  };
              const meniscusScale = aura.isOn ? Math.max(0.04, (Number(aura.level || 0) / 100)) : 0;
              const meniscusBg = aura.isOn
                ? `linear-gradient(90deg, rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.08) 0%, rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.24) 100%)`
                : "transparent";
              const orbBg = aura.isOn
                ? `radial-gradient(circle at 34% 26%, rgba(255,255,255,0.95) 0%, rgba(${aura.rgb.r},${aura.rgb.g},${aura.rgb.b},0.92) 48%, rgba(${Math.max(0,aura.rgb.r-45)},${Math.max(0,aura.rgb.g-45)},${Math.max(0,aura.rgb.b-35)},0.98) 100%)`
                : `radial-gradient(circle at 34% 26%, rgba(255,255,255,0.62) 0%, rgba(148,163,184,0.34) 60%, rgba(71,85,105,0.48) 100%)`;
              const orbGlow = aura.isOn
                ? `0 0 22px rgba(${aura.rgb.r},${aura.rgb.g},${aura.rgb.b},0.62), inset 0 2px 3px rgba(255,255,255,0.92), inset 0 -3px 6px rgba(15,23,42,0.28)`
                : `inset 0 2px 2px rgba(255,255,255,0.65), 0 3px 8px rgba(15,23,42,0.16)`;

              const chText = isZh ? `通道${light.device.group_id}` : `Ch${light.device.group_id}`;
              const hwSummaryLine =
                resolvedStack.length > 0
                  ? resolvedStack
                      .map((x) => `${x.entry.qty > 1 ? `${x.entry.qty}×` : ""}${x.hw.sku}`)
                      .join("+") + (totalWatts > 0 ? ` · ${Math.round(totalWatts * 10) / 10}W` : "")
                  : isZh
                  ? "+ 绑定灯具"
                  : "+ Assign Light";

              const tileCapKind = caps.color && caps.colorTemp ? "rgb_cct" : caps.color ? "rgbw" : caps.colorTemp ? "cct" : "dimmer";
              return (
                <article
                  key={light.device.id ?? zKey}
                  data-light-tile="1"
                  data-cap-kind={tileCapKind}
                  style={cardStyle}
                  onClick={(e) => {
                    const el = e.target as HTMLElement;
                    if (el.closest('button, [role="switch"], input, select, a, [data-no-card-select="1"]')) return;
                    if (typeof window !== "undefined" && window.innerWidth < 768) {
                      sendZoneCommand(
                        light,
                        { state: aura.isOn ? "OFF" : "ON" },
                        { state: aura.isOn ? "OFF" : "ON" }
                      );
                    } else {
                      setInspectedZoneKey(zKey);
                    }
                  }}
                  className={`relative overflow-hidden lg-tile border p-2.5 flex flex-col justify-between gap-1.5 transition-all duration-150 cursor-pointer ${
                    isInspected ? "ring-2 ring-cyan-500/50 " : "hover:border-cyan-400/50 "
                  }${
                    aura.isOn
                      ? "bg-white/64 dark:bg-slate-900/66"
                      : "bg-white/40 dark:bg-slate-900/46 border-white/75 dark:border-cyan-400/20"
                  }`}
                >
                  {aura.isOn && (
                    <div
                      aria-hidden="true"
                      className="lg-scrub-fill"
                      style={{ opacity: Math.min(0.65, Math.max(0.22, meniscusScale * 0.65)), background: meniscusBg }}
                    />
                  )}
                  {/* Row 1: Hue / Apple Home Mobile Grid (<640px: Top Icon+Tune bar, Full-Width Title below) | sm+: Inline Row */}
                  <div className="relative z-10 grid grid-cols-[1fr_auto] xl:flex xl:items-start xl:justify-between gap-x-2 gap-y-1.5">
                    <div className="contents xl:flex xl:flex-1 xl:items-center xl:gap-2.5 xl:min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          if (typeof window !== "undefined" && window.innerWidth < 768) {
                            e.stopPropagation();
                            sendZoneCommand(light, { state: aura.isOn ? "OFF" : "ON" }, { state: aura.isOn ? "OFF" : "ON" });
                          } else {
                            setInspectedZoneKey(zKey);
                          }
                        }}
                        title={isZh ? "轻触开关 · 右侧按钮精细调光" : "Tap to toggle · Use sliders icon to tune"}
                        style={
                          aura.isOn
                            ? {
                                backgroundColor: `rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.22)`,
                                borderColor: `rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.6)`,
                                boxShadow: `0 0 10px rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.3)`,
                              }
                            : undefined
                        }
                        className="hidden sm:flex relative w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 items-center justify-center p-1 shrink-0 cursor-pointer transition"
                      >
                        {primaryHw ? (
                          <img
                            src={primaryHw.imageUrl || primaryHw.thumb}
                            alt={primaryHw.sku}
                            onError={(e) => {
                              if (primaryHw.thumb && e.currentTarget.src !== primaryHw.thumb) {
                                e.currentTarget.src = primaryHw.thumb;
                              }
                            }}
                            className="w-full h-full object-contain rounded bg-white/90"
                          />
                        ) : (
                          <LampCeiling size={18} style={{ color: aura.isOn ? aura.solidCss : "#94a3b8" }} />
                        )}
                        {totalQty > 1 && (
                          <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-slate-900 text-white text-[9px] font-extrabold leading-tight">
                            {totalQty}×
                          </span>
                        )}
                      </button>

                      <div className="col-span-2 order-3 xl:order-none xl:flex-1 min-w-0 w-full">
                        <div
                          className="text-left font-extrabold text-[13.5px] xl:text-[13px] leading-snug text-slate-900 dark:text-slate-50 truncate xl:whitespace-normal xl:line-clamp-2 block w-full max-w-full"
                        >
                          {light.device.alias}
                        </div>
                        {(() => {
                          const tileSw = describeLiveLightSwatch(aura);
                          return (
                            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mt-0.5 flex flex-wrap items-center gap-1">
                              <span
                                title={`${tileSw.name} (${tileSw.hex})`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-black/15 dark:border-white/15 bg-white/90 dark:bg-slate-900/90 shadow-2xs shrink-0"
                              >
                                <span
                                  className="w-3.5 h-3.5 rounded-[4px] border border-black/20 dark:border-white/20 shrink-0"
                                  style={{
                                    backgroundColor: tileSw.fillCss,
                                    boxShadow: aura.isOn ? `0 0 8px rgba(${aura.rgb.r}, ${aura.rgb.g}, ${aura.rgb.b}, 0.65)` : "none",
                                  }}
                                />
                                <span className="text-[10px] font-extrabold text-slate-900 dark:text-slate-100 leading-none">
                                  {tileSw.name}
                                </span>
                              </span>
                              <span className="truncate text-[10.5px] text-slate-700 dark:text-slate-200">
                                {aura.isOn
                                  ? (aura.isRgb ? `${aura.hsv.h}°` : `${aura.cct.k}K`)
                                  : (isZh ? "已关" : "Off")}
                              </span>
                              {caps.color && caps.colorTemp ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInspectedZoneKey(zKey);
                                    flipZoneColorMode(light, aura);
                                  }}
                                  title={isZh ? "点击切换 色温白光 / 全彩光 模式" : "Click to switch between White CCT & RGB Color+Sat"}
                                  className={`hidden md:inline-flex items-center min-h-[36px] px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border cursor-pointer transition shrink-0 lg-pill ${
                                    aura.isRgb
                                      ? "bg-cyan-500/18 dark:bg-cyan-950/85 text-cyan-950 dark:text-cyan-100 border-cyan-500/45 hover:bg-cyan-500/28"
                                      : "bg-amber-500/20 dark:bg-amber-950/85 text-amber-950 dark:text-amber-100 border-amber-500/45 hover:bg-amber-500/30"
                                  }`}
                                >
                                  {aura.isRgb ? (isZh ? "全彩光" : "RGB+Sat") : (isZh ? "色温白光" : "CCT")}
                                </button>
                              ) : zProf.mode === "rgbw" ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInspectedZoneKey(zKey);
                                    flipZoneColorMode(light, aura);
                                  }}
                                  title={
                                    isZh
                                      ? "🟢 四路 RGBW 智能模式 (PR5)：点击切换「彩光混白」与「W 纯白通道」（色温指令自动转为纯白）"
                                      : "🟢 4ch RGBW Smart Mode (PR5): Click to toggle RGB+W Color vs Pure White channel (Kelvin CCT auto-routes to Pure White)"
                                  }
                                  className={`hidden md:inline-flex items-center min-h-[30px] px-2 py-0.5 rounded-md text-[10.5px] font-extrabold border cursor-pointer transition shrink-0 ${
                                    aura.isRgb
                                      ? "bg-emerald-500/20 text-emerald-950 dark:text-emerald-200 border-emerald-500/50 hover:bg-emerald-500/30"
                                      : "bg-amber-500/20 text-amber-950 dark:text-amber-200 border-amber-500/50 hover:bg-amber-500/30"
                                  }`}
                                >
                                  {aura.isRgb
                                    ? (isZh ? "🟢 RGBW · 彩光+W" : "🟢 RGBW · Color+W")
                                    : (isZh ? "🟢 RGBW · 纯白W" : "🟢 RGBW · Pure W")}
                                </button>
                              ) : (
                                <span
                                  className={`hidden md:inline-flex items-center min-h-[30px] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${
                                    caps.color
                                      ? "bg-cyan-500/15 text-cyan-900 dark:text-cyan-200 border-cyan-500/35"
                                      : caps.colorTemp
                                      ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/35"
                                      : "bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-slate-700"
                                  }`}
                                >
                                  {caps.color ? (isZh ? "全彩光" : "RGB+Sat") : caps.colorTemp ? (isZh ? "色温白光" : "CCT") : (isZh ? "单色调光" : "Dimmer")}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        <div
                          onClick={(e) => {
                            if (resolvedStack.length === 0) {
                              e.stopPropagation();
                              openCatalog(zKey, "append");
                            }
                          }}
                          className="hidden sm:block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 truncate max-w-full"
                        >
                          {hwSummaryLine} · {chText}{zProf.mode === "rgbw" ? (isZh ? " · 4路RGBW(色温转纯白)" : " · 4ch RGBW (Auto CCT→W)") : ""}
                        </div>
                      </div>
                    </div>

                    <div className="order-2 sm:order-none justify-self-end flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-color-trigger="1"
                        onClick={(e) => { e.stopPropagation(); setInspectedZoneKey(isInspected ? null : zKey); }}
                        aria-label={caps.color ? (isZh ? "打开彩光色盘、色温与夜灯" : "Color wheel, Kelvin & Nightlight") : (isZh ? "打开色温与夜灯" : "Kelvin & Nightlight")}
                        title={isZh ? "打开色盘、色温、夜灯与对码" : "Color Wheel, Kelvin, Nightlight & Pair"}
                        className={`lg-pill lg-spec-btn ${caps.color ? "spec-rgb" : caps.colorTemp ? "spec-cct" : "spec-dim"} border cursor-pointer transition ${
                          isInspected
                            ? "bg-cyan-700 border-cyan-400"
                            : "bg-white/85 dark:bg-slate-800/90 border-white/85 dark:border-cyan-400/35 hover:border-cyan-400"
                        }`}
                      >
                        <span className="lg-spec-ring" aria-hidden="true">
                          <span className="lg-spec-dot" style={{ backgroundColor: aura.isOn ? aura.solidCss : "#94a3b8" }} />
                        </span>
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={aura.isOn}
                        aria-label={aura.isOn ? (isZh ? "关闭灯光" : "Turn Off") : (isZh ? "开启灯光" : "Turn On")}
                        onClick={(e) => {
                          e.stopPropagation();
                          sendZoneCommand(
                            light,
                            { state: aura.isOn ? "OFF" : "ON" },
                            { state: aura.isOn ? "OFF" : "ON" }
                          );
                        }}
                        style={{ background: orbBg, boxShadow: orbGlow }}
                        className="bulb-orb text-slate-900 shrink-0"
                      >
                        {(() => {
                          const s = String(light.device.alias || "").toLowerCase();
                          const icCls = aura.isOn ? "text-slate-950 drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]" : "text-slate-700 dark:text-slate-100";
                          if (/downlight|recess|ceiling/.test(s)) return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" className={icCls}><ellipse cx="10" cy="5.5" rx="6.5" ry="2.2"/><path d="M4.5 6.5L2.8 15.8h14.4L15.5 6.5"/><path d="M10 9.5v4.5"/></svg>;
                          if (/spot|track|beam/.test(s)) return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" className={icCls}><path d="M4 3.8h5.5M6.8 3.8v2.5"/><rect x="5" y="6" width="6.5" height="5" rx="1.5" transform="rotate(-20 5 6)"/><path d="M11.8 11l4.4 4.4"/></svg>;
                          if (/lamp|bedside|budha|buddha|table|desk/.test(s)) return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" className={icCls}><path d="M5.5 3.5h9l2 6.8H3.5l2-6.8Z"/><path d="M10 10.3v6M6.5 16.5h7"/></svg>;
                          if (/fence|wall|outdoor|entrance|garden/.test(s)) return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" className={icCls}><path d="M4 3.5v13"/><path d="M7 6.5h6.2l1.6 3.5-1.6 3.5H7V6.5Z"/></svg>;
                          return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" className={icCls}><path d="M10 2.8a5.2 5.2 0 0 0-3.3 9.2c.6.5 1 1.2 1.1 2h4.4c.1-.8.5-1.5 1.1-2A5.2 5.2 0 0 0 10 2.8Z"/><path d="M8 16.4h4"/></svg>;
                        })()}
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Coin-Sized 2D Polar Hue/Saturation Wheel + Dual Individual Brightness & CCT Sliders */}
                  <div className="relative z-10 flex items-center gap-2.5 py-0.5" data-no-card-select="1">
                    {caps.color && (
                      <div className="hidden md:block shrink-0"><PolarHueSatCoin
                        hue={aura.hsv.h}
                        sat={aura.hsv.s}
                        isRgb={aura.isRgb}
                        onChange={(nextH, nextS) => {
                          if (nextS < 13 && caps.colorTemp) {
                            const kv = typeof light.state.kelvin === "number" ? light.state.kelvin : 50;
                            sendZoneCommand(
                              light,
                              { state: "ON", kelvin: kv, command: "set_white" },
                              { state: "ON", kelvin: kv, color_mode: "color_temp" as any }
                            );
                          } else {
                            updateZoneHueSat(light, nextH, Math.max(15, nextS));
                          }
                        }}
                      /></div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <TactilePillTrack
                        compact
                        value={aura.isOn ? aura.level : 0}
                        max={100}
                        trackBackground="rgba(148, 163, 184, 0.22)"
                        fillBackground={
                          aura.isOn && aura.modeSpec
                            ? aura.modeSpec.previewGradient
                            : aura.isOn
                            ? `linear-gradient(90deg, rgba(${aura.rgb.r},${aura.rgb.g},${aura.rgb.b},0.45), rgba(${aura.rgb.r},${aura.rgb.g},${aura.rgb.b},0.95))`
                            : "rgba(148, 163, 184, 0.4)"
                        }
                        leftLabel={isZh ? "亮度" : "Bri"}
                        rightLabel={`${aura.isOn ? aura.level : 0}%`}
                        onChange={(v) =>
                          sendZoneCommand(
                            light,
                            { state: v > 0 ? "ON" : "OFF", level: v },
                            { state: v > 0 ? "ON" : "OFF", level: v }
                          )
                        }
                      />
                      {caps.colorTemp && (
                        <div className="hidden md:block"><TactilePillTrack
                          compact
                          value={light.state.kelvin ?? 50}
                          max={100}
                          thumbMode="indicator"
                          trackBackground="linear-gradient(90deg, #bae6fd 0%, #fff8e7 50%, #f59e0b 100%)"
                          leftLabel={isZh ? "色温" : "CCT"}
                          rightLabel={`${aura.cct.k}K`}
                          onChange={(kv) =>
                            sendZoneCommand(
                              light,
                              { state: "ON", kelvin: kv, command: "set_white" },
                              { state: "ON", kelvin: kv, color_mode: "color_temp" as any }
                            )
                          }
                        /></div>
                      )}
                    </div>
                  </div>

                  {/* Row 3: Compact Single-Line Presets Dropdown + Mode & Group Apply (Desktop/Tablet >=768px; on Mobile <768px lives inside Slide-Up Inspector Sheet!) */}
                  <div className="hidden md:flex flex-wrap items-center justify-between gap-1.5 pt-0.5" data-no-card-select="1">
                    <select
                      data-no-card-select="1"
                      data-tile-select="1"
                      value={activePresetByZone[zKey] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          setActivePresetByZone((prev) => ({ ...prev, [zKey]: "" }));
                          return;
                        }
                        if (val === "__save__") {
                          handleSaveCustomPreset(light);
                          return;
                        }
                        if (val.startsWith("builtin:")) {
                          const pid = val.slice(8);
                          const preset = availableBuiltIns.find((p) => p.id === pid);
                          if (preset) {
                            setActivePresetByZone((prev) => ({ ...prev, [zKey]: val }));
                            if (preset.h !== undefined && preset.s !== undefined) {
                              setHsvByZone((prev) => ({ ...prev, [zKey]: { h: preset.h!, s: preset.s! } }));
                            }
                            sendZoneCommand(light, preset.patch, preset.optimistic);
                          }
                          return;
                        }
                        if (val.startsWith("user:")) {
                          const uid = val.slice(5);
                          const up = userPresets.find((u) => u.id === uid);
                          if (up) {
                            setActivePresetByZone((prev) => ({ ...prev, [zKey]: val }));
                            applyCustomPreset(light, up);
                          }
                          return;
                        }
                        if (val.startsWith("del:")) {
                          const delId = val.slice(4);
                          removeCustomPreset(zKey, delId);
                          setActivePresetByZone((prev) => (prev[zKey] === `user:${delId}` ? { ...prev, [zKey]: "" } : prev));
                        }
                      }}
                      className="min-h-[34px] h-8 py-0 px-2 rounded-lg text-[11.5px] font-extrabold border border-slate-300/90 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 hover:border-sky-400 cursor-pointer leading-none flex-1 min-w-[88px] max-w-[126px]"
                    >
                      <option value="">{isZh ? "✨ 场景预设 ▾" : "✨ Presets ▾"}</option>
                      <optgroup label={isZh ? "内置场景" : "Scenes"}>
                        {availableBuiltIns.map((preset) => (
                          <option key={preset.id} value={`builtin:${preset.id}`}>
                            {isZh ? preset.nameZh : preset.nameEn}
                          </option>
                        ))}
                      </optgroup>
                      {userPresets.length > 0 && (
                        <optgroup label={isZh ? "自定义预设" : "Saved Presets"}>
                          {userPresets.map((up) => (
                            <option key={up.id} value={`user:${up.id}`}>
                              ★ {up.name}
                            </option>
                          ))}
                          {userPresets.map((up) => (
                            <option key={`del-${up.id}`} value={`del:${up.id}`}>
                              ✕ {isZh ? `删除 ${up.name}` : `Remove ${up.name}`}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label={isZh ? "管理" : "Manage"}>
                        <option value="__save__">＋ {isZh ? "保存当前状态为预设…" : "Save current state…"}</option>
                      </optgroup>
                    </select>

                    {rawCaps.color && (
                      <TileCompactModeControls
                        isZh={isZh}
                        activeMode={aura.activeMode}
                        speedStep={aura.speedStep}
                        onSelectMode={(mNum) => activateZoneHardwareMode(light, mNum)}
                        onStepSpeed={(delta) => stepZoneHardwareSpeed(light, delta)}
                      />
                    )}

                    {allDashboardGroups.length > 0 && (
                      <select
                        data-no-card-select="1"
                        value=""
                        onChange={(e) => {
                          const targetGrpKey = e.target.value;
                          if (!targetGrpKey) return;
                          copyStateToTargetGroup(targetGrpKey, {
                            sourceLabel: light.device.alias || `Ch${light.device.group_id}`,
                            isOn: aura.isOn,
                            level: aura.isOn ? aura.level : 0,
                            isRgb: aura.isRgb,
                            kelvin: typeof light.state.kelvin === "number" ? light.state.kelvin : 50,
                            h: aura.hsv.h,
                            s: aura.hsv.s,
                          });
                        }}
                        title={isZh ? "将此分区当前亮度与光色应用至指定群组" : "Apply this zone's current light state & brightness to a group"}
                        className="min-h-[34px] h-8 py-0 px-2 rounded-lg text-[11px] font-extrabold border border-indigo-400/45 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-900 dark:text-indigo-200 cursor-pointer leading-none"
                      >
                        <option value="">{isZh ? "应用至 ▾" : "Apply to ▾"}</option>
                        {allDashboardGroups.map((g) => (
                          <option key={g.key} value={g.key} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                            → {isZh ? g.titleZh : g.titleEn}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {dashSetupMode && (() => {
                    const ledMeta = getReceiverLedMeta(zProf.mode, isZh);
                    return (
                      <div className="pt-2 mt-0.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDashLinkWizard(light, "pair")}
                            title={isZh ? "2.4GHz 灯具对码与清码向导" : "2.4GHz RF Link / Unlink Assistant"}
                            className="h-7 px-2 rounded-md text-[10.5px] leading-none font-extrabold whitespace-nowrap shrink-0 border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-200 cursor-pointer inline-flex items-center justify-center gap-1"
                          >
                            <Link2 size={11} className="shrink-0" />
                            <span>{isZh ? "对码/清码" : "Link"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDashFixtureTarget(light)}
                            title={isZh ? "浏览或叠加分区灯具硬件图形" : "Choose or stack zone light graphics"}
                            className="h-7 px-2 rounded-md text-[10.5px] leading-none font-extrabold whitespace-nowrap shrink-0 border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-200 cursor-pointer inline-flex items-center justify-center gap-1"
                          >
                            <LampCeiling size={11} className="shrink-0" />
                            <span>{resolvedStack.length > 0 ? (isZh ? "灯具" : "Lights") : (isZh ? "+ 灯具" : "+ Light")}</span>
                          </button>
                          <select
                            value={zProf.area_id || ""}
                            onChange={(e) => setDashZoneProfile(light.device.device_id, light.device.group_id, { area_id: e.target.value })}
                            className="h-7 flex-1 min-w-0 py-0 pl-2 pr-6 leading-tight rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-[10.5px] font-bold cursor-pointer truncate"
                          >
                            <option value="">{isZh ? "未分配群组" : "No Group"}</option>
                            {dashHouseOrg.areas.map((ar) => (
                              <option key={ar.id} value={ar.id}>{localizeAreaName(ar, isZh)}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setZoneToEdit(light);
                              setAddZoneOpen(true);
                            }}
                            title={isZh ? "编辑分区名称、灯具型号或射频通道" : "Edit zone name, light model, or RF slot"}
                            className="h-7 px-2 rounded-md text-[10.5px] leading-none font-extrabold shrink-0 border border-sky-500/45 bg-sky-500/10 hover:bg-sky-500/20 text-sky-900 dark:text-sky-200 cursor-pointer inline-flex items-center justify-center gap-1"
                          >
                            <Pencil size={11} className="shrink-0" />
                            <span className="hidden sm:inline">{isZh ? "编辑" : "Edit"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setLightToDelete(light)}
                            title={isZh ? "删除此分区（支持先清码灯泡）" : "Delete zone (with optional bulb Unpair helper)"}
                            className="h-7 px-2 rounded-md text-[10.5px] leading-none font-extrabold shrink-0 border border-rose-500/45 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-300 cursor-pointer inline-flex items-center justify-center"
                          >
                            <Trash2 size={11} className="shrink-0" />
                          </button>
                        </div>

                        {hasMultiCtrl && (
                          <div className="space-y-0.5">
                            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              {isZh ? "多合一灯带控制器输出模式：" : "Multi-Mode Strip Controller:"}
                            </div>
                            <select
                              value={zProf.mode || "rgb_cct"}
                              onChange={(e) => setDashZoneProfile(light.device.device_id, light.device.group_id, { mode: e.target.value as ReceiverLedMode })}
                              className={`w-full h-7 py-0 pl-2 pr-6 leading-tight rounded-md border text-[11px] font-bold cursor-pointer ${ledMeta.badgeCls}`}
                            >
                              <option value="rgb_cct" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{isZh ? "🔵 蓝灯 · 五路全彩冷暖 (5路)" : "🔵 Blue · RGB+CCT (5ch)"}</option>
                              <option value="rgbw" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{isZh ? "🟢 绿灯 · 四路彩光暖白 (4路)" : "🟢 Green · RGBW (4ch)"}</option>
                              <option value="cct" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{isZh ? "🟡 黄灯 · 双路色温白光 (2路)" : "🟡 Yellow · CCT (2ch)"}</option>
                              <option value="rgb" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{isZh ? "🔴 红灯 · 三路全彩光 (3路)" : "🔴 Red · RGB (3ch)"}</option>
                              <option value="dimmer" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{isZh ? "⚪ 白灯 · 单色调光 (1路)" : "⚪ White · Dimmer (1ch)"}</option>
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </article>
              );
            })}
                </div>
              </section>
              )}
            </div>

            {/* Desktop / Big-TV Right-Docked Inspector (Fits seamlessly inside the unified Studio Frame!) */}
            {(inspectedLight || inspectedGroup) && (
              <aside className="hidden lg:block lg:sticky lg:top-3">
                {inspectedLight
                  ? renderInspectorCard(inspectedLight)
                  : inspectedGroup
                  ? renderGroupInspectorCard(inspectedGroup)
                  : null}
              </aside>
            )}
          </div>
        </div>
      )}

      {/* Mobile / Portrait Tablet Slide-Up Inspector Sheet (< lg) */}
      {(inspectedLight || inspectedGroup) && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto">
            {inspectedLight
              ? renderInspectorCard(inspectedLight)
              : inspectedGroup
              ? renderGroupInspectorCard(inspectedGroup)
              : null}
          </div>
        </div>
      )}

      {/* MiBoxer 2.4GHz Catalog Modal */}
      <Dialog open={catalogOpen} onOpenChange={setCatalogOpen}>
        <DialogContent
          aria-describedby={undefined}
          onPointerDownOutside={(e) => { if ((e.target as HTMLElement)?.closest?.('[data-specs-portal="1"]')) e.preventDefault(); }}
          onInteractOutside={(e) => { if ((e.target as HTMLElement)?.closest?.('[data-specs-portal="1"]')) e.preventDefault(); }}
          onFocusOutside={(e) => { if ((e.target as HTMLElement)?.closest?.('[data-specs-portal="1"]')) e.preventDefault(); }} className="max-w-6xl w-[96vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-extrabold">
              <CheckCircle2 size={18} className="text-cyan-600 shrink-0" />
              {isZh
                ? "MiBoxer 2.4GHz 认证灯具、灯带控制器与传感器目录"
                : "MiBoxer 2.4GHz Luminaires, Strip Controllers & Sensors"}
            </DialogTitle>
          </DialogHeader>
          <FixtureCatalogGrid
            lang={lang}
            zones={zoneOptions}
            targetZoneKey={catalogTargetZoneKey}
            onTargetZoneChange={setCatalogTargetZoneKey}
            assignedFixtureByZone={primarySkuMap}
            onAssignFixture={handleAssignFixture}
          />
        </DialogContent>
      </Dialog>

      </div>
      {dashAreaModalOpen && (
        <div onClick={() => { setDashEditingAreaId(null); setDashAreaModalOpen(false); }} className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xl space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{isZh ? "管理家庭区域分组" : "Manage Household Areas"}</div>
                <div className="text-[11px] text-slate-500">{isZh ? "与遥控与面板工坊共享同一套空间图标与配色" : "Synced across Lighting Studio & Remotes Studio"}</div>
              </div>
              <Button variant="outline" size="sm" onClick={() => { setDashEditingAreaId(null); setDashAreaModalOpen(false); }}>{isZh ? "关闭" : "Close"} ✕</Button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {dashHouseOrg.areas.map((ar) => {
                const IconComp = AREA_ICON_CATALOG[ar.icon || "home"] || AREA_ICON_CATALOG.home;
                const theme = AREA_ACCENT_THEMES[(ar.accent as AreaAccentKey) || "sky"];
                const isPicking = dashEditingAreaId === ar.id;
                return (
                  <div key={ar.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setDashEditingAreaId(isPicking ? null : ar.id)}
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${theme.tabActiveCls}`}
                      >
                        <IconComp className="w-4 h-4" />
                      </button>
                      <input
                        type="text"
                        value={ar.name}
                        onChange={(e) => {
                          const nextAreas = dashHouseOrg.areas.map((x) => (x.id === ar.id ? { ...x, name: e.target.value } : x));
                          persistDashHouseOrg({ ...dashHouseOrg, areas: nextAreas });
                        }}
                        className="flex-1 bg-transparent font-bold text-xs text-slate-900 dark:text-slate-100 outline-hidden border-b border-transparent focus:border-rose-500 px-1"
                      />
                      <button
                        type="button"
                        onClick={() => setDashEditingAreaId(isPicking ? null : ar.id)}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer"
                      >
                        {isZh ? "图标" : "Icon"}
                      </button>
                      {dashHouseOrg.areas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextAreas = dashHouseOrg.areas.filter((x) => x.id !== ar.id);
                            if (studioAreaId === ar.id) setStudioAreaId("all");
                            persistDashHouseOrg({ ...dashHouseOrg, areas: nextAreas });
                          }}
                          className="text-[11px] text-rose-600 font-bold cursor-pointer px-1"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {isPicking && (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-slate-500">{isZh ? "主题配色" : "Space Accent"}</span>
                          <div className="flex items-center gap-1.5">
                            {(Object.keys(AREA_ACCENT_THEMES) as AreaAccentKey[]).map((accKey) => (
                              <button
                                key={accKey}
                                type="button"
                                onClick={() => {
                                  const nextAreas = dashHouseOrg.areas.map((x) => (x.id === ar.id ? { ...x, accent: accKey } : x));
                                  persistDashHouseOrg({ ...dashHouseOrg, areas: nextAreas });
                                }}
                                className={`h-4 w-4 rounded-full cursor-pointer ${AREA_ACCENT_THEMES[accKey].swatchCls} ${ar.accent === accKey ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110" : "opacity-70"}`}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-9 gap-1">
                          {Object.entries(AREA_ICON_CATALOG).map(([iconKey, CandidateIcon]) => (
                            <button
                              key={iconKey}
                              type="button"
                              onClick={() => {
                                const nextAreas = dashHouseOrg.areas.map((x) => (x.id === ar.id ? { ...x, icon: iconKey } : x));
                                persistDashHouseOrg({ ...dashHouseOrg, areas: nextAreas });
                              }}
                              className={`h-7 rounded-md border flex items-center justify-center cursor-pointer ${(ar.icon || "home") === iconKey ? theme.tabActiveCls : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"}`}
                            >
                              <CandidateIcon className="w-3.5 h-3.5" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <input
                type="text"
                value={dashNewAreaDraft}
                onChange={(e) => setDashNewAreaDraft(e.target.value)}
                placeholder={isZh ? "输入新区域名称..." : "New area name (e.g. Upstairs, Patio)..."}
                className="flex-1 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && dashNewAreaDraft.trim()) {
                    const trimmed = dashNewAreaDraft.trim();
                    const slug = "area_" + Date.now().toString(36);
                    const st = inferAreaStyleFromName(trimmed, slug);
                    persistDashHouseOrg({ ...dashHouseOrg, areas: [...dashHouseOrg.areas, { id: slug, name: trimmed, icon: st.icon, accent: st.accent }] });
                    setDashNewAreaDraft("");
                  }
                }}
              />
              <Button
                size="sm"
                onClick={() => {
                  if (!dashNewAreaDraft.trim()) return;
                  const trimmed = dashNewAreaDraft.trim();
                  const slug = "area_" + Date.now().toString(36);
                  const st = inferAreaStyleFromName(trimmed, slug);
                  persistDashHouseOrg({ ...dashHouseOrg, areas: [...dashHouseOrg.areas, { id: slug, name: trimmed, icon: st.icon, accent: st.accent }] });
                  setDashNewAreaDraft("");
                }}
              >
                {isZh ? "添加区域" : "Add Area"}
              </Button>
            </div>
          </div>
        </div>
      )}

            {dashFixtureTarget && (() => {
        const fzKey = makeZoneKey(dashFixtureTarget.device);
        const curStack = (stacksByZone[fzKey] || [])
          .map((entry) => ({ entry, hw: catalogBySku.get(entry.sku.toUpperCase()) }))
          .filter((x) => Boolean(x.hw)) as Array<{ entry: ZoneFixtureEntry; hw: EnrichedCatalogFixture }>;
        return (
          <ZoneFixtureBrowserModal
            open={Boolean(dashFixtureTarget)}
            onClose={() => setDashFixtureTarget(null)}
            zoneTitle={`${dashFixtureTarget.device.alias} (Ch${dashFixtureTarget.device.group_id})`}
            isZh={isZh}
            currentEntries={curStack}
            onUpdateEntries={(nextItems) => {
              setStacksByZone((prev) => {
                const next = { ...prev };
                if (nextItems.length === 0) delete next[fzKey];
                else next[fzKey] = nextItems;
                saveZoneStacks(next);
                return next;
              });
            }}
          />
        );
      })()}

      {dashLinkTarget && (() => {
        const lzKey = makeZoneKey(dashLinkTarget.device);
        const curStack = (stacksByZone[lzKey] || [])
          .map((entry) => ({ entry, hw: catalogBySku.get(entry.sku.toUpperCase()) }))
          .filter((x) => Boolean(x.hw)) as Array<{ entry: ZoneFixtureEntry; hw: EnrichedCatalogFixture }>;
        return (
          <DashboardLinkWizardModal
            open={Boolean(dashLinkTarget)}
            initialMode={dashLinkInitialMode}
            onClose={() => setDashLinkTarget(null)}
            deviceId={dashLinkTarget.device.device_id}
            remoteType={dashLinkTarget.device.device_type}
            zone={dashLinkTarget.device.group_id}
            zoneTitle={dashLinkTarget.device.alias || `Zone ${dashLinkTarget.device.group_id}`}
            isZh={isZh}
            currentEntries={curStack}
            onOpenFixturePicker={() => setDashFixtureTarget(dashLinkTarget)}
            houseOrg={dashHouseOrg}
            onUpdateProfile={(patch) => setDashZoneProfile(dashLinkTarget.device.device_id, dashLinkTarget.device.group_id, patch)}
          />
        );
      })()}

            {hbSyncModalOpen && (() => {
        const hubHost = window.location.hostname || "milight-hub.local";
        const hbPlatformConfig = {
          name: "Mi-Light Studio Hub",
          platform: "MiLightStudioHub",
          package: "@you-automate/homebridge-milight-studio",
          hubUrl: `http://${hubHost}`,
          syncZoneNamesFromHub: true,
          exposeLights: true,
          exposeGroups: true,
          exposeRemotes: true,
          groups: allDashboardGroups.filter((g) => g.kind !== "all" && !/^(all\s+lights?|lights?)$/i.test(g.titleEn.trim())).map((g) => ({
            id: g.key,
            name: g.titleEn,
            kind: g.kind,
            members: g.members.map((m) => m.device.alias),
          })),
          zones: lights.map((l) => {
            const zk = `${l.device.device_id}:${l.device.group_id}`;
            const zp = dashHouseOrg.zone_profiles[zk] || { mode: "rgb_cct", area_id: "" };
            const arObj = dashHouseOrg.areas.find((a) => a.id === zp.area_id);
            return {
              name: l.device.alias,
              device_id: formatHexId(l.device.device_id),
              remote_type: l.device.device_type,
              zone: l.device.group_id,
              led_mode: zp.mode || "rgb_cct",
              area: arObj ? arObj.name : undefined,
            };
          }),
        };
        const jsonText = JSON.stringify(hbPlatformConfig, null, 2);
        return (
          <div onClick={() => setHbSyncModalOpen(false)} className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3">
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    🔄 {isZh ? "Mi-Light Studio Hub · Homebridge 与 HA 同步" : "Mi-Light Studio Hub · Homebridge & HA Sync"}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isZh
                      ? "分区名称与通道已自动发布至 MQTT (Home Assistant)，并生成 @you-automate/homebridge-milight-studio 配置。"
                      : "Zone names auto-publish via MQTT Discovery to Home Assistant & sync directly with @you-automate/homebridge-milight-studio."}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setHbSyncModalOpen(false)} className="h-7 px-2.5 text-xs cursor-pointer">
                  ✕
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2">
                <div className="text-[11px] font-bold text-emerald-950 dark:text-emerald-100">
                  📡 {isZh ? `已就绪：${lights.length} 个灯光分区名称同步` : `Ready: ${lights.length} Hub Light Zones & Names`}
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => triggerSmartHomeDiscoverySync(false)}
                    className="h-7 px-2.5 text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    {isZh ? "立即重发 HA MQTT 发现" : "Re-Broadcast HA Discovery"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(jsonText);
                      toast.toast({
                        title: isZh ? "已复制 Homebridge 配置 JSON" : "Copied Mi-Light Studio Hub JSON",
                        description: "@you-automate/homebridge-milight-studio",
                      });
                    }}
                    className="h-7 px-2.5 text-[11px] font-extrabold cursor-pointer"
                  >
                    {isZh ? "复制 HB 插件配置" : "Copy HB Plugin JSON"}
                  </Button>
                </div>
              </div>

              <pre className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-emerald-300 p-3 font-mono text-[10.5px] overflow-x-auto max-h-[300px]">
                {jsonText}
              </pre>
            </div>
          </div>
        );
      })()}

      {/* Custom Multi-Zone Group Tile Builder Modal */}
      <CustomGroupBuilderModal
        open={customGroupModalOpen}
        onOpenChange={(o) => {
          setCustomGroupModalOpen(o);
          if (!o) setEditingCustomGroup(null);
        }}
        isZh={isZh}
        lights={lights}
        areas={dashHouseOrg.areas}
        zoneAreaByProfileKey={zoneAreaByProfileKey}
        editGroup={editingCustomGroup}
        onSaveGroup={handleSaveCustomGroup}
        onDeleteGroup={handleDeleteCustomGroup}
      />

      {/* Guided Add / Edit Zone Wizard Modal */}
      <GuidedZoneWizardModal
        open={addZoneOpen}
        onOpenChange={(o) => {
          setAddZoneOpen(o);
          if (!o) setZoneToEdit(null);
        }}
        isZh={isZh}
        editTarget={zoneToEdit}
        existingLights={lights}
        areas={dashHouseOrg.areas}
        defaultAreaId={studioAreaId}
        initialAreaId={
          zoneToEdit
            ? dashHouseOrg.zone_profiles[`${zoneToEdit.device.device_id}:${zoneToEdit.device.group_id}`]?.area_id || ""
            : undefined
        }
        initialLedMode={
          zoneToEdit
            ? dashHouseOrg.zone_profiles[`${zoneToEdit.device.device_id}:${zoneToEdit.device.group_id}`]?.mode || "rgb_cct"
            : undefined
        }
        initialSku={zoneToEdit ? stacksByZone[makeZoneKey(zoneToEdit.device)]?.[0]?.sku : undefined}
        initialQty={zoneToEdit ? stacksByZone[makeZoneKey(zoneToEdit.device)]?.[0]?.qty : undefined}
        onSaveZone={handleGuidedZoneSave}
        onLaunchPairWizard={(newLight) => openDashLinkWizard(newLight, "pair")}
      />

      {/* Enhanced Delete Zone Dialog (With Optional Unpair Physical Bulb First Helper!) */}
      <Dialog open={Boolean(lightToDelete)} onOpenChange={(o) => !o && setLightToDelete(null)}>
        <DialogContent className="w-[94vw] max-w-md p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-rose-600">
              <Trash2 size={17} />
              {isZh ? "删除灯光分区" : "Delete Lighting Zone"}
            </DialogTitle>
          </DialogHeader>
          {lightToDelete && (
            <div className="space-y-3.5 pt-1">
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {isZh
                  ? `确定要从控制台移除分区「${lightToDelete.device.alias}」(${lightToDelete.device.device_type.toUpperCase()} · Ch${lightToDelete.device.group_id}) 吗？`
                  : `Remove "${lightToDelete.device.alias}" (${lightToDelete.device.device_type.toUpperCase()} · Ch${lightToDelete.device.group_id}) from your Hub Dashboard?`}
              </p>

              <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 p-3 space-y-2">
                <div className="text-[11px] font-extrabold text-amber-900 dark:text-amber-200">
                  {isZh ? "💡 实体灯泡已绑定在此通道上？" : "💡 Is a physical bulb already paired to this slot?"}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isZh
                    ? "如果您准备将该灯泡改配到其他分区，建议先对灯泡执行「清除绑定 (Unpair)」，以释放灯泡内部的4个记忆槽位。"
                    : "If you are retiring or moving a physical bulb, you can open the Unpair Wizard first so its 4-slot NVR memory stays clean."}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = lightToDelete;
                    setLightToDelete(null);
                    openDashLinkWizard(target, "unpair");
                  }}
                  className="h-7 text-[11px] font-extrabold gap-1 border-amber-500/50 text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  <Unlink2 size={12} />
                  {isZh ? "先打开灯泡清码向导..." : "Open Unpair Bulb Wizard First..."}
                </Button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLightToDelete(null)}
                  className="cursor-pointer font-bold"
                >
                  {isZh ? "取消" : "Cancel"}
                </Button>
                <Button
                  type="button"
                  onClick={async () => {
                    const target = lightToDelete;
                    await api.deleteAliasesId(undefined, { params: { id: target.device.id } });
                    dispatch({ type: "DELETE_LIGHT", device: target.device });
                    const zk = makeZoneKey(target.device);
                    if (inspectedZoneKey === zk) setInspectedZoneKey(null);
                    if (stacksByZone[zk]) {
                      const nextS = { ...stacksByZone };
                      delete nextS[zk];
                      setStacksByZone(nextS);
                      saveZoneStacks(nextS);
                    }
                    triggerSmartHomeDiscoverySync(true);
                    setLightToDelete(null);
                    toast.toast({
                      title: isZh ? "分区已删除" : "Zone Deleted",
                      description: target.device.alias,
                    });
                  }}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold gap-1.5 cursor-pointer"
                >
                  <Trash2 size={13} />
                  {isZh ? "确认删除分区" : "Delete Zone"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SmartLightingStudio;