import React, { useState, useMemo } from "react";
import { hsvaToRgba } from "@uiw/color-convert";
import {
  Home,
  Sofa,
  BedDouble,
  Utensils,
  Bath,
  Tv,
  Lamp,
  Trees,
  Fence,
  Sun,
  Waves,
  Cpu,
  Briefcase,
  Car,
  Wrench,
  Building2,
  Sparkles,
  LampCeiling,
  Plus,
  Minus,
  Search,
  X,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ENRICHED_24GHZ_CATALOG, EnrichedCatalogFixture } from "@/components/light/offline-catalog-thumbs";

export function localizeAreaName(area: { id?: string; name: string }, isZh: boolean): string {
  const raw = (area.name || "").trim();
  if (area.id === "indoor" && (raw === "Indoor" || raw === "室内空间")) {
    return isZh ? "室内空间" : "Indoor";
  }
  if (area.id === "outdoor" && (raw === "Outdoor & Fence" || raw === "户外与围栏")) {
    return isZh ? "户外与围栏" : "Outdoor & Fence";
  }
  return raw;
}

export type ReceiverLedMode = "rgb_cct" | "rgbw" | "cct" | "rgb" | "dimmer" | "switch";
export type AreaAccentKey = "sky" | "emerald" | "violet" | "amber" | "rose" | "cyan";

export interface HouseAreaDef {
  id: string;
  name: string;
  icon?: string;
  accent?: AreaAccentKey;
}

export interface ZoneReceiverProfile {
  mode?: ReceiverLedMode;
  area_id?: string;
}

export interface SharedFixtureStackItem {
  sku: string;
  qty: number;
}

export interface CustomZoneGroupDef {
  id: string;
  name: string;
  member_keys: string[]; // format: `${device_type}:${device_id}:${group_id}`
}

export interface HouseOrgConfig {
  areas: HouseAreaDef[];
  custom_groups?: CustomZoneGroupDef[];
  remote_areas: Record<string, string>;
  remote_area_list?: Record<string, string[]>;
  zone_profiles: Record<string, ZoneReceiverProfile>;
  zone_stacks?: Record<string, SharedFixtureStackItem[]>;
}

export const ZONE_STACK_STORAGE_KEY = "miboxer_zone_fixture_stack_v3";
const LEGACY_SKU_MAP_KEY = "miboxer_zone_fixture_sku_v2";

export const AREA_ICON_CATALOG: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  sofa: Sofa,
  bed: BedDouble,
  utensils: Utensils,
  bath: Bath,
  tv: Tv,
  lamp: Lamp,
  trees: Trees,
  fence: Fence,
  sun: Sun,
  waves: Waves,
  cpu: Cpu,
  office: Briefcase,
  car: Car,
  wrench: Wrench,
  building: Building2,
  sparkles: Sparkles,
};

export const CRYSTAL_DOCK_BAR_CLS =
  "backdrop-blur-xl backdrop-saturate-150 bg-white/65 dark:bg-slate-900/55 border border-white/60 dark:border-white/[0.12] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.65),0_8px_24px_-8px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_10px_28px_-10px_rgba(0,0,0,0.55)]";

export const CRYSTAL_SUBTRAY_CLS =
  "backdrop-blur-md backdrop-saturate-150 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-white/50 dark:border-white/[0.10] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]";

export const CRYSTAL_ALL_ACTIVE_CLS =
  "backdrop-blur-md backdrop-saturate-150 bg-slate-900/90 bg-gradient-to-b from-slate-700/95 to-slate-950/95 dark:bg-white/90 dark:from-white/95 dark:to-slate-200/90 text-white dark:text-slate-950 border-slate-800/80 dark:border-white/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.38),0_4px_12px_-2px_rgba(15,23,42,0.35)]";

export const CRYSTAL_ALL_IDLE_CLS =
  "backdrop-blur-md backdrop-saturate-150 bg-white/45 dark:bg-white/[0.05] border-slate-300/60 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/[0.11] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.10)]";

export const AREA_ACCENT_THEMES: Record<AreaAccentKey, {
  swatchCls: string;
  tabActiveCls: string;
  tabIdleCls: string;
  panelTintCls: string;
  watermarkCls: string;
}> = {
  sky: {
    swatchCls: "bg-sky-500",
    tabActiveCls: "backdrop-blur-md backdrop-saturate-150 bg-gradient-to-b from-sky-400/90 via-sky-500/85 to-sky-600/90 text-white border-sky-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55),0_6px_16px_-3px_rgba(14,165,233,0.5)]",
    tabIdleCls: "backdrop-blur-md backdrop-saturate-150 bg-sky-500/[0.10] dark:bg-sky-400/[0.09] border-sky-400/35 dark:border-sky-300/20 text-sky-950 dark:text-sky-100 hover:bg-sky-500/[0.20] dark:hover:bg-sky-400/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]",
    panelTintCls: "bg-gradient-to-br from-sky-500/[0.07] via-transparent to-indigo-500/[0.05] border-sky-400/35",
    watermarkCls: "text-sky-500/[0.07] dark:text-sky-400/[0.08]",
  },
  emerald: {
    swatchCls: "bg-emerald-500",
    tabActiveCls: "backdrop-blur-md backdrop-saturate-150 bg-gradient-to-b from-emerald-400/90 via-emerald-500/85 to-emerald-600/90 text-white border-emerald-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55),0_6px_16px_-3px_rgba(16,185,129,0.5)]",
    tabIdleCls: "backdrop-blur-md backdrop-saturate-150 bg-emerald-500/[0.10] dark:bg-emerald-400/[0.09] border-emerald-400/35 dark:border-emerald-300/20 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-500/[0.20] dark:hover:bg-emerald-400/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]",
    panelTintCls: "bg-gradient-to-br from-emerald-500/[0.08] via-transparent to-teal-500/[0.05] border-emerald-400/35",
    watermarkCls: "text-emerald-500/[0.07] dark:text-emerald-400/[0.08]",
  },
  violet: {
    swatchCls: "bg-violet-500",
    tabActiveCls: "backdrop-blur-md backdrop-saturate-150 bg-gradient-to-b from-violet-400/90 via-violet-500/85 to-violet-600/90 text-white border-violet-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55),0_6px_16px_-3px_rgba(139,92,246,0.5)]",
    tabIdleCls: "backdrop-blur-md backdrop-saturate-150 bg-violet-500/[0.10] dark:bg-violet-400/[0.09] border-violet-400/35 dark:border-violet-300/20 text-violet-950 dark:text-violet-100 hover:bg-violet-500/[0.20] dark:hover:bg-violet-400/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]",
    panelTintCls: "bg-gradient-to-br from-violet-500/[0.08] via-transparent to-fuchsia-500/[0.05] border-violet-400/35",
    watermarkCls: "text-violet-500/[0.07] dark:text-violet-400/[0.08]",
  },
  amber: {
    swatchCls: "bg-amber-500",
    tabActiveCls: "backdrop-blur-md backdrop-saturate-150 bg-gradient-to-b from-amber-400/90 via-amber-500/85 to-amber-600/90 text-white border-amber-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55),0_6px_16px_-3px_rgba(245,158,11,0.5)]",
    tabIdleCls: "backdrop-blur-md backdrop-saturate-150 bg-amber-500/[0.10] dark:bg-amber-400/[0.09] border-amber-400/35 dark:border-amber-300/20 text-amber-950 dark:text-amber-100 hover:bg-amber-500/[0.20] dark:hover:bg-amber-400/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]",
    panelTintCls: "bg-gradient-to-br from-amber-500/[0.08] via-transparent to-orange-500/[0.05] border-amber-400/35",
    watermarkCls: "text-amber-500/[0.08] dark:text-amber-400/[0.08]",
  },
  rose: {
    swatchCls: "bg-rose-500",
    tabActiveCls: "backdrop-blur-md backdrop-saturate-150 bg-gradient-to-b from-rose-400/90 via-rose-500/85 to-rose-600/90 text-white border-rose-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55),0_6px_16px_-3px_rgba(244,63,94,0.5)]",
    tabIdleCls: "backdrop-blur-md backdrop-saturate-150 bg-rose-500/[0.10] dark:bg-rose-400/[0.09] border-rose-400/35 dark:border-rose-300/20 text-rose-950 dark:text-rose-100 hover:bg-rose-500/[0.20] dark:hover:bg-rose-400/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]",
    panelTintCls: "bg-gradient-to-br from-rose-500/[0.07] via-transparent to-pink-500/[0.05] border-rose-400/35",
    watermarkCls: "text-rose-500/[0.07] dark:text-rose-400/[0.08]",
  },
  cyan: {
    swatchCls: "bg-cyan-500",
    tabActiveCls: "backdrop-blur-md backdrop-saturate-150 bg-gradient-to-b from-cyan-400/90 via-cyan-500/85 to-cyan-600/90 text-white border-cyan-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55),0_6px_16px_-3px_rgba(6,182,212,0.5)]",
    tabIdleCls: "backdrop-blur-md backdrop-saturate-150 bg-cyan-500/[0.10] dark:bg-cyan-400/[0.09] border-cyan-400/35 dark:border-cyan-300/20 text-cyan-950 dark:text-cyan-100 hover:bg-cyan-500/[0.20] dark:hover:bg-cyan-400/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]",
    panelTintCls: "bg-gradient-to-br from-cyan-500/[0.08] via-transparent to-sky-500/[0.05] border-cyan-400/35",
    watermarkCls: "text-cyan-500/[0.07] dark:text-cyan-400/[0.08]",
  },
};

export function inferAreaStyleFromName(name: string, fallbackId?: string): { icon: string; accent: AreaAccentKey } {
  const s = ((name || "") + " " + (fallbackId || "")).toLowerCase();
  if (/fence|perimeter|gate/.test(s)) return { icon: "fence", accent: "emerald" };
  if (/garden|yard|tree|lawn|bush|outdoor/.test(s)) return { icon: "trees", accent: "emerald" };
  if (/patio|deck|balcony|sun|veranda/.test(s)) return { icon: "sun", accent: "amber" };
  if (/pool|spa|water|pond/.test(s)) return { icon: "waves", accent: "cyan" };
  if (/bed|master|sleep|guest/.test(s)) return { icon: "bed", accent: "violet" };
  if (/kitchen|dining|cook|bar|eat/.test(s)) return { icon: "utensils", accent: "amber" };
  if (/bath|ensuite|shower|wash/.test(s)) return { icon: "bath", accent: "cyan" };
  if (/lounge|living|sofa|family/.test(s)) return { icon: "sofa", accent: "sky" };
  if (/tv|media|cinema|theatre|movie/.test(s)) return { icon: "tv", accent: "rose" };
  if (/studio|lab|server|tech|smart/.test(s)) return { icon: "cpu", accent: "violet" };
  if (/office|study|work|desk/.test(s)) return { icon: "office", accent: "sky" };
  if (/garage|car|driveway/.test(s)) return { icon: "car", accent: "amber" };
  if (/shed|shop|tool|workshop/.test(s)) return { icon: "wrench", accent: "amber" };
  if (/upstairs|flat|granny|floor|level|unit/.test(s)) return { icon: "building", accent: "violet" };
  return { icon: "home", accent: "sky" };
}

export const CATALOG_BY_SKU: Map<string, EnrichedCatalogFixture> = (() => {
  const m = new Map<string, EnrichedCatalogFixture>();
  for (const item of ENRICHED_24GHZ_CATALOG) {
    if (item.sku) m.set(item.sku.toUpperCase(), item);
  }
  return m;
})();

export function parseWattsSpec(str?: string): number {
  if (!str) return 0;
  const m = str.replace(/\s+/g, "").match(/(\d+(?:\.\d+)?)W/i);
  return m ? parseFloat(m[1]) : 0;
}

export function readLocalZoneStacks(): Record<string, SharedFixtureStackItem[]> {
  try {
    const raw = localStorage.getItem(ZONE_STACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
    const legacy = JSON.parse(localStorage.getItem(LEGACY_SKU_MAP_KEY) || "{}");
    const migrated: Record<string, SharedFixtureStackItem[]> = {};
    for (const [k, sku] of Object.entries(legacy)) {
      if (typeof sku === "string" && sku) migrated[k] = [{ sku: sku.toUpperCase(), qty: 1 }];
    }
    return migrated;
  } catch {
    return {};
  }
}

export function writeLocalZoneStacks(next: Record<string, SharedFixtureStackItem[]>) {
  try {
    localStorage.setItem(ZONE_STACK_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("miboxer-stacks-updated", { detail: next }));
  } catch {}
}

// Find stack for (deviceId, groupId, optional deviceType) regardless of protocol prefix differences
export function resolveStackForZone(
  stacksMap: Record<string, SharedFixtureStackItem[]>,
  deviceId: number,
  groupId: number,
  deviceType?: string
): { key: string; entries: Array<{ entry: SharedFixtureStackItem; hw: EnrichedCatalogFixture }> } {
  const prefKey = `${deviceType || "fut089"}:${deviceId}:${groupId}`;
  let rawList = stacksMap[prefKey];
  let matchedKey = prefKey;
  if (!rawList || rawList.length === 0) {
    const suffix = `:${deviceId}:${groupId}`;
    for (const [k, v] of Object.entries(stacksMap)) {
      if ((k === `${deviceId}:${groupId}` || k.endsWith(suffix)) && Array.isArray(v) && v.length > 0) {
        rawList = v;
        matchedKey = k;
        break;
      }
    }
  }
  const entries: Array<{ entry: SharedFixtureStackItem; hw: EnrichedCatalogFixture }> = [];
  for (const item of rawList || []) {
    const hw = CATALOG_BY_SKU.get(String(item.sku || "").toUpperCase());
    if (hw && item.qty > 0) entries.push({ entry: item, hw });
  }
  return { key: matchedKey, entries };
}

export function deriveDefaultLedMode(deviceType: string): ReceiverLedMode {
  const dt = String(deviceType || "").toLowerCase();
  if (dt === "cct" || dt === "fut091") return "cct";
  if (dt === "rgbw") return "rgbw";
  if (dt === "rgb") return "rgb";
  if (dt === "fut020") return "dimmer";
  return "rgb_cct";
}

export function normalizeHouseOrg(
  rawOrg: any,
  aliases: Array<{ alias: string; device_id: number; zone: number; device_type: string }>,
  isZh: boolean
): HouseOrgConfig {
  const defaultAreas: HouseAreaDef[] = [
    { id: "indoor", name: isZh ? "室内空间" : "Indoor", icon: "home", accent: "sky" },
    { id: "outdoor", name: isZh ? "户外与围栏" : "Outdoor & Fence", icon: "fence", accent: "emerald" },
  ];
  const rawAreas: HouseAreaDef[] = Array.isArray(rawOrg?.areas) && rawOrg.areas.length > 0 ? rawOrg.areas : defaultAreas;
  const areas: HouseAreaDef[] = rawAreas.map((ar) => {
    const inferred = inferAreaStyleFromName(ar.name, ar.id);
    const validIcon = ar.icon && AREA_ICON_CATALOG[ar.icon] ? ar.icon : inferred.icon;
    const validAccent: AreaAccentKey = ar.accent && AREA_ACCENT_THEMES[ar.accent as AreaAccentKey] ? (ar.accent as AreaAccentKey) : inferred.accent;
    return { ...ar, icon: validIcon, accent: validAccent };
  });

  const remote_areas: Record<string, string> = rawOrg?.remote_areas && typeof rawOrg.remote_areas === "object" ? { ...rawOrg.remote_areas } : {};
  const zone_profiles: Record<string, ZoneReceiverProfile> = rawOrg?.zone_profiles && typeof rawOrg.zone_profiles === "object" ? { ...rawOrg.zone_profiles } : {};
  const localStacks = readLocalZoneStacks();
  const hubStacks = rawOrg?.zone_stacks && typeof rawOrg.zone_stacks === "object" ? rawOrg.zone_stacks : {};
  const zone_stacks: Record<string, SharedFixtureStackItem[]> = { ...hubStacks, ...localStacks };

  for (const item of aliases) {
    const zk = `${item.device_id}:${item.zone}`;
    const existing = zone_profiles[zk] || {};
    const lower = (item.alias || "").toLowerCase();
    const isOutdoorHint = /fence|garden|outdoor|patio|yard|deck|garage|balcony|gate|pool/.test(lower);
    const isFenceRgbwHint = /fence/.test(lower) || item.device_type === "rgbw";
    const inferredArea =
      existing.area_id !== undefined
        ? existing.area_id
        : isOutdoorHint && areas.some((a) => a.id === "outdoor")
        ? "outdoor"
        : areas.some((a) => a.id === "indoor")
        ? "indoor"
        : "";
    const inferredMode: ReceiverLedMode =
      existing.mode ||
      (isFenceRgbwHint ? "rgbw" : deriveDefaultLedMode(item.device_type));
    zone_profiles[zk] = { mode: inferredMode, area_id: inferredArea };
  }

  const remote_area_list: Record<string, string[]> = rawOrg?.remote_area_list && typeof rawOrg.remote_area_list === 'object' ? { ...rawOrg.remote_area_list } : {};
  const custom_groups: CustomZoneGroupDef[] = Array.isArray(rawOrg?.custom_groups) ? rawOrg.custom_groups : [];
  return { areas, custom_groups, remote_areas, remote_area_list, zone_profiles, zone_stacks };
}

export function computeZoneLivingAura(rawState: any, isZh: boolean) {
  const st = rawState || {};
  const isOn = String(st.state || st.status || "OFF").toUpperCase() === "ON";
  const level =
    typeof st.level === "number"
      ? Math.max(0, Math.min(100, Math.round(st.level)))
      : typeof st.brightness === "number"
      ? Math.max(0, Math.min(100, Math.round((st.brightness / 255) * 100)))
      : isOn
      ? 100
      : 0;

  const cMode = String(st.color_mode || "");
  const hasHue = typeof st.hue === "number" && Number.isFinite(st.hue) && cMode !== "color_temp" && cMode !== "white";
  const sat = typeof st.saturation === "number" && Number.isFinite(st.saturation) ? Math.max(0, Math.min(100, Math.round(st.saturation))) : 85;
  const kvScale = typeof st.kelvin === "number" ? st.kelvin : 50;
  // Hub kelvin scale 0..100 (0 = cool 6500K, 100 = warm 2700K) or direct K
  const kelvinK =
    kvScale > 500
      ? Math.round(kvScale / 50) * 50
      : Math.round((6500 - (Math.max(0, Math.min(100, kvScale)) / 100) * (6500 - 2700)) / 50) * 50;

  let rgb = { r: 251, g: 191, b: 36 };
  if (hasHue) {
    const c = hsvaToRgba({ h: ((st.hue % 360) + 360) % 360, s: Math.max(25, sat), v: 96, a: 1 });
    rgb = { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) };
  } else {
    const t = Math.max(0, Math.min(1, (6500 - kelvinK) / (6500 - 2700)));
    rgb = {
      r: Math.round(212 + t * (255 - 212)),
      g: Math.round(234 + t * (194 - 234)),
      b: Math.round(255 + t * (118 - 255)),
    };
  }

  const ratio = isOn ? Math.max(0.14, level / 100) : 0;
  const surfaceAlpha = Number((0.08 + ratio * 0.16).toFixed(2));
  const glowAlpha = Number((0.12 + ratio * 0.24).toFixed(2));
  const solidCss = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;

  let statusSummary = isZh ? "已关" : "Off";
  if (isOn) {
    if (hasHue) {
      statusSummary = isZh ? `${level}% · 色相${Math.round(st.hue)}° · 饱和${sat}%` : `${level}% · H${Math.round(st.hue)}° · S${sat}%`;
    } else if (cMode === "white") {
      statusSummary = isZh ? `${level}% · 纯白光 W` : `${level}% · Pure White W`;
    } else {
      statusSummary = `${level}% · ${kelvinK}K`;
    }
  }

  return { isOn, level, rgb, surfaceAlpha, glowAlpha, solidCss, statusSummary, kelvinK, hue: st.hue ?? 40, sat };
}

// Compact Modal / Drawer to Browse & Stack from the 130 MiBoxer Fixtures
export const ZoneFixtureBrowserModal: React.FC<{
  open: boolean;
  onClose: () => void;
  zoneTitle: string;
  isZh: boolean;
  currentEntries: Array<{ entry: SharedFixtureStackItem; hw: EnrichedCatalogFixture }>;
  onUpdateEntries: (next: SharedFixtureStackItem[]) => void;
}> = ({ open, onClose, zoneTitle, isZh, currentEntries, onUpdateEntries }) => {
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");

  const categories = useMemo(
    () => [
      { id: "all", label: isZh ? "全部 (130)" : "All (130)" },
      { id: "bulb", label: isZh ? "球泡/蜡烛灯" : "Bulbs & Spots" },
      { id: "downlight", label: isZh ? "筒灯/面板灯" : "Downlights" },
      { id: "outdoor", label: isZh ? "户外/投光/洗墙" : "Outdoor & Flood" },
      { id: "controller", label: isZh ? "5合1/灯带控制器" : "Strip Controllers" },
      { id: "230v", label: isZh ? "230V调光/通断" : "230V / Triac" },
    ],
    [isZh]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ENRICHED_24GHZ_CATALOG.filter((item) => {
      if (item.capabilities?.includes("sensor" as any)) return false;
      const catStr = ((item.category || "") + " " + (item.subCategory || "") + " " + (item.cleanName || "")).toLowerCase();
      if (catFilter === "bulb" && !/bulb|candle|gu10|mr16|spot/.test(catStr)) return false;
      if (catFilter === "downlight" && !/downlight|panel|ceiling|track|magnetic/.test(catStr)) return false;
      if (catFilter === "outdoor" && !/outdoor|flood|garden|wall washer|underwater|lawn/.test(catStr)) return false;
      if (catFilter === "controller" && !/controller|driver|strip/.test(catStr)) return false;
      if (catFilter === "230v" && !/230v|triac|plug|switch/.test(catStr)) return false;
      if (!q) return true;
      return (
        item.sku.toLowerCase().includes(q) ||
        (item.cleanName || "").toLowerCase().includes(q) ||
        (item.cleanNameZh || "").toLowerCase().includes(q) ||
        (item.keySpecs?.power || "").toLowerCase().includes(q)
      );
    });
  }, [query, catFilter]);

  if (!open) return null;

  const qtyMap = new Map<string, number>();
  for (const x of currentEntries) qtyMap.set(x.entry.sku.toUpperCase(), x.entry.qty);

  const changeSkuQty = (sku: string, delta: number) => {
    const up = sku.toUpperCase();
    const list = currentEntries.map((x) => ({ sku: x.entry.sku.toUpperCase(), qty: x.entry.qty }));
    const idx = list.findIndex((x) => x.sku === up);
    if (idx >= 0) {
      const nextQ = list[idx].qty + delta;
      if (nextQ <= 0) list.splice(idx, 1);
      else list[idx] = { sku: up, qty: nextQ };
    } else if (delta > 0) {
      list.push({ sku: up, qty: delta });
    }
    onUpdateEntries(list);
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-950/50">
          <div className="min-w-0">
            <div className="text-sm font-extrabold flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white">MIBOXER</span>
              <span className="truncate">{isZh ? `选择分区灯具图形：${zoneTitle}` : `Assign Zone Light Graphic: ${zoneTitle}`}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isZh ? "支持单灯具或多灯具组合（与主控台 Dashboard 实时同步）" : "Pick or stack one or more 2.4GHz lights & controllers (synced live with Dashboard)"}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onClose} className="shrink-0 h-7 px-2.5 text-xs">
            <Check className="w-3.5 h-3.5 mr-1" />
            {isZh ? "完成" : "Done"}
          </Button>
        </div>

        {/* Selected Zone Hardware Bar */}
        {currentEntries.length > 0 && (
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-emerald-500/[0.06] flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
              {isZh ? "当前已选：" : "Assigned:"}
            </span>
            {currentEntries.map(({ entry, hw }) => (
              <div
                key={entry.sku}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs shadow-2xs"
              >
                <img src={hw.thumb || hw.imageUrl} alt={hw.sku} className="w-5 h-5 rounded object-contain bg-white" />
                <span className="font-extrabold">{hw.sku}</span>
                {hw.keySpecs?.power && <span className="text-[10px] text-slate-500">{hw.keySpecs.power}</span>}
                <div className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => changeSkuQty(entry.sku, -1)}
                    className="w-4 h-4 rounded border border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Minus className="w-2.5 h-2.5" />
                  </button>
                  <span className="font-mono font-extrabold text-[11px] min-w-[20px] text-center">{entry.qty}×</span>
                  <button
                    type="button"
                    onClick={() => changeSkuQty(entry.sku, 1)}
                    className="w-4 h-4 rounded border border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Search & Category Pills */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isZh ? "搜索型号或名称（如 FUT068、筒灯、投光灯、PR5、RGBW）..." : "Search model or type (e.g. FUT068, Downlight, Floodlight, PR5, FUT014)..."}
              className="w-full h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs text-slate-900 dark:text-slate-100 outline-hidden focus:border-rose-500"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  catFilter === c.id
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100"
                    : "bg-slate-100/80 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable 130-Fixture Grid */}
        <div className="p-3 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {filtered.map((hw) => {
            const qty = qtyMap.get(hw.sku.toUpperCase()) || 0;
            const label = isZh ? hw.cleanNameZh || hw.cleanName || hw.title : hw.cleanName || hw.title;
            return (
              <div
                key={hw.id}
                onClick={() => changeSkuQty(hw.sku, 1)}
                className={`rounded-xl border p-2 flex flex-col justify-between gap-1.5 cursor-pointer transition ${
                  qty > 0
                    ? "border-emerald-500 bg-emerald-500/[0.08] ring-1 ring-emerald-500/40"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-rose-400"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                    {hw.thumb || hw.imageUrl ? (
                      <img src={hw.thumb || hw.imageUrl} alt={hw.sku} className="w-full h-full object-contain" />
                    ) : (
                      <LampCeiling className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="font-mono text-[11px] font-extrabold text-slate-900 dark:text-slate-100">{hw.sku}</span>
                    {hw.keySpecs?.power && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-[9px] font-bold text-slate-700 dark:text-slate-200">
                        {hw.keySpecs.power}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug font-medium">
                  {label}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                  <span className="text-[9px] text-slate-400 truncate">{(hw.capabilities || []).join(" · ")}</span>
                  {qty > 0 ? (
                    <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => changeSkuQty(hw.sku, -1)}
                        className="w-5 h-5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 flex items-center justify-center text-xs font-bold"
                      >
                        -
                      </button>
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 px-0.5">{qty}×</span>
                      <button
                        type="button"
                        onClick={() => changeSkuQty(hw.sku, 1)}
                        className="w-5 h-5 rounded bg-emerald-600 text-white flex items-center justify-center text-xs font-bold"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400">+ {isZh ? "选择" : "Add"}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};


export function formatZoneCountLabel(count: number, isZh: boolean): string {
  if (isZh) return `${count} 分区`;
  return `${count} ${count === 1 ? "Zone" : "Zones"}`;
}

// True ONLY when a physical multi-mode strip controller (5-in-1 / 3-in-1 / 2-in-1 / SPI) is installed in the zone
export function isMultiModeControllerFixture(hw?: EnrichedCatalogFixture | null): boolean {
  if (!hw) return false;
  const sku = (hw.sku || "").toUpperCase();
  const text = `${hw.category || ""} ${hw.subCategory || ""} ${hw.cleanName || ""} ${hw.title || ""}`.toLowerCase();
  if (/5\s*in\s*1|5-in-1|3\s*in\s*1|3-in-1|2\s*in\s*1|2-in-1|spi/.test(text)) return true;
  if (/^(PR5|PW5|PZ5|HR5|HW5|HZ5|SR5|SR5-P|SW5|SZ5|ER5|ML5|MLZ5|SM5|SMZ5|TR5|TW5|TZ5|LS2|WL5|WP5|E2-|E3-|FUT037|FUT038|FUT039|FUT035|FUT036)/.test(sku)) {
    return true;
  }
  if (/controller/.test(text) && (hw.capabilities?.length || 0) >= 2) return true;
  return false;
}

export function stackHasMultiModeController(entries: Array<{ entry: SharedFixtureStackItem; hw: EnrichedCatalogFixture }>): boolean {
  return entries.some((x) => isMultiModeControllerFixture(x.hw));
}

export function getReceiverLedMeta(mode: ReceiverLedMode | undefined, isZh: boolean) {
  switch (mode) {
    case "rgbw":
      return {
        dot: "🟢",
        badgeCls: "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200",
        label: isZh ? "🟢 绿灯 · RGBW 四路灯带" : "🟢 Green · RGBW (4ch)",
      };
    case "cct":
      return {
        dot: "🟡",
        badgeCls: "bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200",
        label: isZh ? "🟡 黄灯 · CCT 双色温" : "🟡 Yellow · CCT (2ch)",
      };
    case "rgb":
      return {
        dot: "🔴",
        badgeCls: "bg-rose-50 dark:bg-rose-950/70 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200",
        label: isZh ? "🔴 红灯 · RGB 三路彩光" : "🔴 Red · RGB (3ch)",
      };
    case "dimmer":
      return {
        dot: "⚪",
        badgeCls: "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100",
        label: isZh ? "⚪ 白灯 · 单色调光" : "⚪ White · Dimmer (1ch)",
      };
    case "switch":
      return {
        dot: "🔌",
        badgeCls: "bg-violet-50 dark:bg-violet-950/70 border-violet-300 dark:border-violet-700 text-violet-900 dark:text-violet-200",
        label: isZh ? "🔌 230V 交流继电器开关" : "🔌 230V AC Switch (ON/OFF)",
      };
    default:
      return {
        dot: "🔵",
        badgeCls: "bg-sky-50 dark:bg-sky-950/70 border-sky-300 dark:border-sky-700 text-sky-900 dark:text-sky-200",
        label: isZh ? "🔵 蓝灯 · RGB+CCT 五合一" : "🔵 Blue · RGB+CCT (5ch)",
      };
  }
}

export const DashboardLinkWizardModal: React.FC<{
  open: boolean;
  onClose: () => void;
  deviceId: number;
  remoteType: string;
  zone: number;
  zoneTitle: string;
  initialMode?: "pair" | "unpair";
  isZh: boolean;
  currentEntries: Array<{ entry: SharedFixtureStackItem; hw: EnrichedCatalogFixture }>;
  onOpenFixturePicker: () => void;
  houseOrg: HouseOrgConfig;
  onUpdateProfile: (patch: Partial<ZoneReceiverProfile>) => void;
}> = ({
  open,
  onClose,
  deviceId,
  remoteType,
  zone,
  zoneTitle,
  initialMode = "pair",
  isZh,
  currentEntries,
  onOpenFixturePicker,
  houseOrg,
  onUpdateProfile,
}) => {
  const [mode, setMode] = useState<"pair" | "unpair">(initialMode);
  const [endMs, setEndMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(0);
  const [doneMode, setDoneMode] = useState<"pair" | "unpair" | null>(null);
  const [bridgedTargets, setBridgedTargets] = useState<Array<{ device_id: number; remote_type: string; group_id: number }>>([]);
  const [targetIdx, setTargetIdx] = useState<number>(-1); // -1 = Native (deviceId, remoteType, zone); >=0 = bridgedTargets[idx]

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setDoneMode(null);
      setEndMs(0);
      setTargetIdx(-1);
      fetch("/settings", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => {
          if (!s || !Array.isArray(s.zone_bridges)) {
            setBridgedTargets([]);
            return;
          }
          const matches = s.zone_bridges
            .filter(
              (b: any) =>
                Number(b.source_device_id) === Number(deviceId) &&
                Number(b.source_group) === Number(zone) &&
                !(
                  Number(b.target_device_id) === Number(deviceId) &&
                  String(b.target_type || remoteType) === String(remoteType || "fut089") &&
                  Number(b.target_group) === Number(zone)
                )
            )
            .map((b: any) => ({
              device_id: Number(b.target_device_id),
              remote_type: String(b.target_type || remoteType || "fut089"),
              group_id: Number(b.target_group || zone),
            }));
          setBridgedTargets(matches);
          // Default to first bridged hardware target if one exists (e.g. Zone 7 RGBW or Atomic Fixture!)
          if (matches.length > 0) setTargetIdx(0);
        })
        .catch(() => setBridgedTargets([]));
    }
  }, [open, initialMode, deviceId, remoteType, zone]);

  React.useEffect(() => {
    if (endMs <= 0) return;
    const iv = window.setInterval(() => {
      const n = Date.now();
      setNowMs(n);
      if (n >= endMs) {
        setEndMs(0);
        setDoneMode(mode);
        window.clearInterval(iv);
      }
    }, 80);
    return () => window.clearInterval(iv);
  }, [endMs, mode]);

  if (!open) return null;

  const effTarget =
    targetIdx >= 0 && bridgedTargets[targetIdx]
      ? bridgedTargets[targetIdx]
      : { device_id: Number(deviceId), remote_type: remoteType || "fut089", group_id: Number(zone) };

  const totalMs = mode === "unpair" ? 3200 : 3500;
  const isBroadcasting = endMs > nowMs && endMs > 0;
  const remMs = isBroadcasting ? Math.max(0, endMs - nowMs) : 0;
  const pct = isBroadcasting ? Math.min(100, Math.max(5, Math.round(((totalMs - remMs) / totalMs) * 100))) : 0;
  const hexId = "0x" + Number(effTarget.device_id || 0).toString(16).toUpperCase().padStart(4, "0");
  const nativeHex = "0x" + Number(deviceId || 0).toString(16).toUpperCase().padStart(4, "0");

  const zk = `${deviceId}:${zone}`;
  const prof = houseOrg.zone_profiles[zk] || { mode: "rgb_cct", area_id: "" };
  const hasMultiCtrl = stackHasMultiModeController(currentEntries);
  const ledMeta = getReceiverLedMeta(prof.mode, isZh);
  const primaryHw = currentEntries[0]?.hw;
  const totalQty = currentEntries.reduce((s, x) => s + x.entry.qty, 0);

  const handleCloseModal = () => {
    if (isBroadcasting) {
      fetch("/api/remotes/virtual_send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: effTarget.device_id,
          remote_type: effTarget.remote_type,
          group_id: effTarget.group_id,
          action: "pair_abort",
          value: 0,
        }),
      }).catch(() => {});
      setEndMs(0);
    }
    onClose();
  };

  const fireBroadcast = async () => {
    const isUnp = mode === "unpair";
    setDoneMode(null);
    const n = Date.now();
    setNowMs(n);
    setEndMs(n + totalMs);
    try {
      await fetch("/api/remotes/virtual_send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: effTarget.device_id,
          remote_type: effTarget.remote_type,
          group_id: effTarget.group_id,
          action: isUnp ? "unpair_burst" : "pair_burst",
          value: isUnp ? 15 : 16,
        }),
      });
    } catch {}
  };

  const fireTest = async (act: "on" | "off") => {
    try {
      await fetch("/api/remotes/virtual_send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: effTarget.device_id,
          remote_type: effTarget.remote_type,
          group_id: effTarget.group_id,
          action: act,
          value: 0,
        }),
      });
    } catch {}
  };

  return (
    <div onClick={handleCloseModal} className="fixed inset-0 z-[65] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-3">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-t-2 sm:border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl text-xs mb-safe-bottom">
        <div className={`px-4 py-3 border-b flex items-start justify-between gap-2 ${mode === "unpair" ? "bg-rose-500/12 border-rose-500/40" : "bg-emerald-500/12 border-emerald-500/40"}`}>
          <div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-white">
              {isZh ? "2.4 GHz 灯具对码 / 清码向导" : "2.4 GHz Light Link / Unlink Assistant"}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {zoneTitle} · {hexId} · {effTarget.remote_type.toUpperCase()} {isZh ? `第 ${effTarget.group_id} 区` : `Zone ${effTarget.group_id}`}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleCloseModal} className="h-7 px-2.5 text-xs">
            {isZh ? "关闭" : "Close"} ✕
          </Button>
        </div>

        <div className="p-4 space-y-3">
          {bridgedTargets.length > 0 && (
            <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 p-2.5 space-y-1.5">
              <div className="text-[10.5px] font-extrabold text-violet-950 dark:text-violet-200">
                🔀 {isZh ? "检测到桥接目标槽位（清码时需匹配灯具原始绑定的 ID）：" : "Bridged RF Target Detected (match the ID the bulb was linked to):"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bridgedTargets.map((bt, idx) => {
                  const bHex = "0x" + bt.device_id.toString(16).toUpperCase().padStart(4, "0");
                  return (
                    <button
                      key={`${bt.remote_type}:${bt.device_id}:${bt.group_id}`}
                      type="button"
                      disabled={isBroadcasting}
                      onClick={() => setTargetIdx(idx)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer ${
                        targetIdx === idx
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      Bridged: {bHex} · {bt.remote_type.toUpperCase()} Z{bt.group_id}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={isBroadcasting}
                  onClick={() => setTargetIdx(-1)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer ${
                    targetIdx === -1
                      ? "bg-violet-600 border-violet-600 text-white"
                      : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  Native: {nativeHex} · {(remoteType || "fut089").toUpperCase()} Z{zone}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isBroadcasting}
              onClick={() => { setDoneMode(null); setMode("pair"); }}
              className={`rounded-xl border-2 p-2.5 text-left cursor-pointer transition ${mode === "pair" ? "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100" : "border-slate-200 dark:border-slate-800 opacity-75"}`}
            >
              <div className="font-extrabold text-xs">🔗 {isZh ? "对码绑定 (Link)" : "Link Light (Pair)"}</div>
              <div className="text-[10px] opacity-80 mt-0.5">{isZh ? "成功后慢闪 3 次" : "Blinks 3× slowly when linked"}</div>
            </button>
            <button
              type="button"
              disabled={isBroadcasting}
              onClick={() => { setDoneMode(null); setMode("unpair"); }}
              className={`rounded-xl border-2 p-2.5 text-left cursor-pointer transition ${mode === "unpair" ? "border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-100" : "border-slate-200 dark:border-slate-800 opacity-75"}`}
            >
              <div className="font-extrabold text-xs">🔓 {isZh ? "清除绑定 (Unlink)" : "Unlink Light (Clear)"}</div>
              <div className="text-[10px] opacity-80 mt-0.5">{isZh ? "成功后快闪 10 次" : "Blinks 10× rapidly when cleared"}</div>
            </button>
          </div>

          {/* Optional Fixture Graphic & Area / Multi-Mode Strip Role */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isZh ? "灯具图形与空间归属" : "Light Fixture Graphic & Space"}
              </span>
              <button
                type="button"
                onClick={onOpenFixturePicker}
                className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                {primaryHw ? (isZh ? "更换/叠加灯具 (130)" : "Change / Stack Light (130)") : (isZh ? "+ 浏览 130 款灯具" : "+ Browse 130 Lights")}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenFixturePicker}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-left cursor-pointer hover:border-rose-400"
              >
                <div className="w-8 h-8 rounded bg-white border border-slate-100 p-0.5 flex items-center justify-center shrink-0">
                  {primaryHw ? (
                    <img src={primaryHw.thumb || primaryHw.imageUrl} alt={primaryHw.sku} className="w-full h-full object-contain" />
                  ) : (
                    <LampCeiling className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                    {primaryHw ? `${totalQty > 1 ? `${totalQty}× ` : ""}${primaryHw.sku} ${primaryHw.keySpecs?.power || ""}` : (isZh ? "未选灯具图标" : "Select Light Graphic")}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate max-w-[180px]">
                    {primaryHw ? (isZh ? primaryHw.cleanNameZh || primaryHw.cleanName : primaryHw.cleanName) : (isZh ? "支持球泡、筒灯、5合1控制器等" : "Bulbs, downlights, 5-in-1 strips...")}
                  </div>
                </div>
              </button>

              <select
                value={prof.area_id || ""}
                onChange={(e) => onUpdateProfile({ area_id: e.target.value })}
                className="h-8 py-0 pl-2.5 pr-7 leading-tight rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-semibold cursor-pointer"
              >
                <option value="">{isZh ? "-- 未分配区域 --" : "-- Unassigned Area --"}</option>
                {houseOrg.areas.map((ar) => (
                  <option key={ar.id} value={ar.id}>{localizeAreaName(ar, isZh)}</option>
                ))}
              </select>
            </div>

            {hasMultiCtrl && (
              <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1">
                <div className="text-[10px] font-semibold text-slate-500">
                  {isZh ? "多合一灯带控制器输出模式：" : "Multi-Mode Controller Output (Pilot LED):"}
                </div>
                <select
                  value={prof.mode || "rgb_cct"}
                  onChange={(e) => onUpdateProfile({ mode: e.target.value as ReceiverLedMode })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
              <div className="font-bold text-[11px]">1. {isZh ? "先断电 5 秒以上" : "Power Light OFF (5+ sec)"}</div>
              <div className="text-[11px] text-slate-500">{isZh ? "将灯具或控制器的物理电源彻底关闭至少 5 秒。" : "Switch the bulb or strip controller mains power OFF for at least 5 seconds."}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
              <div className="font-bold text-[11px]">2. {isZh ? "点击发射并在 3 秒内通电" : "Start Broadcast & Flip Power ON"}</div>
              <div className="text-[11px] text-slate-500">{isZh ? "点击下方按钮后立即在 3 秒内打开电源开关。" : "Click Start below, then immediately flip power ON within 3 seconds."}</div>
            </div>
          </div>

          {isBroadcasting ? (
            <div className={`rounded-xl border-2 p-3 space-y-2 ${mode === "unpair" ? "border-rose-500/60 bg-rose-500/10" : "border-emerald-500/60 bg-emerald-500/10"}`}>
              <div className="flex items-center justify-between">
                <span className="font-extrabold animate-pulse">
                  {mode === "unpair" ? (isZh ? "正在高频发射清码信号..." : "Broadcasting Unlink Burst...") : (isZh ? "正在高频发射对码信号..." : "Broadcasting 2.4GHz Link Burst...")}
                </span>
                <span className="font-mono font-extrabold">{(remMs / 1000).toFixed(1)}s</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full transition-all duration-75 ${mode === "unpair" ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={fireBroadcast}
              className={`w-full py-2.5 rounded-xl font-extrabold text-xs text-white shadow-sm cursor-pointer transition ${
                mode === "unpair" ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              📡 {mode === "unpair" ? (isZh ? "开始 3.2 秒清码广播" : "Start 3.2s Unlink Broadcast") : (isZh ? "开始 3.5 秒对码广播" : "Start 3.5s Link Broadcast")}
            </button>
          )}

          {doneMode && !isBroadcasting && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-[11px]">{isZh ? "广播已完成 — 测试该分区响应：" : "Broadcast finished — test zone response:"}</span>
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => fireTest("on")} className="h-7 px-2.5 text-xs font-bold">Test ON</Button>
                <Button size="sm" variant="outline" onClick={() => fireTest("off")} className="h-7 px-2.5 text-xs font-bold">Test OFF</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export { ENRICHED_24GHZ_CATALOG };
