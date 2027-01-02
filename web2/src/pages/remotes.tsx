import { MobileRemotesCockpit } from "../components/MobileRemotesCockpit";
import { LivePhysicalMirrorModal } from "../components/LivePhysicalMirrorModal";
import { Day2GuidedRemoteSheet, Day2RemoteTab } from "@/components/remotes/day2-guided-remote-sheet";
import { ReplaceRemoteModal } from "@/components/remotes/replace-remote-modal";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useWebSocketContext } from "@/lib/websocket";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useLightState } from "@/lib/light-state";
import { LampCeiling, Plus as IconPlus, Minus as IconMinus } from "lucide-react";
import {
  SharedFixtureStackItem,
  readLocalZoneStacks,
  writeLocalZoneStacks,
  resolveStackForZone,
  parseWattsSpec,
  computeZoneLivingAura,
  ZoneFixtureBrowserModal,
  CRYSTAL_DOCK_BAR_CLS,
  CRYSTAL_SUBTRAY_CLS,
  CRYSTAL_ALL_ACTIVE_CLS,
  CRYSTAL_ALL_IDLE_CLS,
  AREA_ACCENT_THEMES as SHARED_CRYSTAL_THEMES,
  ENRICHED_24GHZ_CATALOG,
  formatZoneCountLabel,
  stackHasMultiModeController,
} from "@/lib/house-org-sync";
import {
  Home as AreaIconHome,
  Sofa as AreaIconSofa,
  BedDouble as AreaIconBed,
  Utensils as AreaIconUtensils,
  Bath as AreaIconBath,
  Tv as AreaIconTv,
  Lamp as AreaIconLamp,
  Trees as AreaIconTrees,
  Fence as AreaIconFence,
  Sun as AreaIconSun,
  Waves as AreaIconWaves,
  Cpu as AreaIconCpu,
  Briefcase as AreaIconOffice,
  Car as AreaIconCar,
  Wrench as AreaIconWrench,
  Building2 as AreaIconBuilding,
  Sparkles as AreaIconSparkles,
} from "lucide-react";

const AREA_ICON_CATALOG: Record<string, React.ComponentType<{ className?: string }>> = {
  home: AreaIconHome,
  sofa: AreaIconSofa,
  bed: AreaIconBed,
  utensils: AreaIconUtensils,
  bath: AreaIconBath,
  tv: AreaIconTv,
  lamp: AreaIconLamp,
  trees: AreaIconTrees,
  fence: AreaIconFence,
  sun: AreaIconSun,
  waves: AreaIconWaves,
  cpu: AreaIconCpu,
  office: AreaIconOffice,
  car: AreaIconCar,
  wrench: AreaIconWrench,
  building: AreaIconBuilding,
  sparkles: AreaIconSparkles,
};

type AreaAccentKey = "sky" | "emerald" | "violet" | "amber" | "rose" | "cyan";

const AREA_ACCENT_THEMES: Record<AreaAccentKey, {
  swatchCls: string;
  tabActiveCls: string;
  tabIdleCls: string;
  panelTintCls: string;
  watermarkCls: string;
}> = {
  sky: {
    swatchCls: "bg-sky-500",
    tabActiveCls: "bg-sky-600 text-white border-sky-600 shadow-xs",
    tabIdleCls: "bg-sky-500/8 border-sky-500/25 text-sky-950 dark:text-sky-200 hover:bg-sky-500/15",
    panelTintCls: "bg-gradient-to-br from-sky-500/[0.06] via-transparent to-indigo-500/[0.04] border-sky-500/30",
    watermarkCls: "text-sky-500/[0.07] dark:text-sky-400/[0.08]",
  },
  emerald: {
    swatchCls: "bg-emerald-500",
    tabActiveCls: "backdrop-blur-sm bg-emerald-500/18 text-emerald-900 dark:text-emerald-100 border-emerald-500/50 shadow-2xs shadow-xs",
    tabIdleCls: "bg-emerald-500/8 border-emerald-500/25 text-emerald-950 dark:text-emerald-200 hover:bg-emerald-500/15",
    panelTintCls: "bg-gradient-to-br from-emerald-500/[0.07] via-transparent to-teal-500/[0.04] border-emerald-500/30",
    watermarkCls: "text-emerald-500/[0.07] dark:text-emerald-400/[0.08]",
  },
  violet: {
    swatchCls: "bg-violet-500",
    tabActiveCls: "bg-violet-600 text-white border-violet-600 shadow-xs",
    tabIdleCls: "bg-violet-500/8 border-violet-500/25 text-violet-950 dark:text-violet-200 hover:bg-violet-500/15",
    panelTintCls: "bg-gradient-to-br from-violet-500/[0.07] via-transparent to-fuchsia-500/[0.04] border-violet-500/30",
    watermarkCls: "text-violet-500/[0.07] dark:text-violet-400/[0.08]",
  },
  amber: {
    swatchCls: "bg-amber-500",
    tabActiveCls: "bg-amber-600 text-white border-amber-600 shadow-xs",
    tabIdleCls: "bg-amber-500/8 border-amber-500/25 text-amber-950 dark:text-amber-200 hover:bg-amber-500/15",
    panelTintCls: "bg-gradient-to-br from-amber-500/[0.07] via-transparent to-orange-500/[0.04] border-amber-500/30",
    watermarkCls: "text-amber-500/[0.08] dark:text-amber-400/[0.08]",
  },
  rose: {
    swatchCls: "bg-rose-500",
    tabActiveCls: "bg-rose-600 text-white border-rose-600 shadow-xs",
    tabIdleCls: "bg-rose-500/8 border-rose-500/25 text-rose-950 dark:text-rose-200 hover:bg-rose-500/15",
    panelTintCls: "bg-gradient-to-br from-rose-500/[0.06] via-transparent to-pink-500/[0.04] border-rose-500/30",
    watermarkCls: "text-rose-500/[0.07] dark:text-rose-400/[0.08]",
  },
  cyan: {
    swatchCls: "bg-cyan-500",
    tabActiveCls: "bg-cyan-600 text-white border-cyan-600 shadow-xs",
    tabIdleCls: "bg-cyan-500/8 border-cyan-500/25 text-cyan-950 dark:text-cyan-200 hover:bg-cyan-500/15",
    panelTintCls: "bg-gradient-to-br from-cyan-500/[0.07] via-transparent to-sky-500/[0.04] border-cyan-500/30",
    watermarkCls: "text-cyan-500/[0.07] dark:text-cyan-400/[0.08]",
  },
};

function inferAreaStyleFromName(name: string, fallbackId?: string): { icon: string; accent: AreaAccentKey } {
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

declare global {
  interface Window {
    MiBoxerCatalog?: {
      MODELS: CatalogModel[];
      renderModelSvg: (model: CatalogModel, opts?: any) => string;
      isCapacitiveFlatPanel?: (model: any) => boolean;
      isStencilEditable?: (model: any) => boolean;
      isRfCertified?: (model: any) => boolean;
      getCertifiedProfile?: (model: any) => any;
      syncCustomModelsFromHub?: (hubBase?: string) => Promise<CatalogModel[]>;
    };
    MiLightRemoteStudio?: any;
  }
}

interface CatalogModel {
  id: string;
  name?: string;
  title?: string;
  sub?: string;
  cat: string;
  proto: string;
  zones: number;
  finish?: string;
  pairId?: string;
  readonly?: boolean;
  isCustom?: boolean;
  baseModel?: string;
  base?: string;
  facia?: any;
  touchZones?: any;
}

interface GestureConfig {
  short: boolean;
  long: boolean;
  double: boolean;
  triple: boolean;
  window_ms: number;
}

interface SurfaceSegmentConfig {
  enabled: boolean;
  segments: number;
  offset_deg?: number;
  zone_mask: number;
  labels: string[];
}

interface TouchZonesConfig {
  hue_ring: SurfaceSegmentConfig;
  cct_bar: SurfaceSegmentConfig;
  sat_bar: SurfaceSegmentConfig;
  bri_bar: SurfaceSegmentConfig;
}

interface RegisteredRemote {
  device_id: number;
  hex_id: string;
  remote_type: string;
  protocol?: string;
  visual_model: string;
  model_id?: string;
  name: string;
  topic_prefix: string;
  num_zones: number;
  active: boolean;
  purpose?: string;
  studio_ready?: boolean;
  observed_zones?: number;
  gestures?: GestureConfig;
  child_lock?: { enabled: boolean; timeout_sec: number; sequence: string; locked?: boolean };
  touch_zones?: TouchZonesConfig;
  facia?: any;
  calibration?: any;
  linked_device_id?: number;
  linked_hex_id?: string;
}

interface RemoteEventItem {
  seq: number;
  age_ms?: number;
  device_id: number;
  hex_id: string;
  group_id: number;
  remote_type: string;
  action: string;
  gesture?: string;
  segment?: number;
  segments_total?: number;
  label?: string;
  value: number;
  v2_dec?: string;
  source: string;
}

const DEFAULT_GESTURES: GestureConfig = {
  short: true,
  long: true,
  double: false,
  triple: false,
  window_ms: 360,
};

const makeDefaultSurface = (segs: number, prefix: string): SurfaceSegmentConfig => ({
  enabled: false,
  segments: segs,
  offset_deg: 0,
  zone_mask: 0xffff,
  labels: Array.from({ length: segs }, (_, i) => `${prefix} ${i + 1}`),
});

const normalizeTouchZones = (tz?: Partial<TouchZonesConfig>): TouchZonesConfig => ({
  hue_ring: { ...makeDefaultSurface(6, "Slice"), ...(tz?.hue_ring || {}) },
  cct_bar: { ...makeDefaultSurface(4, "CCT"), ...(tz?.cct_bar || {}) },
  sat_bar: { ...makeDefaultSurface(4, "Sat"), ...(tz?.sat_bar || {}) },
  bri_bar: { ...makeDefaultSurface(4, "Preset"), ...(tz?.bri_bar || {}) },
});

const ACT_TO_SVG: Record<string, string[]> = {
  on: ["on", "zone_on"],
  off: ["off", "zone_off"],
  brightness: ["brightness"],
  saturation: ["saturation", "kelvin"],
  color_temp: ["kelvin", "saturation"],
  kelvin: ["kelvin", "saturation"],
  hue: ["hue"],
  mode_speed_up: ["mode_speed_up", "speed_up"],
  mode_speed_down: ["mode_speed_down", "speed_down"],
  set_white: ["set_white"],
  mode: ["mode", "next_mode"],
  next_mode: ["next_mode", "mode"],
  night_mode: ["off", "night_mode"],
};

const SVG_NS = "http://www.w3.org/2000/svg";

function polarPoint(cx: number, cy: number, r: number, degFromTopClockwise: number) {
  const rad = ((degFromTopClockwise - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeRingWedge(cx: number, cy: number, rInner: number, rOuter: number, startDeg: number, endDeg: number): string {
  const p1 = polarPoint(cx, cy, rOuter, startDeg);
  const p2 = polarPoint(cx, cy, rOuter, endDeg);
  const p3 = polarPoint(cx, cy, rInner, endDeg);
  const p4 = polarPoint(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}



// Zero-dependency ISO/IEC 18004 QR Code SVG Generator (Versions 1-6, Byte mode, ECC Level L) — 100% offline LAN scannable!
function buildScannableQrSvg(text: string, pxSize = 116): string {
  const data = Array.from(new TextEncoder().encode(text));
  // Version capacities for Byte Mode, ECC-L: [version, totalCodewords, ecCodewords, dataBytesMax]
  const VTAB: [number, number, number, number][] = [
    [1, 26, 7, 17],
    [2, 44, 10, 32],
    [3, 70, 15, 53],
    [4, 100, 20, 78],
    [5, 134, 26, 106],
    [6, 172, 36, 134], // 2 blocks of (68 data + 18 ec) -> handled via single/dual block table below
  ];
  const BLOCKS: Record<number, [number, number][]> = {
    1: [[19, 7]],
    2: [[34, 10]],
    3: [[55, 15]],
    4: [[80, 20]],
    5: [[108, 26]],
    6: [[68, 18], [68, 18]],
  };
  let ver = 6;
  for (const [v, , , maxB] of VTAB) {
    if (data.length <= maxB) { ver = v; break; }
  }
  const blkSpec = BLOCKS[ver];
  const totalDataCw = blkSpec.reduce((s, b) => s + b[0], 0);

  // Bit buffer: Mode 0100 (Byte), 8-bit length, payload, terminator, pad 0xEC / 0x11
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(data.length, 8);
  for (const b of data) pushBits(b, 8);
  const maxBits = totalDataCw * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const dataCw: number[] = [];
  for (let i = 0; i < bits.length && dataCw.length < totalDataCw; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | (bits[i + j] || 0);
    dataCw.push(byte);
  }
  let padToggle = true;
  while (dataCw.length < totalDataCw) {
    dataCw.push(padToggle ? 0xEC : 0x11);
    padToggle = !padToggle;
  }

  // GF(256) Reed-Solomon (primitive 0x11D)
  const gfExp = new Uint8Array(512);
  const gfLog = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    gfExp[i] = x;
    gfLog[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
  const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

  const rsEncode = (msg: number[], ecLen: number): number[] => {
    let gen = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(gen.length + 1).fill(0);
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gfMul(gen[j], gfExp[i]);
      }
      gen = next;
    }
    const rem = new Array(ecLen).fill(0);
    for (const b of msg) {
      const factor = b ^ rem[0];
      rem.shift();
      rem.push(0);
      for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
    return rem;
  };

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const [dLen, eLen] of blkSpec) {
    const blk = dataCw.slice(offset, offset + dLen);
    offset += dLen;
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, eLen));
  }
  const finalCw: number[] = [];
  const maxDLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDLen; i++) for (const b of dataBlocks) if (i < b.length) finalCw.push(b[i]);
  const maxELen = Math.max(...ecBlocks.map((b) => b.length));
  for (let i = 0; i < maxELen; i++) for (const b of ecBlocks) if (i < b.length) finalCw.push(b[i]);

  const size = ver * 4 + 17;
  const grid: (number | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setMod = (r: number, c: number, v: number, res = true) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = v;
      if (res) reserved[r][c] = true;
    }
  };
  const placeFinder = (tr: number, tc: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const inRing = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setMod(tr + r, tc + c, inOuter && (inRing || inCore) ? 1 : 0, true);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setMod(6, i, i % 2 === 0 ? 1 : 0, true);
    if (!reserved[i][6]) setMod(i, 6, i % 2 === 0 ? 1 : 0, true);
  }
  if (ver >= 2) {
    const pos = [6, size - 7];
    for (const ar of pos) {
      for (const ac of pos) {
        if (reserved[ar][ac]) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const v = Math.max(Math.abs(r), Math.abs(c)) !== 1 ? 1 : 0;
            setMod(ar + r, ac + c, v, true);
          }
        }
      }
    }
  }
  setMod(size - 8, 8, 1, true);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = true;
    if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = true;
  }

  const streamBits: number[] = [];
  for (const cw of finalCw) for (let i = 7; i >= 0; i--) streamBits.push((cw >>> i) & 1);
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (!reserved[r][c]) {
          const b = bitIdx < streamBits.length ? streamBits[bitIdx++] : 0;
          // Mask 0: (r + c) % 2 === 0
          grid[r][c] = ((r + c) % 2 === 0) ? (b ^ 1) : b;
        }
      }
    }
    upward = !upward;
  }

  // Format info for ECC-L (01) + Mask 0 (000) -> 0x77C4
  const fmt = 0x77C4;
  const fCoords1: [number, number][] = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  const fCoords2: [number, number][] = [[size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],[8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> (14 - i)) & 1;
    grid[fCoords1[i][0]][fCoords1[i][1]] = bit;
    grid[fCoords2[i][0]][fCoords2[i][1]] = bit;
  }

  const quiet = 3;
  const tot = size + quiet * 2;
  let pathD = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === 1) pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges"><rect width="${tot}" height="${tot}" fill="#ffffff" rx="1.5"/><path d="${pathD}" fill="#0f172a"/></svg>`;
}

// Resolve built-in Showcase Stencil Artwork (B0 Suite, B4-B Matte Hybrid, B8 Petal Estate) when /api/remotes/custom_models is empty
function resolveStencilSpec(rem: any, Cat: any, studioMetaMap: Record<string, any>) {
  const allModels: any[] = Cat?.MODELS || [];
  const customList: any[] = Cat?.CUSTOM_MODELS || [];
  const vm = String(rem?.visual_model || "");
  const metaEntry = studioMetaMap[String(rem?.hex_id || "").toUpperCase()] || studioMetaMap[String(rem?.hex_id || "")] || {};
  const custEntry =
    customList.find((c: any) => c.id === vm) ||
    allModels.find((m: any) => m.id === vm && (m.isCustom || m.facia || m.touchZones || m.touch_zones));

  // Determine exact base hardware model (keep -B black finish when hybrid matte B4-B!)
  let baseId = String(custEntry?.baseModel || custEntry?.base || rem?.base_model || "");
  if (!baseId) {
    if (vm === "CUST_B4_3D_HYBRID" || /B4-B/i.test(String(rem?.name || ""))) baseId = "B4-B";
    else if (vm === "CUST_B8_3D_ESTATE" || vm.startsWith("CUST_B8")) baseId = "B8";
    else if (vm === "CUST_B0_3D_SUITE" || vm.startsWith("CUST_B0")) baseId = "B0";
    else if (vm.startsWith("CUST_")) baseId = vm.replace(/^CUST_/, "").split("_")[0];
    else baseId = vm || "FUT089";
  }
  const baseMod =
    allModels.find((m: any) => m.id === baseId && !m.isCustom) ||
    allModels.find((m: any) => m.id === baseId.replace(/-B$/i, "") && !m.isCustom) ||
    allModels.find((m: any) => m.proto === rem?.remote_type && !m.isCustom) ||
    allModels[0];

  // Fallback to MiBoxerCatalog.getSamplePresetsForModel(baseMod) so built-in Showcase Stencils ALWAYS have full facia artwork!
  let samplePreset: any = null;
  if (vm.startsWith("CUST_") && typeof Cat?.getSamplePresetsForModel === "function" && baseMod) {
    const presets: any[] = Cat.getSamplePresetsForModel(baseMod) || [];
    if (vm === "CUST_B0_3D_SUITE") samplePreset = presets.find((p) => p.id === "b0_smart_suite") || presets[0];
    else if (vm === "CUST_B8_3D_ESTATE") samplePreset = presets.find((p) => p.id === "b8_petal_zone1_3d_home") || presets[0];
    else if (vm === "CUST_B4_3D_HYBRID") samplePreset = presets.find((p) => /hybrid|apartment/i.test(String(p.id || ""))) || presets[0];
    else samplePreset = presets[0] || null;
  }

  const effFacia = rem?.facia || metaEntry.facia || custEntry?.facia || samplePreset?.facia || undefined;
  const effTz = rem?.touch_zones || metaEntry.touch_zones || custEntry?.touchZones || custEntry?.touch_zones || samplePreset?.touch_zones || undefined;
  const effCal = rem?.calibration || metaEntry.calibration || custEntry?.calibration || undefined;

  // Build synthetic overlayModel object for mountPeelableStage so peelable view ALSO renders the full stencil!
  const overlayMod = effFacia
    ? { ...(baseMod || {}), id: vm || baseMod?.id, baseModel: baseMod?.id || baseId, isCustom: true, name: rem?.name, facia: effFacia, touchZones: effTz }
    : (custEntry || baseMod);

  return { baseId, baseMod, overlayMod, effFacia, effTz, effCal };
}


// Convert MiBoxer / HSV Hue (240°=12:00 Blue, 185°=Cyan, 125°=Green, 54°=6:00 Yellow, 0°=Red, 332°=9:00 Rose)
// back to intuitive physical ring compass degrees (0°=12:00 Top, 90°=3:00 Right, 180°=6:00 Bottom, 270°=9:00 Left)!
function mbxHsvToClockDeg(hsvDeg: number): number {
  const h = ((Number(hsvDeg) % 360) + 360) % 360;
  const segs: [number, number, number, number][] = [
    [240, 202,   0,  35],
    [202, 185,  35,  68],
    [185, 152,  68, 105],
    [152, 125, 105, 135],
    [125,  84, 135, 162],
    [ 84,  54, 162, 182],
    [ 54,  25, 182, 206],
    [ 25,   0, 206, 232],
    [360, 332, 232, 265],
    [332, 280, 265, 305],
    [280, 255, 305, 335],
    [255, 240, 335, 360],
  ];
  for (let i = 0; i < segs.length; i++) {
    const [hStart, hEnd, dStart, dEnd] = segs[i];
    if (h <= hStart && h >= hEnd) {
      const t = (hStart - h) / Math.max(0.001, hStart - hEnd);
      return Math.round(((dStart + (dEnd - dStart) * t) % 360 + 360) % 360) % 360;
    }
  }
  return 232;
}

function hasSharedCctSatSlider(rem: RegisteredRemote | null | undefined, baseShellId?: string): boolean {
  if (!rem) return false;
  const sh = String(baseShellId || rem.visual_model || "").toUpperCase().replace(/-B$/, "");
  if (sh === "B8" || sh === "FUT089" || sh === "FUT089S" || sh === "C8" || sh === "FUT100" || sh === "FUT088") return true;
  return rem.remote_type === "fut089" || rem.remote_type === "fut100";
}

const SYM_STAR = String.fromCharCode(0x2605);
const SYM_R    = String.fromCharCode(0x2192);
const SYM_L    = String.fromCharCode(0x2190);
const SYM_DOT  = String.fromCharCode(0x2022);
// DASH_BILINGUAL_DICT: Locked-in EN + Simplified Chinese parity (Plain-English "Smart Home" & "View", Zero Developer Jargon)
const DASH_I18N: Record<"en" | "zh", Record<string, string>> = {
  en: {
    keymapLabel: "COLOR KEY:",
    kmZoneMaster: "\u2605 Zone Master \u2192 Real Lights",
    kmPhysRelay: "Physical Relay \u2192 Real Lights",
    kmStencilPhys: "Stencil on Physical Remote",
    kmPhysMqtt: "RF Remote \u2192 Smart Home",
    kmStencilVirt: "Stencil on Virtual MiLight",
    kmPureVirt: "Pure Virtual (Smart Home)",
    kmHybrid: "Hybrid (Lights + Smart Home)",
    hideKey: "Hide Key",
    showKey: "Show Key",
    wipHidden: "+{n} Unconfigured Hidden",
    roleZoneMaster: "\u2605 Zone Master ({n} Real Zones)",
    roleZoneMasterDetail: "Primary Hub Controller paired directly to {n} Real House Light Zones",
    roleStencilPhys: "Stencil on Real {shell} ({hex})",
    roleStencilPhysDetail: "Custom Stencil Overlay mounted on Real Hardware ({name})",
    rolePhysRelay: "Physical Relay \u2192 {target} ({hex})",
    rolePhysRelayDetail: "RF Remote Panel controlling {target} ({hex})",
    roleHybrid: "Hybrid \u2192 {hex} + Smart Home",
    roleHybridDetail: "Controlling Real Lights ({target}) AND Smart Home Automations",
    roleStencilVirt: "Stencil on Virtual {shell}",
    roleStencilVirtDetail: "Custom Stencil Overlay on Virtual {shell} Remote (3D & Smart Home)",
    rolePureVirt: "Virtual MiLight (Smart Home)",
    rolePureVirtDetail: "Virtual MiLight Remote for 3D House & Smart Home Automations",
    rolePhysMqtt: "RF Remote \u2192 Smart Home",
    rolePhysMuted: "RF Remote (Paused)",
    rolePhysMqttDetail: "RF Remote 2.4GHz Remote driving Smart Home Automations",
    relMasterRelayed: "\u2190 Controlled by: {list}",
    relMasterDirect: "Controls {n} Paired House Light Zones Directly",
    relStencilPhys: "Stencil \u2192 Physical {name} ({hex})",
    relRelayMuted: "Controls {target} ({hex}) \u00B7 Smart Home Paused",
    relStencilVirt: "Underlying: Virtual {shell} \u00B7 Smart Home Ready",
    relSmartHomeReady: "Sends button presses to Smart Home & 3D View",
    relayFromLabel: "\u2190 Relay from:",
    mountStencilLabel: "Mount Stencil onto Real or Virtual {shell}:",
    optVirtualShell: "\u25C6 Virtual {shell} Remote (3D & Smart Home)",
    optRealPhys: "\u2605 RF Remote: {name} ({hex})",
    modeLiveRf: "Real Lights",
    modeVirtual: "Smart Home",
    modeBoth: "Both",
    optVirtOnly: "-- Smart Home & 3D Only (No Bulb Relay) --",
    inspectBtn: "View",
    qrShortBtn: "QR",
    underVirtBadge: "Underlying Virtual {shell} (Standard Mi-Light)",
    underPhysBadge: "Underlying Physical {shell} ({hex})",
    underVirtTitle: "Virtual {shell} Standard Remote",
    underVirtDesc: "Standard factory {shell} layout (smooth color ring & standard sliders).",
    underPhysDesc: "Physical {shell} hardware ({hex}) underneath custom stencil.",
    stencilSurfaceIdle: "Stencil Ready \u2014 click any button/slice to preview action",
    rawSurfaceIdle: "Standard {shell} Ready \u2014 click to test factory button",
    interpStencilTag: "Stencil",
    interpRawTag: "Standard {shell}",
    srcRf: "2.4G RF",
    srcClick: "Click/Phone",
    zoneShort: "Z{z}",
    actSlice: "{surface} Button #{idx}: \"{label}\"",
    actPad: "Button \"{label}\" ({act})",
    actHue: "Color Ring {val}\u00B0",
    actBri: "Brightness {val}%",
    actCct: "Warm/Cool White {val}%",
    actSat: "Color Saturation {val}%",
    actOn: "Turn ON",
    actOff: "Turn OFF",
    actWhite: "Pure White",
    actNight: "Night Light",
    actMode: "Lighting Effect {val}",
    actSpeedUp: "Effect Speed +",
    actSpeedDown: "Effect Speed -",
    spotSubtitle: "Read-only overview \u2014 click buttons, peel stencil, or scan QR to use on your phone",
    spotDualInterp: "Live Button Press Readout",
    spotStencilBox: "Stencil Action (Custom Buttons & Slices)",
    spotRawBox: "Standard Mi-Light Action (Underlying Surface)",
    spotNoPressYet: "Click any button on the remote or scan the QR code on your phone to test live.",
    spotSegments: "Custom Touch Slices:",
    spotSegmentsNone: "Standard smooth color ring & sliders",
    spotGestures: "Tap Actions Enabled:",
    spotQrStencilTitle: "Phone Web Remote (Stencil Layout)",
    spotQrRawTitle: "Phone Web Remote (Standard {shell} Layout)",
    spotQrHint: "Scan with phone camera or click Open to run multiple Web Remotes side-by-side",
    spotOpenWebBtn: "Open Web Remote \u2197",
    spotFullStudioBtn: "Edit in Remote Studio \u2192",
    linkShortBtn: "\uD83D\uDD17 Link",
    linkModalBtn: "\uD83D\uDD17 Link / Unlink Light",
    linkModalTitle: "2.4 GHz Light Link / Unlink Assistant",
    linkModalSub: "Pair a new Mi-Light / MiBoxer bulb or clear an existing zone assignment",
    linkModePair: "\uD83D\uDD17 Link Light (Pair)",
    linkModePairSub: "Blinks 3\u00D7 slowly when linked",
    linkModeUnpair: "\uD83D\uDD13 Unlink Light (Clear)",
    linkModeUnpairSub: "Blinks 10\u00D7 rapidly when cleared",
    linkTargetLabel: "Transmitting Identity:",
    linkRelayNotice: "Relayed via {panel} ({phex}) \u2192 Pairing directly to Master {master} ({mhex})",
    linkUseRelayMaster: "Target Master ({hex})",
    linkUseOwnId: "Panel Own ID ({hex})",
    linkZoneSelectLabel: "Select Target Zone to Link / Unlink:",
    linkSingleChanNote: "Single-Channel Protocol (Group 0 — no zone selection required)",
    linkStep1Title: "1. Power Light OFF (5+ sec)",
    linkStep1Body: "Switch the physical bulb or controller mains power completely OFF for at least 5 seconds.",
    linkStep2Title: "2. Start Broadcast & Flip Power ON",
    linkStep2BodyPair: "Click Start below, then immediately switch the light power ON within 3 seconds. The bulb will blink 3 times slowly.",
    linkStep2BodyUnpair: "Click Start below, then immediately switch the light power ON within 3 seconds. The bulb will blink 10 times rapidly.",
    linkStartPairBtn: "\uD83D\uDCE1 Start 3.5s Link Broadcast",
    linkStartUnpairBtn: "\uD83D\uDCE1 Start 3.2s Unlink Broadcast",
    linkStopBtn: "\u23F9 Stop Broadcast",
    linkBroadcastingPair: "Broadcasting 2.4 GHz LINK bursts to {hex} \u00B7 Zone {z}...",
    linkBroadcastingUnpair: "Broadcasting 2.4 GHz UNLINK bursts to {hex} \u00B7 Zone {z}...",
    linkDonePair: "\u2705 Link broadcast finished! Did the light blink 3\u00D7 slowly? Test it below:",
    linkDoneUnpair: "\u2705 Unlink broadcast finished! Did the light blink 10\u00D7 rapidly?",
    linkTestOnBtn: "Test ON",
    linkTestOffBtn: "Test OFF",
    areaAllTab: "All Areas",
    areaManageBtn: "+ Areas",
    areaModalTitle: "Manage Household Areas",
    areaModalSub: "Group remotes, wall panels, and zones into clean room/outdoor tabs",
    areaInputPlaceholder: "New area name (e.g. Upstairs, Backyard, Shed)...",
    areaAddBtn: "Add Area",
    areaUnassigned: "Unassigned / General",
    compactZonesPill: "{n} Paired Zones",
    viewZonesBtn: "Zones \u2192",
    ledModeRgbCct: "\uD83D\uDD35 Blue \u00B7 RGB+CCT (5ch)",
    ledModeRgbw: "\uD83D\uDFE2 Green \u00B7 RGBW (4ch)",
    ledModeCct: "\uD83D\uDFE1 Yellow \u00B7 CCT (Dual White)",
    ledModeRgb: "\uD83D\uDD34 Red \u00B7 RGB (3ch)",
    ledModeDimmer: "\u26AA White \u00B7 Single Dimmer",
    ledHintRgbCct: "Full Color Ring + Saturation + Warm/Cool CCT + W",
    ledHintRgbw: "4ch RGBW Mode: Color + Sat (W-mix) + W Pure White (CCT slider disabled -> routes to set_white)",
    ledHintCct: "Dual-White Mode: Warm/Cool CCT & Brightness only (Color Ring disabled)",
    ledHintRgb: "3ch RGB Strip: Color Ring, Brightness & Dynamic Modes (CCT & W disabled)",
    ledHintDimmer: "Single-Channel Dimmer: ON / OFF / Night & Brightness only",
    remotesEmptyArea: "No remotes assigned to this area yet. Assign an area on any remote or zone, or switch to All Areas.",
    areaAssignLabel: "Area:",
    closeBtn: "Close",
    kioskGlowOn: "Glow ON",
    kioskGlowOff: "Glow",
    kioskStandardBadge: "Standard Mi-Light",
    kioskStencilBadge: "Custom Stencil",
    wmWhiteBadge: "\u2600\uFE0F White \u00B7 CCT",
    wmColorBadge: "\uD83C\uDFA8 Color \u00B7 Sat",
    wmWhiteTip: "Slider Mode: CCT Temperature (click W or Color Ring, or click here to toggle)",
    wmColorTip: "Slider Mode: Color Saturation (click W to return to CCT mode)",
    kioskReady: "Tap any button or slider \u2014 live synced with Hub",
    kioskClosedTitle: "Web Remote Closed",
    kioskClosedSub: "You can now close or swipe away this browser tab.",
    kioskReopenBtn: "Reopen Remote",
  },
  zh: {
    keymapLabel: "\u989c\u8272\u56fe\u4f8b\uff1a",
    kmZoneMaster: "\u2605 \u4e3b\u63a7\u7f51\u5173 \u2192 \u5b9e\u4f53\u706f\u5177",
    kmPhysRelay: "\u5b9e\u4f53\u9762\u677f \u2192 \u5b9e\u4f53\u706f\u5177",
    kmStencilPhys: "\u5b9a\u5236\u8d34\u819c \u2192 \u5b9e\u4f53\u9065\u63a7",
    kmPhysMqtt: "\u5b9e\u4f53\u9065\u63a7 \u2192 \u667a\u80fd\u5bb6\u5c45",
    kmStencilVirt: "\u5b9a\u5236\u8d34\u819c \u2192 \u865a\u62df\u9065\u63a7",
    kmPureVirt: "\u7eaf\u865a\u62df (\u667a\u80fd\u5bb6\u5c45)",
    kmHybrid: "\u6df7\u5408\u53cc\u63a7 (\u706f\u5177 + \u667a\u80fd\u5bb6\u5c45)",
    hideKey: "\u9690\u85cf\u56fe\u4f8b",
    showKey: "\u663e\u793a\u56fe\u4f8b",
    wipHidden: "\u5df2\u9690\u85cf {n} \u4e2a\u672a\u914d\u7f6e",
    roleZoneMaster: "\u2605 \u4e3b\u63a7\u7f51\u5173 ({n} \u4e2a\u5b9e\u4f53\u5206\u533a)",
    roleZoneMasterDetail: "\u76f4\u8fde\u63a7\u5236 {n} \u4e2a\u5168\u5c4b\u5b9e\u4f53\u706f\u5177\u5206\u533a",
    roleStencilPhys: "\u5b9e\u4f53 {shell} \u5b9a\u5236\u8d34\u819c ({hex})",
    roleStencilPhysDetail: "\u5b9a\u5236\u8d34\u819c\u5df2\u7ed1\u5b9a\u81f3\u5b9e\u4f53\u786c\u4ef6 ({name})",
    rolePhysRelay: "\u5b9e\u4f53\u8f6c\u53d1 \u2192 {target} ({hex})",
    rolePhysRelayDetail: "\u5b9e\u4f53\u9762\u677f\u76f4\u63a5\u63a7\u5236 {target} ({hex})",
    roleHybrid: "\u6df7\u5408\u53cc\u63a7 \u2192 {hex} + \u667a\u80fd\u5bb6\u5c45",
    roleHybridDetail: "\u540c\u65f6\u63a7\u5236\u5b9e\u4f53\u706f\u5177 ({target}) \u4e0e\u667a\u80fd\u5bb6\u5c45\u8054\u52a8",
    roleStencilVirt: "\u865a\u62df {shell} \u5b9a\u5236\u8d34\u819c",
    roleStencilVirtDetail: "\u6302\u8f7d\u5728\u865a\u62df {shell} \u4e0a\u7684\u5b9a\u5236\u8d34\u819c (3D \u4e0e\u667a\u80fd\u5bb6\u5c45)",
    rolePureVirt: "\u865a\u62df\u9065\u63a7 (\u667a\u80fd\u5bb6\u5c45)",
    rolePureVirtDetail: "\u7528\u4e8e 3D \u5168\u5c4b\u4e0e\u667a\u80fd\u5bb6\u5c45\u8054\u52a8\u7684\u865a\u62df\u9065\u63a7\u5668",
    rolePhysMqtt: "\u5b9e\u4f53\u9065\u63a7 \u2192 \u667a\u80fd\u5bb6\u5c45",
    rolePhysMuted: "\u5b9e\u4f53\u9065\u63a7 (\u5df2\u6682\u505c)",
    rolePhysMqttDetail: "\u5b9e\u4f53 2.4GHz \u9065\u63a7\u5668\u89e6\u53d1\u667a\u80fd\u5bb6\u5c45\u573a\u666f\u4e0e\u8bbe\u5907",
    relMasterRelayed: "\u2190 \u53d7\u63a7\u4e8e\uff1a{list}",
    relMasterDirect: "\u76f4\u63a5\u63a7\u5236 {n} \u4e2a\u5df2\u914d\u5bf9\u706f\u5177\u5206\u533a",
    relStencilPhys: "\u8d34\u819c \u2192 \u5b9e\u4f53 {name} ({hex})",
    relRelayMuted: "\u63a7\u5236 {target} ({hex}) \u00B7 \u667a\u80fd\u5bb6\u5c45\u8054\u52a8\u5df2\u6682\u505c",
    relStencilVirt: "\u5e95\u5c42\uff1a\u865a\u62df {shell} \u00B7 \u667a\u80fd\u5bb6\u5c45\u5df2\u5c31\u7eea",
    relSmartHomeReady: "\u6309\u952e\u52a8\u4f5c\u53d1\u9001\u81f3\u667a\u80fd\u5bb6\u5c45\u4e0e 3D \u89c6\u56fe",
    relayFromLabel: "\u2190 \u8f6c\u53d1\u6765\u6e90\uff1a",
    mountStencilLabel: "\u5c06\u8d34\u819c\u5b89\u88c5\u81f3\u5b9e\u4f53\u6216\u865a\u62df {shell}\uff1a",
    optVirtualShell: "\u25C6 \u865a\u62df {shell} \u9065\u63a7\u5668 (3D \u4e0e\u667a\u80fd\u5bb6\u5c45)",
    optRealPhys: "\u2605 \u5b9e\u4f53\u786c\u4ef6\uff1a{name} ({hex})",
    modeLiveRf: "\u5b9e\u4f53\u706f\u5177",
    modeVirtual: "\u667a\u80fd\u5bb6\u5c45",
    modeBoth: "\u540c\u65f6\u63a7\u5236",
    optVirtOnly: "-- \u4ec5\u667a\u80fd\u5bb6\u5c45\u4e0e 3D (\u4e0d\u76f4\u63a7\u706f\u5177) --",
    inspectBtn: "\u67e5\u770b",
    qrShortBtn: "\u4e8c\u7ef4\u7801",
    underVirtBadge: "\u5e95\u5c42\u865a\u62df {shell}\uff08\u6807\u51c6 Mi-Light\uff09",
    underPhysBadge: "\u5e95\u5c42\u5b9e\u4f53 {shell} ({hex})",
    underVirtTitle: "\u865a\u62df {shell} \u6807\u51c6\u9065\u63a7\u5668",
    underVirtDesc: "\u539f\u5382\u6807\u51c6 {shell} \u9762\u677f\uff08\u8fde\u7eed\u8272\u73af\u4e0e\u6807\u51c6\u8c03\u5149\u6ed1\u6761\uff09\u3002",
    underPhysDesc: "\u5b9a\u5236\u8d34\u819c\u4e0b\u65b9\u7684\u5b9e\u4f53 {shell} \u786c\u4ef6 ({hex})\u3002",
    stencilSurfaceIdle: "\u8d34\u819c\u5c31\u7eea \u2014 \u70b9\u51fb\u6309\u952e/\u5206\u6bb5\u9884\u89c8\u529f\u80fd",
    rawSurfaceIdle: "\u6807\u51c6 {shell} \u5c31\u7eea \u2014 \u70b9\u51fb\u6d4b\u8bd5\u539f\u5382\u6309\u952e",
    interpStencilTag: "\u8d34\u819c\u529f\u80fd",
    interpRawTag: "\u6807\u51c6 {shell}",
    srcRf: "2.4G\u5c04\u9891",
    srcClick: "\u70b9\u51fb/\u624b\u673a",
    zoneShort: "{z}\u533a",
    actSlice: "{surface}\u6309\u952e #{idx}\uff1a\u201c{label}\u201d",
    actPad: "\u6309\u952e\u201c{label}\u201d ({act})",
    actHue: "\u8272\u73af {val}\u00B0",
    actBri: "\u4eae\u5ea6 {val}%",
    actCct: "\u8272\u6e29 {val}%",
    actSat: "\u9971\u548c\u5ea6 {val}%",
    actOn: "\u5f00\u706f",
    actOff: "\u5173\u706f",
    actWhite: "\u7eaf\u767d\u5149",
    actNight: "\u591c\u706f",
    actMode: "\u52a8\u6001\u6a21\u5f0f {val}",
    actSpeedUp: "\u901f\u5ea6 +",
    actSpeedDown: "\u901f\u5ea6 -",
    spotSubtitle: "\u53ea\u8bfb\u9884\u89c8 \u2014 \u53ef\u76f4\u63a5\u70b9\u51fb\u6d4b\u8bd5\u3001\u63ed\u819c\u5bf9\u6bd4\uff0c\u6216\u624b\u673a\u626b\u7801\u5168\u5c4f\u4f7f\u7528",
    spotDualInterp: "\u6309\u952e\u52a8\u4f5c\u5b9e\u65f6\u8bc6\u522b",
    spotStencilBox: "\u5b9a\u5236\u8d34\u819c\u52a8\u4f5c\uff08\u5206\u6bb5 / \u573a\u666f\u6309\u952e\uff09",
    spotRawBox: "\u5e95\u5c42\u6807\u51c6 Mi-Light \u6309\u952e\u52a8\u4f5c",
    spotNoPressYet: "\u8bf7\u70b9\u51fb\u5de6\u4fa7\u9065\u63a7\u5668\u6216\u7528\u624b\u673a\u626b\u7801\u5b9e\u65f6\u6d4b\u8bd5\u3002",
    spotSegments: "\u5df2\u542f\u7528\u5206\u6bb5\uff1a",
    spotSegmentsNone: "\u6807\u51c6\u8fde\u7eed\u8272\u73af\u4e0e\u6ed1\u6761",
    spotGestures: "\u652f\u6301\u6309\u952e\u65b9\u5f0f\uff1a",
    spotQrStencilTitle: "\u624b\u673a\u7f51\u9875\u9065\u63a7\uff08\u5b9a\u5236\u8d34\u819c\u7248\uff09",
    spotQrRawTitle: "\u624b\u673a\u7f51\u9875\u9065\u63a7\uff08\u6807\u51c6 {shell} \u7248\uff09",
    spotQrHint: "\u624b\u673a\u76f8\u673a\u626b\u7801\u6216\u70b9\u51fb\u6253\u5f00\uff0c\u652f\u6301\u591a\u90e8\u624b\u673a\u540c\u65f6\u8fd0\u884c\u4e0d\u540c\u9065\u63a7\u5668",
    spotOpenWebBtn: "\u6253\u5f00\u7f51\u9875\u9065\u63a7 \u2197",
    spotFullStudioBtn: "\u8fdb\u5165\u5de5\u574a\u7f16\u8f91 \u2192",
    linkShortBtn: "\uD83D\uDD17 \u914d\u5bf9",
    linkModalBtn: "\uD83D\uDD17 \u914d\u5bf9 / \u89e3\u7ed1\u706f\u5177",
    linkModalTitle: "2.4 GHz \u706f\u5177\u914d\u5bf9 / \u89e3\u7ed1\u5411\u5bfc",
    linkModalSub: "\u5c06\u65b0\u7684 Mi-Light / MiBoxer \u706f\u5177\u7ed1\u5b9a\u5230\u5206\u533a\uff0c\u6216\u6e05\u9664\u5df2\u6709\u7ed1\u5b9a",
    linkModePair: "\uD83D\uDD17 \u914d\u5bf9\u706f\u5177\uff08\u7ed1\u5b9a\uff09",
    linkModePairSub: "\u6210\u529f\u65f6\u706f\u5177\u6162\u95ea 3 \u6b21",
    linkModeUnpair: "\uD83D\uDD13 \u89e3\u7ed1\u706f\u5177\uff08\u6e05\u9664\uff09",
    linkModeUnpairSub: "\u6210\u529f\u65f6\u706f\u5177\u5feb\u95ea 10 \u6b21",
    linkTargetLabel: "\u5f53\u524d\u53d1\u5c04\u8eab\u4efd\uff1a",
    linkRelayNotice: "\u901a\u8fc7 {panel} ({phex}) \u8f6c\u53d1 \u2192 \u76f4\u63a5\u914d\u5bf9\u81f3\u4e3b\u63a7 {master} ({mhex})",
    linkUseRelayMaster: "\u914d\u5bf9\u4e3b\u63a7 ({hex})",
    linkUseOwnId: "\u9762\u677f\u672c\u673a ID ({hex})",
    linkZoneSelectLabel: "\u9009\u62e9\u8981\u914d\u5bf9 / \u89e3\u7ed1\u7684\u76ee\u6807\u5206\u533a\uff1a",
    linkSingleChanNote: "\u5355\u8def\u8c03\u5149/\u5f69\u5149\u534f\u8bae\uff08\u9ed8\u8ba4\u5206\u7ec4 0\uff0c\u65e0\u9700\u9009\u62e9\u5206\u533a\uff09",
    linkStep1Title: "1. \u5148\u5c06\u706f\u5177\u65ad\u7535\uff085 \u79d2\u4ee5\u4e0a\uff09",
    linkStep1Body: "\u5173\u95ed\u706f\u5177\u7684\u5899\u58c1\u7269\u7406\u5f00\u5173\u6216\u4e3b\u7535\u6e90\uff0c\u7b49\u5f85\u81f3\u5c11 5 \u79d2\u8ba9\u7535\u5bb9\u5b8c\u5168\u653e\u7535\u3002",
    linkStep2Title: "2. \u70b9\u51fb\u5f00\u59cb\u5e7f\u64ad\u5e76\u7acb\u5373\u901a\u7535",
    linkStep2BodyPair: "\u70b9\u51fb\u4e0b\u65b9\u5f00\u59cb\u5e7f\u64ad\uff0c\u5e76\u5728 3 \u79d2\u5185\u6253\u5f00\u706f\u5177\u7535\u6e90\u5f00\u5173\u3002\u706f\u5177\u6162\u95ea 3 \u6b21\u5373\u8868\u793a\u914d\u5bf9\u6210\u529f\u3002",
    linkStep2BodyUnpair: "\u70b9\u51fb\u4e0b\u65b9\u5f00\u59cb\u5e7f\u64ad\uff0c\u5e76\u5728 3 \u79d2\u5185\u6253\u5f00\u706f\u5177\u7535\u6e90\u5f00\u5173\u3002\u706f\u5177\u5feb\u95ea 10 \u6b21\u5373\u8868\u793a\u89e3\u7ed1\u6210\u529f\u3002",
    linkStartPairBtn: "\uD83D\uDCE1 \u5f00\u59cb 3.5 \u79d2\u8fde\u7eed\u914d\u5bf9\u5e7f\u64ad",
    linkStartUnpairBtn: "\uD83D\uDCE1 \u5f00\u59cb 3.2 \u79d2\u8fde\u7eed\u89e3\u7ed1\u5e7f\u64ad",
    linkStopBtn: "\u23F9 \u505c\u6b62\u5e7f\u64ad",
    linkBroadcastingPair: "\u6b63\u5728\u5411 {hex} \u00B7 {z} \u533a\u8fde\u7eed\u53d1\u9001 2.4 GHz \u914d\u5bf9\u4fe1\u53f7...",
    linkBroadcastingUnpair: "\u6b63\u5728\u5411 {hex} \u00B7 {z} \u533a\u8fde\u7eed\u53d1\u9001 2.4 GHz \u89e3\u7ed1\u4fe1\u53f7...",
    linkDonePair: "\u2705 \u914d\u5bf9\u5e7f\u64ad\u5df2\u5b8c\u6210\uff01\u706f\u5177\u662f\u5426\u5df2\u6162\u95ea 3 \u6b21\uff1f\u53ef\u76f4\u63a5\u6d4b\u8bd5\uff1a",
    linkDoneUnpair: "\u2705 \u89e3\u7ed1\u5e7f\u64ad\u5df2\u5b8c\u6210\uff01\u706f\u5177\u662f\u5426\u5df2\u5feb\u95ea 10 \u6b21\uff1f",
    linkTestOnBtn: "\u6d4b\u8bd5\u5f00\u706f",
    linkTestOffBtn: "\u6d4b\u8bd5\u5173\u706f",
    areaAllTab: "\u5168\u90e8\u533a\u57df",
    areaManageBtn: "+ \u7ba1\u7406\u533a\u57df",
    areaModalTitle: "\u7ba1\u7406\u5bb6\u5ead\u533a\u57df\u5206\u7ec4",
    areaModalSub: "\u6309\u623f\u95f4\u6216\u6237\u5916\u533a\u57df\u5f52\u7c7b\u9065\u63a7\u5668\u3001\u5899\u58c1\u9762\u677f\u4e0e\u706f\u5177\u5206\u533a",
    areaInputPlaceholder: "\u8f93\u5165\u65b0\u533a\u57df\u540d\u79f0\uff08\u5982\uff1a\u4e8c\u697c\u3001\u540e\u9662\u3001\u8f66\u5e93\uff09...",
    areaAddBtn: "\u6dfb\u52a0\u533a\u57df",
    areaUnassigned: "\u672a\u5206\u7ec4 / \u901a\u7528",
    compactZonesPill: "{n} \u4e2a\u5df2\u914d\u5bf9\u5206\u533a",
    viewZonesBtn: "\u5206\u533a \u2192",
    ledModeRgbCct: "\uD83D\uDD35 \u84dd\u706f \u00B7 RGB+CCT (\u4e94\u8def)",
    ledModeRgbw: "\uD83D\uDFE2 \u7eff\u706f \u00B7 RGBW (\u56db\u8def)",
    ledModeCct: "\uD83D\uDFE1 \u9ec4\u706f \u00B7 CCT (\u53cc\u8272\u6e29)",
    ledModeRgb: "\uD83D\uDD34 \u7ea2\u706f \u00B7 RGB (\u4e09\u8def)",
    ledModeDimmer: "\u26AA \u767d\u706f \u00B7 \u5355\u8def\u8c03\u5149",
    ledHintRgbCct: "\u5168\u529f\u80fd\uff1a\u8272\u73af + \u9971\u548c\u5ea6 + \u51b7\u6696\u8272\u6e29 + W\u767d\u5149",
    ledHintRgbw: "\u56db\u8def RGBW \u6a21\u5f0f\uff1a\u8272\u73af + \u9971\u548c\u5ea6(\u6df7\u767d) + W\u7eaf\u767d\uff08\u81ea\u52a8\u5c4f\u853d\u65e0\u6548\u8272\u6e29\u5e76\u8f6c\u4e3a set_white\uff09",
    ledHintCct: "\u53cc\u8272\u6e29\u6a21\u5f0f\uff1a\u4ec5\u51b7\u6696\u8272\u6e29\u4e0e\u4eae\u5ea6\uff08\u5df2\u5c4f\u853d\u5f69\u5149\u8272\u73af\uff09",
    ledHintRgb: "\u4e09\u8def RGB \u706f\u5e26\uff1a\u8272\u73af\u3001\u4eae\u5ea6\u4e0e\u52a8\u6001\u6a21\u5f0f\uff08\u5df2\u5c4f\u853d\u8272\u6e29\u4e0e W\uff09",
    ledHintDimmer: "\u5355\u8def\u8c03\u5149\uff1a\u4ec5\u5f00/\u5173/\u591c\u706f\u4e0e\u4eae\u5ea6\u6ed1\u6761",
    remotesEmptyArea: "\u5f53\u524d\u533a\u57df\u6682\u65e0\u9065\u63a7\u5668\uff0c\u53ef\u5207\u6362\u81f3\u201c\u5168\u90e8\u533a\u57df\u201d\u8fdb\u884c\u5206\u914d\u3002",
    areaAssignLabel: "\u6240\u5c5e\u533a\u57df\uff1a",
    closeBtn: "\u5173\u95ed",
    kioskGlowOn: "\u591c\u5149\u5f00",
    kioskGlowOff: "\u591c\u5149",
    kioskStandardBadge: "\u6807\u51c6\u9762\u677f",
    kioskStencilBadge: "\u5b9a\u5236\u8d34\u819c",
    wmWhiteBadge: "\u2600\uFE0F \u767d\u5149 \u00B7 \u8272\u6e29",
    wmColorBadge: "\uD83C\uDFA8 \u5f69\u5149 \u00B7 \u9971\u548c\u5ea6",
    wmWhiteTip: "\u5f53\u524d\u6ed1\u6761\u6a21\u5f0f\uff1a\u767d\u5149\u8272\u6e29 CCT\uff08\u89e6\u6478\u8272\u73af\u5207\u6362\u4e3a\u9971\u548c\u5ea6\uff0c\u6216\u70b9\u51fb\u6b64\u5904\u5207\u6362\uff09",
    wmColorTip: "\u5f53\u524d\u6ed1\u6761\u6a21\u5f0f\uff1a\u5f69\u5149\u9971\u548c\u5ea6\uff08\u6309 W \u952e\u5207\u56de\u767d\u5149\u8272\u6e29\u6a21\u5f0f\uff09",
    kioskReady: "\u8bf7\u70b9\u51fb\u6309\u952e\u6216\u6ed1\u52a8\u8c03\u8282 \u2014 \u4e0e\u7f51\u5173\u5b9e\u65f6\u540c\u6b65",
    kioskClosedTitle: "\u7f51\u9875\u9065\u63a7\u5668\u5df2\u5173\u95ed",
    kioskClosedSub: "\u60a8\u73b0\u5728\u53ef\u4ee5\u76f4\u63a5\u5173\u95ed\u6216\u5212\u8d70\u6b64\u6d4f\u89c8\u5668\u6807\u7b7e\u9875\u3002",
    kioskReopenBtn: "\u91cd\u65b0\u6253\u5f00\u9065\u63a7\u5668",
  },
};

function dashFmt(isZh: boolean, key: string, vars?: Record<string, string | number>): string {
  const table = isZh ? DASH_I18N.zh : DASH_I18N.en;
  let out = table[key] ?? DASH_I18N.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split("{" + k + "}").join(String(v));
    }
  }
  return out;
}

export default function RemotesPage({ embeddedOverview = false, onExpandChange }: { embeddedOverview?: boolean; onExpandChange?: (expanded: boolean) => void } = {}) {
  const [forceDesktopWorkbench, setForceDesktopWorkbench] = useState<boolean>(false);
  const [liveHash, setLiveHash] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.hash || "" : ""
  );
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 960 : false
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsCompactViewport(window.innerWidth < 960);
    const onHashSync = () => {
      const h = window.location.hash || "";
      setLiveHash(h);
      if (!/view=studio/i.test(h)) setForceDesktopWorkbench(false);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("hashchange", onHashSync);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("hashchange", onHashSync);
    };
  }, []);


  const { toast } = useToast();
  const [catalogReady, setCatalogReady] = useState<boolean>(Boolean(window.MiBoxerCatalog));
  const [remotes, setRemotes] = useState<RegisteredRemote[]>(() => {
    const c = (typeof window !== "undefined" ? (window as any).__mlrsRemotesCache : null);
    return Array.isArray(c) ? c : [];
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeZone, setActiveZone] = useState<number>(1);
  const [zoneBridges, setZoneBridges] = useState<any[]>([]);
  const [pairedAliasDevIds, setPairedAliasDevIds] = useState<number[]>([]);
  const [showKeymap, setShowKeymap] = useState<boolean>(false);
  const [remoteViewMode, setRemoteViewMode] = useState<"dashboard" | "stencils" | "studio">(() => (typeof window !== "undefined" && window.location.hash.includes("view=studio")) ? "studio" : "dashboard");
  const [tileNightMap, setTileNightMap] = useState<Record<number, boolean>>({});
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

  useEffect(() => { onExpandChange?.(remoteViewMode !== "dashboard"); }, [remoteViewMode, onExpandChange]);
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash.includes("view=studio")) setRemoteViewMode("studio");
      else if (window.location.hash.includes("view=stencils")) setRemoteViewMode("stencils");
      else if (!embeddedOverview && window.location.hash === "#/remotes") setRemoteViewMode("dashboard");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [embeddedOverview]);
  const [remoteLifecycleTab, setRemoteLifecycleTab] = useState<'lighting' | 'wip' | 'samples'>('lighting');
  const [highlightedHex, setHighlightedHex] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const hq = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?")) : "";
    return (new URLSearchParams(hq).get("highlight") || "").toUpperCase();
  });
  const [mirrorModal, setMirrorModal] = useState<{ open: boolean; model: string; hex: string; name: string; testMode: boolean }>({
    open: false, model: "K0", hex: "", name: "", testMode: false,
  });
  useEffect(() => {
    const syncMirrorHash = () => {
      const hq = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?")) : "";
      const mr = (new URLSearchParams(hq).get("mirror") || "").trim();
      if (!mr) return;
      const hxNorm = mr.toUpperCase().replace(/^0X/, "0x");
      const matched = remotes.find((x: any) => String(x.hex_id || "").toUpperCase().replace(/^0X/, "0x") === hxNorm);
      setMirrorModal({
        open: true,
        model: String(matched?.visual_model || matched?.model || "K0"),
        hex: hxNorm,
        name: String(matched?.name || hxNorm),
        testMode: false,
      });
    };
    syncMirrorHash();
    window.addEventListener("hashchange", syncMirrorHash);
    return () => window.removeEventListener("hashchange", syncMirrorHash);
  }, [remotes]);
  useEffect(() => {
    const syncHl = () => {
      const hq = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?")) : "";
      const hl = (new URLSearchParams(hq).get("highlight") || "").toUpperCase();
      if (hl) setHighlightedHex(hl);
    };
    window.addEventListener("hashchange", syncHl);
    return () => window.removeEventListener("hashchange", syncHl);
  }, []);
  useEffect(() => {
    if (!highlightedHex) return;
    const tScroll = window.setTimeout(() => {
      const el = document.querySelector(`[data-remote-hex="${highlightedHex}"]`) as HTMLElement | null;
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);
    const tClear = window.setTimeout(() => setHighlightedHex(""), 4500);
    return () => { window.clearTimeout(tScroll); window.clearTimeout(tClear); };
  }, [highlightedHex, remotes.length]);
  const [dashHydrated, setDashHydrated] = useState<boolean>(false);
  const _dashI18nCtx: any = useI18n();
  const isZh = (() => {
    const raw = String(_dashI18nCtx?.lang || _dashI18nCtx?.language || _dashI18nCtx?.locale || "").toLowerCase();
    if (raw) return raw.startsWith("zh");
    if (typeof _dashI18nCtx?.t === "function") {
      const probe = String(_dashI18nCtx.t("remotes") || _dashI18nCtx.t("nav.remotes") || "");
      if (/[\u4e00-\u9fa5]/.test(probe)) return true;
    }
    return false;
  })();
  const dtx = useCallback((key: string, vars?: Record<string, string | number>) => dashFmt(isZh, key, vars), [isZh]);
  const [studioMetaMap, setStudioMetaMap] = useState<Record<string, any>>({});
  const [tilePeelMap, setTilePeelMap] = useState<Record<number, number>>({});
  const [remoteWorkModeMap, setRemoteWorkModeMap] = useState<Record<number, 'white' | 'color'>>({});
  const remoteWorkModeRef = useRef<Record<number, 'white' | 'color'>>({});
  const lastHueByDevRef = useRef<Record<number, number>>({});
  remoteWorkModeRef.current = remoteWorkModeMap;
  const kioskCtrlRef = useRef<any>(null);
  const syncRemoteWorkingMode = useCallback((devId: number, mode: 'white' | 'color', hueDeg?: number) => {
    // Bidirectional relay sync: link B8 (0x4542) <-> Master FUT089 (0x125C) via relayTargetMap & zoneBridges!
    const peerIds = new Set<number>([devId]);
    const rMap = relayTargetMapRef.current || {};
    if (rMap[devId]) peerIds.add(Number(rMap[devId]));
    Object.entries(rMap).forEach(([srcIdStr, tgtId]) => {
      if (Number(tgtId) === devId) peerIds.add(Number(srcIdStr));
    });
    const parseAnyDevId = (v: any): number => {

      if (typeof v === 'number') return v;
      if (typeof v === 'string' && v.trim()) {
        const s = v.trim();
        return s.startsWith('0x') || s.startsWith('0X') ? parseInt(s, 16) : parseInt(s, 10);
      }
      return 0;
    };
    (zoneBridgesRef.current || []).forEach((zb: any) => {
      const sId = parseAnyDevId(zb?.source_device_id ?? zb?.source_id);
      const tId = parseAnyDevId(zb?.target_device_id ?? zb?.target_id);
      if (sId === devId && tId > 0) peerIds.add(tId);
      if (tId === devId && sId > 0) peerIds.add(sId);
    });
    const peerHexes = new Set<string>();
    const validPeerIds: number[] = [];
    peerIds.forEach((id) => {
      const rm = remotesRef.current.find((x) => x.device_id === id);
      if (!rm || hasSharedCctSatSlider(rm) || id === devId) {
        validPeerIds.push(id);
        if (rm?.hex_id) peerHexes.add(rm.hex_id.toUpperCase());
      }
    });
    validPeerIds.forEach((id) => {
      remoteWorkModeRef.current[id] = mode;
      if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg)) {
        lastHueByDevRef.current[id] = hueDeg;
      }
    });
    setRemoteWorkModeMap((prev) => {
      let changed = false;
      const next = { ...prev };
      validPeerIds.forEach((id) => { if (next[id] !== mode) { next[id] = mode; changed = true; } });
      return changed ? next : prev;
    });
    const effHue = typeof hueDeg === 'number' ? hueDeg : lastHueByDevRef.current[devId];
    (window as any).MiLightRemoteStudio?.syncWorkingModeEverywhere?.(validPeerIds, Array.from(peerHexes), mode, effHue);
    validPeerIds.forEach((id) => {
      if (typeof effHue === 'number') {
        dashStageCtrlsRef.current[id]?.setActiveHue?.(effHue);
        dashBareCtrlsRef.current[id]?.setActiveHue?.(effHue);
        if (inspectedIdRef.current === id) spotlightCtrlRef.current?.setActiveHue?.(effHue);
      }
      dashStageCtrlsRef.current[id]?.setWorkingMode?.(mode);
      dashBareCtrlsRef.current[id]?.setWorkingMode?.(mode);
      if (inspectedIdRef.current === id) spotlightCtrlRef.current?.setWorkingMode?.(mode);
    });
    if (typeof effHue === 'number') kioskCtrlRef.current?.setActiveHue?.(effHue);
    kioskCtrlRef.current?.setWorkingMode?.(mode);
  }, []);
  // KEEP_ALL_TILES_MORPHED_EFFECT: ensure any newly mounted or re-rendered tile SVG immediately matches remoteWorkModeMap!
  useEffect(() => {
    Object.entries(remoteWorkModeMap).forEach(([idStr, mode]) => {
      const id = Number(idStr);
      const rem = remotesRef.current.find((r) => r.device_id === id);
      const hue = lastHueByDevRef.current[id];
      (window as any).MiLightRemoteStudio?.syncWorkingModeEverywhere?.([id], rem?.hex_id ? [rem.hex_id] : [], mode, hue);
      dashStageCtrlsRef.current[id]?.setWorkingMode?.(mode);
      dashBareCtrlsRef.current[id]?.setWorkingMode?.(mode);
    });
  }, [remoteWorkModeMap, remotes]);
  const [tileSurfaceLog, setTileSurfaceLog] = useState<Record<number, {
    stencil?: { isRf: boolean; en: string; zh: string; ts: number };
    raw?: { isRf: boolean; en: string; zh: string; ts: number };
  }>>({});
  const [inspectedId, setInspectedId] = useState<number | null>(null);
  const dashBareElsRef = useRef<Record<number, HTMLDivElement | null>>({});
  const dashBareCtrlsRef = useRef<Record<number, any>>({});
  const spotlightStageRef = useRef<HTMLDivElement | null>(null);
  const spotlightCtrlRef = useRef<any>(null);
  const inspectedIdRef = useRef<number | null>(null);
  inspectedIdRef.current = inspectedId;
  const suppressAutoStencilLogRef = useRef<boolean>(false);
  const [qrPopover, setQrPopover] = useState<{ devId: number; surface: 'stencil' | 'raw' } | null>(null);
  const [pairModal, setPairModal] = useState<{
    sourceDevId: number;
    useOwnId: boolean;
    mode: "pair" | "unpair";
    zone: number;
    overrideType?: string;
    overrideName?: string;
    overrideMaxZones?: number;
  } | null>(null);
  const [pairBroadcastEndMs, setPairBroadcastEndMs] = useState<number>(0);
  const [pairBroadcastTotalMs, setPairBroadcastTotalMs] = useState<number>(3500);
  const [pairNowMs, setPairNowMs] = useState<number>(0);
  const [pairDoneMode, setPairDoneMode] = useState<"pair" | "unpair" | null>(null);
  const [pairZoneLabels, setPairZoneLabels] = useState<Record<string, string>>({});
  type ReceiverLedMode = "rgb_cct" | "rgbw" | "cct" | "rgb" | "dimmer";
  interface HouseAreaDef { id: string; name: string; icon?: string; accent?: AreaAccentKey; }
  const [editingAreaStyleId, setEditingAreaStyleId] = useState<string | null>(null);
  const [day2Target, setDay2Target] = useState<any | null>(null);
  const [day2Tab, setDay2Tab] = useState<Day2RemoteTab>("remap");
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [replaceOldTarget, setReplaceOldTarget] = useState<any | null>(null);
  const { lightStates, dispatch: dispatchLightState } = useLightState();
  const [sharedStacksMap, setSharedStacksMap] = useState<Record<string, SharedFixtureStackItem[]>>(() => readLocalZoneStacks());
  const [fixturePickerTarget, setFixturePickerTarget] = useState<{ devId: number; zone: number; rType: string; title: string } | null>(null);
  const [pairAliasDraft, setPairAliasDraft] = useState<string>("");

  useEffect(() => {
    const syncStacks = () => setSharedStacksMap(readLocalZoneStacks());
    window.addEventListener("miboxer-stacks-updated", syncStacks);
    window.addEventListener("storage", syncStacks);
    return () => {
      window.removeEventListener("miboxer-stacks-updated", syncStacks);
      window.removeEventListener("storage", syncStacks);
    };
  }, []);
  interface ZoneReceiverProfile { mode?: ReceiverLedMode; area_id?: string; }
  interface HouseOrgConfig {
    areas: HouseAreaDef[];
    remote_areas: Record<string, string>;
    remote_area_list?: Record<string, string[]>;
    zone_profiles: Record<string, ZoneReceiverProfile>;
    zone_stacks?: Record<string, SharedFixtureStackItem[]>;
  }
  const [selectedAreaId, setSelectedAreaId] = useState<string>("all");
  const [dashSubTab, setDashSubTab] = useState<"remotes" | "zones">("remotes");
  const [areaModalOpen, setAreaModalOpen] = useState<boolean>(false);
  const [newAreaDraft, setNewAreaDraft] = useState<string>("");
  const [allAliasEntries, setAllAliasEntries] = useState<Array<{ alias: string; device_id: number; zone: number; device_type: string }>>([]);
  const houseOrgRef = useRef<HouseOrgConfig>({ areas: [], remote_areas: {}, zone_profiles: {} });

  useEffect(() => {
    if (!pairModal) return;
    let cancelled = false;
    fetch("/aliases")
      .then((r) => (r.ok ? r.json() : null))
      .then((aData) => {
        if (cancelled || !aData || !Array.isArray(aData.aliases)) return;
        const map: Record<string, string> = {};
        for (const x of aData.aliases) {
          const dNum = Number(x.device_id);
          const gNum = Number(x.group_id);
          if (dNum > 0 && gNum >= 1 && x.alias) {
            map[`${dNum}:${gNum}`] = String(x.alias);
          }
        }
        setPairZoneLabels(map);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [pairModal?.sourceDevId]);

  useEffect(() => {
    if (!pairBroadcastEndMs) return;
    const iv = window.setInterval(() => {
      const now = Date.now();
      setPairNowMs(now);
      if (now >= pairBroadcastEndMs) {
        setPairBroadcastEndMs(0);
        if (pairModal) setPairDoneMode(pairModal.mode);
      }
    }, 80);
    return () => window.clearInterval(iv);
  }, [pairBroadcastEndMs, pairModal]);

  const openPairModalFor = (
    devId: number,
    preferredZone?: number,
    preferredMode: "pair" | "unpair" = "pair",
    overrideSpec?: { remoteType?: string; name?: string; maxZones?: number; useOwnId?: boolean }
  ) => {
    const zInit = preferredZone && preferredZone >= 1 ? preferredZone : 1;
    setPairDoneMode(null);
    setPairBroadcastEndMs(0);
    setPairModal({
      sourceDevId: devId,
      useOwnId: overrideSpec?.useOwnId ?? false,
      mode: preferredMode,
      zone: zInit,
      overrideType: overrideSpec?.remoteType,
      overrideName: overrideSpec?.name,
      overrideMaxZones: overrideSpec?.maxZones,
    });
  };

  const stopPairBroadcast = async (targetDevId?: number, remoteType?: string) => {
    setPairBroadcastEndMs(0);
    try {
      await fetch("/api/remotes/virtual_send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pad_key: padKeyOverride || "", device_id: targetDevId ?? 0x125c,
          remote_type: remoteType ?? "fut089",
          group_id: 1,
          action: "pair_abort",
          value: 0,
        }),
      });
    } catch {}
  };
  const [kioskGlow, setKioskGlow] = useState<boolean>(false);
  const [kioskReadout, setKioskReadout] = useState<string>('');
  const [kioskClosed, setKioskClosed] = useState<boolean>(false);
  const sendVirtualTxRef = useRef<any>(null);
  const kioskStageRef = useRef<HTMLDivElement | null>(null);
  const kioskReadoutElRef = useRef<HTMLDivElement | null>(null);
  const [kioskParams, setKioskParams] = useState<{ hexOrId: string; surface: 'stencil' | 'raw' } | null>(() => {
    if (typeof window === 'undefined') return null;
    const sp = new URLSearchParams(window.location.search);
    const hashQ = window.location.hash.includes('?') ? window.location.hash.slice(window.location.hash.indexOf('?')) : '';
    const hp = new URLSearchParams(hashQ);
    const wr = sp.get('web_remote') || hp.get('web_remote');
    const sf = (sp.get('surface') || hp.get('surface') || 'stencil') === 'raw' ? 'raw' : 'stencil';
    return wr ? { hexOrId: wr, surface: sf } : null;
  });
  const buildWebRemoteUrl = useCallback((rem: RegisteredRemote, surface: 'stencil' | 'raw') => {
    if (typeof window === 'undefined') return '';
    const origin = window.location.origin;
    return `${origin}/?web_remote=${encodeURIComponent(rem.hex_id)}&surface=${surface}#/remotes`;
  }, []);
  const [aliasCountByDev, setAliasCountByDev] = useState<Record<number, number>>({});
  const [aliasNamesByDev, setAliasNamesByDev] = useState<Record<number, string[]>>({});
  const [tileActivity, setTileActivity] = useState<Record<number, { isRf: boolean; text: string; ts: number }>>({});
  const dashStageElsRef = useRef<Record<number, HTMLDivElement | null>>({});
  const dashStageCtrlsRef = useRef<Record<number, any>>({});
  const [routingBusy, setRoutingBusy] = useState<boolean>(false);
  const [relayTargetMap, setRelayTargetMap] = useState<Record<number, number>>({});
  const zoneBridgesRef = useRef<any[]>([]);
  const relayTargetMapRef = useRef<Record<number, number>>({});
  relayTargetMapRef.current = relayTargetMap;
  zoneBridgesRef.current = zoneBridges;
  const [lastRf, setLastRf] = useState<RemoteEventItem | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [svgCaption, setSvgCaption] = useState<string>("Click any button, wheel slice, or bar slot — or press your physical remote");

  // Virtual Sliders
  const [hueVal, setHueVal] = useState<number>(180);
  const [briVal, setBriVal] = useState<number>(80);
  const [cctVal, setCctVal] = useState<number>(50);

  // Add / Edit Hardware Faceplate Modal
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [wizCat, setWizCat] = useState<string>("all");
  const [wizSearch, setWizSearch] = useState("");
  const [wizHoverId, setWizHoverId] = useState<string | null>(null);
  const [wHex, setWHex] = useState<string>("0x125C");
  const [wProto, setWProto] = useState<string>("fut089");
  const [wModel, setWModel] = useState<string>("FUT089");
  const [wName, setWName] = useState<string>("Living Room Remote");
  const [wPrefix, setWPrefix] = useState<string>("milight/actions/rem_125c");
  const [wZones, setWZones] = useState<number>(8);
  const [modalSniffBanner, setModalSniffBanner] = useState<string>("Listening on 2.4GHz... Press ANY button on your physical remote!");
  const [pairStep, setPairStep] = useState<number>(0); // 0=waiting any press, 1=waiting ON, 2=waiting OFF, 3=verified!
  const [pairCandidateId, setPairCandidateId] = useState<number>(0);
  const [pairBypassed, setPairBypassed] = useState<boolean>(false);
  const pairStepRef = useRef<number>(0);
  const pairCandidateIdRef = useRef<number>(0);
  pairStepRef.current = pairStep;
  pairCandidateIdRef.current = pairCandidateId;
  const [catalogTick, setCatalogTick] = useState<number>(0);
  const wsPairCtx = useWebSocketContext();
  useEffect(() => {
    const msg: any = wsPairCtx?.lastMessage;
    if (!msg || msg.t !== "packet" || !msg.d || !modalOpen) return;
    const devId = Number(msg.d.di || 0);
    const rt = String(msg.d.rt || "fut089");
    const gi = Number(msg.d.gi ?? 0);
    const st = String(msg.u?.state || msg.s?.state || "").toLowerCase();
    if (!devId) return;
    const hexStr = "0x" + devId.toString(16).toUpperCase().padStart(4, "0");
    if (pairStepRef.current === 0) {
      setPairCandidateId(devId);
      setPairStep(1);
      setWHex(hexStr);
      setWProto(rt);
      setWPrefix("milight/actions/rem_" + devId.toString(16).toLowerCase().padStart(4, "0"));
      setModalSniffBanner(`Step 1/3 Locked onto ${hexStr} (${rt})! Now press ANY [ON] or Zone button on that same remote.`);
    } else if (devId === pairCandidateIdRef.current) {
      if (pairStepRef.current === 1 && st === "on") {
        setPairStep(2);
        if (gi >= 5) setWZones(8);
        setModalSniffBanner(`Step 2/3 Verified [ON] on ${hexStr}! Finally press [OFF] to finish verification.`);
      } else if (pairStepRef.current === 2 && st === "off") {
        setPairStep(3);
        setModalSniffBanner(`3/3 Verified ${hexStr} (${rt})! Ready to Save.`);
      }
    }
  }, [wsPairCtx?.lastMessage, modalOpen]);
  const [editChildLock, setEditChildLock] = useState<{ enabled: boolean; timeout_sec: number; sequence: string }>({
    enabled: false,
    timeout_sec: 300,
    sequence: "on_off_on",
  });

  // Gestures & Graphical Touch-Zone Configurator Modal
  const [macroOpen, setMacroOpen] = useState<boolean>(false);
  const [editGestures, setEditGestures] = useState<GestureConfig>(DEFAULT_GESTURES);
  const [editTouch, setEditTouch] = useState<TouchZonesConfig>(normalizeTouchZones());
  const [activeSurfaceTab, setActiveSurfaceTab] = useState<"hue_ring" | "cct_bar" | "sat_bar" | "bri_bar">("hue_ring");

  const svgStageRef = useRef<HTMLDivElement | null>(null);
  const hubTourRef = useRef<HTMLDivElement | null>(null);
  const tourActionsRef = useRef<any>({});
  const [rightTab, setRightTab] = useState<'controls' | 'link' | 'log'>('controls');
  const { settings: hubSettings } = useSettings();
  const mqttConfigured = Boolean(hubSettings?.mqtt_server && String(hubSettings.mqtt_server).trim().length > 0);
  const [smartBridgeOverride, setSmartBridgeOverride] = useState<"auto" | "lighting" | "smarthome">("lighting");
  const [guidedBarCollapsed, setGuidedBarCollapsed] = useState<boolean>(() => {
    try { const v = localStorage.getItem("mlrs_l_guided_collapsed_v2"); return v === null ? true : v === "1"; } catch { return true; }
  });
  const [hubToolsOpen, setHubToolsOpen] = useState<boolean>(false);
  const [hubRefreshState, setHubRefreshState] = useState<"idle" | "busy" | "done">("idle");
  useEffect(() => {
    if (!hubToolsOpen) return;
    const closeTools = () => setHubToolsOpen(false);
    const t = setTimeout(() => window.addEventListener("click", closeTools), 10);
    return () => { clearTimeout(t); window.removeEventListener("click", closeTools); };
  }, [hubToolsOpen]);
  const [validatorTargetId, setValidatorTargetId] = useState<number | null>(null);
  const [validatorLiveRf, setValidatorLiveRf] = useState<boolean>(false);
  const [validatorChecks, setValidatorChecks] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try { document.documentElement.setAttribute("data-mlrs-tier", "lighting"); } catch {}
  }, []);
  const shStudiosRegistry = (((studioMetaMap as any)?._house_org?._sh_studios || (studioMetaMap as any)?._sh_studios || {}) as {
    hb?: { active?: boolean; url?: string; uiUrl?: string; updatedAt?: number };
    ha?: { active?: boolean; url?: string; updatedAt?: number };
  });
  const activeHbStudioUrl = shStudiosRegistry?.hb?.active && shStudiosRegistry?.hb?.url ? String(shStudiosRegistry.hb.url).trim() : "";
  const activeHaStudioUrl = shStudiosRegistry?.ha?.active && shStudiosRegistry?.ha?.url ? String(shStudiosRegistry.ha.url).trim() : "";
  const hasActiveShPlugin = Boolean(activeHbStudioUrl || activeHaStudioUrl);
  const isSmartHomeMode = hasActiveShPlugin && smartBridgeOverride === "smarthome";
  const [hbHaGuideOpen, setHbHaGuideOpen] = useState<boolean>(false);
  const [showSampleShelf, setShowSampleShelf] = useState<boolean>(false);

  // Unified Device-Group & Parent->Child Stencil Selector states
  const [wizScope, setWizScope] = useState<"lighting" | "smarthome">("lighting");
  const [wizGroupFilter, setWizGroupFilter] = useState<"all" | 1 | 2 | 3 | 4 | 8>("all");
  const [wizFormFilter, setWizFormFilter] = useState<"all" | "panel" | "handheld">("all");
  const [wizStencilFilter, setWizStencilFilter] = useState<"all" | "lighting" | "smarthome" | "custom">("all");
  const [stencilTabFilter, setStencilTabFilter] = useState<"wip" | "active" | "all">("wip");
  const [studioReadOnlyUnlock, setStudioReadOnlyUnlock] = useState<boolean>(false);
  const [externalShStudioUrl, setExternalShStudioUrl] = useState<string>(() => {
    try { return localStorage.getItem("mlrs_external_sh_studio_url") || ""; } catch { return ""; }
  });
  const [recAreaId, setRecAreaId] = useState<string>("indoor");
  const [selectedChildStencil, setSelectedChildStencil] = useState<{
    id: string;
    label: string;
    desc: string;
    category: "lighting" | "smarthome" | "custom";
    facia: any;
    touch_zones: any;
  } | null>(null);

  const [studioStep, setStudioStep] = useState<1 | 2 | 3 | 4>(1);
  const [studioPeelPct, setStudioPeelPct] = useState<number>(0);
  const [podFinish, setPodFinish] = useState<"removable_matte" | "permanent_matte" | "lexan_poly">("permanent_matte");
  const [podGlow, setPodGlow] = useState<boolean>(true);
  const [podTactile, setPodTactile] = useState<boolean>(true);
  const [podQty, setPodQty] = useState<number>(1);
  const [podExtraRemoteQty, setPodExtraRemoteQty] = useState<number>(0);
  const [podLightCart, setPodLightCart] = useState<Record<string, number>>({});
  const [podCheckoutUrl, setPodCheckoutUrl] = useState<string>(() => {
    try { return localStorage.getItem("mlrs_pod_checkout_url") || ""; } catch { return ""; }
  });
  const stageCtrlRef = useRef<any>(null);
  const remotesRef = useRef<RegisteredRemote[]>([]);
  const [pairingCustomId, setPairingCustomId] = useState<number | null>(null);
  const pairingCustomIdRef = useRef<number | null>(null);
  const [selectedCompanionId, setSelectedCompanionId] = useState<string>("");
  const companionStageRef = useRef<HTMLDivElement | null>(null);
  const companionCtrlRef = useRef<any>(null);
  const [pairViewMode, setPairViewMode] = useState<"split" | "custom" | "physical">("split");
  const saveRemoteLinkRef = useRef<any>(null);
  const seenSeqRef = useRef<number>(-1);
  const localUiSuppressRef = useRef<Record<string, number>>({});
  const selectedIdRef = useRef<number | null>(null);
  const activeZoneRef = useRef<number>(1);
  const modalOpenRef = useRef<boolean>(false);
  const modalModeRef = useRef<"add" | "edit">("add");

  selectedIdRef.current = selectedId;
  activeZoneRef.current = activeZone;
  modalOpenRef.current = modalOpen;
  modalModeRef.current = modalMode;

  useEffect(() => {
    if (document.getElementById("mbx-studio-styles")) return;
    const st = document.createElement("style");
    st.id = "mbx-studio-styles";
    st.textContent = `
      
      body:has([data-hub-cockpit="1"]) header,
      body:has([data-hub-cockpit="1"]) nav { padding-top: 4px !important; padding-bottom: 4px !important; min-height: 40px !important; margin-bottom: 4px !important; }
      body:has([data-hub-cockpit="1"]) main,
      body:has([data-hub-cockpit="1"]) .container { padding-top: 6px !important; padding-bottom: 6px !important; max-width: 98vw !important; }
      [data-hub-cockpit="1"]:not([data-active-rtab="link"]) [data-right-hdr="1"] > :nth-child(n+2) { display: none !important; }
      [data-rtab="controls"] > :last-child,
      [data-rtab="controls"] > [data-log-pane="1"],
      [data-rtab="link"] > div:not(:first-child):not([data-link-hint="1"]) { display: none !important; }
      [data-rtab="log"] > div:not(:first-child):not([data-log-pane="1"]) { display: none !important; }

      .mbx-hit, .mbx-seg-hit { cursor: pointer; transition: filter 0.14s ease, fill 0.15s ease; }
      .mbx-hit:hover, .mbx-seg-hit:hover { filter: brightness(1.12); }
      .mbx-seg-hit:hover { fill: rgba(2, 132, 199, 0.28) !important; }
      .mbx-hit.zone-active > circle, .mbx-hit.zone-active > rect, circle.mbx-hit.zone-active, rect.mbx-hit.zone-active {
        stroke: #ea580c !important; stroke-width: 2.6px !important;
      }
      .mbx-hit.fire-rf > rect, .mbx-hit.fire-rf > circle, rect.mbx-hit.fire-rf, circle.mbx-hit.fire-rf,
      .mbx-seg-hit.fire-rf {
        fill: rgba(34, 197, 94, 0.65) !important; stroke: #15803d !important; stroke-width: 3px !important;
      }
      .mbx-hit.fire-ui > rect, .mbx-hit.fire-ui > circle, rect.mbx-hit.fire-ui, circle.mbx-hit.fire-ui,
      .mbx-seg-hit.fire-ui {
        fill: rgba(245, 158, 11, 0.65) !important; stroke: #d97706 !important; stroke-width: 3px !important;
      }
    
      [data-dash-mini-stage] > div {
        min-height: 0 !important;
        max-height: 126px !important;
        height: 126px !important;
        width: 100% !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        overflow: hidden !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      [data-dash-mini-stage] svg {
        min-height: 0 !important;
        max-height: 122px !important;
        max-width: 96px !important;
        width: auto !important;
        height: auto !important;
        display: block !important;
        margin: 0 auto !important;
        flex-shrink: 0 !important;
      }
    `;
    document.head.appendChild(st);
  }, []);

  const loadRemotes = useCallback(async () => {
    try {
      const [res, metaRes] = await Promise.all([
        fetch("/api/remotes", { cache: "no-store" }),
        fetch("/api/remotes/studio_meta", { cache: "no-store" }).catch(() => null),
      ]);
      if (!res.ok) return;
      const data: RegisteredRemote[] = await res.json();
      let metaObj: Record<string, any> = {};
      if (metaRes && metaRes.ok) {
        try {
          const parsedMeta = await metaRes.json();
          if (parsedMeta && typeof parsedMeta === "object") {
            metaObj = parsedMeta;
            setStudioMetaMap(parsedMeta);
          }
        } catch {}
      }

      if (Array.isArray(data)) {
        const wCat = (window as any).MiBoxerCatalog;
        const catList: any[] = wCat?.MODELS || [];
        const safeData = data
          .filter((r) => r && typeof r.device_id === "number")
          .map((r) => {
            const hexKey = "0x" + Number(r.device_id || 0).toString(16).toUpperCase().padStart(4, "0");
            const finalHex = (r.hex_id || hexKey).toUpperCase().replace(/^0X/, "0x");
            const metaEntry =
              metaObj[finalHex] ||
              metaObj[finalHex.toUpperCase()] ||
              metaObj[String(r.device_id)] ||
              null;
            const catMatch = catList.find((m) => m.id === r.visual_model && m.isCustom);
            const hydratedFacia =
              (r as any).facia ||
              metaEntry?.facia ||
              catMatch?.facia ||
              undefined;
            const hydratedCal =
              r.calibration ||
              metaEntry?.calibration ||
              undefined;
            const hydratedLink =
              r.linked_device_id ||
              (typeof metaEntry?.linked_device_id === "number" ? metaEntry.linked_device_id : undefined);

            return {
              ...r,
              hex_id: finalHex,
              remote_type: r.remote_type || "fut089",
              visual_model: r.visual_model || r.model_id || "FUT089",
              protocol: r.protocol || r.remote_type,
              model_id: r.model_id || r.visual_model,
              name: r.name || `Remote ${finalHex}`,
              topic_prefix: r.topic_prefix || `milight/actions/rem_${Number(r.device_id || 0).toString(16).toLowerCase().padStart(4, "0")}`,
              num_zones: typeof r.num_zones === "number" ? r.num_zones : 8,
              purpose: r.purpose || "hub_lights",
              studio_ready: Boolean(r.studio_ready),
              observed_zones: typeof r.observed_zones === "number" ? r.observed_zones : 0,
              ...(hydratedFacia ? { facia: hydratedFacia } : {}),
              ...(hydratedCal ? { calibration: hydratedCal } : {}),
              ...(hydratedLink !== undefined ? { linked_device_id: hydratedLink } : {}),
            };
          });
        setRemotes(safeData);
        if (typeof window !== "undefined") (window as any).__mlrsRemotesCache = safeData;
        try { sessionStorage.setItem("mlrs_remotes_cache_v1", JSON.stringify(safeData)); } catch {}
        if (safeData.length > 0 && (selectedIdRef.current === null || !safeData.some((r) => r.device_id === selectedIdRef.current))) {
          setSelectedId(safeData[0].device_id);
        }
      }
    } catch (e) {
      console.error("Failed loading /api/remotes", e);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadScript = (url: string) =>
      new Promise<boolean>((resolve) => {
        const s = document.createElement("script");
        s.src = url;
        s.async = false;
        s.onload = () => resolve(true);
        s.onerror = () => { s.remove(); resolve(false); };
        document.head.appendChild(s);
      });
    (async () => {
      // Step 1: Hydrate /api/remotes (1 KB) immediately before fetching 165 KB scripts
      await loadRemotes();
      if (cancelled) return;
      // Step 2: Load catalog & studio JS sequentially (prevents saturating ESP32 lwIP socket backlog!)
      if (!window.MiBoxerCatalog) {
        for (let attempt = 0; attempt < 3 && !window.MiBoxerCatalog; attempt++) {
          await loadScript("/miboxer_catalog.js?v=w61");
          if (!window.MiBoxerCatalog) await new Promise((r) => setTimeout(r, 180));
        }
      }
      if (!(window as any).MiLightRemoteStudio) {
        for (let attempt = 0; attempt < 3 && !(window as any).MiLightRemoteStudio; attempt++) {
          await loadScript("/remote-studio.js?v=v57");
          if (!(window as any).MiLightRemoteStudio) await new Promise((r) => setTimeout(r, 180));
        }
      }
      await window.MiBoxerCatalog?.syncCustomModelsFromHub?.("");
      if (cancelled) return;
      setCatalogReady(true);
      setCatalogTick((t) => t + 1);
    })();
    return () => { cancelled = true; };
  }, [loadRemotes]);

  const currentRemote = remotes.find((r) => r.device_id === selectedId) || null;
  const catalogModels = window.MiBoxerCatalog?.MODELS || [];
  const currentCatalogModel = (() => {
    const exact = catalogModels.find((m) => m.id === currentRemote?.visual_model);
    if (exact) return exact;
    if (currentRemote && (currentRemote.visual_model?.startsWith("CUST_") || (currentRemote as any).facia)) {
      const bId = (currentRemote as any).base_model || (!currentRemote.visual_model?.startsWith("CUST_") ? currentRemote.visual_model : "B8");
      const baseM = catalogModels.find((m) => m.id === bId) || catalogModels.find((m) => m.proto === currentRemote.remote_type) || catalogModels[0];
      if (baseM) {
        return { ...baseM, id: currentRemote.visual_model, baseModel: baseM.id, name: currentRemote.name, isCustom: true, facia: (currentRemote as any).facia, touchZones: currentRemote.touch_zones };
      }
    }
    return catalogModels.find((m) => m.proto === currentRemote?.remote_type) || catalogModels[0];
  })();

  const getShellFamily = (modelIdOrRem: any): string => {
    const wCat = (window as any).MiBoxerCatalog;
    if (wCat?.resolveBaseHardwareId) return String(wCat.resolveBaseHardwareId(modelIdOrRem) || "").toUpperCase();
    const vm = typeof modelIdOrRem === "string" ? modelIdOrRem : (modelIdOrRem?.base_model || modelIdOrRem?.visual_model || "");
    const m = catalogModels.find((x) => x.id === vm);
    const b = (m as any)?.baseModel || m?.base || vm;
    return String(b).replace(/-B$/i, "").toUpperCase();
  };

  const areRemotesCompat = (custRem: RegisteredRemote | null | undefined, physRem: RegisteredRemote | null | undefined): boolean => {
    if (!custRem || !physRem) return false;
    if (physRem.visual_model?.startsWith("CUST_") || physRem.name?.includes("[Showcase]")) return false;
    const cMod = catalogModels.find((m) => m.id === custRem.visual_model) || { id: custRem.visual_model, baseModel: (custRem as any).base_model };
    const pMod = catalogModels.find((m) => m.id === physRem.visual_model) || { id: physRem.visual_model };
    const cShell = getShellFamily(cMod);
    const pShell = getShellFamily(pMod);
    return Boolean(cShell && pShell && cShell === pShell);
  };

  const linkedPartner = (() => {
    if (!currentRemote) return null;
    const curIsCust = Boolean(currentRemote.visual_model?.startsWith("CUST_") || (currentRemote as any).is_custom_model || currentRemote.name?.includes("[Showcase]"));
    if (curIsCust && currentRemote.linked_device_id) {
      const p = remotes.find((r) => r.device_id === currentRemote.linked_device_id) || null;
      return p && areRemotesCompat(currentRemote, p) ? p : null;
    }
    if (!curIsCust) {
      return remotes.find((c) => c.linked_device_id === currentRemote.device_id && areRemotesCompat(c, currentRemote)) || null;
    }
    return null;
  })();
  const partnerCatalogModel = linkedPartner
    ? catalogModels.find((m) => m.id === linkedPartner.visual_model) ||
      catalogModels.find((m) => m.proto === linkedPartner.remote_type) ||
      catalogModels[0]
    : null;

  const formatRawActionBilingual = useCallback((action: string, val: number | undefined, z: number, shell: string, isRf: boolean) => {
    const mk = (langZh: boolean) => {
      const srcTag = dashFmt(langZh, isRf ? 'srcRf' : 'srcClick');
      const zTag = dashFmt(langZh, 'zoneShort', { z });
      const head = dashFmt(langZh, 'interpRawTag', { shell }) + ` [${srcTag}] ${zTag} \u2192 `;
      const a = String(action || '').toLowerCase();
      const v = val !== undefined && val !== -1 ? Number(val) : 0;
      if (a === 'hue') return head + dashFmt(langZh, 'actHue', { val: mbxHsvToClockDeg(v) });
      if (a === 'brightness' || a === 'level') return head + dashFmt(langZh, 'actBri', { val: Math.round(v) });
      if (a === 'kelvin' || a === 'color_temp' || a === 'cct') return head + dashFmt(langZh, 'actCct', { val: Math.round(v) });
      if (a === 'saturation') return head + dashFmt(langZh, 'actSat', { val: Math.round(v) });
      if (a === 'on' || a === 'zone_on') return head + dashFmt(langZh, 'actOn');
      if (a === 'off' || a === 'zone_off') return head + dashFmt(langZh, 'actOff');
      if (a === 'white' || a === 'set_white') return head + dashFmt(langZh, 'actWhite');
      if (a === 'night_mode' || a === 'night') return head + dashFmt(langZh, 'actNight');
      if (a === 'mode') return head + dashFmt(langZh, 'actMode', { val: v });
      if (a === 'mode_speed_up' || a === 'speed_up') return head + dashFmt(langZh, 'actSpeedUp');
      if (a === 'mode_speed_down' || a === 'speed_down') return head + dashFmt(langZh, 'actSpeedDown');
      return head + `${action}${val !== undefined && val !== -1 ? ` (${val})` : ''}`;
    };
    return { en: mk(false), zh: mk(true) };
  }, []);

  const formatStencilActionBilingual = useCallback((action: string, val: number | undefined, z: number, label: string | undefined, isRf: boolean) => {
    const mk = (langZh: boolean) => {
      const srcTag = dashFmt(langZh, isRf ? 'srcRf' : 'srcClick');
      const zTag = dashFmt(langZh, 'zoneShort', { z });
      const head = dashFmt(langZh, 'interpStencilTag') + ` [${srcTag}] ${zTag} \u2192 `;
      const segM = String(action || '').match(/^(hue|cct|bri|sat)_seg_(\d+)$/i);
      if (segM) {
        const surfMapEn: Record<string, string> = { hue: 'Hue', cct: 'CCT', bri: 'Bri', sat: 'Sat' };
        const surfMapZh: Record<string, string> = { hue: '\u8272\u73af', cct: '\u8272\u6e29', bri: '\u4eae\u5ea6', sat: '\u9971\u548c\u5ea6' };
        const sk = segM[1].toLowerCase();
        const surf = langZh ? (surfMapZh[sk] || sk) : (surfMapEn[sk] || sk);
        return head + dashFmt(langZh, 'actSlice', { surface: surf, idx: segM[2], label: label || action });
      }
      if (label) return head + dashFmt(langZh, 'actPad', { label, act: action });
      return head + `${action}${val !== undefined && val !== -1 ? ` (${val})` : ''}`;
    };
    return { en: mk(false), zh: mk(true) };
  }, []);

  const pulseMiniTile = useCallback((devId: number, action: string, zone: number, isRf: boolean, val?: number, label?: string, surfaceHint?: 'stencil' | 'raw') => {
    // AUTO_SYNC_DUAL_SLIDER_MODE: mirror physical B8/FUT089 MCU mode + sync active ring hue to Saturation slider!
    const _remObj = remotesRef.current.find((x) => x.device_id === devId);
    const _actStr = String(action || '');
    const _valNum = Number(val ?? 0);
    const _rfFlag = Boolean(isRf);
    const _surfStr = typeof surfaceHint === 'string' ? surfaceHint : '';
    if (_remObj && hasSharedCctSatSlider(_remObj)) {
      const _ringSegOn = Boolean(_remObj.touch_zones?.hue_ring?.enabled);
      const _barSegOn  = Boolean(_remObj.touch_zones?.cct_bar?.enabled || _remObj.touch_zones?.sat_bar?.enabled);
      if (_actStr === 'hue' && (!_ringSegOn || _surfStr === 'raw')) {
        syncRemoteWorkingMode(devId, 'color', _valNum);
      } else if (_actStr === 'set_white' || _actStr === 'white') {
        syncRemoteWorkingMode(devId, 'white');
      } else if (_rfFlag && !_barSegOn && _actStr === 'saturation') {
        syncRemoteWorkingMode(devId, 'color');
      } else if (_rfFlag && !_barSegOn && (_actStr === 'color_temp' || _actStr === 'kelvin')) {
        syncRemoteWorkingMode(devId, 'white');
      }
    }
    const rem = remotesRef.current.find((r) => r.device_id === devId);
    const vm = String(rem?.visual_model || 'MiLight');
    const shell = vm.replace(/^CUST_/, '').split('_')[0] || 'MiLight';
    const summary = `${isRf ? 'RF' : 'UI'} Z${zone} \u00B7 ${label || action}${val !== undefined && val !== -1 && !label ? ` (${val})` : ''}`;
    setTileActivity((prev) => ({ ...prev, [devId]: { isRf, text: summary, ts: Date.now() } }));

    const wAny = window as any;
    const Cat = wAny.MiBoxerCatalog;
    const catMod = Cat?.MODELS?.find((m: any) => m.id === vm);
    const effTz = rem?.touch_zones || catMod?.touchZones || catMod?.touch_zones;
    const isStencilRem = Boolean(vm.startsWith('CUST_') || catMod?.isCustom || rem?.facia || (effTz && (effTz.hue_ring?.enabled || effTz.cct_bar?.enabled || effTz.bri_bar?.enabled || effTz.sat_bar?.enabled)));

    if (surfaceHint === 'raw' || !isStencilRem) {
      const rawTxt = formatRawActionBilingual(action, val, zone, shell, isRf);
      setTileSurfaceLog((prev) => ({ ...prev, [devId]: { ...prev[devId], raw: { isRf, ...rawTxt, ts: Date.now() } } }));
      const bareCtrl = dashBareCtrlsRef.current[devId] || dashStageCtrlsRef.current[devId];
      if (bareCtrl?.pulseAction) bareCtrl.pulseAction(action, zone, isRf, val);
      return;
    }

    if (suppressAutoStencilLogRef.current && surfaceHint !== 'stencil') return;

    // Resolve Stencil interpretation AND underlying Raw Mi-Light equivalent simultaneously!
    let stAct = action;
    let stVal = val;
    let stLbl = label;
    if (!stLbl && wAny.MiLightRemoteStudio?.resolvePhysicalToCustomAction && effTz) {
      const conv = wAny.MiLightRemoteStudio.resolvePhysicalToCustomAction(action, val ?? -1, zone, effTz, rem?.calibration);
      if (conv?.converted) { stAct = conv.action; stVal = conv.value; stLbl = conv.label; }
    }
    let rawAct = action;
    let rawVal = val;
    if (/^(hue|cct|bri|sat)_seg_\d+$/i.test(stAct) && wAny.MiLightRemoteStudio?.resolveCustomToPhysicalAction && effTz) {
      const rev = wAny.MiLightRemoteStudio.resolveCustomToPhysicalAction(stAct, stVal, zone, effTz, rem?.calibration);
      if (rev?.action) { rawAct = rev.action; rawVal = rev.value; }
    }
    const stTxt = formatStencilActionBilingual(stAct, stVal, zone, stLbl, isRf);
    const rwTxt = formatRawActionBilingual(rawAct, rawVal, zone, shell, isRf);
    setTileSurfaceLog((prev) => ({
      ...prev,
      [devId]: {
        stencil: { isRf, ...stTxt, ts: Date.now() },
        raw: { isRf, ...rwTxt, ts: Date.now() },
      },
    }));
    if (dashStageCtrlsRef.current[devId]?.pulseAction) dashStageCtrlsRef.current[devId].pulseAction(stAct, zone, isRf, stVal);
    if (dashBareCtrlsRef.current[devId]?.pulseAction) dashBareCtrlsRef.current[devId].pulseAction(rawAct, zone, isRf, rawVal);
  }, [formatRawActionBilingual, formatStencilActionBilingual]);

  const pulseFaceplate = useCallback((action: string, zone: number, isRf: boolean, val?: number) => {
    if (companionCtrlRef.current && companionCtrlRef.current.pulseAction && linkedPartner) {
      const wAny = window as any;
      if (currentRemote?.linked_device_id && wAny.MiLightRemoteStudio?.resolveCustomToPhysicalAction) {
        const rev = wAny.MiLightRemoteStudio.resolveCustomToPhysicalAction(action, val, zone, currentRemote.touch_zones, linkedPartner.calibration);
        companionCtrlRef.current.pulseAction(rev.action, zone, isRf, rev.value);
      } else if (wAny.MiLightRemoteStudio?.resolvePhysicalToCustomAction) {
        const conv = wAny.MiLightRemoteStudio.resolvePhysicalToCustomAction(action, val ?? -1, zone, linkedPartner.touch_zones, linkedPartner.calibration);
        companionCtrlRef.current.pulseAction(conv.converted ? conv.action : action, zone, isRf, conv.converted ? conv.value : val);
      } else {
        companionCtrlRef.current.pulseAction(action, zone, isRf, val);
      }
    }
    if (stageCtrlRef.current && stageCtrlRef.current.pulseAction) {
      stageCtrlRef.current.pulseAction(action, zone, isRf, val);
      return;
    }
    const stage = svgStageRef.current;
    if (!stage) return;
    const cls = isRf ? "fire-rf" : "fire-ui";

    // Check segmented slice/slot hit first (e.g. hue_seg_3, cct_seg_2)
    const segEls = stage.querySelectorAll(`.mbx-seg-hit[data-seg-act="${action}"]`);
    if (segEls.length > 0) {
      segEls.forEach((el) => {
        el.classList.remove("fire-rf", "fire-ui");
        void (el as HTMLElement).offsetWidth;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), 800);
      });
    } else {
      const acts = ACT_TO_SVG[action] || [action];
      acts.forEach((a) => {
        stage.querySelectorAll(`.mbx-hit[data-act="${a}"]`).forEach((el) => {
          el.classList.remove("fire-rf", "fire-ui");
          void (el as HTMLElement).offsetWidth;
          el.classList.add(cls);
          setTimeout(() => el.classList.remove(cls), 720);
        });
      });
    }

    stage.querySelectorAll(`.mbx-hit[data-act="zone"][data-zone="${zone}"]`).forEach((el) => {
      el.classList.remove("fire-rf", "fire-ui");
      void (el as HTMLElement).offsetWidth;
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 720);
    });
  }, []);

  const sendVirtualTx = useCallback(
    async (action: string, value: number, zoneOverride?: number, remOverride?: RegisteredRemote | null, customLabel?: string, padKeyOverride?: string) => {
    // HARD_DUAL_SLIDER_FIREWALL: impossible for shared slider to emit CCT while in Color mode (or Sat while in White mode)!
    const _txTarget = remOverride || currentRemote;
    if (_txTarget && hasSharedCctSatSlider(_txTarget)) {
      const _hasSegBar = Boolean(_txTarget.touch_zones?.cct_bar?.enabled || _txTarget.touch_zones?.sat_bar?.enabled);
      if (!_hasSegBar) {
        const _wm = remoteWorkModeRef.current[_txTarget.device_id] || 'white';
        if (_wm === 'color' && (action === 'kelvin' || action === 'color_temp')) action = 'saturation';
        else if (_wm === 'white' && action === 'saturation') action = 'kelvin';
      }
    }
      const rem = remOverride ?? currentRemote;
      if (!rem) return;
      const z = zoneOverride !== undefined ? zoneOverride : activeZoneRef.current;
      const _rbTx = zoneBridgesRef.current.find((b: any) => Number(b.source_device_id) === rem.device_id && Number(b.target_device_id) !== rem.device_id);
      const _effDevId = _rbTx ? Number(_rbTx.target_device_id) : rem.device_id;
      const _zKey = `${_effDevId}:${z}`;
      const _explicitMode = houseOrgRef.current.zone_profiles?.[_zKey]?.mode;
      if (_explicitMode && z >= 1) {
        if (_explicitMode === "rgbw") {
          if (action === "kelvin" || action === "color_temp") {
            action = "set_white";
            value = 0;
          }
        } else if (_explicitMode === "cct") {
          if (action === "hue" || action === "saturation" || action === "mode" || action === "next_mode") {
            return;
          }
          if (action === "white" || action === "set_white") {
            action = "color_temp";
            value = 50;
          }
        } else if (_explicitMode === "rgb") {
          if (action === "kelvin" || action === "color_temp" || action === "white" || action === "set_white") {
            return;
          }
        } else if (_explicitMode === "dimmer") {
          if (action === "hue" || action === "saturation" || action === "kelvin" || action === "color_temp" || action === "mode" || action === "next_mode") {
            return;
          }
        }
      }
      const apiAction =
        action === "kelvin" ? "color_temp" :
        action === "zone_on" ? "on" :
        action === "zone_off" ? "off" :
        action === "white" ? "set_white" :
        action === "night" ? "night_mode" : action;
      localUiSuppressRef.current[`${rem.device_id}:${z}:${apiAction}`] = Date.now();
      pulseFaceplate(apiAction, z, false, value);
      pulseMiniTile(rem.device_id, apiAction, z, false, value, customLabel);
      const rBridge = zoneBridgesRef.current.find((b: any) => Number(b.source_device_id) === rem.device_id && Number(b.target_device_id) !== rem.device_id);
      if (rBridge) pulseMiniTile(Number(rBridge.target_device_id), apiAction, z, false, value, 'Relayed ' + (customLabel || apiAction));
      const stamp = new Date().toLocaleTimeString();
      setSvgCaption(`[Virtual UI] Zone ${z} → ${customLabel ? `${apiAction} ("${customLabel}")` : `${apiAction}(${value})`}`);
      setLogs((prev) => [
        `[${stamp}] 🟠 UI TX  ${rem.hex_id} Z${z} -> ${apiAction}${customLabel ? ` [${customLabel}]` : ` (${value})`}`,
        ...prev.slice(0, 79),
      ]);

      try {
        await fetch(`${window.location.origin}/api/remotes/virtual_send`, {
          keepalive: true,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            device_id: rem.device_id,
            remote_type: rem.remote_type,
            group_id: z,
            action: apiAction,
            value: Number(value),
          }),
        });
        if (rem.linked_device_id && rem.linked_device_id !== rem.device_id && !/^(hue|cct|sat|bri)_seg_\d+$/.test(apiAction)) {
          const linkedPhys = remotesRef.current.find((p) => p.device_id === rem.linked_device_id);
          localUiSuppressRef.current[`${rem.linked_device_id}:${z}:${apiAction}`] = Date.now();
          await fetch("/api/remotes/virtual_send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              device_id: rem.linked_device_id,
              remote_type: linkedPhys ? linkedPhys.remote_type : rem.remote_type,
              group_id: z,
              action: apiAction,
              value: Number(value),
            }),
          });
        }
      } catch (e) {
        console.error("virtual_send error", e);
      }
    },
    [currentRemote, pulseFaceplate]
  );



  useEffect(() => {
    const wAny = window as any;
    if (!hubTourRef.current || !catalogReady || !wAny.MiLightRemoteStudio?.mountShowcaseTour) return;
    wAny.MiLightRemoteStudio.mountShowcaseTour(hubTourRef.current, {
      tourId: "esp32_hub_remotes",
      steps: [
        { title: "Dual-Radio 2.4 GHz Live Sniffer", body: "Radio #2 listens continuously for physical MiBoxer remotes & wall panels (flashing Green RF) while virtual clicks transmit & publish MQTT (flashing Amber UI).", actionLabel: "Fire Virtual Test", onAction: () => tourActionsRef.current.sendVirtualTx?.("on", 100) },
        { title: "61-Model Vector Hardware Catalog", body: "Click Edit Faceplate to map any 2.4 GHz Hex ID to its exact white or black MiBoxer handheld or glass wall panel model and MQTT topic prefix.", actionLabel: "Open Faceplate Catalog", onAction: () => tourActionsRef.current.openConfigurator?.("edit") },
        { title: "Multi-Tap Gestures & Segmented Wheel/Sliders", body: "Turn continuous color rings & sliders into 2 to 12 discrete debounced macro buttons with 1x, 2x, 3x & Long-Hold gestures.", actionLabel: "Open Gestures & Segments", onAction: () => tourActionsRef.current.openMacroStudio?.() },
        { title: "Reference Custom Showcase Stencils", body: "Inspect 0x3DB0 (1-Zone Suite B0), 0x3DB8 (8-Room Estate B8), and 0x3DB4 (Matte Hybrid B4-B) with standardized icons & Step-Cycle + Hold pads.", actionLabel: "Jump to 0x3DB8 Estate B8", onAction: () => { const r = remotesRef.current.find((x) => x.hex_id === "0x3DB8"); if (r) setSelectedId(r.device_id); } },
        { title: "Strict Base-Shell Hardware Pairing", body: "Custom stencils pair exclusively with matching physical shells (e.g. B8 stencil onto B8 Wall Panel) via dropdown or Press Panel to Link.", actionLabel: "Open Stencil Studio", onAction: () => (document.querySelector("[data-hub-stencil-btn]") as HTMLElement)?.click() },
        { title: "Real-World Peel-Back Stencil X-Ray", body: "Peel back any custom stencil diagonally to inspect the bare factory glass panel underneath while keeping RF & Virtual reticles synchronized!", actionLabel: "Peel Back Stencil (55%)", onAction: () => { if (stageCtrlRef.current?.setPeel) stageCtrlRef.current.setPeel(55); } },
      ],
    });
  }, [catalogReady]);

  // Render interactive 1:1 SVG faceplate (with Diagonal Peel-Back Stencil when custom or linked!)
  useEffect(() => {
    const stage = svgStageRef.current;
    if (!stage || !catalogReady || !window.MiBoxerCatalog || !currentCatalogModel || !currentRemote) {
      if (stage && !currentRemote) stage.innerHTML = "";
      return;
    }
    const wAny = window as any;
    const isCust = Boolean(currentCatalogModel?.isCustom || currentRemote.visual_model?.startsWith("CUST_") || currentRemote.facia);
    if (wAny.MiLightRemoteStudio?.mountPeelableStage && (isCust || linkedPartner)) {
      const custRem = isCust ? currentRemote : linkedPartner!;
      const physRem = isCust ? linkedPartner : currentRemote;
      const custMod = isCust ? currentCatalogModel : partnerCatalogModel || currentCatalogModel;
      const baseId = (custMod as any)?.baseModel || custMod?.base || physRem?.visual_model || "B8";
      const physMod = (physRem && catalogModels.find((m) => m.id === physRem.visual_model && !m.isCustom)) || catalogModels.find((m) => m.id === baseId && !m.isCustom) || catalogModels[0];
      stageCtrlRef.current = wAny.MiLightRemoteStudio.mountPeelableStage(stage, {
        overlayModel: custMod,
        physicalModel: physMod,
        uid: `hub_peel_${custRem.device_id}`,
        maxHeight: "clamp(370px, 56vh, 600px)",
        facia: custRem.facia,
        touchZones: custRem.touch_zones,
        calibration: custRem.calibration,
        physicalCalibration: physRem?.calibration || custRem.calibration,
        activeZone: activeZone,
        linkedBadgeText: physRem ? `${custRem.hex_id} 🩹 over Live ${physRem.hex_id}` : `${custRem.hex_id} 🩹 over Bare ${physMod.id}`,
        onZoneChange: (z: number) => setActiveZone(z),
        onScrubPreview: (act: string, v: number) => {
          if (act === "hue") setHueVal(v);
          if (act === "brightness") setBriVal(v);
          if (act === "kelvin") setCctVal(v);
        },
        onCustomAction: (act: string, val: number, z: number, lbl?: string) => sendVirtualTx(act, val, z, custRem, lbl),
        onPhysicalAction: (act: string, val: number, z: number, lbl?: string) => sendVirtualTx(act, val, z, physRem || custRem, lbl),
      });
      return;
    }
    if (wAny.MiLightRemoteStudio && wAny.MiLightRemoteStudio.mountInteractiveStage) {
      stageCtrlRef.current = wAny.MiLightRemoteStudio.mountInteractiveStage(stage, {
        model: currentCatalogModel,
        uid: `hub_${currentRemote.device_id}`,
        workingMode: remoteWorkModeRef.current[currentRemote.device_id] || 'white',
        onWorkingModeChange: (m: 'white' | 'color') => syncRemoteWorkingMode(currentRemote.device_id, m),
        maxHeight: "clamp(370px, 56vh, 600px)",
        facia: currentRemote.facia,
        touchZones: currentRemote.touch_zones,
        calibration: currentRemote.calibration,
        activeZone: activeZone,
        onZoneChange: (z: number) => setActiveZone(z),
        onScrubPreview: (act: string, v: number) => {
          if (act === "hue") setHueVal(v);
          if (act === "brightness") setBriVal(v);
          if (act === "kelvin") setCctVal(v);
        },
        onAction: (act: string, val: number, z: number, lbl?: string) => {
          sendVirtualTx(act, val, z, currentRemote, lbl);
        },
      });
      return;
    }
    stage.innerHTML = window.MiBoxerCatalog.renderModelSvg(currentCatalogModel, {
      size: "large",
      uid: `hub_${currentRemote.device_id}`,
    });

    const svgEl = stage.querySelector("svg");
    if (svgEl) {
      svgEl.style.maxHeight = "365px";
      svgEl.style.width = "auto";
      svgEl.style.display = "block";
    }

    stage.querySelectorAll(`.mbx-hit[data-act="zone"][data-zone="${activeZone}"]`).forEach((el) => el.classList.add("zone-active"));

    const tz = normalizeTouchZones(currentRemote.touch_zones);
    const zBit = activeZone < 16 ? 1 << activeZone : 0x8000;

    // Helper: Draw Segmented Ring Overlay directly onto the SVG Color Wheel!
    if (svgEl && tz.hue_ring.enabled && (tz.hue_ring.zone_mask & zBit)) {
      const hueEl = svgEl.querySelector('.mbx-hit[data-act="hue"]') as SVGGraphicsElement | null;
      if (hueEl) {
        const bb = hueEl.getBBox();
        const cx = bb.x + bb.width / 2;
        const cy = bb.y + bb.height / 2;
        const rOuter = Math.max(bb.width, bb.height) / 2;
        const rInner = rOuter * 0.52;
        const n = Math.min(12, Math.max(2, tz.hue_ring.segments));
        const span = 360 / n;
        const offset = tz.hue_ring.offset_deg || 0;

        const gOverlay = document.createElementNS(SVG_NS, "g");
        for (let i = 0; i < n; i++) {
          const sDeg = offset + i * span;
          const eDeg = sDeg + span;
          const midDeg = Math.round(((sDeg + span / 2) % 360 + 360) % 360);
          const lbl = tz.hue_ring.labels[i] || `S${i + 1}`;
          const segAct = `hue_seg_${i + 1}`;

          const path = document.createElementNS(SVG_NS, "path");
          path.setAttribute("d", describeRingWedge(cx, cy, rInner, rOuter, sDeg, eDeg));
          path.setAttribute("fill", "rgba(15, 23, 42, 0.14)");
          path.setAttribute("stroke", "#0f172a");
          path.setAttribute("stroke-width", "1.6");
          path.setAttribute("class", "mbx-seg-hit");
          path.setAttribute("data-seg-act", segAct);
          const titleEl = document.createElementNS(SVG_NS, "title");
          titleEl.textContent = `Slice ${i + 1}: ${lbl} (${segAct})`;
          path.appendChild(titleEl);
          path.onclick = (ev) => {
            ev.stopPropagation();
            sendVirtualTx(segAct, midDeg, activeZoneRef.current, currentRemote, lbl);
          };
          gOverlay.appendChild(path);

          const lp = polarPoint(cx, cy, (rInner + rOuter) / 2, sDeg + span / 2);
          const pill = document.createElementNS(SVG_NS, "circle");
          pill.setAttribute("cx", lp.x.toFixed(1));
          pill.setAttribute("cy", lp.y.toFixed(1));
          pill.setAttribute("r", "7.5");
          pill.setAttribute("fill", "#0f172a");
          pill.setAttribute("pointer-events", "none");
          gOverlay.appendChild(pill);

          const txt = document.createElementNS(SVG_NS, "text");
          txt.setAttribute("x", lp.x.toFixed(1));
          txt.setAttribute("y", (lp.y + 3).toFixed(1));
          txt.setAttribute("text-anchor", "middle");
          txt.setAttribute("font-size", "8.5");
          txt.setAttribute("font-weight", "800");
          txt.setAttribute("fill", "#ffffff");
          txt.setAttribute("pointer-events", "none");
          txt.textContent = String(i + 1);
          gOverlay.appendChild(txt);
        }
        hueEl.parentNode?.appendChild(gOverlay);
      }
    }

    // Helper: Draw Segmented Bar Overlays onto CCT / Saturation / Brightness sliders!
    const drawBarSegments = (selector: string, cfg: SurfaceSegmentConfig, prefixAct: string) => {
      if (!svgEl || !cfg.enabled || !(cfg.zone_mask & zBit)) return;
      const barEl = svgEl.querySelector(selector) as SVGGraphicsElement | null;
      if (!barEl) return;
      const bb = barEl.getBBox();
      if (!bb.width || !bb.height) return;
      const n = Math.min(6, Math.max(2, cfg.segments));
      const vertical = bb.height > bb.width * 1.3;
      const gBar = document.createElementNS(SVG_NS, "g");

      for (let i = 0; i < n; i++) {
        // Slot 1 = left (horizontal) or bottom (vertical)
        const idxVis = vertical ? n - 1 - i : i;
        const rx = vertical ? bb.x : bb.x + (idxVis * bb.width) / n;
        const ry = vertical ? bb.y + (idxVis * bb.height) / n : bb.y;
        const rw = vertical ? bb.width : bb.width / n;
        const rh = vertical ? bb.height / n : bb.height;
        const midPct = Math.round(((i + 0.5) / n) * 100);
        const lbl = cfg.labels[i] || `${i + 1}`;
        const segAct = `${prefixAct}${i + 1}`;

        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("x", rx.toFixed(1));
        rect.setAttribute("y", ry.toFixed(1));
        rect.setAttribute("width", rw.toFixed(1));
        rect.setAttribute("height", rh.toFixed(1));
        rect.setAttribute("rx", "3");
        rect.setAttribute("fill", "rgba(2, 132, 199, 0.16)");
        rect.setAttribute("stroke", "#0284c7");
        rect.setAttribute("stroke-width", "1.4");
        rect.setAttribute("class", "mbx-seg-hit");
        rect.setAttribute("data-seg-act", segAct);
        const tEl = document.createElementNS(SVG_NS, "title");
        tEl.textContent = `Slot ${i + 1}: ${lbl} (${segAct})`;
        rect.appendChild(tEl);
        rect.onclick = (ev) => {
          ev.stopPropagation();
          sendVirtualTx(segAct, midPct, activeZoneRef.current, currentRemote, lbl);
        };
        gBar.appendChild(rect);

        const txt = document.createElementNS(SVG_NS, "text");
        txt.setAttribute("x", (rx + rw / 2).toFixed(1));
        txt.setAttribute("y", (ry + rh / 2 + 3).toFixed(1));
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("font-size", "8");
        txt.setAttribute("font-weight", "800");
        txt.setAttribute("fill", "#0f172a");
        txt.setAttribute("pointer-events", "none");
        txt.textContent = String(i + 1);
        gBar.appendChild(txt);
      }
      barEl.parentNode?.appendChild(gBar);
    };

    drawBarSegments('.mbx-hit[data-act="kelvin"]', tz.cct_bar, "cct_seg_");
    drawBarSegments('.mbx-hit[data-act="saturation"]', tz.sat_bar, "sat_seg_");
    drawBarSegments('.mbx-hit[data-act="brightness"]', tz.bri_bar, "bri_seg_");

    // Standard button & continuous wheel/slider handlers
    stage.querySelectorAll(".mbx-hit").forEach((el) => {
      let holdTimer: ReturnType<typeof setTimeout> | null = null;
      let heldFired = false;

      (el as HTMLElement).onpointerdown = () => {
        const a0 = el.getAttribute("data-act") || "";
        if (a0 !== "on" && a0 !== "off" && a0 !== "zone_on" && a0 !== "zone_off") return;
        heldFired = false;
        holdTimer = setTimeout(() => {
          heldFired = true;
          const zAttr = el.getAttribute("data-zone");
          const zNext = zAttr !== null && zAttr !== "" ? Number(zAttr) : activeZoneRef.current;
          if (zAttr !== null && zAttr !== "") setActiveZone(zNext);
          const longAct = a0 === "off" || a0 === "zone_off" ? "night_mode" : "set_white";
          sendVirtualTx(longAct, 0, zNext, currentRemote);
        }, 650);
      };
      const clr = () => {
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
      };
      (el as HTMLElement).onpointerup = clr;
      (el as HTMLElement).onpointerleave = clr;

      (el as HTMLElement).onclick = (e: MouseEvent) => {
        e.stopPropagation();
        if (heldFired) {
          heldFired = false;
          return;
        }
        const act = el.getAttribute("data-act") || "on";
        const zAttr = el.getAttribute("data-zone");
        let zNext = activeZoneRef.current;
        if (zAttr !== null && zAttr !== "") {
          zNext = Number(zAttr);
          setActiveZone(zNext);
        }
        if (act === "zone") return;

        let val: number | undefined = el.getAttribute("data-val") !== null ? Number(el.getAttribute("data-val")) : undefined;
        if (val === undefined) {
          const rect = el.getBoundingClientRect();
          if (act === "hue" && rect.width) {
            let deg = Math.round(
              (Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)) * 180) / Math.PI + 90
            );
            if (deg < 0) deg += 360;
            val = deg % 360;
            setHueVal(val);
          } else if ((act === "brightness" || act === "saturation" || act === "kelvin") && rect.width) {
            const frac = rect.height > rect.width * 1.3 ? 1 - (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width;
            const rawP = Math.max(0, Math.min(100, Math.round(frac * 100)));
            const pct = rawP <= 6 ? 0 : rawP >= 94 ? 100 : rawP;
            if (act === "brightness") setBriVal(pct);
            if (act === "kelvin") setCctVal(pct);
            val = pct;
          } else {
            val = 100;
          }
        }
        sendVirtualTx(act, val, zNext, currentRemote);
      };
    });
  }, [catalogReady, currentCatalogModel, currentRemote, activeZone, sendVirtualTx, remoteViewMode]);

  // MOUNT_DASHBOARD_MINI_SVGS: Render FULL Stencil Artwork (model=baseMod + facia=effFacia) on Top & Bare Factory Mi-Light Underneath!
  useEffect(() => {
    if (remoteViewMode !== 'dashboard' || kioskParams || !catalogReady || !dashHydrated || !window.MiBoxerCatalog) return;
    const wAny = window as any;
    const Cat = window.MiBoxerCatalog as any;
    const timer = setTimeout(() => {
      for (const rem of remotes) {
        const el = dashStageElsRef.current[rem.device_id];
        const bareEl = dashBareElsRef.current[rem.device_id];
        const linkedCust = remotes.find((c) => c.linked_device_id === rem.device_id && areRemotesCompat(c, rem)) || null;
        const linkedPhys = rem.linked_device_id ? remotes.find((p) => p.device_id === rem.linked_device_id) : null;
        const srcRem: any = linkedCust || rem;
        const spec = resolveStencilSpec(srcRem, Cat, studioMetaMap);
        if (!spec.baseMod) continue;

        // A. Top Stage: pass model = spec.baseMod + facia = spec.effFacia + touchZones = spec.effTz (exact same contract as Web Remote!)
        if (el) {
          if (wAny.MiLightRemoteStudio?.mountInteractiveStage) {
            const ctrl = wAny.MiLightRemoteStudio.mountInteractiveStage(el, {
              model: spec.baseMod,
              uid: `dash_${rem.device_id}`,
              workingMode: remoteWorkModeRef.current[rem.device_id] || 'white',
              onWorkingModeChange: (m: 'white' | 'color') => syncRemoteWorkingMode(rem.device_id, m),
              maxHeight: '122px',
              squareHeight: '116px',
              facia: tileNightMap[rem.device_id] && wAny.MlrsLayeredPeel?.ensureLuminousFaciaForNight ? wAny.MlrsLayeredPeel.ensureLuminousFaciaForNight(spec.effFacia) : spec.effFacia,
              touchZones: spec.effTz,
              calibration: spec.effCal,
              luminousPreview: Boolean(tileNightMap[rem.device_id]),
              activeZone: 1,
              editMode: false,
              onAction: (act: string, val: number, z: number, lbl?: string) => {
                pulseMiniTile(rem.device_id, act, z !== undefined ? z : 1, false, val, lbl, spec.effFacia || spec.effTz ? 'stencil' : 'raw');
                suppressAutoStencilLogRef.current = true;
                sendVirtualTx(act, val, z !== undefined ? z : 1, rem, lbl).finally(() => { suppressAutoStencilLogRef.current = false; });
              },
            });
            dashStageCtrlsRef.current[rem.device_id] = ctrl;
            const _initMode = remoteWorkModeRef.current[rem.device_id] || 'white';
            const _initHue  = lastHueByDevRef.current[rem.device_id];
            if (typeof _initHue === 'number') ctrl?.setActiveHue?.(_initHue);
            ctrl?.setWorkingMode?.(_initMode);
          } else {
            el.innerHTML = Cat.renderModelSvg(spec.baseMod, { size: 'small', uid: `dash_${rem.device_id}` });
          }
        }

        // B. Underneath Peeled Stage: only mount on Stencil tiles that actually have a Peel layer (cuts SVG mount time in half!)
        const isTileStencil = Boolean(spec.effFacia || String(srcRem?.visual_model || '').startsWith('CUST_'));
        if (bareEl && isTileStencil) {
          if (wAny.MiLightRemoteStudio?.mountInteractiveStage) {
            const bareCtrl = wAny.MiLightRemoteStudio.mountInteractiveStage(bareEl, {
              model: spec.baseMod,
              uid: `dash_bare_${rem.device_id}`,
              workingMode: remoteWorkModeRef.current[rem.device_id] || 'white',
              onWorkingModeChange: (m: 'white' | 'color') => syncRemoteWorkingMode(rem.device_id, m),
              maxHeight: '122px',
              squareHeight: '116px',
              facia: undefined,
              touchZones: undefined,
              calibration: linkedPhys?.calibration || spec.effCal,
              activeZone: 1,
              editMode: false,
              onAction: (rawAct: string, rawVal: number, z: number) => {
                pulseMiniTile(rem.device_id, rawAct, z !== undefined ? z : 1, false, rawVal, undefined, 'raw');
                suppressAutoStencilLogRef.current = true;
                sendVirtualTx(rawAct, rawVal, z !== undefined ? z : 1, linkedPhys || rem, undefined).finally(() => { suppressAutoStencilLogRef.current = false; });
              },
            });
            dashBareCtrlsRef.current[rem.device_id] = bareCtrl;
          } else {
            bareEl.innerHTML = Cat.renderModelSvg(spec.baseMod, { size: 'small', uid: `dash_bare_${rem.device_id}` });
          }
        }
      }
    }, 15);
    return () => clearTimeout(timer);
  }, [remoteViewMode, kioskParams, catalogReady, dashHydrated, remotes, catalogModels, catalogTick, studioMetaMap, sendVirtualTx, pulseMiniTile, remoteLifecycleTab, tileNightMap]);

  // Mount Read-Only View Modal Stage (Single Native Blue Peel Bar, Compact Zero-Scroll Height!)
  useEffect(() => {
    const stage = spotlightStageRef.current;
    if (!stage || inspectedId === null || !catalogReady || !window.MiBoxerCatalog) return;
    const rem = remotes.find((r) => r.device_id === inspectedId);
    if (!rem) return;
    const wAny = window as any;
    const Cat = window.MiBoxerCatalog as any;
    const spec = resolveStencilSpec(rem, Cat, studioMetaMap);
    const linkedPhys = rem.linked_device_id ? remotes.find((p) => p.device_id === rem.linked_device_id) : null;
    const isSt = Boolean(spec.effFacia || String(rem.visual_model || '').startsWith('CUST_'));
    const initPeel = tilePeelMap[rem.device_id] || 0;

    if (isSt && wAny.MiLightRemoteStudio?.mountPeelableStage) {
      const ctrl = wAny.MiLightRemoteStudio.mountPeelableStage(stage, {
        overlayModel: spec.overlayMod,
        physicalModel: spec.baseMod,
        uid: `spot_peel_${rem.device_id}`,
        workingMode: remoteWorkModeRef.current[rem.device_id] || 'white',
        onWorkingModeChange: (m: 'white' | 'color') => syncRemoteWorkingMode(rem.device_id, m),
        maxHeight: '305px',
        squareHeight: '285px',
        initialPeelPct: initPeel,
        facia: spec.effFacia,
        touchZones: spec.effTz,
        calibration: spec.effCal,
        physicalCalibration: linkedPhys?.calibration || spec.effCal,
        activeZone: 1,
        linkedBadgeText: linkedPhys ? `${rem.hex_id} \u2192 ${linkedPhys.hex_id}` : `${rem.hex_id} (${spec.baseMod?.id || spec.baseId})`,
        onCustomAction: (act: string, val: number, z: number, lbl?: string) => {
          pulseMiniTile(rem.device_id, act, z !== undefined ? z : 1, false, val, lbl, 'stencil');
          suppressAutoStencilLogRef.current = true;
          sendVirtualTx(act, val, z !== undefined ? z : 1, rem, lbl).finally(() => { suppressAutoStencilLogRef.current = false; });
        },
        onPhysicalAction: (rawAct: string, rawVal: number, z: number) => {
          pulseMiniTile(rem.device_id, rawAct, z !== undefined ? z : 1, false, rawVal, undefined, 'raw');
          suppressAutoStencilLogRef.current = true;
          sendVirtualTx(rawAct, rawVal, z !== undefined ? z : 1, linkedPhys || rem, undefined).finally(() => { suppressAutoStencilLogRef.current = false; });
        },
      });
      spotlightCtrlRef.current = ctrl;
    } else if (wAny.MiLightRemoteStudio?.mountInteractiveStage) {
      spotlightCtrlRef.current = wAny.MiLightRemoteStudio.mountInteractiveStage(stage, {
        model: spec.baseMod,
        uid: `spot_${rem.device_id}`,
        workingMode: remoteWorkModeRef.current[rem.device_id] || 'white',
        onWorkingModeChange: (m: 'white' | 'color') => syncRemoteWorkingMode(rem.device_id, m),
        maxHeight: '320px',
        squareHeight: '295px',
        facia: spec.effFacia,
        touchZones: spec.effTz,
        calibration: spec.effCal,
        activeZone: 1,
        editMode: false,
        onAction: (act: string, val: number, z: number, lbl?: string) => {
          pulseMiniTile(rem.device_id, act, z !== undefined ? z : 1, false, val, lbl, 'raw');
          suppressAutoStencilLogRef.current = true;
          sendVirtualTx(act, val, z !== undefined ? z : 1, rem, lbl).finally(() => { suppressAutoStencilLogRef.current = false; });
        },
      });
    }
    stage.querySelectorAll('svg').forEach((svg: SVGSVGElement) => { svg.style.minHeight = '0px'; });
  }, [inspectedId, catalogReady, remotes, studioMetaMap, sendVirtualTx, pulseMiniTile]);

  // Mount Standalone Multi-Phone Fullscreen Web Remote (?web_remote=0xHEX&surface=stencil|raw)
  useEffect(() => {
    const stage = kioskStageRef.current;
    if (!stage || !kioskParams || kioskClosed || !catalogReady || !window.MiBoxerCatalog || remotes.length === 0) return;
    const q = kioskParams.hexOrId.toUpperCase();
    const rem = remotes.find((r) => r.hex_id.toUpperCase() === q || String(r.device_id) === q);
    if (!rem) return;
    const wAny = window as any;
    const Cat = window.MiBoxerCatalog as any;
    const spec = resolveStencilSpec(rem, Cat, studioMetaMap);
    const linkedPhys = rem.linked_device_id ? remotes.find((p) => p.device_id === rem.linked_device_id) : null;
    const isRawMode = kioskParams.surface === 'raw';
    const faciaForKiosk = isRawMode
      ? undefined
      : kioskGlow && spec.effFacia
      ? { ...spec.effFacia, enabled: true, luminous: { enabled: true, border: true, header: true, slots: true } }
      : spec.effFacia;
    let currentKioskZone = 1;
    if (wAny.MiLightRemoteStudio?.mountInteractiveStage) {
      kioskCtrlRef.current = wAny.MiLightRemoteStudio.mountInteractiveStage(stage, {
        model: spec.baseMod,
        uid: `kiosk_${rem.device_id}_${kioskParams.surface}`,
        workingMode: remoteWorkModeRef.current[rem.device_id] || 'white',
        onWorkingModeChange: (m: 'white' | 'color') => syncRemoteWorkingMode(rem.device_id, m),
        maxHeight: 'min(74dvh, 640px)',
        squareHeight: 'min(68dvh, 520px)',
        facia: faciaForKiosk,
        touchZones: isRawMode ? undefined : spec.effTz,
        calibration: isRawMode ? (linkedPhys?.calibration || spec.effCal) : spec.effCal,
        luminousPreview: !isRawMode && kioskGlow,
        pinTouchPuck: true,
        hasBoundDevice: true,
        activeZone: 1,
        editMode: false,
        onZoneChange: (nz: number) => {
          currentKioskZone = Number(nz);
        },
        onAction: async (act: string, val: number, z: number, lbl?: string) => {
          const zoneNum = z !== undefined && z !== null ? Number(z) : currentKioskZone;
          currentKioskZone = zoneNum;
          const targetRem = isRawMode ? (linkedPhys || rem) : rem;
          const shell = String(spec.baseMod?.id || 'MiLight');
          let normAct =
            act === 'kelvin' ? 'color_temp' :
            act === 'zone_on' || act === 'zone' ? 'on' :
            act === 'zone_off' ? 'off' :
            act === 'white' ? 'set_white' :
            act === 'night' ? 'night_mode' : act;
          // Sync Kiosk working mode & dual-slider firewall identically to Dashboard tiles!
          if (hasSharedCctSatSlider(targetRem)) {
            const ringSegOn = !isRawMode && Boolean(spec.effTz?.hue_ring?.enabled);
            const barSegOn  = !isRawMode && Boolean(spec.effTz?.cct_bar?.enabled || spec.effTz?.sat_bar?.enabled);
            if (normAct === 'hue' && !ringSegOn) {
              syncRemoteWorkingMode(targetRem.device_id, 'color', Number(val ?? 0));
            } else if (normAct === 'set_white') {
              syncRemoteWorkingMode(targetRem.device_id, 'white');
            } else if (!barSegOn) {
              const curWm = remoteWorkModeRef.current[targetRem.device_id] || 'white';
              if (curWm === 'color' && normAct === 'color_temp') normAct = 'saturation';
              else if (curWm === 'white' && normAct === 'saturation') normAct = 'color_temp';
            }
          }
          const msg = isRawMode
            ? formatRawActionBilingual(normAct, val, zoneNum, shell, false)
            : formatStencilActionBilingual(normAct, val, zoneNum, lbl, false);
          const txt = isZh ? msg.zh : msg.en;
          if (kioskReadoutElRef.current) kioskReadoutElRef.current.textContent = txt + ' \u2026';
          try {
            const r = await fetch(`${window.location.origin}/api/remotes/virtual_send`, {
              method: 'POST',
              keepalive: true,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                device_id: targetRem.device_id,
                remote_type: targetRem.remote_type,
                group_id: zoneNum,
                action: normAct,
                value: Number(val ?? 0),
              }),
            });
            if (kioskReadoutElRef.current) {
              kioskReadoutElRef.current.textContent = r.ok ? `${txt} \u2713` : `${txt} [HTTP ${r.status}]`;
            }
          } catch (err: any) {
            if (kioskReadoutElRef.current) {
              kioskReadoutElRef.current.textContent = `${txt} [Net Error]`;
            }
          }
        },
      });
      const _kTargetId = (isRawMode ? (linkedPhys || rem) : rem).device_id;
      const _kHue = lastHueByDevRef.current[_kTargetId];
      const _kMode = remoteWorkModeRef.current[_kTargetId] || 'white';
      if (typeof _kHue === 'number') kioskCtrlRef.current?.setActiveHue?.(_kHue);
      kioskCtrlRef.current?.setWorkingMode?.(_kMode);
      stage.querySelectorAll('svg').forEach((svg: SVGSVGElement) => {
        svg.style.touchAction = 'none';
      });
    }
  }, [kioskParams, kioskClosed, kioskGlow, catalogReady, remotes, studioMetaMap, isZh, formatRawActionBilingual, formatStencilActionBilingual]);

  const pulseFaceplateRef = useRef(pulseFaceplate);
  useEffect(() => { pulseFaceplateRef.current = pulseFaceplate; }, [pulseFaceplate]);

  // Poll /api/remotes/last_seen cleanly once (never restarts/aborts on language or tab state flips)
  useEffect(() => {
    if ((window as any).__mlrsWeb2PollerActive) return;
    (window as any).__mlrsWeb2PollerActive = true;
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;

    const pollOnce = async () => {
      if (cancelled || inFlight) return;
      if (typeof document !== "undefined" && document.hidden) {
        pollTimer = setTimeout(pollOnce, 2000);
        return;
      }
      inFlight = true;
      const ctl = new AbortController();
      const abortId = setTimeout(() => ctl.abort(), 4500);
      try {
        const res = await fetch("/api/remotes/last_seen", { signal: ctl.signal, cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!data || !data.seq) return;
        if (seenSeqRef.current === -1) {
          seenSeqRef.current = Number(data.seq);
          if (data.device_id) setLastRf(data);
          if (!modalOpenRef.current || pairStepRef.current !== 0) return;
        }
        if (Number(data.seq) <= seenSeqRef.current) return;

        const recent: RemoteEventItem[] = Array.isArray(data.recent) && data.recent.length ? data.recent : [data];
        const fresh = recent.filter((ev) => Number(ev.seq) > seenSeqRef.current);
        seenSeqRef.current = Number(data.seq);

        for (const ev of fresh) {
          setLastRf(ev);
          const isVirtual = ev.source === "virtual";
          const supKey = `${ev.device_id}:${ev.group_id}:${ev.action}`;
          if (isVirtual && Date.now() - (localUiSuppressRef.current[supKey] || 0) < 750) continue;

          const stamp = new Date().toLocaleTimeString();
          const tag = isVirtual ? "🟠 UI" : "🟢 RF";
          const gBadge =
            ev.gesture === "double"
              ? " [2x DOUBLE]"
              : ev.gesture === "triple"
              ? " [3x TRIPLE]"
              : ev.gesture === "long"
              ? " [LONG HOLD]"
              : ev.gesture === "locked"
              ? " 🔒 [CHILD LOCKED]"
              : ev.gesture === "unlocked"
              ? " 🔓 [UNLOCKED]"
              : "";
          const segText = ev.label ? ` -> "${ev.label}"` : ev.value !== -1 ? ` (${ev.value})` : "";
          setLogs((prev) => [
            `[${stamp}] ${tag}${gBadge} ${ev.hex_id} Z${ev.group_id} -> ${ev.action}${segText}`,
            ...prev.slice(0, 79),
          ]);

          if (ev.gesture === "unlocked" || ev.gesture === "locked") {
            loadRemotes();
          }

          if (modalOpenRef.current && modalModeRef.current === "add" && !isVirtual && ev.device_id) {
            if (pairStepRef.current === 0) {
              // Step 1 complete: Lock onto this candidate remote ID so stray neighbor remotes can't hijack setup!
              setPairCandidateId(ev.device_id);
              setPairStep(1);
              setWHex(ev.hex_id);
              setWProto(ev.remote_type);
              setWizCat("proto_match");
              const cleanHex = ev.hex_id.replace(/^0x/i, "").toLowerCase();
              setWPrefix(`milight/actions/rem_${cleanHex}`);
              const matchingMod = (window.MiBoxerCatalog?.MODELS || []).find((m) => m.proto === ev.remote_type && !m.isCustom);
              if (matchingMod) {
                setWModel(matchingMod.id);
                setWZones(matchingMod.zones || 8);
                setWName(`${matchingMod.id} (${ev.hex_id})`);
              }
              setModalSniffBanner(`Step 1/3 Locked onto ${ev.hex_id} (${ev.remote_type})! Now press ANY [ON] or Zone button on that same remote.`);
            } else if (ev.device_id === pairCandidateIdRef.current) {
              if (pairStepRef.current === 1 && ev.action === "on") {
                setPairStep(2);
                if (ev.group_id >= 5) {
                  // Automatically proved it has 8 zones!
                  setWZones(8);
                }
                setModalSniffBanner(`Step 2/3 Confirmed [ON] on ${ev.hex_id}! Final check: press [OFF] on that remote.`);
              } else if (pairStepRef.current === 2 && (ev.action === "off" || ev.action === "night_mode")) {
                setPairStep(3);
                setModalSniffBanner(`✅ Verified Physical Remote ${ev.hex_id}! Confirm matching picture below & click Save Remote.`);
              }
            }
          }

          if (!isVirtual && pairingCustomIdRef.current && ev.device_id && ev.device_id !== pairingCustomIdRef.current) {
            const targetCust = remotesRef.current.find((r) => r.device_id === pairingCustomIdRef.current);
            const physMatch = remotesRef.current.find((r) => r.device_id === ev.device_id);
            if (targetCust && saveRemoteLinkRef.current) {
              saveRemoteLinkRef.current(targetCust, {
                device_id: ev.device_id,
                hex_id: ev.hex_id,
                name: physMatch?.name || ev.hex_id,
              });
            }
          }

          // Universal MiBoxer ^ 0x0080 companion-hex merge (C1, U3, Y3, C5, and hybrid remotes)
          const rawDevId = Number(ev.device_id || 0);
          let effDevId = rawDevId;
          if (!isVirtual && rawDevId > 0 && !remotesRef.current.some((r) => r.device_id === rawDevId)) {
            const xorId = rawDevId ^ 0x0080;
            const xorParent = remotesRef.current.find((r) => r.device_id === xorId);
            if (xorParent) effDevId = xorParent.device_id;
          }

          // DASHBOARD_ALL_REMOTE_PULSE
          pulseMiniTile(effDevId, ev.action, ev.group_id, !isVirtual, ev.value, ev.label);
          const evRelay = zoneBridgesRef.current.find((b: any) => Number(b.source_device_id) === effDevId && Number(b.target_device_id) !== effDevId);
          if (evRelay && !isVirtual) {
            pulseMiniTile(Number(evRelay.target_device_id), ev.action, ev.group_id, true, ev.value, 'Relayed from ' + ev.hex_id);
          }
          for (const rLinked of remotesRef.current) {
            if (rLinked.linked_device_id === effDevId) {
              pulseMiniTile(rLinked.device_id, ev.action, ev.group_id, !isVirtual, ev.value, ev.label);
            }
          }
          const selRem = remotesRef.current.find((r) => r.device_id === selectedIdRef.current);
          const evRem = remotesRef.current.find((r) => r.device_id === effDevId);
          const isDirect = effDevId === selectedIdRef.current;
          const isLinkedPhysToCustom = Boolean(selRem && selRem.linked_device_id === ev.device_id);
          const isLinkedCustomToPhys = Boolean(selRem && evRem && evRem.linked_device_id === selRem.device_id);

          if (selRem && (isDirect || isLinkedPhysToCustom || isLinkedCustomToPhys)) {
            let dispAct = ev.action;
            let dispVal = ev.value;
            let dispLbl = ev.label || "";

            if (isLinkedPhysToCustom && window.MiLightRemoteStudio?.resolvePhysicalToCustomAction) {
              const conv = window.MiLightRemoteStudio.resolvePhysicalToCustomAction(
                ev.action,
                ev.value,
                ev.group_id,
                selRem.touch_zones,
                selRem.calibration
              );
              if (conv.converted) {
                dispAct = conv.action;
                dispVal = conv.value;
                dispLbl = conv.label;
              }
            }

            setActiveZone(ev.group_id);
            pulseFaceplateRef.current?.(dispAct, ev.group_id, !isVirtual, dispVal);
            const linkTag = isLinkedPhysToCustom
              ? ` • Linked ${ev.hex_id}`
              : isLinkedCustomToPhys
              ? ` • From Custom ${evRem?.name || ev.hex_id}`
              : "";
            setSvgCaption(
              `${isVirtual ? "[Virtual UI" : "[Physical 2.4GHz RF"}${linkTag}]${gBadge} Z${ev.group_id} → ${dispAct}${
                dispLbl ? ` ("${dispLbl}")` : dispVal !== -1 ? `(${dispVal})` : ""
              }`
            );
          }
        }
      } catch (_) {} finally {
        clearTimeout(abortId);
        inFlight = false;
        if (!cancelled) {
          pollTimer = setTimeout(pollOnce, (modalOpenRef.current ? 420 : 1300));
        }
      }
    };

    pollOnce();
    return () => {
      cancelled = true;
      (window as any).__mlrsWeb2PollerActive = false;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, []);

  useEffect(() => {
    remotesRef.current = remotes;
  }, [remotes]);

  useEffect(() => {
    pairingCustomIdRef.current = pairingCustomId;
  }, [pairingCustomId]);

  const toggleStudioPromote = async (rem: RegisteredRemote) => {
    const nextReady = !Boolean(rem.studio_ready);
    const nextPurpose = nextReady
      ? (rem.purpose === "smart_home" ? "smart_home" : "hybrid")
      : "hub_lights";
    try {
      const resp = await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...rem,
          protocol: rem.protocol || rem.remote_type,
          model_id: rem.model_id || rem.visual_model,
          purpose: nextPurpose,
          studio_ready: nextReady,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      await loadRemotes();
      toast({
        title: nextReady
          ? (isZh ? `已推送至智能家居 Studio` : "Promoted to Smart Home Studio")
          : (isZh ? "已切回仅网关灯光模式" : "Returned to Hub Lights Only"),
        description: `${rem.name} (${rem.hex_id})`,
      });
    } catch (e: any) {
      toast({
        title: isZh ? "更新失败" : "Update failed",
        description: e?.message || "HTTP error",
        variant: "destructive",
      });
    }
  };

  const saveRemoteLink = async (
    customRem: RegisteredRemote,
    physTarget: { device_id: number; hex_id: string; name?: string } | null,
    switchToId?: number
  ) => {
    try {
      const resp = await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: customRem.device_id,
          hex_id: customRem.hex_id,
          linked_device_id: physTarget ? physTarget.device_id : 0,
          linked_hex_id: physTarget ? physTarget.hex_id : "",
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      setPairingCustomId(null);
      await loadRemotes();
      if (switchToId) setSelectedId(switchToId);
      toast({
        title: physTarget ? `Linked to ${physTarget.name || physTarget.hex_id}` : "Unlinked Custom Panel",
        description: physTarget
          ? `Live 2.4GHz presses on ${physTarget.hex_id} & UI clicks on "${customRem.name}" are now synchronized.`
          : `"${customRem.name}" returned to standalone virtual mode (${customRem.hex_id}).`,
      });
    } catch (e: any) {
      toast({
        title: isZh ? "关联保存失败" : "Link update failed",
        description: e?.message || "HTTP error",
        variant: "destructive",
      });
    }
  };
  saveRemoteLinkRef.current = saveRemoteLink;

  const applyParentStencilPreset = async (baseShellId: string, presetIdx: number, friendlyTitle: string, targetRemote?: RegisteredRemote | null) => {
    const Cat = (window as any).MiBoxerCatalog;
    const presets = Cat?.getSamplePresetsForModel?.(baseShellId) || [];
    const pr = presets[presetIdx] || presets[0];
    if (!pr) {
      toast({ title: isZh ? "未找到预设模板" : "Preset Not Found", description: baseShellId });
      return;
    }
    const fCopy = JSON.parse(JSON.stringify(pr.facia || {}));
    if (fCopy.bgImage && fCopy.bgImage.presetId && Cat?.buildDynamicFaciaArtwork) {
      fCopy.bgImage.dataUrl = Cat.buildDynamicFaciaArtwork(baseShellId, pr.touch_zones, fCopy.bgImage.presetId);
    }
    const tzCopy = JSON.parse(JSON.stringify(pr.touch_zones || {}));

    const physMatch =
      targetRemote ||
      remotes.find((r) => !isVirtualShowcaseRemote(r) && String(r.visual_model || "").toUpperCase() === baseShellId.toUpperCase());

    if (physMatch) {
      await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...physMatch,
          facia: fCopy,
          touch_zones: tzCopy,
        }),
      });
      await loadRemotes();
      setSelectedId(physMatch.device_id);
      setRemoteViewMode("studio");
      setStudioStep(3);
      toast({
        title: isZh ? `已将「${friendlyTitle}」贴合至 ${physMatch.name}` : `Mounted "${friendlyTitle}" onto ${physMatch.name}`,
        description: `${physMatch.hex_id} (${baseShellId}) updated with 1:1 stencil & touch zones.`,
      });
      return;
    }

    const existingVirt = remotes.find((r) => isVirtualShowcaseRemote(r) && getShellFamily(r).toUpperCase() === baseShellId.toUpperCase());
    if (existingVirt) {
      await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...existingVirt,
          name: friendlyTitle,
          facia: fCopy,
          touch_zones: tzCopy,
        }),
      });
      await loadRemotes();
      setSelectedId(existingVirt.device_id);
      setRemoteViewMode("studio");
      setStudioStep(3);
      return;
    }

    const baseMod = catalogModels.find((m) => m.id === baseShellId) || { proto: baseShellId === "B8" ? "fut089" : "rgb_cct", zones: baseShellId === "B8" ? 8 : baseShellId === "K6" || baseShellId === "B0" ? 1 : 4 };
    const hexNum = baseShellId === "K6" ? 0x8A12 : 0x3DB9;
    await fetch("/api/remotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: hexNum,
        hex_id: "0x" + Number(hexNum).toString(16).toUpperCase(),
        remote_type: baseMod.proto || "rgb_cct",
        visual_model: baseShellId,
        name: `[Template] ${friendlyTitle}`,
        topic_prefix: `milight/actions/showcase_${baseShellId.toLowerCase()}`,
        num_zones: baseMod.zones || 1,
        active: true,
        facia: fCopy,
        touch_zones: tzCopy,
      }),
    });
    await loadRemotes();
    setSelectedId(hexNum);
    setRemoteViewMode("studio");
    setStudioStep(3);
  };

  const openConfigurator = (mode: "add" | "edit", adoptEv?: RemoteEventItem | null) => {
    setModalMode(mode);
    setSelectedChildStencil(null);
    setWizSearch("");
    setWizHoverId(null);
    setWizScope("lighting");
    setWizStencilFilter("lighting");
    setWizGroupFilter("all");
    setWizFormFilter("all");

    if (mode === "edit" && currentRemote) {
      const cleanShell = getShellFamily(currentRemote) || currentRemote.visual_model || "B4";
      setWHex(currentRemote.hex_id);
      setWProto(currentRemote.remote_type);
      setWModel(cleanShell);
      setWName(currentRemote.name);
      setWPrefix(currentRemote.topic_prefix);
      setWZones(currentRemote.num_zones);
      setPairStep(3);
      setPairBypassed(true);
      setModalSniffBanner(`Editing ${currentRemote.name} (${currentRemote.hex_id})`);
    } else if (adoptEv && adoptEv.device_id) {
      setWHex(adoptEv.hex_id);
      setWProto(adoptEv.remote_type);
      const cleanHex = adoptEv.hex_id.replace(/^0x/i, "").toLowerCase();
      setWPrefix(`milight/actions/rem_${cleanHex}`);
      const matchingMod = catalogModels.find((m) => !m.isCustom && m.proto === adoptEv.remote_type) || catalogModels[0];
      setWModel(matchingMod?.id || "B4");
      setWZones(matchingMod?.zones || 4);
      setWName(`${matchingMod?.id || "Remote"} (${adoptEv.hex_id})`);
      setPairStep(3);
      setPairBypassed(true);
      setModalSniffBanner(`Detected ${adoptEv.hex_id} from Radio #2!`);
    } else {
      const usedIds = new Set(remotes.map((r) => Number(r.device_id)));
      let cand = 0x9410;
      while (usedIds.has(cand)) cand += 1;
      const freshHex = "0x" + cand.toString(16).toUpperCase();
      setWHex(freshHex);
      setWProto("rgb_cct");
      setWModel("B4");
      setWName("B4 Wall Switch");
      setWPrefix(`milight/actions/rem_${cand.toString(16).toLowerCase()}`);
      setWZones(4);
      setPairStep(0);
      setPairCandidateId(0);
      setPairBypassed(true);
      setModalSniffBanner("Press any button on your physical remote to auto-fill its Hex ID, or use this virtual ID.");
    }
    setModalOpen(true);
  };

  const openMacroStudio = () => {
    if (!currentRemote) return;
    setEditGestures({ ...DEFAULT_GESTURES, ...(currentRemote.gestures || {}) });
                        setEditChildLock({ enabled: false, timeout_sec: 300, sequence: "on_off_on", ...(currentRemote.child_lock || {}) });
    setEditTouch(normalizeTouchZones(currentRemote.touch_zones));
    const proto = currentRemote.remote_type;
    if (proto === "fut091" || proto === "cct") setActiveSurfaceTab("cct_bar");
    else setActiveSurfaceTab("hue_ring");
    setMacroOpen(true);
  };

  const saveMacroStudio = async () => {
    if (!currentRemote) return;
    await fetch("/api/remotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: currentRemote.device_id,
        remote_type: currentRemote.remote_type,
        visual_model: currentRemote.visual_model,
        name: currentRemote.name,
        topic_prefix: currentRemote.topic_prefix,
        num_zones: currentRemote.num_zones,
        active: currentRemote.active !== false,
        gestures: editGestures,
        child_lock: editChildLock,
        touch_zones: editTouch,
      }),
    });
    setMacroOpen(false);
    await loadRemotes();
    toast({
      title: "Gestures & Touch Zones Saved",
      description: "Updated ESP32 Hub firmware & synced to Homebridge via MQTT discovery.",
    });
  };

  const saveRemoteConfig = async (
    openBuilderAfter?: boolean | React.MouseEvent,
    overrideStencil?: { id: string; label: string; desc: string; category: 'lighting' | 'smarthome' | 'custom'; facia: any; touch_zones: any } | null,
    lifecycleTarget?: 'wip' | 'active'
  ) => {
    const launchStencilBuilder = openBuilderAfter === true;
    const stToUse = overrideStencil !== undefined ? overrideStencil : selectedChildStencil;
    const parsedId = parseInt(wHex.trim().replace(/^0x/i, ""), 16);
    if (!parsedId || Number.isNaN(parsedId)) {
      toast({ title: "Invalid Hex ID", description: "Enter a valid 16-bit hex ID such as 0x9410" });
      return;
    }

    if (wizScope === "smarthome" && !isSmartHomeMode) {
      setSmartBridgeOverride("smarthome");
      try { localStorage.setItem("mlrs_hub_scope_mode", "smarthome"); } catch {}
    }

    const baseShell = wModel.startsWith("CUST_")
      ? (wModel.replace(/^CUST_/, "").split("_")[0] || "B4")
      : wModel;
    const isFactoryReset = overrideStencil === null && !launchStencilBuilder;
    const clonedFacia = stToUse?.facia ? JSON.parse(JSON.stringify(stToUse.facia)) : undefined;
    const clonedTz    = stToUse?.touch_zones ? JSON.parse(JSON.stringify(stToUse.touch_zones)) : undefined;

    const existingRem = remotes.find((r) => r.device_id === parsedId);
    const existingMetaFacia =
      (existingRem as any)?.facia ||
      (studioMetaMap as any)?.["0x" + parsedId.toString(16).toUpperCase().padStart(4, "0")]?.facia ||
      (studioMetaMap as any)?.[String(parsedId)]?.facia;

    const payload: any = {
      ...(existingRem || {}),
      device_id: parsedId,
      hex_id: "0x" + parsedId.toString(16).toUpperCase().padStart(4, "0"),
      remote_type: wProto,
      visual_model: baseShell,
      name: wName.trim() || (stToUse ? `${baseShell} · ${stToUse.label}` : `${baseShell} (0x${parsedId.toString(16).toUpperCase()})`),
      topic_prefix: wPrefix.trim() || `milight/actions/rem_${parsedId.toString(16).toLowerCase()}`,
      num_zones: wZones,
      active: wizScope === "smarthome" ? true : (existingRem?.active ?? true),
    };

    if (isFactoryReset) {
      delete payload.facia;
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: parsedId, hex_id: payload.hex_id, facia: null }),
      }).catch(() => {});
    } else if (clonedFacia) {
      const custId = `CUST_${baseShell.replace(/[^A-Za-z0-9]/g, "")}_${parsedId.toString(16).toUpperCase()}`;
      const custModPayload = {
        id: custId,
        name: payload.name,
        base_model: baseShell,
        stencil_mode: "full_panel",
        facia: clonedFacia,
        touch_zones: clonedTz || payload.touch_zones,
      };
      payload.visual_model = custId;
      payload.facia = clonedFacia;
      if (clonedTz) payload.touch_zones = clonedTz;
      await fetch("/api/remotes/custom_models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(custModPayload),
      }).catch(() => {});
      (window as any).MiBoxerCatalog?.upsertCustomModel?.(custModPayload);
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: parsedId,
          hex_id: payload.hex_id,
          facia: clonedFacia,
        }),
      }).catch(() => {});
      setStudioMetaMap((prev: any) => ({
        ...(prev || {}),
        [payload.hex_id]: { ...((prev || {})[payload.hex_id] || {}), facia: clonedFacia },
      }));
      setCatalogTick((t) => t + 1);
    }

    await fetch("/api/remotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const effLife = lifecycleTarget || (launchStencilBuilder ? 'wip' : 'active');
    const curLifeMerged = {
      ...((studioMetaMap as any)?._stencil_lifecycle || {}),
      ...((studioMetaMap as any)?._house_org?._stencil_lifecycle || {}),
      [String(parsedId)]: effLife,
    };
    const nextHouseOrgForLife = { ...((studioMetaMap as any)?._house_org || {}), _stencil_lifecycle: curLifeMerged };
    setStudioMetaMap((prev: any) => ({ ...(prev || {}), _stencil_lifecycle: curLifeMerged, _house_org: nextHouseOrgForLife }));
    try {
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ _house_org: nextHouseOrgForLife }),
      });
    } catch {}

    if (modalMode === "add" && recAreaId) {
      const nextSingle = { ...houseOrg.remote_areas, [String(parsedId)]: recAreaId };
      const nextMulti = { ...(houseOrg.remote_area_list || {}), [String(parsedId)]: [recAreaId] };
      persistHouseOrg({ ...houseOrg, remote_areas: nextSingle, remote_area_list: nextMulti });
    }

    setModalOpen(false);
    await loadRemotes();
    setSelectedId(parsedId);

    if (launchStencilBuilder) {
      setStudioReadOnlyUnlock(true);
      setRemoteViewMode("studio");
      setStudioStep(3);

      const loadScriptOnce = (url: string) =>
        new Promise<boolean>((resolve) => {
          const s = document.createElement("script");
          s.src = url;
          s.async = false;
          s.onload = () => resolve(true);
          s.onerror = () => { s.remove(); resolve(false); };
          document.head.appendChild(s);
        });

      if (!window.MiBoxerCatalog) {
        await loadScriptOnce(`/miboxer_catalog.js?v=${Date.now()}`);
      }
      if (!(window as any).MiLightRemoteStudio?.openFaciaDesigner) {
        await loadScriptOnce(`/remote-studio.js?v=${Date.now()}`);
      }

      const freshCatList: CatalogModel[] = (window as any).MiBoxerCatalog?.getAllModels?.() || catalogModels;
      const baseModObj =
        freshCatList.find((m) => m.id === baseShell && !m.isCustom) ||
        freshCatList.find((m) => m.id.toUpperCase() === baseShell.toUpperCase() && !m.isCustom) ||
        freshCatList[0];

      setTimeout(() => {
        (window as any).MiLightRemoteStudio?.openFaciaDesigner?.({
          model: baseModObj,
          hexId: payload.hex_id,
          remoteName: payload.name,
          facia: clonedFacia || (overrideStencil === null ? undefined : existingMetaFacia),
          touchZones: clonedTz || existingRem?.touch_zones,
          calibration: existingRem?.calibration,
          bindRemoteByDefault: true,
                lightingOnly: true,
                initialLifecycle: ((studioMetaMap as any)?._stencil_lifecycle?.[String(currentRemote.device_id)] === "wip" || !isDeployedRemote(currentRemote)) ? "wip" : "production",
                onLifecycleChange: (st: string) => setRemoteLifecycleStage(currentRemote.device_id, st === "production" ? "active" : "wip"),
          onTestAction: (act: string, val: number, z: number, meta?: any) => sendVirtualTx(act, val, z, payload as any, undefined, meta?.padKey),
          onSaveCustomModel: async ({ customModel, bindNow, calibration, touchZones, facia }: any) => {
            if (customModel) {
              await fetch("/api/remotes/custom_models", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(customModel),
              }).catch(() => {});
              (window as any).MiBoxerCatalog?.upsertCustomModel?.(customModel);
            }
            if (facia) {
              await fetch("/api/remotes/studio_meta", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ device_id: parsedId, hex_id: payload.hex_id, facia }),
              }).catch(() => {});
            }
            setCatalogTick((t) => t + 1);
            if (bindNow !== false) {
              await fetch("/api/remotes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...payload,
                  visual_model: customModel?.id || `CUST_${baseShell.replace(/[^A-Za-z0-9]/g, "")}_${parsedId.toString(16).toUpperCase()}`,
                  touch_zones: touchZones || payload.touch_zones,
                  facia,
                  calibration,
                }),
              });
            }
            await loadRemotes();
          },
        });
      }, 100);
      return;
    }

    setStudioReadOnlyUnlock(false);
    toast({
      title: stToUse
        ? (isZh ? `已启用 ${payload.name} (只读保护)` : `Activated ${payload.name} (Read-Only)`)
        : (isZh ? `已添加 ${payload.name}` : `Added ${payload.name}`),
      description: `${payload.visual_model} · ${payload.hex_id}`,
    });
  };
  const deleteSelectedRemote = async () => {
    if (!currentRemote) return;
    if (!window.confirm(`Delete ${currentRemote.name} (${currentRemote.hex_id})?`)) return;
    await fetch("/api/remotes/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: currentRemote.device_id }),
    });
    setSelectedId(null);
    await loadRemotes();
  };

  const updateSurfaceField = (surf: keyof TouchZonesConfig, patch: Partial<SurfaceSegmentConfig>) => {
    setEditTouch((prev) => {
      const nextSurf = { ...prev[surf], ...patch };
      if (patch.segments !== undefined) {
        const labels = [...nextSurf.labels];
        while (labels.length < patch.segments) {
          labels.push(`${surf === "hue_ring" ? "Slice" : "Slot"} ${labels.length + 1}`);
        }
        nextSurf.labels = labels.slice(0, patch.segments);
      }
      return { ...prev, [surf]: nextSurf };
    });
  };

  const filteredWizardModels = catalogModels.filter((m: any) => !m.virtualOnly && m.deviceRole !== "receiver_switch" && (wizCat === "all" ? true : m.cat === wizCat));
  const curSurf = editTouch[activeSurfaceTab];
  const curTz = currentRemote ? normalizeTouchZones(currentRemote.touch_zones) : null;
  const activeZoneBit = activeZone < 16 ? 1 << activeZone : 0x8000;
  const activeSegmentedBadges = curTz
    ? [
        curTz.hue_ring.enabled && (curTz.hue_ring.zone_mask & activeZoneBit) ? `Wheel: ${curTz.hue_ring.segments} Slices` : null,
        curTz.cct_bar.enabled && (curTz.cct_bar.zone_mask & activeZoneBit) ? `CCT: ${curTz.cct_bar.segments} Slots` : null,
        curTz.sat_bar.enabled && (curTz.sat_bar.zone_mask & activeZoneBit) ? `Sat: ${curTz.sat_bar.segments} Slots` : null,
        curTz.bri_bar.enabled && (curTz.bri_bar.zone_mask & activeZoneBit) ? `Bri: ${curTz.bri_bar.segments} Slots` : null,
      ].filter(Boolean)
    : [];

  useEffect(() => {
    if (remotes.length === 0) return;
    let alive = true;
    (async () => {
      try {
        const sRes = await fetch("/settings");
        const s = sRes.ok ? await sRes.json() : null;
        if (!alive) return;
        if (s && Array.isArray(s.zone_bridges)) setZoneBridges(s.zone_bridges);

        const aRes = await fetch("/aliases");
        const a = aRes.ok ? await aRes.json() : null;
        if (!alive) return;
        if (a && Array.isArray(a.aliases)) {
          const counts: Record<number, number> = {};
          const names: Record<number, string[]> = {};
          for (const x of a.aliases) {
            const id = Number(x.device_id);
            if (id > 0) {
              counts[id] = (counts[id] || 0) + 1;
              if (!names[id]) names[id] = [];
              if (x.alias) names[id].push(String(x.alias));
            }
          }
          setPairedAliasDevIds(Object.keys(counts).map(Number));
          setAliasCountByDev(counts);
          setAliasNamesByDev(names);
          const parsedEntries: Array<{ alias: string; device_id: number; zone: number; device_type: string }> = [];
          const seenZk = new Set<string>();
          for (const x of a.aliases) {
            const dNum = Number(x.device_id);
            const zNum = Number(x.group_id);
            if (dNum > 0 && zNum >= 1 && x.alias) {
              const zk = `${dNum}:${zNum}`;
              seenZk.add(zk);
              parsedEntries.push({
                alias: String(x.alias),
                device_id: dNum,
                zone: zNum,
                device_type: String(x.device_type || "fut089"),
              });
            }
          }
          for (const [alName, spec] of Object.entries((s?.group_id_aliases || {}) as Record<string, any>)) {
            if (Array.isArray(spec) && spec.length >= 3) {
              const rawD = spec[1];
              const dNum = typeof rawD === "number" ? rawD : parseInt(String(rawD), String(rawD).startsWith("0x") || String(rawD).startsWith("0X") ? 16 : 10);
              const zNum = Number(spec[2]);
              const zk = `${dNum}:${zNum}`;
              if (!Number.isNaN(dNum) && zNum >= 1 && !seenZk.has(zk)) {
                parsedEntries.push({ alias: alName, device_id: dNum, zone: zNum, device_type: String(spec[0] || "fut089") });
              }
            }
          }
          parsedEntries.sort((p, q) => p.device_id - q.device_id || p.zone - q.zone);
          setAllAliasEntries(parsedEntries);
        }

        const mRes = await fetch("/api/remotes/studio_meta");
        const meta = mRes.ok ? await mRes.json() : null;
        if (!alive) return;
        if (meta && typeof meta === 'object') {
          setStudioMetaMap(meta);
          if (meta._house_org?.zone_stacks && typeof meta._house_org.zone_stacks === 'object') {
            const merged = { ...meta._house_org.zone_stacks, ...readLocalZoneStacks() };
            writeLocalZoneStacks(merged);
            setSharedStacksMap(merged);
          }
        }
      } catch (_) {}
      if (alive) setDashHydrated(true);
    })();
    return () => { alive = false; };
  }, [remotes]);

  // Exclude self-bridges (source === target) so only cross-remote relays count
  const getRemoteBridges = (devId: number) =>
    zoneBridges.filter((b: any) => Number(b.source_device_id) === Number(devId) && Number(b.target_device_id) !== Number(devId));

  const getIncomingRelaySources = (devId: number): RegisteredRemote[] => {
    const srcIds = Array.from(new Set(
      zoneBridges
        .filter((b: any) => Number(b.target_device_id) === Number(devId) && Number(b.source_device_id) !== Number(devId))
        .map((b: any) => Number(b.source_device_id))
    ));
    return srcIds.map((id) => remotes.find((r) => r.device_id === id)).filter(Boolean) as RegisteredRemote[];
  };

  const hasCustomStencil = (r: RegisteredRemote | null | undefined): boolean => {
    if (!r) return false;
    const vm = String(r.visual_model || '');
    const mod = catalogModels.find((m) => m.id === vm);
    const meta = studioMetaMap[String(r.hex_id || '').toUpperCase()] || {};
    const tz = r.touch_zones || meta.touch_zones || (mod as any)?.touchZones || (mod as any)?.touch_zones;
    const hasSegs = Boolean(tz && (tz.hue_ring?.enabled || tz.cct_bar?.enabled || tz.sat_bar?.enabled || tz.bri_bar?.enabled));
    return Boolean(vm.startsWith('CUST_') || mod?.isCustom || (r as any).facia || meta.facia || hasSegs);
  };

  const isVirtualShowcaseRemote = (r: RegisteredRemote | null | undefined): boolean => {
    if (!r) return false;
    const vm = String(r.visual_model || '');
    const nm = String(r.name || '');
    const tp = String(r.topic_prefix || '');
    return /^CUST_B[048]_3D_/i.test(vm) || /\[showcase\]|\(smart\s*home\)|\[示范\]|3d\s*(suite|home|hybrid|virtual)/i.test(nm) || tp.includes('showcase');
  };

  const controlsRealHouseLights = (r: RegisteredRemote | null | undefined): boolean => {
    if (!r) return false;
    return pairedAliasDevIds.includes(Number(r.device_id));
  };

  const isNonMiLightStencilData = (facia: any, _tz?: any): boolean => {
    if (!facia || typeof facia !== "object") return false;
    if (facia.managed_by && /^(smarthome|ha|home_assistant|homebridge|hb)$/i.test(String(facia.managed_by))) return true;
    if (facia.has_non_milight || facia.has_non_milight_bindings) return true;
    if (Array.isArray(facia.suggested_bindings) && facia.suggested_bindings.length > 0) {
      const hasExt = facia.suggested_bindings.some((b: any) => b && (b.entity_id || b.hb_aid || (b.twin_domain && b.twin_domain !== "milight")));
      if (hasExt) return true;
    }
    const NON_LIGHT_ICONS = new Set([
      "fan", "blinds", "curtains", "shade", "roller", "ac", "snowflake", "climate", "thermometer",
      "heater", "radiator", "speaker", "sonos", "music", "tv", "garage", "garage_door", "gate",
      "lock", "shield", "shield_home", "sprinkler", "water", "lawn", "pool", "kettle", "coffee", "vacuum"
    ]);
    const NON_LIGHT_WORDS = /\b(fan|blind|curtain|shutter|sheer|blockout|ac|aircon|climate|temp|heater|radiator|sonos|speaker|vol|tv|garage|gate|lock|lockdown|sprinkler|lawn|pool|kettle)\b/i;
    const pads = facia.pads && typeof facia.pads === "object" ? Object.values(facia.pads) : [];
    for (const rawPad of pads) {
      const p: any = rawPad;
      if (!p || p.style === "blank") continue;
      if (p.hubPlumb && Array.isArray(p.hubPlumb.targets) && p.hubPlumb.targets.length > 0) continue;
      if (p.entity_id || p.ha_entity || p.hb_accessory || (p.domain && p.domain !== "milight")) return true;
      if (p.multifunc && p.multifunc.enabled) return true;
      if (p.sliderGraphic && p.sliderGraphic !== "brightness" && p.sliderGraphic !== "cct") return true;
      if (p.icon && NON_LIGHT_ICONS.has(String(p.icon).toLowerCase())) return true;
      if (p.iconEnd && NON_LIGHT_ICONS.has(String(p.iconEnd).toLowerCase())) return true;
      if (NON_LIGHT_WORDS.test(`${p.label || ""} ${p.sublabel || ""}`)) return true;
    }
    return false;
  };

  const lookupRemoteFacia = (r: RegisteredRemote | null | undefined): any => {
    if (!r) return undefined;
    return (
      (r as any).facia ||
      (studioMetaMap as any)?.[r.hex_id]?.facia ||
      (studioMetaMap as any)?.[String(r.device_id)]?.facia
    );
  };

  const getUnifiedLifecycleMap = (): Record<string, "wip" | "active" | "promoted_sh"> => ({
    ...((studioMetaMap as any)?._stencil_lifecycle || {}),
    ...((studioMetaMap as any)?._house_org?._stencil_lifecycle || {}),
  });

  const getValidatedRemotesMap = (): Record<string, number> => ({
    ...((studioMetaMap as any)?._house_org?._validated_remotes || {}),
  });

  const evaluateRemoteReadiness = (r: RegisteredRemote | null | undefined) => {
    if (!r) return { done: 0, total: 3, pct: 0, hwOk: false, surfOk: false, valOk: false, nextTodo: "" };
    const isPairedMaster = controlsRealHouseLights(r);
    const outLinks = zoneBridges.filter(
      (b: any) => Number(b.source_device_id) === r.device_id && Number(b.target_device_id) !== r.device_id && Number(b.source_group) > 0
    );
    const rfFacia = lookupRemoteFacia(r);
    const pads = rfFacia?.pads && typeof rfFacia.pads === "object" ? Object.values(rfFacia.pads) : [];
    const activePads = pads.filter((p: any) => p && p.style !== "blank");
    const plumbPads = activePads.filter((p: any) => (p?.hubPlumb?.targets?.length > 0) || p?.zone !== undefined || p?.action);
    const hwOk = Boolean(r.device_id > 0 && (isPairedMaster || outLinks.length > 0 || plumbPads.length > 0));
    const surfOk = activePads.length > 0 ? plumbPads.length >= Math.min(1, activePads.length) : true;
    const explicitLife = getUnifiedLifecycleMap()[String(r.device_id)];
    const valStamp = getValidatedRemotesMap()[String(r.device_id)];
    const valOk = Boolean(valStamp || (explicitLife === "active") || (!explicitLife && isDeployedRemote(r) && !isVirtualShowcaseRemote(r)));
    const done = (hwOk ? 1 : 0) + (surfOk ? 1 : 0) + (valOk ? 1 : 0);
    const nextTodo = !hwOk
      ? (isZh ? "待映射灯光分区" : "Map light zones")
      : !surfOk
      ? (isZh ? "待配置贴膜按键" : "Assign stencil pads")
      : !valOk
      ? (isZh ? "待运行上线核验" : "Run Pre-Flight Check")
      : (isZh ? "已就绪" : "Validated & Ready");
    return { done, total: 3, pct: Math.round((done / 3) * 100), hwOk, surfOk, valOk, nextTodo };
  };

  const openPreFlightValidator = (rem: RegisteredRemote) => {
    setValidatorTargetId(rem.device_id);
    setValidatorLiveRf(false);
    setValidatorChecks({});
  };

  const markValidatedAndActivate = async (rem: RegisteredRemote) => {
    const curLife = Object.assign({}, getUnifiedLifecycleMap(), { [String(rem.device_id)]: "active" as const });
    const prevOrg = (studioMetaMap as any)?._house_org || {};
    const curVal = Object.assign({}, prevOrg._validated_remotes || {}, { [String(rem.device_id)]: Date.now() });
    const nextOrg = { ...prevOrg, _stencil_lifecycle: curLife, _validated_remotes: curVal };
    setStudioMetaMap((prev: any) => Object.assign({}, prev || {}, { _stencil_lifecycle: curLife, _house_org: nextOrg }));
    setStudioReadOnlyUnlock(false);
    setValidatorTargetId(null);
    await fetch("/api/remotes/studio_meta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _house_org: nextOrg }),
    }).catch(() => {});
    toast({
      title: isZh ? `✅ 「${rem.name}」已通过核验并正式启用` : `✅ "${rem.name}" Validated & Activated for Live Use`,
      description: isZh ? "已开启在用只读保护，防止误改配置。" : "Locked in Read-Only Production mode.",
    });
  };

  const getPromotedPlatformFor = (r: RegisteredRemote | null | undefined): "hb" | "ha" | "sh" | null => {
    if (!r) return null;
    const life = getUnifiedLifecycleMap()[String(r.device_id)];
    const tgtMap = ((studioMetaMap as any)?._house_org?._promoted_sh_target || {}) as Record<string, "hb" | "ha" | "sh">;
    const rFacia = lookupRemoteFacia(r);
    if (life === "promoted_sh") return tgtMap[String(r.device_id)] || (activeHbStudioUrl && !activeHaStudioUrl ? "hb" : activeHaStudioUrl && !activeHbStudioUrl ? "ha" : "sh");
    if (rFacia?.managed_platform === "homebridge") return "hb";
    if (rFacia?.managed_platform === "home_assistant" || rFacia?.managed_platform === "ha") return "ha";
    return null;
  };

  const isSmartHomeManagedRemote = (r: RegisteredRemote | null | undefined): boolean => {
    if (!r) return false;
    if (getUnifiedLifecycleMap()[String(r.device_id)] === "promoted_sh") return true;
    if (isVirtualShowcaseRemote(r)) return true;
    const rFacia = lookupRemoteFacia(r);
    if (isNonMiLightStencilData(rFacia, r.touch_zones)) return true;
    const NON_LIGHT_SLICE = /\b(fan|blind|curtain|shutter|ac|aircon|climate|heater|radiator|sonos|speaker|tv|garage|gate|lock|sprinkler|lawn)\b/i;
    const tz: any = r.touch_zones || {};
    for (const surfKey of ["hue_ring", "cct_bar", "sat_bar", "bri_bar"]) {
      const s = tz[surfKey];
      if (s?.enabled && Array.isArray(s.labels) && s.labels.some((lbl: any) => NON_LIGHT_SLICE.test(String(lbl || "")))) {
        return true;
      }
    }
    return false;
  };

  const getResolvedSmartHomeStudioUrl = (rem?: RegisteredRemote | null, parentShell?: string, preferredPlatform?: "hb" | "ha"): string => {
    const savedManual =
      externalShStudioUrl.trim() ||
      String((studioMetaMap as any)?._house_org?._external_sh_studio_url || (studioMetaMap as any)?._external_sh_studio_url || "").trim();
    let base = "";
    if (preferredPlatform === "hb" && activeHbStudioUrl) base = activeHbStudioUrl;
    else if (preferredPlatform === "ha" && activeHaStudioUrl) base = activeHaStudioUrl;
    else base = activeHbStudioUrl || activeHaStudioUrl || savedManual;
    if (!base) return "";
    try {
      const u = new URL(base);
      if (rem?.hex_id) u.searchParams.set("remote", rem.hex_id);
      if (parentShell || rem?.visual_model) u.searchParams.set("model", String(parentShell || rem?.visual_model));
      u.searchParams.set("hub", window.location.origin);
      return u.toString();
    } catch {
      return base;
    }
  };

  const openExternalSmartHomeStudio = (rem?: RegisteredRemote | null, parentShell?: string, preferredPlatform?: "hb" | "ha") => {
    const targetUrl = getResolvedSmartHomeStudioUrl(rem, parentShell, preferredPlatform);
    if (!targetUrl) {
      setHbHaGuideOpen(true);
      toast({
        title: isZh ? "未检测到已激活的 HA / Homebridge 智能家居插件" : "No Active HA / Homebridge SH Studio Detected",
        description: isZh
          ? "启动 homebridge-milight-studio 或 ha-milight-remote-studio 后将自动注册跳转地址。"
          : "Once homebridge-milight-studio or ha-milight-remote-studio connects to this Hub, its Studio URL registers automatically.",
      });
      return;
    }
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  const setRemoteLifecycleStage = async (devId: number, stage: "wip" | "active" | "promoted_sh", shTarget?: "hb" | "ha" | "sh") => {
    const curLife = Object.assign({}, getUnifiedLifecycleMap(), { [String(devId)]: stage });
    const prevOrg = (studioMetaMap as any)?._house_org || {};
    const curTargets = Object.assign({}, prevOrg._promoted_sh_target || {});
    if (stage === "promoted_sh") {
      curTargets[String(devId)] = shTarget || (activeHbStudioUrl && !activeHaStudioUrl ? "hb" : activeHaStudioUrl && !activeHbStudioUrl ? "ha" : "sh");
    } else {
      delete curTargets[String(devId)];
    }
    const nextOrg = { ...prevOrg, _stencil_lifecycle: curLife, _promoted_sh_target: curTargets };
    setStudioMetaMap((prev: any) => Object.assign({}, prev || {}, { _stencil_lifecycle: curLife, _house_org: nextOrg }));
    setStudioReadOnlyUnlock(stage === "wip");
    await fetch("/api/remotes/studio_meta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _house_org: nextOrg }),
    }).catch(() => {});
  };

  const promoteRemoteToSmartHome = async (rem: RegisteredRemote, targetPlatform?: "hb" | "ha") => {
    const effPlat: "hb" | "ha" | "sh" =
      targetPlatform || (activeHbStudioUrl && !activeHaStudioUrl ? "hb" : activeHaStudioUrl && !activeHbStudioUrl ? "ha" : "sh");
    const rFacia = lookupRemoteFacia(rem);
    if (rFacia && typeof rFacia === "object") {
      const stampedFacia = {
        ...rFacia,
        managed_by: "smarthome",
        managed_platform: effPlat === "hb" ? "homebridge" : effPlat === "ha" ? "home_assistant" : "smarthome",
      };
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: rem.device_id, hex_id: rem.hex_id, facia: stampedFacia }),
      }).catch(() => {});
      setStudioMetaMap((prev: any) => ({
        ...(prev || {}),
        [rem.hex_id]: { ...((prev || {})[rem.hex_id] || {}), facia: stampedFacia },
      }));
    }
    await setRemoteLifecycleStage(rem.device_id, "promoted_sh", effPlat);
    toast({
      title: isZh ? `已将「${rem.name}」移交至智能家居工坊` : `Promoted "${rem.name}" to Smart Home Studio`,
      description: isZh
        ? "此遥控器在纯灯光工坊中已置灰锁定；点击卡片按钮即可打开对应智能家居工坊。"
        : "Greyed out in Lighting Studio. Click the card link to open it in Smart Home Studio.",
    });
  };

  const reclaimRemoteToLighting = async (rem: RegisteredRemote) => {
    const rFacia = lookupRemoteFacia(rem);
    if (rFacia && typeof rFacia === "object") {
      const unstamped = { ...rFacia, managed_by: "milight_only", managed_platform: "milight_hub", has_non_milight: false, has_non_milight_bindings: false };
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: rem.device_id, hex_id: rem.hex_id, facia: unstamped }),
      }).catch(() => {});
      setStudioMetaMap((prev: any) => ({
        ...(prev || {}),
        [rem.hex_id]: { ...((prev || {})[rem.hex_id] || {}), facia: unstamped },
      }));
    }
    await setRemoteLifecycleStage(rem.device_id, "wip");
    toast({
      title: isZh ? `已将「${rem.name}」收回至纯灯光工坊 (WIP)` : `Reclaimed "${rem.name}" to Lighting Studio (WIP)`,
    });
  };

  const isDeployedRemote = (r: RegisteredRemote): boolean => {
    const explicitStage = getUnifiedLifecycleMap()[String(r.device_id)];
    if (explicitStage === "wip") return false;
    if (explicitStage === "active") return true;
    if (controlsRealHouseLights(r)) return true;
    if (getRemoteBridges(r.device_id).length > 0) return true;
    if (getIncomingRelaySources(r.device_id).length > 0) return true;
    if (r.linked_device_id && r.linked_device_id > 0) return true;
    if (remotes.some((c) => c.linked_device_id === r.device_id)) return true;
    if (isVirtualShowcaseRemote(r)) {
      return Boolean(r.linked_device_id && r.linked_device_id > 0);
    }
    if (hasCustomStencil(r)) return true;
    if (r.gestures?.double || r.gestures?.triple || r.child_lock?.enabled) return true;
    const tp = String(r.topic_prefix || '').trim();
    const nm = String(r.name || '').trim();
    const isRawAutoTopic = /^milight\/actions\/rem_[0-9a-f]+$/i.test(tp);
    const isRawModelHexName = /^[A-Z0-9_-]+\s*\(0x[0-9A-F]{4}\)$/i.test(nm) || /^Remote\s*0x/i.test(nm);
    if (isRawAutoTopic || isRawModelHexName) return false;
    return true;
  };

  const isRfRelayCompatible = (srcRem: RegisteredRemote, cand: RegisteredRemote): boolean => {
    if (srcRem.device_id === cand.device_id) return false;
    const candRelaysIntoSrc = getRemoteBridges(cand.device_id).some((b: any) => Number(b.target_device_id) === srcRem.device_id);
    if (candRelaysIntoSrc) return false;
    const existingTgt = getRemoteBridges(srcRem.device_id)[0]?.target_device_id;
    if (isVirtualShowcaseRemote(cand) && Number(existingTgt) !== cand.device_id) return false;
    if (!controlsRealHouseLights(cand) && Number(existingTgt) !== cand.device_id) return false;
    const sType = String(srcRem.remote_type || '').toLowerCase();
    const tType = String(cand.remote_type || '').toLowerCase();
    const rgbCctFamily = ['fut089', 'rgb_cct', 'fut092', 'b8', 'b4', 'b0'];
    const cctFamily    = ['cct', 'fut091', 'fut007'];
    const rgbwFamily   = ['rgbw', 'fut096', 'fut095'];
    const rgbFamily    = ['rgb', 'fut098'];
    const dimFamily    = ['fut020', 'dimmer'];
    let protoOk = sType === tType;
    if (rgbCctFamily.includes(sType) && rgbCctFamily.includes(tType)) protoOk = true;
    if (cctFamily.includes(sType) && (cctFamily.includes(tType) || rgbCctFamily.includes(tType))) protoOk = true;
    if (rgbwFamily.includes(sType) && (rgbwFamily.includes(tType) || rgbCctFamily.includes(tType))) protoOk = true;
    if (rgbFamily.includes(sType) && (rgbFamily.includes(tType) || rgbwFamily.includes(tType) || rgbCctFamily.includes(tType))) protoOk = true;
    if (dimFamily.includes(sType) && dimFamily.includes(tType)) protoOk = true;
    if (!protoOk) return false;
    const sZones = Number(srcRem.num_zones) || 8;
    const tZones = Number(cand.num_zones) || 8;
    if (sZones > 4 && tZones < 4 && Number(existingTgt) !== cand.device_id) return false;
    return true;
  };

  const getCompatibleRelayTargets = (srcRem: RegisteredRemote | null | undefined): RegisteredRemote[] => {
    if (!srcRem) return [];
    if (controlsRealHouseLights(srcRem) && getRemoteBridges(srcRem.device_id).length === 0) return [];
    return remotes
      .filter((cand) => isRfRelayCompatible(srcRem, cand) && (isDeployedRemote(cand) || Number(getRemoteBridges(srcRem.device_id)[0]?.target_device_id) === cand.device_id))
      .sort((a, b) => {
        const aReal = controlsRealHouseLights(a) ? 1 : 0;
        const bReal = controlsRealHouseLights(b) ? 1 : 0;
        if (aReal !== bReal) return bReal - aReal;
        const aSame = a.remote_type === srcRem.remote_type ? 1 : 0;
        const bSame = b.remote_type === srcRem.remote_type ? 1 : 0;
        return bSame - aSame;
      });
  };

  const getDefaultRelayTarget = (srcRem: RegisteredRemote | null | undefined): RegisteredRemote | undefined => {
    if (!srcRem) return undefined;
    const compat = getCompatibleRelayTargets(srcRem);
    const existing = getRemoteBridges(srcRem.device_id)[0];
    if (existing) {
      const found = remotes.find((r) => r.device_id === Number(existing.target_device_id));
      if (found) return found;
    }
    const mappedId = relayTargetMap[srcRem.device_id];
    if (mappedId) {
      const found = compat.find((r) => r.device_id === mappedId);
      if (found) return found;
    }
    return compat[0];
  };

  // Diagonal top-right peel polygon for Whole-Tile Stencil Peel-Back (0..100%)
  const computeTilePeelClip = (pct: number): string => {
    const p = Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
    if (p <= 0.01) return 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
    if (p >= 0.99) return 'polygon(0% 100%, 0% 100%, 0% 100%)';
    const d = p * 200;
    if (d <= 100) {
      return `polygon(0% 0%, ${(100 - d).toFixed(1)}% 0%, 100% ${d.toFixed(1)}%, 100% 100%, 0% 100%)`;
    }
    return `polygon(0% ${(d - 100).toFixed(1)}%, ${(200 - d).toFixed(1)}% 100%, 0% 100%)`;
  };

  type RemoteVisualRole = {
    key: 'zone_master' | 'phys_relay' | 'stencil_phys' | 'phys_mqtt' | 'hybrid' | 'stencil_virt' | 'virt_pure';
    sortRank: number;
    shortLabel: string;
    detailLabel: string;
    relationNote: string;
    cardBg: string;
    cardSolidBg: string;
    cardSelBg: string;
    pillCls: string;
    dotCls: string;
    headerBannerCls: string;
    titleCls: string;
  };

  const classifyRemoteRole = (r: RegisteredRemote): RemoteVisualRole => {
    const rb = getRemoteBridges(r.device_id);
    const hasRelay = rb.length > 0;
    const tgtRem = hasRelay ? remotes.find((x) => x.device_id === Number(rb[0].target_device_id)) : undefined;
    const tgtHex = hasRelay ? ('0x' + Number(rb[0].target_device_id).toString(16).toUpperCase().padStart(4, '0')) : '';
    const incoming = getIncomingRelaySources(r.device_id);
    const linkedPhys = r.linked_device_id ? remotes.find((x) => x.device_id === r.linked_device_id) : undefined;
    const childStencil = remotes.find((c) => c.linked_device_id === r.device_id && areRemotesCompat(c, r));
    const mqttOn = r.active !== false;
    const isShowcase = isVirtualShowcaseRemote(r);
    const isStencil = hasCustomStencil(r);
    const hasRealZones = controlsRealHouseLights(r);
    const zCount = aliasCountByDev[r.device_id] || 0;
    const baseShell = (() => {
      const mod = catalogModels.find((m) => m.id === r.visual_model);
      return String((mod as any)?.baseModel || (mod as any)?.base || r.visual_model || '').replace(/^CUST_/, '').split('_')[0] || 'B8';
    })();

    if (hasRealZones) {
      const inList = incoming.map((s) => `${s.name} (${s.hex_id})`).join(', ');
      return {
        key: 'zone_master',
        sortRank: 1,
        shortLabel: dtx('roleZoneMaster', { n: zCount }),
        detailLabel: dtx('roleZoneMasterDetail', { n: zCount }),
        relationNote: inList ? dtx('relMasterRelayed', { list: inList }) : dtx('relMasterDirect', { n: zCount }),
        cardBg: 'bg-cyan-500/12 border-cyan-500/50 hover:bg-cyan-500/16',
        cardSolidBg: 'bg-cyan-50 dark:bg-cyan-950 border-cyan-500/55',
        cardSelBg: 'bg-cyan-500/22 border-cyan-600 ring-1 ring-cyan-500/40',
        pillCls: 'bg-cyan-500/20 text-cyan-950 dark:text-cyan-100 border border-cyan-500/45',
        dotCls: 'bg-cyan-500',
        headerBannerCls: 'bg-cyan-500/12 border-cyan-500/45 text-cyan-950 dark:text-cyan-100',
        titleCls: 'text-cyan-950 dark:text-cyan-100',
      };
    }

    if ((isStencil && linkedPhys && !isVirtualShowcaseRemote(linkedPhys)) || (!isShowcase && childStencil)) {
      const partner = linkedPhys || childStencil;
      return {
        key: 'stencil_phys',
        sortRank: 3,
        shortLabel: dtx('roleStencilPhys', { shell: partner?.visual_model || baseShell, hex: partner?.hex_id || r.hex_id }),
        detailLabel: dtx('roleStencilPhysDetail', { name: partner?.name || r.name }),
        relationNote: dtx('relStencilPhys', { name: partner?.name || '', hex: partner?.hex_id || '' }),
        cardBg: 'bg-indigo-500/12 border-indigo-500/45 hover:bg-indigo-500/16',
        cardSolidBg: 'bg-indigo-50 dark:bg-indigo-950 border-indigo-500/55',
        cardSelBg: 'bg-indigo-500/22 border-indigo-600 ring-1 ring-indigo-500/40',
        pillCls: 'bg-indigo-500/20 text-indigo-950 dark:text-indigo-100 border border-indigo-500/45',
        dotCls: 'bg-indigo-500',
        headerBannerCls: 'bg-indigo-500/12 border-indigo-500/45 text-indigo-950 dark:text-indigo-100',
        titleCls: 'text-indigo-950 dark:text-indigo-100',
      };
    }

    if (!isShowcase && hasRelay && !mqttOn) {
      return {
        key: 'phys_relay',
        sortRank: 2,
        shortLabel: dtx('rolePhysRelay', { target: tgtRem?.name || tgtHex, hex: tgtHex }),
        detailLabel: dtx('rolePhysRelayDetail', { target: tgtRem?.name || tgtHex, hex: tgtHex }),
        relationNote: dtx('relRelayMuted', { target: tgtRem?.name || tgtHex, hex: tgtHex }),
        cardBg: 'bg-emerald-500/12 border-emerald-500/50 hover:bg-emerald-500/16',
        cardSolidBg: 'bg-emerald-50 dark:bg-emerald-950 border-emerald-500/55',
        cardSelBg: 'bg-emerald-500/22 border-emerald-600 ring-1 ring-emerald-500/40',
        pillCls: 'bg-emerald-500/20 text-emerald-950 dark:text-emerald-100 border border-emerald-500/45',
        dotCls: 'bg-emerald-500',
        headerBannerCls: 'bg-emerald-500/12 border-emerald-500/45 text-emerald-950 dark:text-emerald-100',
        titleCls: 'text-emerald-950 dark:text-emerald-100',
      };
    }

    if (hasRelay && mqttOn) {
      return {
        key: 'hybrid',
        sortRank: 5,
        shortLabel: dtx('roleHybrid', { hex: tgtHex }),
        detailLabel: dtx('roleHybridDetail', { target: tgtRem?.name || tgtHex }),
        relationNote: `RF \u2192 ${tgtHex} + Smart Home`,
        cardBg: 'bg-amber-500/12 border-amber-500/45 hover:bg-amber-500/16',
        cardSolidBg: 'bg-amber-50 dark:bg-amber-950 border-amber-500/55',
        cardSelBg: 'bg-amber-500/22 border-amber-500 ring-1 ring-amber-500/40',
        pillCls: 'bg-amber-500/20 text-teal-950 dark:text-teal-100 border border-amber-500/45',
        dotCls: 'bg-amber-500',
        headerBannerCls: 'bg-amber-500/12 border-amber-500/45 text-teal-950 dark:text-teal-100',
        titleCls: 'text-teal-950 dark:text-teal-100',
      };
    }

    if (isStencil || String(r.visual_model || '').startsWith('CUST_')) {
      return {
        key: 'stencil_virt',
        sortRank: 6,
        shortLabel: isZh ? "定制贴膜" : "Stencil",
        detailLabel: dtx('roleStencilVirtDetail', { shell: baseShell }),
        relationNote: dtx('relStencilVirt', { shell: baseShell, topic: r.topic_prefix }),
        cardBg: 'bg-cyan-500/10 border-cyan-500/45 hover:bg-cyan-500/15',
        cardSolidBg: 'bg-white dark:bg-slate-900 border-cyan-500/55',
        cardSelBg: 'bg-cyan-500/20 border-cyan-500 ring-1 ring-cyan-500/40',
        pillCls: 'bg-cyan-500/18 text-cyan-950 dark:text-cyan-100 border border-cyan-500/45',
        dotCls: 'bg-cyan-500',
        headerBannerCls: 'bg-cyan-500/10 border-cyan-500/40 text-cyan-950 dark:text-cyan-100',
        titleCls: 'text-cyan-950 dark:text-cyan-100',
      };
    }

    if (isShowcase) {
      return {
        key: 'virt_pure',
        sortRank: 7,
        shortLabel: dtx('rolePureVirt'),
        detailLabel: dtx('rolePureVirtDetail'),
        relationNote: dtx('relSmartHomeReady'),
        cardBg: 'bg-sky-500/10 border-sky-500/45 hover:bg-sky-500/15',
        cardSolidBg: 'bg-white dark:bg-slate-900 border-sky-500/55',
        cardSelBg: 'bg-sky-500/20 border-sky-500 ring-1 ring-sky-500/40',
        pillCls: 'bg-sky-500/18 text-sky-950 dark:text-sky-100 border border-sky-500/45',
        dotCls: 'bg-sky-500',
        headerBannerCls: 'bg-sky-500/10 border-sky-500/40 text-sky-950 dark:text-sky-100',
        titleCls: 'text-sky-950 dark:text-sky-100',
      };
    }

    return {
      key: 'phys_mqtt',
      sortRank: 4,
      shortLabel: mqttOn ? dtx('rolePhysMqtt') : dtx('rolePhysMuted'),
      detailLabel: dtx('rolePhysMqttDetail'),
      relationNote: mqttOn ? dtx('relSmartHomeReady') : dtx('rolePhysMuted'),
      cardBg: 'bg-sky-500/10 border-sky-500/45 hover:bg-sky-500/15',
      cardSolidBg: 'bg-sky-50 dark:bg-sky-950 border-sky-500/55',
      cardSelBg: 'bg-sky-500/22 border-sky-500 ring-1 ring-sky-500/40',
      pillCls: 'bg-sky-500/20 text-sky-950 dark:text-sky-100 border border-sky-500/45',
      dotCls: 'bg-sky-500',
      headerBannerCls: 'bg-sky-500/10 border-sky-500/40 text-sky-950 dark:text-sky-100',
      titleCls: 'text-sky-950 dark:text-sky-100',
    };
  };

  const [vzgEditZone, setVzgEditZone] = useState<number>(1);
  const [atomicNewName, setAtomicNewName] = useState<string>("");
  const [atomicNewProto, setAtomicNewProto] = useState<"fut100" | "fut089" | "rgb_cct">("fut089");
  const [vzgSaving, setVzgSaving] = useState<boolean>(false);

  const toggleVirtualZoneTarget = async (
    srcRemote: RegisteredRemote,
    srcZone: number,
    targetDevId: number,
    targetType: string,
    targetZone: number
  ) => {
    if (vzgSaving) return;
    setVzgSaving(true);
    try {
      const setRes = await fetch("/settings", { cache: "no-store" });
      const settingsObj = await setRes.json();
      const curList: any[] = Array.isArray(settingsObj.zone_bridges) ? settingsObj.zone_bridges : [];

      const matchPred = (b: any) =>
        Number(b.source_device_id) === srcRemote.device_id &&
        Number(b.source_group) === srcZone &&
        Number(b.target_device_id) === targetDevId &&
        String(b.target_type) === targetType &&
        Number(b.target_group) === targetZone;

      const exists = curList.some(matchPred);
      const nextBridges = exists
        ? curList.filter((b) => !matchPred(b))
        : [
            ...curList,
            {
              source_device_id: srcRemote.device_id,
              source_type: srcRemote.remote_type,
              source_group: srcZone,
              target_device_id: targetDevId,
              target_type: targetType,
              target_group: targetZone,
              white_mode: "pure_white_v2",
            },
          ];

      settingsObj.zone_bridges = nextBridges;
      await fetch("/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsObj),
      });
      setZoneBridges(nextBridges);
    } catch (err) {
      console.error("Failed updating virtual zone group target", err);
    } finally {
      setVzgSaving(false);
    }
  };

  const allocateAtomicFixture = async (
    labelRaw: string,
    proto: "fut100" | "fut089" | "rgb_cct",
    autoBindRemote?: RegisteredRemote | null,
    autoBindZone?: number
  ) => {
    const cleanLabel = labelRaw.trim();
    if (!cleanLabel || vzgSaving) return;
    setVzgSaving(true);
    try {
      const setRes = await fetch("/settings", { cache: "no-store" });
      const settingsObj = await setRes.json();
      const aliasesObj: Record<string, any> =
        settingsObj.group_id_aliases && typeof settingsObj.group_id_aliases === "object"
          ? { ...settingsObj.group_id_aliases }
          : {};

      const maxPerBank = proto === "fut100" ? 99 : proto === "fut089" ? 8 : 4;
      const baseBankId = proto === "fut100" ? 0x9101 : proto === "fut089" ? 0x9201 : 0x9301;

      const usedKeys = new Set<string>();
      for (const [, spec] of Object.entries(aliasesObj)) {
        if (Array.isArray(spec) && spec.length >= 3) {
          usedKeys.add(`${String(spec[0])}:${Number(spec[1])}:${Number(spec[2])}`);
        }
      }
      allAliasEntries.forEach((a) => usedKeys.add(`${a.device_type}:${a.device_id}:${a.zone}`));

      let allocDevId = baseBankId;
      let allocZone = 1;
      let found = false;
      for (let bankOffset = 0; bankOffset < 32 && !found; bankOffset++) {
        const candidateDev = baseBankId + bankOffset;
        for (let z = 1; z <= maxPerBank; z++) {
          if (!usedKeys.has(`${proto}:${candidateDev}:${z}`)) {
            allocDevId = candidateDev;
            allocZone = z;
            found = true;
            break;
          }
        }
      }

      aliasesObj[cleanLabel] = [proto, allocDevId, allocZone];
      settingsObj.group_id_aliases = aliasesObj;

      const devIds: number[] = Array.isArray(settingsObj.device_ids) ? [...settingsObj.device_ids.map(Number)] : [];
      if (!devIds.includes(allocDevId)) devIds.push(allocDevId);
      settingsObj.device_ids = devIds;

      let nextBridges: any[] = Array.isArray(settingsObj.zone_bridges) ? [...settingsObj.zone_bridges] : [];
      if (autoBindRemote && autoBindZone && autoBindZone >= 1) {
        nextBridges.push({
          source_device_id: autoBindRemote.device_id,
          source_type: autoBindRemote.remote_type,
          source_group: autoBindZone,
          target_device_id: allocDevId,
          target_type: proto,
          target_group: allocZone,
          white_mode: "pure_white_v2",
        });
        settingsObj.zone_bridges = nextBridges;
      }

      await fetch("/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsObj),
      });

      setZoneBridges(nextBridges);
      setAllAliasEntries((prev) => [
        ...prev.filter((x) => !(x.device_id === allocDevId && x.zone === allocZone && x.device_type === proto)),
        { alias: cleanLabel, device_id: allocDevId, zone: allocZone, device_type: proto },
      ]);
      setAtomicNewName("");
      toast({
        title: isZh ? `已分配独立灯具槽位「${cleanLabel}」` : `Allocated Atomic Light "${cleanLabel}"`,
        description: `0x${allocDevId.toString(16).toUpperCase().padStart(4, "0")} · ${proto.toUpperCase()} Slot ${allocZone} — Power-cycle bulb & click Pair once!`,
      });
    } catch (err) {
      console.error("Failed allocating atomic fixture", err);
    } finally {
      setVzgSaving(false);
    }
  };

  const sendDirectFixtureCmd = async (devId: number, proto: string, zone: number, body: Record<string, any>) => {
    try {
      await fetch(`/gateways/${devId}/${proto}/${zone}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, bypass_bridge: true }),
      });
    } catch (e) {
      console.error("Direct fixture command failed", e);
    }
  };

  const applyRoutingModeFor = async (
    srcRemote: RegisteredRemote | null | undefined,
    mode: 'rf_relay' | 'virtual_only' | 'both',
    targetIdOverride?: number
  ) => {
    if (!srcRemote || routingBusy) return;
    setRoutingBusy(true);
    try {
      const setRes = await fetch('/settings', { cache: 'no-store' });
      const settingsObj = await setRes.json();
      const existingCustomForSrc = (Array.isArray(settingsObj.zone_bridges) ? settingsObj.zone_bridges : []).filter(
        (b: any) => Number(b.source_device_id) === srcRemote.device_id && Number(b.target_device_id) !== srcRemote.device_id
      );

      const targetRem = targetIdOverride !== undefined
        ? remotes.find((r) => r.device_id === Number(targetIdOverride))
        : getDefaultRelayTarget(srcRemote);

      if ((mode === 'rf_relay' || mode === 'both') && existingCustomForSrc.length === 0 && (!targetRem || targetRem.device_id === srcRemote.device_id)) {
        setRoutingBusy(false);
        return;
      }
      if (targetRem) setRelayTargetMap((prev) => ({ ...prev, [srcRemote.device_id]: targetRem.device_id }));

      let nextBridges = (Array.isArray(settingsObj.zone_bridges) ? settingsObj.zone_bridges : []).filter(
        (b: any) => !(Number(b.source_device_id) === srcRemote.device_id && Number(b.target_device_id) !== srcRemote.device_id)
      );

      if (mode === 'rf_relay' || mode === 'both') {
        if (targetIdOverride === undefined && existingCustomForSrc.length > 0) {
          nextBridges = [...nextBridges, ...existingCustomForSrc];
        } else if (targetRem) {
          const maxZ = Number(srcRemote.num_zones) || 8;
          const tgtMaxZ = Number(targetRem.num_zones) || 8;
          for (let z = 0; z <= maxZ; z++) {
            nextBridges.push({
              source_device_id: srcRemote.device_id,
              source_type: srcRemote.remote_type,
              source_group: z,
              target_device_id: targetRem.device_id,
              target_type: targetRem.remote_type,
              target_group: z === 0 ? 0 : Math.min(z, tgtMaxZ),
              white_mode: 'pure_white_v2',
            });
          }
        }
      }
      settingsObj.zone_bridges = nextBridges;
      if (mode === 'rf_relay' && Array.isArray(settingsObj.device_ids)) {
        settingsObj.device_ids = settingsObj.device_ids.filter((id: any) => Number(id) !== srcRemote.device_id);
      }
      await fetch('/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settingsObj) });
      const nextActive = mode !== 'rf_relay';
      const nextRemotes = remotes.map((r) => (r.device_id === srcRemote.device_id ? { ...r, active: nextActive } : r));
      await fetch('/api/remotes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...srcRemote, active: nextActive }) });
      setZoneBridges(nextBridges);
      setRemotes(nextRemotes);
    } catch (err) {
      console.error('Failed to switch output mode', err);
    } finally {
      setRoutingBusy(false);
    }
  };

  const applyRoutingMode = (mode: 'rf_relay' | 'virtual_only' | 'both', targetIdOverride?: number) =>
    applyRoutingModeFor(currentRemote, mode, targetIdOverride);

  const sortRemotesByRole = (arr: RegisteredRemote[]) => [...arr].sort((a, b) => {
    const ra = classifyRemoteRole(a).sortRank;
    const rb = classifyRemoteRole(b).sortRank;
    if (ra !== rb) return ra - rb;
    return a.device_id - b.device_id;
  });
  const sampleDashboardRemotes = sortRemotesByRole(remotes.filter((r) => isVirtualShowcaseRemote(r)));
  const wipDashboardRemotes = sortRemotesByRole(remotes.filter((r) => !isVirtualShowcaseRemote(r) && !isDeployedRemote(r)));
  const lightingDashboardRemotes = sortRemotesByRole(remotes.filter((r) => !isVirtualShowcaseRemote(r) && isDeployedRemote(r)));
  const sortedDashboardRemotes =
    remoteLifecycleTab === 'samples'
      ? sampleDashboardRemotes
      : remoteLifecycleTab === 'wip'
      ? wipDashboardRemotes
      : lightingDashboardRemotes;

  const houseOrg: HouseOrgConfig = (() => {
    const raw = (studioMetaMap as any)?._house_org;
    const defaultAreas: HouseAreaDef[] = [
      { id: "indoor", name: isZh ? "\u5ba4\u5185\u7a7a\u95f4" : "Indoor", icon: "home", accent: "sky" },
      { id: "outdoor", name: isZh ? "\u6237\u5916\u4e0e\u56f4\u680f" : "Outdoor & Fence", icon: "fence", accent: "emerald" },
    ];
    const rawAreas: HouseAreaDef[] = Array.isArray(raw?.areas) && raw.areas.length > 0 ? raw.areas : defaultAreas;
    const areas: HouseAreaDef[] = rawAreas.map((ar) => {
      const inferred = inferAreaStyleFromName(ar.name, ar.id);
      const validIcon = ar.icon && AREA_ICON_CATALOG[ar.icon] ? ar.icon : inferred.icon;
      const validAccent: AreaAccentKey = (ar.accent && AREA_ACCENT_THEMES[ar.accent as AreaAccentKey]) ? (ar.accent as AreaAccentKey) : inferred.accent;
      return { ...ar, icon: validIcon, accent: validAccent };
    });
    const remote_areas: Record<string, string> = (raw?.remote_areas && typeof raw.remote_areas === "object") ? { ...raw.remote_areas } : {};
    const zone_profiles: Record<string, ZoneReceiverProfile> = (raw?.zone_profiles && typeof raw.zone_profiles === "object") ? { ...raw.zone_profiles } : {};

    for (const item of allAliasEntries) {
      const zk = `${item.device_id}:${item.zone}`;
      const existing = zone_profiles[zk] || {};
      const lower = item.alias.toLowerCase();
      const isOutdoorHint = /fence|garden|outdoor|patio|yard|deck|garage|balcony|gate|pool/.test(lower);
      const isFenceRgbwHint = /fence/.test(lower) || item.device_type === "rgbw";
      const inferredArea = existing.area_id !== undefined
        ? existing.area_id
        : (isOutdoorHint && areas.some((a) => a.id === "outdoor") ? "outdoor" : (areas.some((a) => a.id === "indoor") ? "indoor" : ""));
      const inferredMode: ReceiverLedMode = existing.mode || (
        isFenceRgbwHint ? "rgbw" :
        item.device_type === "cct" || item.device_type === "fut091" ? "cct" :
        item.device_type === "rgb" ? "rgb" :
        item.device_type === "fut020" ? "dimmer" : "rgb_cct"
      );
      zone_profiles[zk] = { mode: inferredMode, area_id: inferredArea };
    }
    return { areas, remote_areas, zone_profiles, remote_area_list: (raw?.remote_area_list && typeof raw.remote_area_list === 'object') ? { ...raw.remote_area_list } : {}, zone_stacks: { ...((raw?.zone_stacks && typeof raw.zone_stacks === 'object') ? raw.zone_stacks : {}), ...sharedStacksMap } };
  })();
  houseOrgRef.current = houseOrg;

  const persistHouseOrg = async (nextOrg: HouseOrgConfig) => {
    setStudioMetaMap((prev: any) => ({ ...(prev || {}), _house_org: nextOrg }));
    try {
      await fetch("/api/remotes/studio_meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ _house_org: nextOrg }),
      });
    } catch {}
  };

  const setZoneProfileField = (devId: number, zone: number, patch: Partial<ZoneReceiverProfile>) => {
    const zk = `${devId}:${zone}`;
    const cur = houseOrg.zone_profiles[zk] || { mode: "rgb_cct", area_id: "" };
    persistHouseOrg({
      areas: houseOrg.areas,
      remote_areas: { ...houseOrg.remote_areas },
      zone_profiles: { ...houseOrg.zone_profiles, [zk]: { ...cur, ...patch } },
    });
  };

  const setRemoteAreaField = (devId: number, areaId: string) => {
    const nextRemAreas = { ...houseOrg.remote_areas };
    if (!areaId) delete nextRemAreas[String(devId)];
    else nextRemAreas[String(devId)] = areaId;
    persistHouseOrg({
      areas: houseOrg.areas,
      remote_areas: nextRemAreas,
      zone_profiles: { ...houseOrg.zone_profiles },
    });
  };

  const updateZoneFixtureStack = (devId: number, zone: number, rType: string, nextItems: SharedFixtureStackItem[]) => {
    const resolved = resolveStackForZone(sharedStacksMap, devId, zone, rType);
    const targetKey = resolved.key || `${rType || "fut089"}:${devId}:${zone}`;
    const nextMap = { ...sharedStacksMap };
    if (nextItems.length === 0) delete nextMap[targetKey];
    else nextMap[targetKey] = nextItems;
    setSharedStacksMap(nextMap);
    writeLocalZoneStacks(nextMap);
    persistHouseOrg({
      ...houseOrg,
      zone_stacks: nextMap,
    });
  };

  const getLiveZoneGatewayItem = (devId: number, zone: number) => {
    return (lightStates?.lights || []).find(
      (g: any) => Number(g?.device?.device_id) === Number(devId) && Number(g?.device?.group_id) === Number(zone)
    ) || null;
  };

  const getZoneLedMeta = (mode: ReceiverLedMode | undefined) => {
    switch (mode) {
      case "rgbw":
        return { dot: "\uD83D\uDFE2", badgeCls: "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200", label: dtx("ledModeRgbw"), hint: dtx("ledHintRgbw") };
      case "cct":
        return { dot: "\uD83D\uDFE1", badgeCls: "bg-amber-50 dark:bg-amber-950/70 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200", label: dtx("ledModeCct"), hint: dtx("ledHintCct") };
      case "rgb":
        return { dot: "\uD83D\uDD34", badgeCls: "bg-rose-50 dark:bg-rose-950/70 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200", label: dtx("ledModeRgb"), hint: dtx("ledHintRgb") };
      case "dimmer":
        return { dot: "\u26AA", badgeCls: "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100", label: dtx("ledModeDimmer"), hint: dtx("ledHintDimmer") };
      default:
        return { dot: "\uD83D\uDD35", badgeCls: "bg-sky-50 dark:bg-sky-950/70 border-sky-300 dark:border-sky-700 text-sky-900 dark:text-sky-200", label: dtx("ledModeRgbCct"), hint: dtx("ledHintRgbCct") };
    }
  };

  const getRemoteCoveredAreas = (r: RegisteredRemote): string[] => {
    const devKey = String(r.device_id);
    const explicitList = houseOrg.remote_area_list?.[devKey];
    if (Array.isArray(explicitList) && explicitList.length > 0) {
      return explicitList.filter((id) => houseOrg.areas.some((a) => a.id === id));
    }
    const single = houseOrg.remote_areas[devKey];
    if (single && houseOrg.areas.some((a) => a.id === single)) return [single];

    const partner = r.linked_device_id
      ? remotes.find((x) => x.device_id === r.linked_device_id)
      : remotes.find((x) => x.linked_device_id === r.device_id);
    if (partner) {
      const pList = houseOrg.remote_area_list?.[String(partner.device_id)];
      if (Array.isArray(pList) && pList.length > 0) return pList.filter((id) => houseOrg.areas.some((a) => a.id === id));
      const pSingle = houseOrg.remote_areas[String(partner.device_id)];
      if (pSingle && houseOrg.areas.some((a) => a.id === pSingle)) return [pSingle];
    }

    const covered = new Set<string>();
    const rbList = getRemoteBridges(r.device_id);
    const masterId = controlsRealHouseLights(r) ? r.device_id : (rbList.length > 0 ? Number(rbList[0].target_device_id) : 0);
    if (masterId > 0) {
      for (const al of allAliasEntries) {
        if (al.device_id === masterId) {
          const aid = houseOrg.zone_profiles[`${al.device_id}:${al.zone}`]?.area_id;
          if (aid) covered.add(aid);
        }
      }
    }
    // Physical 8-zone fut089 remotes/wall panels (e.g. B8 Wall Panel + FUT089) cover all active fut089 house areas unless restricted
    if (covered.size === 0 && !isVirtualShowcaseRemote(r) && r.remote_type === "fut089" && (r.num_zones || 0) >= 8) {
      for (const al of allAliasEntries) {
        if (al.device_type === "fut089") {
          const aid = houseOrg.zone_profiles[`${al.device_id}:${al.zone}`]?.area_id;
          if (aid) covered.add(aid);
        }
      }
    }
    return Array.from(covered);
  };

  const toggleRemoteAreaCoverage = (r: RegisteredRemote, areaId: string) => {
    const current = getRemoteCoveredAreas(r);
    const exists = current.includes(areaId);
    const next = exists ? current.filter((x) => x !== areaId) : [...current, areaId];
    const nextMulti = { ...(houseOrg.remote_area_list || {}), [String(r.device_id)]: next };
    const nextSingle = { ...houseOrg.remote_areas };
    if (next.length === 1) nextSingle[String(r.device_id)] = next[0];
    else delete nextSingle[String(r.device_id)];
    persistHouseOrg({
      ...houseOrg,
      remote_areas: nextSingle,
      remote_area_list: nextMulti,
    });
  };

  const remoteMatchesArea = (r: RegisteredRemote, areaId: string): boolean => {
    if (areaId === "all") return true;
    return getRemoteCoveredAreas(r).includes(areaId);
  };

  const areaFilteredRemotes = sortedDashboardRemotes.filter((r) => remoteMatchesArea(r, selectedAreaId));
  const areaFilteredZones = allAliasEntries.filter((al) => {
    if (selectedAreaId === "all") return true;
    return houseOrg.zone_profiles[`${al.device_id}:${al.zone}`]?.area_id === selectedAreaId;
  });
  const activeAreaObj = selectedAreaId !== "all" ? houseOrg.areas.find((a) => a.id === selectedAreaId) || null : null;
  const activeAreaTheme = activeAreaObj ? AREA_ACCENT_THEMES[(activeAreaObj.accent as AreaAccentKey) || "sky"] : null;
  const ActiveAreaWatermarkIcon = activeAreaObj?.icon ? (AREA_ICON_CATALOG[activeAreaObj.icon] || AreaIconHome) : null;
  const hiddenWipCount = wipDashboardRemotes.length;
  const inspectedRemote = inspectedId !== null ? remotes.find((r) => r.device_id === inspectedId) || null : null;

  const curBridges = currentRemote ? getRemoteBridges(currentRemote.device_id) : [];
  const curHasRelay = curBridges.length > 0;
  const curMqttActive = currentRemote ? currentRemote.active !== false : true;
  const curRoutingMode: 'rf_relay' | 'virtual_only' | 'both' =
    curHasRelay && !curMqttActive ? 'rf_relay' : curHasRelay && curMqttActive ? 'both' : 'virtual_only';
  const compatTargets = getCompatibleRelayTargets(currentRemote);
  const curRelayTarget = getDefaultRelayTarget(currentRemote);
  const curIncomingRelays = currentRemote ? getIncomingRelaySources(currentRemote.device_id) : [];
  const curRole = currentRemote ? classifyRemoteRole(currentRemote) : null;

  tourActionsRef.current = { sendVirtualTx, openConfigurator, openMacroStudio };
  useEffect(() => {
    const onHubCmd = (e: any) => {
      const detail = e?.detail;
      const act = typeof detail === "string" ? detail : String(detail?.action || "");
      if (act === "add-remote") tourActionsRef.current?.openConfigurator?.("add");
      else if (act === "replace-remote") {
        const match = detail?.hexId
          ? remotes.find((x: any) => String(x.hex_id || "").toUpperCase() === String(detail.hexId).toUpperCase())
          : null;
        setReplaceOldTarget(match || null);
        setReplaceModalOpen(true);
      }
      else if (act === "open-day2-remote") {
        const nextTab = (detail?.tab === "purpose" || detail?.tab === "failsafe" || detail?.tab === "controls") ? detail.tab : "remap";
        setDay2Tab(nextTab);
        const match = detail?.hexId
          ? remotes.find((x: any) => String(x.hex_id || "").toUpperCase() === String(detail.hexId).toUpperCase())
          : (remotes.find((x: any) => !isVirtualShowcaseRemote(x)) || remotes[0]);
        if (match) setDay2Target(match);
      }
      else if (act === "remote-doctor") {
        const fn = (window as any).MiLightRemoteStudio?.openRemoteDoctorWizard || (window as any).openRemoteDoctorWizard;
        if (typeof fn === "function") fn();
      }
    };
    const onArea = (e: any) => {
      if (!embeddedOverview) return;
      const nextA = String(e?.detail || "all");
      setSelectedAreaId(nextA.startsWith("custom:") ? "all" : nextA);
    };
    window.addEventListener("mlrs-hub-cmd", onHubCmd as EventListener);
    window.addEventListener("mlrs-hub-area", onArea as EventListener);
    if (typeof window !== "undefined" && window.location.hash.includes("replace=1")) {
      setReplaceModalOpen(true);
    }
    return () => {
      window.removeEventListener("mlrs-hub-cmd", onHubCmd as EventListener);
      window.removeEventListener("mlrs-hub-area", onArea as EventListener);
    };
  }, [embeddedOverview, remotes]);


  useEffect(() => {
    if (embeddedOverview) return;
    if (/view=stencils/i.test(liveHash)) {
      setRemoteViewMode("stencils");
    } else if (/view=studio/i.test(liveHash)) {
      setRemoteViewMode("studio");
    }
  }, [embeddedOverview, liveHash]);

  if (!embeddedOverview && isCompactViewport && !forceDesktopWorkbench && !/view=stencils/i.test(liveHash)) {
    return (
      <div className="w-full max-w-full overflow-x-hidden px-1.5 py-2 sm:p-3 mx-auto">
        <MobileRemotesCockpit
          onOpenDesktopStudio={(subView) => {
            if (subView === "stencils") {
              window.location.hash = "#/remotes?view=stencils";
            } else if (subView === "pair") {
              setRemoteViewMode("studio");
              setForceDesktopWorkbench(true);
              openConfigurator("add");
            } else {
              setRemoteViewMode("studio");
              setForceDesktopWorkbench(true);
            }
          }}
        />
        <ReplaceRemoteModal
          open={replaceModalOpen}
          onClose={() => setReplaceModalOpen(false)}
          remotes={remotes.filter((x: any) => !isVirtualShowcaseRemote(x))}
          initialOldRemote={replaceOldTarget}
          isZh={isZh}
          onReplaced={() => {
            fetch("/api/remotes").then((r) => r.json()).then((d) => {
              if (Array.isArray(d)) setRemotes(d);
            }).catch(() => {});
          }}
        />
        <LivePhysicalMirrorModal
          open={mirrorModal.open}
          onClose={() => setMirrorModal((p) => ({ ...p, open: false }))}
          initialModel={mirrorModal.model}
          initialHex={mirrorModal.hex}
          remoteName={mirrorModal.name}
          isZh={isZh}
          testMode={mirrorModal.testMode}
        />
      </div>
    );
  }

  return (
    <div data-hub-cockpit="1" data-tech-ids={showTechIds ? "1" : "0"} data-active-rtab={rightTab} className={`${embeddedOverview && remoteViewMode === "dashboard" ? "xl:h-[calc(100vh-88px)] overflow-y-auto border-0 shadow-none bg-transparent px-1 py-0.5 gap-2" : "px-4 py-3 gap-3 overflow-hidden border shadow-xs"} relative rounded-2xl flex flex-col transition-colors duration-300 ${remoteViewMode === "dashboard" && activeAreaTheme ? activeAreaTheme.panelTintCls : ""} `}>
      {remoteViewMode === "dashboard" && ActiveAreaWatermarkIcon && activeAreaTheme && (
        <div className={`pointer-events-none select-none absolute -bottom-5 -right-5 z-0 transition-all duration-300 ${activeAreaTheme.watermarkCls}`}>
          <ActiveAreaWatermarkIcon className="w-40 h-40 stroke-[1.25]" />
        </div>
      )}
      {embeddedOverview && remoteViewMode === "dashboard" ? (
        <div className="px-2 py-1.5 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100 truncate">
              🎛️ {isZh ? "已配对遥控与贴膜面板" : "Paired Remotes & Stencil Panels"}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {sortedDashboardRemotes.length}
            </span>
          </div>
          <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium hidden sm:inline">
            {isZh ? "点击卡片进入配置" : "Click any remote to configure"}
          </span>
        </div>
      ) : (
      <div className="rounded-xl border border-teal-600/35 bg-gradient-to-r from-teal-600/[0.08] via-cyan-500/[0.04] to-transparent px-2.5 py-1.5 space-y-1.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="hidden">MIBOXER</span>
            <span className="hidden">{isZh ? "💡 灯光工坊" : "💡 Lighting Studio"}</span>

            <div className="hidden">
              <button
                type="button"
                onClick={() => setRemoteViewMode("dashboard")}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-extrabold transition cursor-pointer ${remoteViewMode === "dashboard" ? "backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
              >
                📡 {isZh ? "我的遥控" : "My Remotes"}
              </button>
              <button
                type="button"
                onClick={() => setRemoteViewMode("stencils")}
                data-hub-stencil-tab="1"
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-extrabold transition cursor-pointer ${remoteViewMode === "stencils" ? "backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
              >
                🎨 {isZh ? "贴膜工坊" : "Stencils"}
              </button>
              <button
                type="button"
                onClick={() => setRemoteViewMode("studio")}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-extrabold transition cursor-pointer ${remoteViewMode === "studio" ? "backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
              >
                🎛️ {isZh ? "工作台" : "Remotes"}
              </button>
            </div>

            <span className="hidden xl:inline-flex items-center gap-2 text-[10.5px] text-muted-foreground ml-1">
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" />{isZh ? "实体RF" : "RF"}</span>
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-cyan-500 inline-block" />{isZh ? "虚拟点击" : "Virtual"}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[34px] h-8 px-2.5 text-[11px] font-bold"
              disabled={hubRefreshState === "busy"}
              title={isZh ? "从 ESP32 网关重新同步遥控器、贴膜与分区状态" : "Reload remotes, stencils & paired zone states from ESP32 Hub"}
              onClick={async () => {
                setHubRefreshState("busy");
                try {
                  await loadRemotes();
                  await fetch("/gateways", { cache: "no-store" }).catch(() => null);
                } finally {
                  setHubRefreshState("done");
                  setTimeout(() => setHubRefreshState("idle"), 1300);
                }
              }}
            >
              {hubRefreshState === "busy"
                ? (isZh ? "⟳ 同步中…" : "⟳ Syncing…")
                : hubRefreshState === "done"
                  ? (isZh ? "✓ 已刷新" : "✓ Synced")
                  : (isZh ? "↻ 刷新" : "↻ Refresh")}
            </Button>

            <div className="hidden sm:block relative" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="outline"
                size="sm"
                className={`min-h-[34px] h-8 px-2.5 text-[11px] font-extrabold ${hubToolsOpen ? "border-teal-600 bg-teal-600/15 text-teal-900 dark:text-teal-100" : ""}`}
                onClick={() => setHubToolsOpen((v) => !v)}
              >
                🧰 {isZh ? "工具箱 ▾" : "Tools ▾"}
              </Button>
              {hubToolsOpen && (
                <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1.5 z-50 flex flex-col gap-0.5 text-[11.5px]">
                  <button
                    type="button"
                    data-mlrs-live-mirror-btn="1"
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-bold hover:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 cursor-pointer"
                    onClick={() => {
                      setHubToolsOpen(false);
                      setMirrorModal({
                        open: true,
                        model: String(currentRemote?.visual_model || "K0"),
                        hex: String(currentRemote?.hex_id || ""),
                        name: String(currentRemote?.name || ""),
                        testMode: false,
                      });
                    }}
                  >
                    📡 {isZh ? "实时物理镜像" : "Live Physical Mirror"}
                  </button>

                  <button
                    type="button"
                    data-mlrs-test-mirror-btn="1"
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold hover:bg-sky-500/10 text-sky-800 dark:text-sky-200 cursor-pointer"
                    onClick={() => {
                      setHubToolsOpen(false);
                      setMirrorModal({
                        open: true,
                        model: String(currentRemote?.visual_model || "K0"),
                        hex: "",
                        name: "",
                        testMode: true,
                      });
                    }}
                  >
                    🧪 {isZh ? "测试按键旋钮镜像" : "Test Surface Mirror"}
                  </button>

                  <button
                    type="button"
                    id="openRemoteDoctorBtn"
                    data-mlrs-doctor-btn="1"
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-bold hover:bg-teal-500/10 text-slate-800 dark:text-slate-100 cursor-pointer flex items-center justify-between"
                    onClick={async () => {
                      setHubToolsOpen(false);
                      const getDocFn = () =>
                        (window as any).MiLightRemoteStudio?.openRemoteDoctorWizard ||
                        (window as any).MiLightRemoteStudio?.openRemoteDoctor ||
                        (window as any).openRemoteDoctorWizard;
                      if (!getDocFn()) {
                        await new Promise<void>((resolve) => {
                          const s = document.createElement("script");
                          s.src = `/remote-studio.js?v=${Date.now()}`;
                          s.onload = () => resolve();
                          s.onerror = () => resolve();
                          document.head.appendChild(s);
                        });
                      }
                      const fn = getDocFn();
                      if (typeof fn === "function") fn();
                    }}
                  >
                    <span>🩺 {isZh ? "遥控器诊断" : "Remote Doctor"}</span>
                    <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold">RF</span>
                  </button>

                  <button
                    type="button"
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                    onClick={async () => {
                      setHubToolsOpen(false);
                      if (!(window as any).MiLightRemoteStudio?.openSampleRemotesBrowser) {
                        await new Promise<void>((resolve) => {
                          const s = document.createElement("script");
                          s.src = `/remote-studio.js?v=${Date.now()}`;
                          s.onload = () => resolve();
                          s.onerror = () => resolve();
                          document.head.appendChild(s);
                        });
                      }
                      if ((window as any).MiLightRemoteStudio?.openSampleRemotesBrowser) {
                        (window as any).MiLightRemoteStudio.openSampleRemotesBrowser({});
                      } else {
                        setRemoteViewMode("stencils");
                      }
                    }}
                  >
                    🧩 {isZh ? "示例遥控与贴膜库" : "Sample Remotes & Stencils"}
                  </button>

                  <button
                    type="button"
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                    onClick={() => {
                      setHubToolsOpen(false);
                      setRemoteViewMode("stencils");
                    }}
                  >
                    🎨 {isZh ? "面板贴膜设计器" : "Stencil Studio Designer"}
                  </button>

                  <button
                    type="button"
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer flex items-center justify-between"
                    onClick={() => {
                      const next = !guidedBarCollapsed;
                      setGuidedBarCollapsed(next);
                      try { localStorage.setItem("mlrs_l_guided_collapsed_v2", next ? "1" : "0"); } catch {}
                      setHubToolsOpen(false);
                    }}
                  >
                    <span>🧭 {isZh ? "配置流程引导栏" : "Quick Setup Guide Bar"}</span>
                    <span className="text-[10px] text-slate-400">{guidedBarCollapsed ? (isZh ? "已隐藏" : "Off") : (isZh ? "显示中" : "On")}</span>
                  </button>

                  {currentRemote && (
                    <button
                      type="button"
                      className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                      onClick={() => {
                        setHubToolsOpen(false);
                        openPreFlightValidator(currentRemote);
                      }}
                    >
                      ✓ {isZh ? "控制面核验向导" : "Pre-Flight Validator"}
                    </button>
                  )}

                  {hasActiveShPlugin && (activeHbStudioUrl || activeHaStudioUrl) && (
                    <div className="my-0.5 border-t border-slate-200 dark:border-slate-700 pt-1 flex flex-col gap-0.5">
                      {activeHbStudioUrl && (
                        <button
                          type="button"
                          onClick={() => { setHubToolsOpen(false); openExternalSmartHomeStudio(currentRemote, undefined, "hb"); }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-500/10 cursor-pointer"
                        >
                          🟣 {isZh ? "打开 Homebridge 工坊 ↗" : "Smart Home Bridge ↗"}
                        </button>
                      )}
                      {activeHaStudioUrl && (
                        <button
                          type="button"
                          onClick={() => { setHubToolsOpen(false); openExternalSmartHomeStudio(currentRemote, undefined, "ha"); }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                        >
                          🩵 {isZh ? "打开 Home Assistant 工坊 ↗" : "Open Home Assistant Studio ↗"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button
              size="sm"
              onClick={() => openConfigurator("add")}
              className="min-h-[34px] h-8 px-3 text-xs whitespace-nowrap backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs font-extrabold"
            >
              {remoteViewMode === "stencils"
                ? (isZh ? "+ 新建面板贴膜" : "+ Create Stencil Overlay")
                : (isZh ? "+ 配对 / 添加遥控" : "+ Pair / Add Remote")}
            </Button>
          </div>
        </div>

        {!guidedBarCollapsed && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-teal-600/20 text-[10.5px]">
            <span className="font-extrabold text-teal-900 dark:text-teal-200 px-1">
              {isZh ? "🧭 灯光工坊 4 步路径:" : "🧭 4-Step Flow:"}
            </span>
            <button type="button" onClick={() => openConfigurator("add")} className="px-2 py-0.5 rounded-md border border-teal-600/30 bg-white/80 dark:bg-slate-900/80 hover:border-teal-600 font-bold cursor-pointer">
              {isZh ? "1. 配对 / 新建虚拟遥控" : "1. Pair / Virtual Remote"}
            </button>
            <span className="text-teal-600 font-bold">→</span>
            <button type="button" onClick={() => setRemoteViewMode("stencils")} className={`px-2 py-0.5 rounded-md border font-bold cursor-pointer ${remoteViewMode === "stencils" ? "backdrop-blur-sm bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs" : "border-teal-600/30 bg-white/80 dark:bg-slate-900/80"}`}>
              {isZh ? "2. 选用灯光贴膜或空白设计" : "2. Pick Stencil or Blank"}
            </button>
            <span className="text-teal-600 font-bold">→</span>
            <button type="button" onClick={() => { setRemoteViewMode("studio"); setStudioStep(1); }} className={`px-2 py-0.5 rounded-md border font-bold cursor-pointer ${remoteViewMode === "studio" ? "backdrop-blur-sm bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs" : "border-teal-600/30 bg-white/80 dark:bg-slate-900/80"}`}>
              {isZh ? "3. 映射分区与多灯编组" : "3. Map Zones & Light Groups"}
            </button>
            <span className="text-teal-600 font-bold">→</span>
            <button type="button" onClick={() => { if (currentRemote) openPreFlightValidator(currentRemote); }} className="px-2 py-0.5 rounded-md border border-emerald-600/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/20 font-extrabold cursor-pointer">
              {isZh ? "4. 上线前控制面核验并启用 ✓" : "4. Pre-Flight Validate & Activate ✓"}
            </button>
          </div>
        )}
      </div>

      )}

      {/* STANDALONE FULLSCREEN PHONE / TABLET WEB REMOTE KIOSK (?web_remote=0xHEX&surface=stencil|raw) */}
      {kioskParams && (() => {
        const q = kioskParams.hexOrId.toUpperCase();
        const kRem = remotes.find((r) => r.hex_id.toUpperCase() === q || String(r.device_id) === q);
        const isRaw = kioskParams.surface === "raw";
        const kMod = catalogModels.find((m) => m.id === kRem?.visual_model);
        const kShell = String((kMod as any)?.baseModel || kRem?.visual_model || "").replace(/^CUST_/, "").split("_")[0] || "MiLight";
        const titleStr = kRem ? (isRaw ? dtx("underVirtTitle", { shell: kShell }) : kRem.name) : kioskParams.hexOrId;
        return (
          <div
            style={{ touchAction: "none", overscrollBehavior: "none", WebkitTapHighlightColor: "transparent" }}
            className={`fixed inset-0 z-[120] flex flex-col items-center justify-between p-4 select-none ${kioskGlow && !isRaw ? "bg-slate-950 text-emerald-100" : "bg-slate-900 text-slate-50"}`}
          >
            {kioskClosed ? (
              <div className="m-auto max-w-xs rounded-2xl border border-slate-800 bg-slate-950/90 p-6 text-center space-y-3 shadow-2xl">
                <div className="text-base font-extrabold text-slate-100">{dtx("kioskClosedTitle")}</div>
                <div className="text-xs text-slate-400 leading-relaxed">{dtx("kioskClosedSub")}</div>
                <button
                  type="button"
                  onClick={() => setKioskClosed(false)}
                  className="mt-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
                >
                  {dtx("kioskReopenBtn")}
                </button>
              </div>
            ) : (
              <>
                <div className="w-full max-w-md flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold truncate">{titleStr}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${isRaw ? "bg-violet-500/30 text-violet-200" : "bg-cyan-500/30 text-fuchsia-200"}`}>
                        {isRaw ? dtx("kioskStandardBadge") : dtx("kioskStencilBadge")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                      <span>{kRem?.hex_id} {"\u00B7"} {kShell}</span>
                      {kRem && (isRaw || !String(kRem.visual_model || "").startsWith("CUST_")) && hasSharedCctSatSlider(kRem, kShell) && (() => {
                        const wm = remoteWorkModeMap[kRem.device_id] || "white";
                        return (
                          <button
                            type="button"
                            onClick={() => syncRemoteWorkingMode(kRem.device_id, wm === "white" ? "color" : "white")}
                            className={`font-sans text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer ${
                              wm === "color" ? "bg-cyan-500/30 border-fuchsia-400/50 text-fuchsia-100" : "bg-amber-500/30 border-amber-400/50 text-amber-100"
                            }`}
                          >
                            {wm === "color" ? dtx("wmColorBadge") : dtx("wmWhiteBadge")}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isRaw && (
                      <button type="button" onClick={() => setKioskGlow((v) => !v)} className="px-2.5 py-1 rounded border border-slate-700 bg-slate-800 text-xs font-bold cursor-pointer">
                        {kioskGlow ? dtx("kioskGlowOn") : dtx("kioskGlowOff")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (window.location.search.includes("web_remote=") || window.location.hash.includes("web_remote=")) {
                          try { window.close(); } catch (_) {}
                          setKioskClosed(true);
                        } else {
                          setKioskParams(null);
                          setKioskClosed(false);
                        }
                      }}
                      className="px-2.5 py-1 rounded border border-slate-700 bg-slate-800 text-xs font-bold cursor-pointer"
                    >
                      {dtx("closeBtn")} {"\u2715"}
                    </button>
                  </div>
                </div>
                <div ref={kioskStageRef} style={{ touchAction: "none" }} className="flex-1 w-full flex items-center justify-center min-h-0 py-2" />
                <div ref={kioskReadoutElRef} className={`w-full max-w-md rounded-xl border px-3 py-2 text-center text-xs font-mono ${(kRem && remoteWorkModeMap[kRem.device_id] === "color" && hasSharedCctSatSlider(kRem)) ? "border-cyan-500/60 bg-fuchsia-950/70 text-fuchsia-100" : "border-slate-800 bg-slate-950/85 text-slate-200"}`}>
                  {dtx("kioskReady")}
                </div>
              </>
            )}
          </div>
        );
      })()}
      {remoteViewMode === "dashboard" && !embeddedOverview && (
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl p-1 border border-cyan-600/25 bg-white/70 dark:bg-slate-900/65 backdrop-blur-md" data-hub-lifecycle-tabs="1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={remoteLifecycleTab === 'lighting'}
            onClick={() => setRemoteLifecycleTab('lighting')}
            className={`min-h-[40px] rounded-xl px-2 py-1 text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${remoteLifecycleTab === 'lighting' ? 'bg-gradient-to-b from-white to-sky-100 dark:from-cyan-700/70 dark:to-sky-800/70 text-cyan-950 dark:text-white border border-cyan-500/45 shadow-sm' : 'text-slate-600 dark:text-slate-300 border border-transparent hover:bg-white/40'}`}
          >
            <span>💡</span>
            <span className="truncate">{isZh ? "照明遥控" : "Lighting"}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-600/15 dark:bg-sky-400/25">{lightingDashboardRemotes.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={remoteLifecycleTab === 'wip'}
            onClick={() => setRemoteLifecycleTab('wip')}
            className={`min-h-[40px] rounded-xl px-2 py-1 text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${remoteLifecycleTab === 'wip' ? 'bg-gradient-to-b from-white to-sky-100 dark:from-cyan-700/70 dark:to-sky-800/70 text-cyan-950 dark:text-white border border-cyan-500/45 shadow-sm' : 'text-slate-600 dark:text-slate-300 border border-transparent hover:bg-white/40'}`}
          >
            <span>🛠️</span>
            <span className="truncate">{isZh ? "草稿" : "WIP"}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-600/15 dark:bg-sky-400/25">{wipDashboardRemotes.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={remoteLifecycleTab === 'samples'}
            onClick={() => setRemoteLifecycleTab('samples')}
            className={`min-h-[40px] rounded-xl px-2 py-1 text-xs font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${remoteLifecycleTab === 'samples' ? 'bg-gradient-to-b from-white to-sky-100 dark:from-cyan-700/70 dark:to-sky-800/70 text-cyan-950 dark:text-white border border-cyan-500/45 shadow-sm' : 'text-slate-600 dark:text-slate-300 border border-transparent hover:bg-white/40'}`}
          >
            <span>🏡</span>
            <span className="truncate">{isZh ? "示例" : "Samples"}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-600/15 dark:bg-sky-400/25">{sampleDashboardRemotes.length}</span>
          </button>
        </div>
      )}
      {remoteViewMode === "dashboard" && !embeddedOverview && (
        <div className={`relative z-10 rounded-2xl px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2 transition-all ${CRYSTAL_DOCK_BAR_CLS}`}>
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto py-0.5">
            <button
              type="button"
              onClick={() => setSelectedAreaId("all")}
              className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer ${selectedAreaId === "all" ? CRYSTAL_ALL_ACTIVE_CLS : CRYSTAL_ALL_IDLE_CLS}`}
            >
              {dtx("areaAllTab")} ({sortedDashboardRemotes.length})
            </button>
            {houseOrg.areas.map((ar) => {
              const zCnt = allAliasEntries.filter((al) => houseOrg.zone_profiles[`${al.device_id}:${al.zone}`]?.area_id === ar.id).length;
              const active = selectedAreaId === ar.id;
              const IconComp = AREA_ICON_CATALOG[ar.icon || "home"] || AreaIconHome;
              const theme = SHARED_CRYSTAL_THEMES[(ar.accent as AreaAccentKey) || "sky"];
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setSelectedAreaId(ar.id)}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer ${
                    active ? theme.tabActiveCls : theme.tabIdleCls
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5 shrink-0" />
                  <span>{ar.name}</span>
                  {zCnt > 0 && <span className="opacity-85 font-mono text-[10px]">({zCnt}Z)</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAreaModalOpen(true)}
              className="backdrop-blur-md px-2.5 py-1 rounded-xl text-[11px] font-bold border border-dashed border-slate-400/50 dark:border-white/20 bg-white/30 dark:bg-white/[0.03] hover:bg-white/65 dark:hover:bg-white/[0.10] text-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              {dtx("areaManageBtn")}
            </button>
          </div>

          <a
            href="#/dashboard"
            className="hidden md:inline-flex shrink-0 whitespace-nowrap px-2.5 py-1 rounded-xl text-[11px] font-bold border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 transition"
          >
            {isZh ? "💡 灯光分区总览 →" : "💡 Zone Controls & Setup →"}
          </a>
        </div>
      )}


      {remoteViewMode === "dashboard" && !embeddedOverview && (
      <>
      <div className="rounded-lg border bg-muted/35 px-2.5 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold uppercase tracking-wider text-[10px] text-muted-foreground mr-0.5">{dtx("keymapLabel")}</span>
          {showKeymap && (
            <>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-cyan-500/20 text-cyan-950 dark:text-cyan-100 border border-cyan-500/45"><span className="h-2 w-2 rounded-full bg-cyan-500" />{dtx("kmZoneMaster")}</span>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-emerald-500/20 text-emerald-950 dark:text-emerald-100 border border-emerald-500/45"><span className="h-2 w-2 rounded-full bg-emerald-500" />{dtx("kmPhysRelay")}</span>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-indigo-500/20 text-indigo-950 dark:text-indigo-100 border border-indigo-500/45"><span className="h-2 w-2 rounded-full bg-indigo-500" />{dtx("kmStencilPhys")}</span>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-sky-500/20 text-sky-950 dark:text-sky-100 border border-sky-500/45"><span className="h-2 w-2 rounded-full bg-sky-500" />{dtx("kmPhysMqtt")}</span>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-cyan-500/20 text-fuchsia-950 dark:text-fuchsia-100 border border-cyan-500/45"><span className="h-2 w-2 rounded-full bg-cyan-500" />{dtx("kmStencilVirt")}</span>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-violet-500/20 text-violet-950 dark:text-violet-100 border border-violet-500/45"><span className="h-2 w-2 rounded-full bg-violet-500" />{dtx("kmPureVirt")}</span>
              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold bg-amber-500/20 text-teal-950 dark:text-teal-100 border border-amber-500/45"><span className="h-2 w-2 rounded-full bg-amber-500" />{dtx("kmHybrid")}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {remoteViewMode === "dashboard" && hiddenWipCount > 0 && remoteLifecycleTab !== 'wip' && (
            <button
              type="button"
              onClick={() => setRemoteLifecycleTab('wip')}
              className="text-[10px] font-semibold px-2 py-0.5 rounded border cursor-pointer bg-background/80 text-muted-foreground hover:text-foreground"
            >
              {dtx("wipHidden", { n: hiddenWipCount })}
            </button>
          )}
          <button type="button" onClick={() => setShowKeymap((v) => !v)} className="text-[10px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer px-2 py-0.5 rounded border bg-background/80">
            {showKeymap ? dtx("hideKey") : dtx("showKey")}
          </button>
        </div>
      </div>

      <div ref={hubTourRef} className={remoteViewMode === "dashboard" ? "hidden" : ""} />

      </>
      )}
      {remoteViewMode === "dashboard" && !embeddedOverview && (!catalogReady || !dashHydrated) && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-[246px] rounded-xl border bg-muted/25 animate-pulse p-3" />
          ))}
        </div>
      )}

      

      {remoteViewMode === "dashboard" && catalogReady && dashHydrated && dashSubTab === "remotes" && areaFilteredRemotes.length === 0 && (
        <div
          data-remotes-day-zero="1"
          className="rounded-2xl border border-cyan-500/35 bg-white/82 dark:bg-slate-900/76 backdrop-blur-lg p-5 sm:p-6 text-center space-y-3"
        >
          <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-50">
            {remotes.length === 0
              ? (isZh ? "尚未添加任何遥控器" : "No remotes configured yet")
              : dtx("remotesEmptyArea")}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {isZh
              ? "可使用新机引导向导实时抓包学习实体遥控器，或直接添加虚拟面板。"
              : "Use the Guided Hub Setup to sniff your first physical remote or create a virtual panel."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <a
              href="#/dashboard?guide=1"
              onClick={() => {
                try { localStorage.removeItem("mlrs_day_zero_dismissed_v1"); } catch {}
                window.setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "open-day-zero" })), 140);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold inline-flex items-center justify-center"
            >
              {isZh ? "启动新机引导向导" : "Launch Day-Zero Guided Setup"}
            </a>
          </div>
        </div>
      )}

      {remoteViewMode === "dashboard" && catalogReady && dashHydrated && dashSubTab === "remotes" && areaFilteredRemotes.length > 0 && (
        <div
          data-remote-dashboard-grid="1"
          className={`grid gap-2.5 items-stretch ${
            areaFilteredRemotes.length <= 4
              ? "grid-cols-1 xl:grid-cols-2"
              : areaFilteredRemotes.length <= 6
              ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
              : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
          }`}
        >
          {areaFilteredRemotes.map((r) => {
            const role = classifyRemoteRole(r);
            const rb = getRemoteBridges(r.device_id);
            const hasRelay = rb.length > 0;
            const mqttOn = r.active !== false;
            const rMode: "rf_relay" | "virtual_only" | "both" = hasRelay && !mqttOn ? "rf_relay" : hasRelay && mqttOn ? "both" : "virtual_only";
            const rCompat = getCompatibleRelayTargets(r);
            const rTarget = getDefaultRelayTarget(r);
            const incoming = getIncomingRelaySources(r.device_id);
            const isMaster = controlsRealHouseLights(r);
            const rCanStEdit = Boolean((window.MiBoxerCatalog as any)?.isStencilEditable ? (window.MiBoxerCatalog as any).isStencilEditable(r.visual_model || r.model || "") : ((window.MiBoxerCatalog as any)?.isStencilCapable?.(r.visual_model || r.model || "") ?? false));
            const isStencilTile = rCanStEdit && (hasCustomStencil(r) || String(r.visual_model || "").startsWith("CUST_"));
            const zNames = aliasNamesByDev[r.device_id] || [];
            const act = tileActivity[r.device_id];
            const isFresh = Boolean(act && Date.now() - act.ts < 3500);
            const surfLog = tileSurfaceLog[r.device_id] || {};
            const stencilMsg = surfLog.stencil ? (isZh ? surfLog.stencil.zh : surfLog.stencil.en) : "";
            const rawMsg = surfLog.raw ? (isZh ? surfLog.raw.zh : surfLog.raw.en) : "";
            const linkedPartnerTile = r.linked_device_id ? remotes.find((x) => x.device_id === r.linked_device_id) : remotes.find((x) => x.linked_device_id === r.device_id && areRemotesCompat(x, r));
            const modInfo = catalogModels.find((m) => m.id === r.visual_model);
            const baseShellName = String((modInfo as any)?.baseModel || (modInfo as any)?.base || r.visual_model || "").replace(/^CUST_/, "").split("_")[0] || "B8";
            const peelPct = tilePeelMap[r.device_id] ?? 0;
            const underPhysRole = linkedPartnerTile ? classifyRemoteRole(linkedPartnerTile) : null;
            const activeSurfaceForQr: "stencil" | "raw" = isStencilTile && peelPct < 55 ? "stencil" : "raw";

            if (isStencilTile) {
              const underSolidCls = linkedPartnerTile
                ? (underPhysRole?.cardSolidBg || "bg-sky-50 dark:bg-sky-950 border-sky-500/55")
                : "bg-violet-50 dark:bg-violet-950 border-violet-500/55";
              const underPillCls = linkedPartnerTile
                ? (underPhysRole?.pillCls || "bg-sky-500/20 text-sky-950 dark:text-sky-100 border border-sky-500/45")
                : "bg-violet-500/20 text-violet-950 dark:text-violet-100 border border-violet-500/45";
              const underDotCls = linkedPartnerTile ? (underPhysRole?.dotCls || "bg-sky-500") : "bg-violet-500";
              const underBadgeText = linkedPartnerTile
                ? dtx("underPhysBadge", { shell: linkedPartnerTile.visual_model, hex: linkedPartnerTile.hex_id })
                : dtx("underVirtBadge", { shell: baseShellName });

              return (
                <div
                  key={r.device_id}
                  data-remote-hex={String(r.hex_id || "").toUpperCase()}
                  data-remote-highlighted={highlightedHex && highlightedHex === String(r.hex_id || "").toUpperCase() ? "1" : undefined}
                  className={`relative min-h-[246px] h-auto rounded-xl overflow-hidden shadow-xs transition-shadow ${
                    highlightedHex && highlightedHex === String(r.hex_id || "").toUpperCase()
                      ? "ring-4 ring-cyan-500 shadow-lg"
                      : isFresh ? (act?.isRf ? "ring-2 ring-green-500 shadow-md" : "ring-2 ring-amber-500 shadow-md") : ""
                  }`}
                >
                  {/* Pinned Top-Right Controls: Peel + Surface-Aware QR + Plain-English View */}
                  <div className="absolute top-2 right-2 z-30 flex items-center gap-1 rounded-lg border bg-background/95 px-1.5 py-0.5 shadow-xs backdrop-blur-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setTileNightMap((prev) => ({ ...prev, [r.device_id]: !prev[r.device_id] }));
                        if (!tileNightMap[r.device_id] && peelPct >= 55) {
                          setTilePeelMap((p) => ({ ...p, [r.device_id]: 0 }));
                        }
                      }}
                      title={isZh ? "切换夜光贴膜暗室发光预览" : "Toggle Night View (glow-in-the-dark luminous stencil preview)"}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer transition ${
                        tileNightMap[r.device_id]
                          ? "bg-slate-950 text-emerald-300 border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.45)]"
                          : "bg-slate-500/10 hover:bg-slate-500/20 border-slate-400/40 text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      🌙 {isZh ? "夜光" : "Night"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrPopover({ devId: r.device_id, surface: activeSurfaceForQr })}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer ${
                        activeSurfaceForQr === "stencil"
                          ? "bg-cyan-500/15 border-cyan-500/40 text-fuchsia-950 dark:text-fuchsia-100"
                          : "bg-violet-500/20 border-violet-500/45 text-violet-950 dark:text-violet-100"
                      }`}
                      title={activeSurfaceForQr === "stencil" ? dtx("spotQrStencilTitle") : dtx("spotQrRawTitle", { shell: baseShellName })}
                    >
                      {dtx("qrShortBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setKioskClosed(false); setKioskParams({ hexOrId: r.hex_id, surface: activeSurfaceForQr }); }}
                      title={isZh ? "全屏触控贴膜面板" : "Open Full-Screen Stencil Pad"}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-sky-500/45 bg-sky-500/15 hover:bg-sky-500/25 text-sky-950 dark:text-sky-100 cursor-pointer"
                    >
                      {isZh ? "触控" : "Pad"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedId(r.device_id)}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-background hover:bg-accent cursor-pointer"
                    >
                      {dtx("inspectBtn")}
                    </button>
                  </div>

                  {/* LAYER 1 (UNDERNEATH): Underlying Standard Mi-Light Remote Tile */}
                  <div className={`absolute inset-0 rounded-xl border-2 p-2.5 flex flex-col justify-between ${underSolidCls}`}>
                    <div className="flex items-center gap-1.5 pr-[196px]">
                      <span className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-bold truncate ${underPillCls}`}>
                        <span className={`h-2 w-2 rounded-full shrink-0 ${underDotCls}`} />
                        <span className="truncate">{underBadgeText}</span>
                      </span>
                      {hasSharedCctSatSlider(r, baseShellName) && (() => {
                        const wm = remoteWorkModeMap[r.device_id] || "white";
                        return (
                          <button
                            type="button"
                            onClick={() => syncRemoteWorkingMode(r.device_id, wm === "white" ? "color" : "white")}
                            title={wm === "white" ? dtx("wmWhiteTip") : dtx("wmColorTip")}
                            className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer ${
                              wm === "color"
                                ? "bg-cyan-500/20 border-cyan-500/50 text-fuchsia-950 dark:text-fuchsia-100"
                                : "bg-amber-500/20 border-amber-500/50 text-teal-950 dark:text-teal-100"
                            }`}
                          >
                            {wm === "color" ? dtx("wmColorBadge") : dtx("wmWhiteBadge")}
                          </button>
                        );
                      })()}
                    </div>

                    <div className="flex items-center gap-2.5 min-h-[134px] sm:h-[134px]">
                      <div className="w-[108px] h-[132px] shrink-0 rounded-lg border bg-background/95 relative overflow-hidden">
                        <div
                          data-dash-mini-stage="1"
                          ref={(el) => { dashBareElsRef.current[r.device_id] = el; }}
                          className="absolute inset-1 flex items-center justify-center overflow-hidden"
                        />
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); setTilePeelMap((p) => ({ ...p, [r.device_id]: 0 })); }}
                          title={isZh ? "点击盖回定制贴膜" : "Click corner to restore stencil overlay"}
                          className="absolute top-0 right-0 px-1.5 py-0.5 z-20 cursor-pointer rounded-bl-md bg-cyan-700 text-white text-[9px] font-extrabold shadow"
                        >
                          ↩ {isZh ? "盖回" : "Stencil"}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 min-h-[132px] sm:h-[132px] flex flex-col justify-between gap-1.5 sm:gap-0">
                        <div onClick={() => setInspectedId(r.device_id)} className="cursor-pointer group">
                          <div className="text-sm font-bold leading-snug truncate text-cyan-950 dark:text-cyan-100 group-hover:underline">
                            {linkedPartnerTile ? linkedPartnerTile.name : dtx("underVirtTitle", { shell: baseShellName })}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono truncate">
                            {baseShellName} {"\u00B7"} {r.remote_type} {"\u00B7"} {r.num_zones}Z {"\u00B7"} {linkedPartnerTile ? linkedPartnerTile.hex_id : r.hex_id}
                          </div>
                        </div>
                        <div className="rounded-lg border bg-background/90 p-2 text-[11px] text-muted-foreground leading-snug">
                          {linkedPartnerTile
                            ? dtx("underPhysDesc", { shell: baseShellName, hex: linkedPartnerTile.hex_id })
                            : dtx("underVirtDesc", { shell: baseShellName })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border/60">
                      <div className={`flex-1 min-w-0 rounded px-2 py-1 text-[10px] font-mono font-semibold truncate border ${
                        rawMsg ? "bg-violet-500/20 text-violet-950 dark:text-violet-100 border-violet-500/45" : "bg-background/80 text-muted-foreground border-border/60"
                      }`} title={rawMsg || dtx("rawSurfaceIdle", { shell: baseShellName })}>
                        {rawMsg || dtx("rawSurfaceIdle", { shell: baseShellName })}
                      </div>
                      <button
                        type="button"
                        onClick={() => setQrPopover({ devId: r.device_id, surface: "raw" })}
                        className="shrink-0 rounded border border-violet-500/45 bg-violet-500/15 hover:bg-violet-500/25 px-2 py-1 text-[10px] font-bold cursor-pointer"
                      >
                        {dtx("qrShortBtn")} ({baseShellName})
                      </button>
                    </div>
                  </div>

                  {/* LAYER 2 (TOP): Glacier Teal-Cerulean Stencil Tile */}
                  <div
                    style={{ clipPath: computeTilePeelClip(peelPct) }}
                    className={`absolute inset-0 z-10 rounded-xl border-2 p-2.5 flex flex-col justify-between transition-[clip-path] duration-100 ${role.cardSolidBg}`}
                  >
                    <div className="flex items-center justify-between gap-1 pr-[156px]">
                      <span title={role.detailLabel} className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0 ${role.pillCls}`}>
                        <span className={`h-2 w-2 rounded-full shrink-0 ${role.dotCls}`} />
                        <span>{role.shortLabel}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 h-[134px]">
                      <div className={`w-[108px] h-[132px] shrink-0 rounded-lg border relative overflow-hidden transition ${
                        tileNightMap[r.device_id]
                          ? "bg-[#070b14] border-emerald-500/50 shadow-[0_0_12px_rgba(110,231,183,0.3)]"
                          : "bg-background/95"
                      }`}>
                        <div
                          data-dash-mini-stage="1"
                          ref={(el) => { dashStageElsRef.current[r.device_id] = el; }}
                          style={{ clipPath: "polygon(0% 0%, 84% 0%, 100% 16%, 100% 100%, 0% 100%)" }}
                          className="absolute inset-1 flex items-center justify-center overflow-hidden"
                        />
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); setTilePeelMap((p) => ({ ...p, [r.device_id]: peelPct >= 55 ? 0 : 82 })); }}
                          title={isZh ? "点击折角揭开贴膜查看底层遥控" : "Click folded corner to peel back stencil"}
                          className="absolute top-0 right-0 w-6 h-6 z-20 cursor-pointer group"
                        >
                          <span className="absolute top-0.5 right-0.5 w-3.5 h-3.5 group-hover:w-4 group-hover:h-4 transition-all rounded-bl-md shadow-[-2px_2px_4px_rgba(15,23,42,0.25)] bg-gradient-to-bl from-slate-900/20 via-white to-slate-300 block" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 h-[132px] flex flex-col justify-between">
                        <div onClick={() => setInspectedId(r.device_id)} className="cursor-pointer group">
                          <div className={`text-sm font-bold leading-snug truncate group-hover:underline ${role.titleCls}`} title={r.name}>{r.name}</div>
                          <div className="text-[11px] text-muted-foreground font-mono truncate">
                            Stencil ({baseShellName}) {"\u00B7"} {r.remote_type} {"\u00B7"} {r.num_zones}Z {"\u00B7"} {r.hex_id}
                          </div>
                        </div>

                        <div className="rounded-lg border bg-background/90 p-2 space-y-1 text-[11px]">
                          <div className="text-[10px] font-semibold text-muted-foreground truncate">
                            {dtx("mountStencilLabel", { shell: baseShellName })}
                          </div>
                          <select
                            value={linkedPartnerTile ? String(linkedPartnerTile.device_id) : "VIRTUAL"}
                            onChange={async (e) => {
                              const val = e.target.value;
                              const linkId = val === "VIRTUAL" ? 0 : Number(val);
                              await fetch("/api/remotes/studio_meta", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ device_id: r.device_id, linked_device_id: linkId }),
                              });
                              loadRemotes();
                            }}
                            className="w-full h-8 min-h-[32px] py-0.5 px-2 leading-normal rounded border bg-background text-[11px] font-mono font-semibold"
                           disabled={true} title="Read-Only on Active Remotes view" name="mlh_rem_field_2" aria-label="Remote option selector">
                            <option value="VIRTUAL">{dtx("optVirtualShell", { shell: baseShellName })}</option>
                            {remotes.filter((p) => p.device_id !== r.device_id && !isVirtualShowcaseRemote(p) && !String(p.visual_model || '').startsWith('CUST_') && !(p.facia && p.facia.enabled !== false) && areRemotesCompat(r, p)).map((p) => (
                              <option key={p.device_id} value={p.device_id}>
                                {dtx("optRealPhys", { name: p.name, hex: p.hex_id })}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border/60">
                      <div className={`flex-1 min-w-0 rounded px-2 py-1 text-[10px] font-mono font-semibold truncate border ${
                        stencilMsg ? "bg-cyan-500/20 text-fuchsia-950 dark:text-fuchsia-100 border-cyan-500/45" : "bg-background/85 text-muted-foreground border-border/60"
                      }`} title={stencilMsg || dtx("stencilSurfaceIdle")}>
                        {stencilMsg || dtx("stencilSurfaceIdle")}
                      </div>
                      {isSmartHomeManagedRemote(r) ? (
                        <button
                          type="button"
                          onClick={() => openExternalSmartHomeStudio(r, baseShellName)}
                          className="shrink-0 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-950 dark:text-sky-100 px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                          title={isZh ? "此贴膜包含智能家居设备，请前往 HA / Homebridge 贴膜工坊编辑" : "Smart Home stencil (read-only on Hub) — click to edit in HA / Homebridge Stencil Studio"}
                        >
                          ↗ {isZh ? "智能家居工坊" : "Smart Home Studio"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => { setSelectedId(r.device_id); setActiveZone(1); setRemoteViewMode("studio"); }}
                          className="shrink-0 rounded border bg-background hover:bg-accent px-2 py-1 text-[10px] font-bold cursor-pointer"
                        >
                          💡 {isZh ? "灯光工坊 →" : "Configure →"}
                        </button>
                      )}
                    </div>
                  </div>

                  {peelPct > 3 && peelPct < 97 && (
                    <div
                      style={{
                        background: "linear-gradient(225deg, transparent 48%, rgba(15,23,42,0.16) 50%, rgba(255,255,255,0.55) 51.5%, transparent 54%)",
                        backgroundPosition: `${100 - peelPct}% ${peelPct}%`,
                      }}
                      className="pointer-events-none absolute inset-0 z-20 opacity-60"
                    />
                  )}
                </div>
              );
            }

            // STANDARD REAL / MASTER / VIRTUAL TILE
            return (
              <div
                key={r.device_id}
                data-remote-hex={String(r.hex_id || "").toUpperCase()}
                data-remote-highlighted={highlightedHex && highlightedHex === String(r.hex_id || "").toUpperCase() ? "1" : undefined}
                className={`min-h-[246px] h-auto rounded-xl border-2 p-2.5 transition-all flex flex-col justify-between gap-2 shadow-xs overflow-hidden ${role.cardBg} ${
                  highlightedHex && highlightedHex === String(r.hex_id || "").toUpperCase()
                    ? "ring-4 ring-cyan-500 shadow-lg"
                    : isFresh ? (act?.isRf ? "ring-2 ring-green-500 shadow-md" : "ring-2 ring-amber-500 shadow-md") : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-bold truncate ${role.pillCls}`}>
                    <span className={`h-2 w-2 rounded-full shrink-0 ${role.dotCls}`} />
                    <span className="truncate">{role.shortLabel}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {hasSharedCctSatSlider(r) && (() => {
                      const wm = remoteWorkModeMap[r.device_id] || "white";
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            const next = wm === "white" ? "color" : "white";
                            syncRemoteWorkingMode(r.device_id, next);
                            if (next === "white") sendVirtualTx("set_white", 0, undefined, r); else sendVirtualTx("hue", lastHueByDevRef.current[r.device_id] ?? 330, undefined, r);
                          }}
                          title={wm === "white" ? dtx("wmWhiteTip") : dtx("wmColorTip")}
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer transition ${
                            wm === "color"
                              ? "bg-gradient-to-r from-rose-500/20 via-fuchsia-500/20 to-indigo-500/20 border-cyan-500/50 text-fuchsia-950 dark:text-fuchsia-100"
                              : "bg-amber-500/20 border-amber-500/50 text-teal-950 dark:text-teal-100"
                          }`}
                        >
                          {wm === "color" ? dtx("wmColorBadge") : dtx("wmWhiteBadge")}
                        </button>
                      );
                    })()}
                    <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 rounded border bg-background/75">
                      {r.hex_id}
                    </span>
                    {!isVirtualShowcaseRemote(r) && (
                      <button
                        type="button"
                        data-open-day2-remote={r.hex_id}
                        onClick={() => { setDay2Tab("remap"); setDay2Target(r); }}
                        title={isZh ? "编辑与向导配置" : "Configure Remote (Day-2 Guided Sheet)"}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-cyan-500/45 bg-cyan-500/12 hover:bg-cyan-500/22 text-cyan-950 dark:text-cyan-100 cursor-pointer"
                      >
                        {isZh ? "配置" : "Configure"}
                      </button>
                    )}
                    {!isVirtualShowcaseRemote(r) && (
                      <button
                        type="button"
                        data-promote-studio-btn="1"
                        onClick={() => toggleStudioPromote(r)}
                        title={isZh ? "切换智能家居 Studio 可见性" : "Promote to Smart Home Studio"}
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer ${
                          r.studio_ready
                            ? "border-cyan-500/60 bg-cyan-500/20 text-cyan-950 dark:text-cyan-100"
                            : "border-slate-300/70 dark:border-slate-700 bg-background/90 hover:bg-accent text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {r.studio_ready ? (isZh ? "Studio已就绪" : "Studio Ready") : (isZh ? "推送Studio" : "Promote")}
                      </button>
                    )}
                    {!isVirtualShowcaseRemote(r) && (
                      <button
                        type="button"
                        onClick={() => openPairModalFor(r.device_id, 1)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-950 dark:text-emerald-100 cursor-pointer"
                      >
                        {dtx("linkShortBtn")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { setKioskClosed(false); setKioskParams({ hexOrId: r.hex_id, surface: "raw" }); }}
                      title={isZh ? "全屏触控遥控面板" : "Open Full-Screen Touch Remote"}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-sky-500/45 bg-sky-500/15 hover:bg-sky-500/25 text-sky-950 dark:text-sky-100 cursor-pointer"
                    >
                      {isZh ? "触控" : "Pad"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrPopover({ devId: r.device_id, surface: "raw" })}
                      className="hidden sm:inline-flex text-[10px] font-bold px-1.5 py-0.5 rounded border bg-background/90 hover:bg-accent cursor-pointer"
                    >
                      {dtx("qrShortBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedId(r.device_id)}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-background/90 hover:bg-accent cursor-pointer"
                    >
                      {dtx("inspectBtn")}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 h-[134px]">
                  <div className="w-[108px] h-[132px] shrink-0 rounded-lg border bg-background/95 relative overflow-hidden">
                    <div
                      data-dash-mini-stage="1"
                      ref={(el) => { dashStageElsRef.current[r.device_id] = el; }}
                      className="absolute inset-1 flex items-center justify-center overflow-hidden"
                    />
                  </div>

                  <div className="flex-1 min-w-0 h-[132px] flex flex-col justify-between">
                    <div onClick={() => setInspectedId(r.device_id)} className="cursor-pointer group">
                      <div className={`text-sm font-bold leading-snug truncate group-hover:underline ${role.titleCls}`} title={r.name}>{r.name}</div>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                        <span className="text-[10.5px] text-slate-700 dark:text-slate-200 font-mono mr-1">
                          {r.visual_model} · {r.remote_type} · {r.num_zones}Z
                        </span>
                        {houseOrg.areas.map((ar) => {
                          const covered = getRemoteCoveredAreas(r).includes(ar.id);
                          const IconComp = AREA_ICON_CATALOG[ar.icon || "home"] || AreaIconHome;
                          return (
                            <button
                              key={ar.id}
                              type="button"
                              onClick={(e) => { e.stopPropagation(); }}
                              title={isZh ? `点击切换此遥控器是否覆盖「${ar.name}」` : `Toggle coverage for ${ar.name}`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border cursor-pointer transition ${
                                covered
                                  ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-900 dark:text-emerald-200"
                                  : "bg-background/60 border-dashed border-border/70 text-muted-foreground opacity-55 hover:opacity-100"
                              }`}
                            >
                              <IconComp className="w-2.5 h-2.5" />
                              <span>{ar.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-lg border bg-background/85 p-2 space-y-1.5 text-[11px]">
                      {isMaster ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-[11px] truncate">{dtx("compactZonesPill", { n: zNames.length })}</span>
                              <span className="text-[10px] tracking-tight shrink-0" title={zNames.join(", ")}>
                                {(() => {
                                  const devZones = allAliasEntries.filter((al) => al.device_id === r.device_id);
                                  const counts: Record<string, number> = {};
                                  for (const dz of devZones) {
                                    const m = houseOrg.zone_profiles[`${dz.device_id}:${dz.zone}`]?.mode || "rgb_cct";
                                    const dot = getZoneLedMeta(m).dot;
                                    counts[dot] = (counts[dot] || 0) + 1;
                                  }
                                  return Object.entries(counts).map(([d, c]) => `${c}\u00D7${d}`).join(" ");
                                })()}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => { window.location.hash = "#/dashboard"; }}
                              className="shrink-0 rounded border border-cyan-500/45 bg-cyan-500/15 hover:bg-cyan-500/25 px-1.5 py-0.5 text-[10px] font-bold cursor-pointer"
                            >
                              {dtx("viewZonesBtn")}
                            </button>
                          </div>
                          {incoming.length > 0 && (
                            <div className="rounded bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-950 dark:text-emerald-200 truncate">
                              {dtx("relayFromLabel")} <b>{incoming.map((s) => `${s.name} (${s.hex_id})`).join(", ")}</b>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[9.5px] font-extrabold text-emerald-900 dark:text-emerald-200">
                              🔒 {isZh ? "在用只读" : "Read-Only"}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${
                              rMode === "rf_relay"
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200"
                                : rMode === "both"
                                ? "bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-200"
                                : "bg-sky-500/15 border-sky-500/40 text-sky-900 dark:text-sky-200"
                            }`}>
                              {rMode === "rf_relay"
                                ? `💡 ${dtx("modeLiveRf")}`
                                : rMode === "both"
                                ? `🟠 ${dtx("modeBoth")} `
                                : `🏠 ${dtx("modeVirtual")} `}
                            </span>
                          </div>
                          <div className="rounded border bg-muted/35 px-2 py-1 text-[10.5px] font-mono font-semibold truncate text-foreground/85">
                            {rMode === "virtual_only"
                              ? (isZh ? "智能家居控制器 (由 HA / Homebridge 管理)" : "Smart Home Controller (Managed in HA / HB)")
                              : rTarget
                              ? `★ ${rTarget.name} (${rTarget.hex_id})`
                              : dtx("optVirtOnly")}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border/60">
                  <div className={`flex-1 min-w-0 rounded px-2 py-1 text-[10px] font-mono font-semibold truncate border ${
                    rawMsg ? (act?.isRf ? "bg-green-500/20 text-green-950 dark:text-green-100 border-green-500/45" : ((remoteWorkModeMap[r.device_id] === "color" && hasSharedCctSatSlider(r)) ? "bg-cyan-500/20 text-fuchsia-950 dark:text-fuchsia-100 border-cyan-500/50" : "bg-amber-500/20 text-teal-950 dark:text-teal-100 border-amber-500/45")) : "bg-background/80 text-muted-foreground border-border/60"
                  }`} title={rawMsg || role.relationNote}>
                    {rawMsg || role.relationNote}
                  </div>
                  {isSmartHomeManagedRemote(r) ? (
                    <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                      {activeHbStudioUrl && (
                        <button
                          type="button"
                          onClick={() => openExternalSmartHomeStudio(r, undefined, "hb")}
                          className="rounded border border-blue-500/50 bg-blue-500/15 hover:bg-blue-500/25 text-blue-950 dark:text-blue-100 px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                        >
                          {isZh ? "↗ 💙 HB 工坊" : "↗ 💙 HB Studio"}
                        </button>
                      )}
                      {activeHaStudioUrl && (
                        <button
                          type="button"
                          onClick={() => openExternalSmartHomeStudio(r, undefined, "ha")}
                          className="rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-950 dark:text-sky-100 px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                        >
                          {isZh ? "↗ 🩵 HA 工坊" : "↗ 🩵 HA Studio"}
                        </button>
                      )}
                      {!isVirtualShowcaseRemote(r) && (
                        <button
                          type="button"
                          onClick={() => reclaimRemoteToLighting(r)}
                          className="rounded border border-teal-600/45 bg-teal-500/10 hover:bg-teal-500/20 text-teal-900 dark:text-teal-200 px-1.5 py-1 text-[10px] font-bold cursor-pointer"
                        >
                          {isZh ? "↩ 收回" : "↩ L"}
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setSelectedId(r.device_id); setActiveZone(1); setRemoteViewMode("studio"); }}
                      className="shrink-0 rounded border border-teal-600/45 bg-teal-500/15 hover:bg-teal-500/25 text-teal-950 dark:text-teal-100 px-2 py-1 text-[10px] font-extrabold cursor-pointer"
                    >
                      💡 {isZh ? "灯光工坊 →" : "Configure →"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QUICK SURFACE-AWARE PHONE QR POPOVER MODAL (Stencil QR vs Underlying Standard Mi-Light QR) */}
      {areaModalOpen && (
        <div onClick={() => { setEditingAreaStyleId(null); setAreaModalOpen(false); }} className="fixed inset-0 z-[10050] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center overflow-y-auto p-0 sm:p-3">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border-2 bg-card p-4 shadow-2xl space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold">{dtx("areaModalTitle")}</div>
                <div className="text-[11px] text-muted-foreground">{dtx("areaModalSub")}</div>
              </div>
              <Button variant="outline" size="sm" onClick={() => { setEditingAreaStyleId(null); setAreaModalOpen(false); }}>{dtx("closeBtn")} {"\u2715"}</Button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {houseOrg.areas.map((ar) => {
                const IconComp = AREA_ICON_CATALOG[ar.icon || "home"] || AreaIconHome;
                const theme = SHARED_CRYSTAL_THEMES[(ar.accent as AreaAccentKey) || "sky"];
                const isPicking = editingAreaStyleId === ar.id;
                return (
                  <div key={ar.id} className="rounded-xl border bg-muted/25 p-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingAreaStyleId(isPicking ? null : ar.id)}
                        title={isZh ? "\u70b9\u51fb\u66f4\u6362\u56fe\u6807\u4e0e\u4e3b\u9898\u8272" : "Click to customize room icon & theme color"}
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition ${theme.tabActiveCls}`}
                      >
                        <IconComp className="w-4 h-4" />
                      </button>
                      <input
                        type="text"
                        value={ar.name}
                        onChange={(e) => {
                          const nextAreas = houseOrg.areas.map((x) => (x.id === ar.id ? { ...x, name: e.target.value } : x));
                          persistHouseOrg({ ...houseOrg, areas: nextAreas });
                        }}
                        className="flex-1 bg-transparent font-bold text-xs outline-hidden border-b border-transparent focus:border-primary px-1"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingAreaStyleId(isPicking ? null : ar.id)}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded border bg-background hover:bg-accent cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        {isZh ? "\u56fe\u6807" : "Icon"}
                      </button>
                      {houseOrg.areas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextAreas = houseOrg.areas.filter((x) => x.id !== ar.id);
                            if (selectedAreaId === ar.id) setSelectedAreaId("all");
                            persistHouseOrg({ ...houseOrg, areas: nextAreas });
                          }}
                          className="text-[11px] text-rose-600 hover:underline font-bold cursor-pointer px-1"
                        >
                          {"\u2715"}
                        </button>
                      )}
                    </div>

                    {isPicking && (
                      <div className="rounded-lg border bg-background p-2 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-muted-foreground">{isZh ? "\u4e3b\u9898\u914d\u8272" : "Space Accent"}</span>
                          <div className="flex items-center gap-1.5">
                            {(Object.keys(AREA_ACCENT_THEMES) as AreaAccentKey[]).map((accKey) => (
                              <button
                                key={accKey}
                                type="button"
                                onClick={() => {
                                  const nextAreas = houseOrg.areas.map((x) => (x.id === ar.id ? { ...x, accent: accKey } : x));
                                  persistHouseOrg({ ...houseOrg, areas: nextAreas });
                                }}
                                className={`h-4 w-4 rounded-full cursor-pointer transition ${AREA_ACCENT_THEMES[accKey].swatchCls} ${ar.accent === accKey ? "ring-2 ring-offset-2 ring-primary scale-110" : "opacity-70 hover:opacity-100"}`}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="grid grid-cols-9 gap-1">
                          {Object.entries(AREA_ICON_CATALOG).map(([iconKey, CandidateIcon]) => {
                            const sel = (ar.icon || "home") === iconKey;
                            return (
                              <button
                                key={iconKey}
                                type="button"
                                title={iconKey}
                                onClick={() => {
                                  const nextAreas = houseOrg.areas.map((x) => (x.id === ar.id ? { ...x, icon: iconKey } : x));
                                  persistHouseOrg({ ...houseOrg, areas: nextAreas });
                                }}
                                className={`h-7 rounded-md border flex items-center justify-center cursor-pointer transition ${sel ? theme.tabActiveCls : "bg-muted/30 hover:bg-accent text-foreground"}`}
                              >
                                <CandidateIcon className="w-3.5 h-3.5" />
                              </button>
                            );
                          })}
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
                value={newAreaDraft}
                onChange={(e) => setNewAreaDraft(e.target.value)}
                placeholder={dtx("areaInputPlaceholder")}
                className="flex-1 h-8 rounded-lg border bg-background px-2.5 text-xs"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newAreaDraft.trim()) {
                    const trimmed = newAreaDraft.trim();
                    const slug = "area_" + Date.now().toString(36);
                    const style = inferAreaStyleFromName(trimmed, slug);
                    persistHouseOrg({ ...houseOrg, areas: [...houseOrg.areas, { id: slug, name: trimmed, icon: style.icon, accent: style.accent }] });
                    setNewAreaDraft("");
                  }
                }}
              />
              <Button
                size="sm"
                onClick={() => {
                  if (!newAreaDraft.trim()) return;
                  const trimmed = newAreaDraft.trim();
                  const slug = "area_" + Date.now().toString(36);
                  const style = inferAreaStyleFromName(trimmed, slug);
                  persistHouseOrg({ ...houseOrg, areas: [...houseOrg.areas, { id: slug, name: trimmed, icon: style.icon, accent: style.accent }] });
                  setNewAreaDraft("");
                }}
              >
                {dtx("areaAddBtn")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {fixturePickerTarget && (
        <ZoneFixtureBrowserModal
          open={Boolean(fixturePickerTarget)}
          onClose={() => setFixturePickerTarget(null)}
          zoneTitle={fixturePickerTarget.title}
          isZh={isZh}
          currentEntries={resolveStackForZone(sharedStacksMap, fixturePickerTarget.devId, fixturePickerTarget.zone, fixturePickerTarget.rType).entries}
          onUpdateEntries={(nextItems) =>
            updateZoneFixtureStack(fixturePickerTarget.devId, fixturePickerTarget.zone, fixturePickerTarget.rType, nextItems)
          }
        />
      )}

      {pairModal && (() => {
        const foundRem = remotes.find((x) => x.device_id === pairModal.sourceDevId);
        const fallbackHex = "0x" + Number(pairModal.sourceDevId).toString(16).toUpperCase().padStart(4, "0");
        const fallbackType = pairModal.overrideType || "fut089";
        const fallbackMaxZ = pairModal.overrideMaxZones || (fallbackType === "fut100" ? 99 : fallbackType === "rgb_cct" ? 4 : 8);
        const srcRem: RegisteredRemote = foundRem || ({
          device_id: pairModal.sourceDevId,
          hex_id: fallbackHex,
          name: pairModal.overrideName || `Fixture ${fallbackHex}`,
          remote_type: fallbackType,
          model_id: fallbackType,
          num_zones: fallbackMaxZ,
          active: true,
        } as any);

        const linkedPhys = srcRem.linked_device_id ? remotes.find((x) => x.device_id === srcRem.linked_device_id) : undefined;
        const baseRem = linkedPhys || srcRem;
        const bridges = getRemoteBridges(baseRem.device_id);
        const zoneBridgeMatch =
          bridges.find((b: any) => Number(b.source_group) === Number(pairModal.zone)) ||
          bridges[0];

        let relayMaster: RegisteredRemote | undefined = undefined;
        let bridgedTargetGroupOverride: number | null = null;
        if (zoneBridgeMatch && !pairModal.overrideType) {
          const tDevId = Number(zoneBridgeMatch.target_device_id);
          const tType = String(zoneBridgeMatch.target_type || baseRem.remote_type);
          const tGrp = Number(zoneBridgeMatch.target_group || pairModal.zone);
          const regTarget = remotes.find((x) => x.device_id === tDevId);
          const tHex = "0x" + tDevId.toString(16).toUpperCase().padStart(4, "0");
          const tAlias = allAliasEntries.find((a) => a.device_id === tDevId && a.zone === tGrp)?.alias;
          relayMaster = regTarget || ({
            device_id: tDevId,
            hex_id: tHex,
            name: tAlias ? `${tAlias} (${tHex})` : `Target Master ${tHex}`,
            remote_type: tType,
            model_id: tType,
            num_zones: tType === "fut100" ? 99 : tType === "rgb_cct" ? 4 : Math.max(8, tGrp),
            active: true,
          } as any);
          if (tGrp > 0 && tGrp !== Number(pairModal.zone)) {
            bridgedTargetGroupOverride = tGrp;
          }
        }

        const effRem = (!pairModal.useOwnId && relayMaster) ? relayMaster : baseRem;

        const isSingleChan = effRem.remote_type === "rgb" || effRem.remote_type === "fut020" || (effRem.num_zones || 0) === 0;
        const maxZ = isSingleChan ? 0 : Math.max(1, effRem.num_zones || 4);
        const rawSelZone = (!pairModal.useOwnId && bridgedTargetGroupOverride !== null)
          ? bridgedTargetGroupOverride
          : pairModal.zone;
        const selZone = isSingleChan ? 0 : Math.min(Math.max(1, rawSelZone), maxZ);
        const isBroadcasting = pairBroadcastEndMs > pairNowMs && pairBroadcastEndMs > 0;
        const remMs = isBroadcasting ? Math.max(0, pairBroadcastEndMs - pairNowMs) : 0;
        const pctLeft = isBroadcasting ? Math.min(100, Math.max(4, Math.round(((pairBroadcastTotalMs - remMs) / pairBroadcastTotalMs) * 100))) : 0;

        const firePairOrUnpair = async () => {
          const isUnp = pairModal.mode === "unpair";
          const totalMs = isUnp ? 3200 : 3500;
          const bursts = isUnp ? 15 : 16;
          setPairDoneMode(null);
          setPairBroadcastTotalMs(totalMs);
          const now = Date.now();
          setPairNowMs(now);
          setPairBroadcastEndMs(now + totalMs);
          try {
            await fetch("/api/remotes/virtual_send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                device_id: effRem.device_id,
                remote_type: effRem.remote_type,
                group_id: selZone,
                action: isUnp ? "unpair_burst" : "pair_burst",
                value: bursts,
              }),
            });
          } catch {}
        };

        const fireQuickTest = async (act: "on" | "off") => {
          try {
            await fetch("/api/remotes/virtual_send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                device_id: effRem.device_id,
                remote_type: effRem.remote_type,
                group_id: isSingleChan ? 0 : selZone,
                action: act,
                value: 0,
              }),
            });
          } catch {}
        };

        const closeWizard = () => {
          if (isBroadcasting) stopPairBroadcast(effRem.device_id, effRem.remote_type);
          setPairDoneMode(null);
          setPairModal(null);
        };

        return (
          <div onClick={closeWizard} className="fixed inset-0 z-[10050] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center overflow-y-auto p-3">
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border-2 bg-card shadow-2xl overflow-hidden flex flex-col">
              <div className={`px-4 py-3 border-b flex items-start justify-between gap-2 ${pairModal.mode === "unpair" ? "bg-rose-500/12 border-rose-500/40" : "bg-emerald-500/12 border-emerald-500/40"}`}>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold">{dtx("linkModalTitle")}</div>
                  <div className="text-[11px] text-muted-foreground">{dtx("linkModalSub")}</div>
                </div>
                <Button variant="outline" size="sm" onClick={closeWizard}>{dtx("closeBtn")} {"\u2715"}</Button>
              </div>

              <div className="p-4 space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isBroadcasting}
                    onClick={() => { setPairDoneMode(null); setPairModal((p) => p ? { ...p, mode: "pair" } : p); }}
                    className={`rounded-xl border-2 p-2.5 text-left transition cursor-pointer ${pairModal.mode === "pair" ? "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100" : "border-border bg-muted/30 opacity-75 hover:opacity-100"}`}
                  >
                    <div className="font-extrabold text-xs">{dtx("linkModePair")}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{dtx("linkModePairSub")}</div>
                  </button>
                  <button
                    type="button"
                    disabled={isBroadcasting}
                    onClick={() => { setPairDoneMode(null); setPairModal((p) => p ? { ...p, mode: "unpair" } : p); }}
                    className={`rounded-xl border-2 p-2.5 text-left transition cursor-pointer ${pairModal.mode === "unpair" ? "border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-100" : "border-border bg-muted/30 opacity-75 hover:opacity-100"}`}
                  >
                    <div className="font-extrabold text-xs">{dtx("linkModeUnpair")}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{dtx("linkModeUnpairSub")}</div>
                  </button>
                </div>

                <div className="rounded-xl border bg-muted/30 p-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-muted-foreground">{dtx("linkTargetLabel")}</span>
                      <span className="font-bold">{effRem.name}</span>
                      <span className="rounded border bg-background px-1.5 py-0.5 font-mono text-[11px] font-bold">{effRem.hex_id}</span>
                      <span className="rounded border bg-violet-500/15 border-violet-500/40 px-1.5 py-0.5 font-mono text-[10px] font-bold">{effRem.remote_type}</span>
                    </div>
                    {relayMaster && (
                      <div className="inline-flex rounded border bg-background p-0.5 gap-0.5">
                        <button
                          type="button"
                          disabled={isBroadcasting}
                          onClick={() => setPairModal((p) => p ? { ...p, useOwnId: false } : p)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${!pairModal.useOwnId ? "backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45" : "text-muted-foreground"}`}
                        >
                          {dtx("linkUseRelayMaster", { hex: relayMaster.hex_id })}
                        </button>
                        <button
                          type="button"
                          disabled={isBroadcasting}
                          onClick={() => setPairModal((p) => p ? { ...p, useOwnId: true } : p)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${pairModal.useOwnId ? "bg-violet-600 text-white" : "text-muted-foreground"}`}
                        >
                          {dtx("linkUseOwnId", { hex: baseRem.hex_id })}
                        </button>
                      </div>
                    )}
                  </div>
                  {relayMaster && !pairModal.useOwnId && (
                    <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                      {dtx("linkRelayNotice", { panel: baseRem.name, phex: baseRem.hex_id, master: relayMaster.name, mhex: relayMaster.hex_id })}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold">{dtx("linkZoneSelectLabel")}</div>
                  {isSingleChan ? (
                    <div className="rounded-lg border bg-muted/25 px-3 py-2 text-[11px] text-muted-foreground font-mono">
                      {dtx("linkSingleChanNote")}
                    </div>
                  ) : (
                    <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {Array.from({ length: maxZ }, (_, idx) => idx + 1).map((z) => {
                        const zAlias = pairZoneLabels[`${effRem.device_id}:${z}`] || allAliasEntries.find((a) => a.device_id === effRem.device_id && a.zone === z)?.alias;
                        const active = selZone === z;
                        const zStack = resolveStackForZone(sharedStacksMap, effRem.device_id, z, effRem.remote_type);
                        const zHw = zStack.entries[0]?.hw;
                        const zQty = zStack.entries.reduce((s, x) => s + x.entry.qty, 0);
                        const zGw = getLiveZoneGatewayItem(effRem.device_id, z);
                        const zAura = computeZoneLivingAura(zGw?.state, isZh);
                        return (
                          <button
                            key={z}
                            type="button"
                            disabled={isBroadcasting}
                            onClick={() => {
                              setPairDoneMode(null);
                              setPairAliasDraft(zAlias || "");
                              setPairModal((p) => (p ? { ...p, zone: z } : p));
                            }}
                            className={`rounded-xl border p-1.5 text-left transition cursor-pointer flex items-center gap-2 ${
                              active
                                ? pairModal.mode === "unpair"
                                  ? "border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-100 ring-1 ring-rose-500/40"
                                  : "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/40"
                                : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 hover:bg-accent"
                            }`}
                          >
                            <div className="relative w-7 h-7 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-0.5 flex items-center justify-center shrink-0">
                              {zHw ? (
                                <img src={zHw.thumb || zHw.imageUrl} alt={zHw.sku} className="w-full h-full object-contain rounded" />
                              ) : (
                                <LampCeiling className="w-3.5 h-3.5" style={{ color: zAura.isOn ? zAura.solidCss : "#94a3b8" }} />
                              )}
                              {zQty > 1 && (
                                <span className="absolute -bottom-1 -right-1 px-1 rounded-full backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 text-[8px] font-extrabold leading-tight">
                                  {zQty}×
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <span className="font-mono font-extrabold text-[11px]">Z{z}</span>
                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: zAura.isOn ? zAura.solidCss : "#64748b" }} />
                              </div>
                              <div className="text-[10px] truncate opacity-85">{zAlias || (isZh ? `${z} 区` : `Zone ${z}`)}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Optional Zone Light Graphic, Name & Role Selector right inside Link Wizard */}
                    {selZone >= 1 && (() => {
                      const curZk = `${effRem.device_id}:${selZone}`;
                      const curProf = houseOrg.zone_profiles[curZk] || { mode: "rgb_cct", area_id: "" };
                      const curLedMeta = getZoneLedMeta(curProf.mode);
                      const curAlias = pairZoneLabels[curZk] || allAliasEntries.find((a) => a.device_id === effRem.device_id && a.zone === selZone)?.alias || "";
                      const curStack = resolveStackForZone(sharedStacksMap, effRem.device_id, selZone, effRem.remote_type);
                      const primaryHw = curStack.entries[0]?.hw;
                      const totalQty = curStack.entries.reduce((s, x) => s + x.entry.qty, 0);

                      const saveZoneAliasInline = async (rawName: string) => {
                        const trimmed = rawName.trim();
                        if (!trimmed) return;
                        setPairZoneLabels((prev) => ({ ...prev, [curZk]: trimmed }));
                        const existingGw = getLiveZoneGatewayItem(effRem.device_id, selZone);
                        try {
                          if (existingGw?.device?.id) {
                            await fetch(`/aliases/${existingGw.device.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ alias: trimmed }),
                            });
                            dispatchLightState({ type: "UPDATE_LIGHT_NAME", device: existingGw.device, name: trimmed });
                          } else {
                            const pRes = await fetch("/aliases", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                alias: trimmed,
                                device_id: effRem.device_id,
                                device_type: effRem.remote_type === "rgb_cct" && selZone > 4 ? "fut089" : effRem.remote_type,
                                group_id: selZone,
                              }),
                            });
                            const created = pRes.ok ? await pRes.json() : null;
                            if (created?.id) {
                              dispatchLightState({
                                type: "ADD_LIGHT",
                                device: { id: created.id, alias: trimmed, device_id: effRem.device_id, device_type: effRem.remote_type, group_id: selZone },
                              });
                            }
                          }
                          setAllAliasEntries((prev) => {
                            const next = prev.filter((x) => !(x.device_id === effRem.device_id && x.zone === selZone));
                            next.push({ alias: trimmed, device_id: effRem.device_id, zone: selZone, device_type: effRem.remote_type });
                            next.sort((a, b) => a.device_id - b.device_id || a.zone - b.zone);
                            return next;
                          });
                        } catch {}
                      };

                      return (
                        <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {isZh ? `Z${selZone} 灯具图形与角色配置（可选）` : `Z${selZone} Light Graphic & Role (Optional)`}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setFixturePickerTarget({
                                  devId: effRem.device_id,
                                  zone: selZone,
                                  rType: effRem.remote_type,
                                  title: `Z${selZone} · ${curAlias || `Zone ${selZone}`}`,
                                })
                              }
                              className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                            >
                              {primaryHw
                                ? (isZh ? "更换/叠加灯具 (130)" : "Change / Stack Light (130)")
                                : (isZh ? "+ 浏览并选择灯具图形 (130)" : "+ Browse 130 Light Graphics")}
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setFixturePickerTarget({
                                  devId: effRem.device_id,
                                  zone: selZone,
                                  rType: effRem.remote_type,
                                  title: `Z${selZone} · ${curAlias || `Zone ${selZone}`}`,
                                })
                              }
                              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-left cursor-pointer hover:border-rose-400"
                            >
                              <div className="w-8 h-8 rounded bg-white border border-slate-100 p-0.5 flex items-center justify-center shrink-0">
                                {primaryHw ? (
                                  <img src={primaryHw.thumb || primaryHw.imageUrl} alt={primaryHw.sku} className="w-full h-full object-contain" />
                                ) : (
                                  <LampCeiling className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-[11px] font-extrabold text-slate-900 dark:text-slate-100 truncate">
                                  {primaryHw ? `${totalQty > 1 ? `${totalQty}× ` : ""}${primaryHw.sku} ${primaryHw.keySpecs?.power || ""}` : (isZh ? "未选灯具图标" : "No fixture graphic")}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate max-w-[155px]">
                                  {primaryHw ? (isZh ? primaryHw.cleanNameZh || primaryHw.cleanName : primaryHw.cleanName) : (isZh ? "点击选择球泡/筒灯/灯带" : "Click to pick bulb/downlight/strip")}
                                </div>
                              </div>
                            </button>

                            <div className="flex-1 min-w-[150px] flex items-center gap-1">
                              <input
                                type="text"
                                value={pairAliasDraft || curAlias}
                                onChange={(e) => setPairAliasDraft(e.target.value)}
                                onBlur={(e) => {
                                  if (e.target.value.trim() && e.target.value.trim() !== curAlias) {
                                    saveZoneAliasInline(e.target.value);
                                  }
                                }}
                                placeholder={isZh ? `Z${selZone} 分区名称（如：投光灯）` : `Z${selZone} Zone Name (e.g. Spot Light)`}
                                className="flex-1 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                              />
                            </div>
                          </div>

                          <div className={`grid gap-1.5 ${stackHasMultiModeController(curStack.entries) ? "grid-cols-2" : "grid-cols-1"}`}>
                            {stackHasMultiModeController(curStack.entries) && (
                              <select
                                value={curProf.mode || "rgb_cct"}
                                onChange={(e) => setZoneProfileField(effRem.device_id, selZone, { mode: e.target.value as ReceiverLedMode })}
                                className={`h-7 py-0 pl-2 pr-6 leading-tight rounded-md border text-[11px] font-bold cursor-pointer ${curLedMeta.badgeCls}`}
                              >
                                <option value="rgb_cct" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{dtx("ledModeRgbCct")}</option>
                                <option value="rgbw" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{dtx("ledModeRgbw")}</option>
                                <option value="cct" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{dtx("ledModeCct")}</option>
                                <option value="rgb" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{dtx("ledModeRgb")}</option>
                                <option value="dimmer" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{dtx("ledModeDimmer")}</option>
                              </select>
                            )}
                            <select
                              value={curProf.area_id || ""}
                              onChange={(e) => setZoneProfileField(effRem.device_id, selZone, { area_id: e.target.value })}
                              className="h-7 py-0 pl-2 pr-6 leading-tight rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-[11px] font-semibold cursor-pointer"
                            >
                              <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{dtx("areaUnassigned")}</option>
                              {houseOrg.areas.map((ar) => (
                                <option key={ar.id} value={ar.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{ar.name}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })()}
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="rounded-xl border bg-muted/25 p-2.5 space-y-1">
                    <div className="font-bold text-[11px]">{dtx("linkStep1Title")}</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">{dtx("linkStep1Body")}</div>
                  </div>
                  <div className="rounded-xl border bg-muted/25 p-2.5 space-y-1">
                    <div className="font-bold text-[11px]">{dtx("linkStep2Title")}</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">
                      {pairModal.mode === "unpair" ? dtx("linkStep2BodyUnpair") : dtx("linkStep2BodyPair")}
                    </div>
                  </div>
                </div>

                {isBroadcasting ? (
                  <div className={`rounded-xl border-2 p-3 space-y-2 ${pairModal.mode === "unpair" ? "border-rose-500/60 bg-rose-500/10" : "border-emerald-500/60 bg-emerald-500/10"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs animate-pulse">
                        {pairModal.mode === "unpair"
                          ? dtx("linkBroadcastingUnpair", { hex: effRem.hex_id, z: selZone })
                          : dtx("linkBroadcastingPair", { hex: effRem.hex_id, z: selZone })}
                      </span>
                      <span className="font-mono font-extrabold text-xs">{(remMs / 1000).toFixed(1)}s</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-background/80 overflow-hidden border">
                      <div
                        className={`h-full transition-all duration-75 ${pairModal.mode === "unpair" ? "bg-rose-500" : "bg-emerald-500"}`}
                        style={{ width: `${pctLeft}%` }}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button size="sm" variant="destructive" onClick={() => stopPairBroadcast(effRem.device_id, effRem.remote_type)}>
                        {dtx("linkStopBtn")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Button
                      className={`w-full font-extrabold text-white cursor-pointer ${pairModal.mode === "unpair" ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"}`}
                      onClick={firePairOrUnpair}
                    >
                      {pairModal.mode === "unpair" ? dtx("linkStartUnpairBtn") : dtx("linkStartPairBtn")}
                    </Button>
                    {pairDoneMode && (
                      <div className="rounded-xl border bg-muted/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold">
                          {pairDoneMode === "unpair" ? dtx("linkDoneUnpair") : dtx("linkDonePair")}
                        </span>
                        {pairDoneMode === "pair" && (
                          <div className="flex items-center gap-1.5">
                            <Button size="sm" className="h-7 text-xs backdrop-blur-sm bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45 shadow-2xs" onClick={() => fireQuickTest("on")}>
                              {dtx("linkTestOnBtn")}
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => fireQuickTest("off")}>
                              {dtx("linkTestOffBtn")}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {qrPopover && (() => {
        const qRem = remotes.find((r) => r.device_id === qrPopover.devId);
        if (!qRem) return null;
        const qSpec = resolveStencilSpec(qRem, window.MiBoxerCatalog, studioMetaMap);
        const qShell = String(qSpec.baseMod?.id || "B8");
        const qIsSt = Boolean(qSpec.effFacia || String(qRem.visual_model || "").startsWith("CUST_"));
        const qSurf = qIsSt ? qrPopover.surface : "raw";
        const qUrl = buildWebRemoteUrl(qRem, qSurf);
        const qrSvg = buildScannableQrSvg(qUrl, 168);
        return (
          <div onClick={() => setQrPopover(null)} className="fixed inset-0 z-[10050] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center overflow-y-auto p-4">
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border-2 bg-card p-4 shadow-2xl space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold">{qSurf === "stencil" ? qRem.name : dtx("underVirtTitle", { shell: qShell })}</div>
                  <div className="text-[11px] text-muted-foreground">{qSurf === "stencil" ? dtx("spotQrStencilTitle") : dtx("spotQrRawTitle", { shell: qShell })}</div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setQrPopover(null)}>{dtx("closeBtn")} {"\u2715"}</Button>
              </div>
              {qIsSt && (
                <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/40 p-1">
                  <button
                    type="button"
                    onClick={() => setQrPopover({ devId: qRem.device_id, surface: "stencil" })}
                    className={`py-1 rounded text-xs font-bold cursor-pointer ${qSurf === "stencil" ? "bg-cyan-700 text-white" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {dtx("kioskStencilBadge")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrPopover({ devId: qRem.device_id, surface: "raw" })}
                    className={`py-1 rounded text-xs font-bold cursor-pointer ${qSurf === "raw" ? "bg-sky-700 text-white" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {dtx("kioskStandardBadge")} ({qShell})
                  </button>
                </div>
              )}
              <div className="flex flex-col items-center justify-center rounded-xl border bg-white p-3" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <div className="text-[11px] text-muted-foreground text-center leading-snug">{dtx("spotQrHint")}</div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <Input readOnly value={qUrl} className="h-8 text-[11px] font-mono" onClick={(e) => (e.target as HTMLInputElement).select()}  name="mlh_rem_field_4" aria-label="Remote control input"/>
                <Button size="sm" onClick={() => window.open(qUrl, "_blank")}>{dtx("spotOpenWebBtn")}</Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* COMPACT, ZERO-SCROLL, READ-ONLY REMOTE VIEW MODAL (Single Blue Peel Bar + Live QR + Dual Readout) */}
      {inspectedRemote && (() => {
        const spRole = classifyRemoteRole(inspectedRemote);
        const spLog = tileSurfaceLog[inspectedRemote.device_id] || {};
        const spStencilMsg = spLog.stencil ? (isZh ? spLog.stencil.zh : spLog.stencil.en) : "";
        const spRawMsg = spLog.raw ? (isZh ? spLog.raw.zh : spLog.raw.en) : "";
        const spSpec = resolveStencilSpec(inspectedRemote, window.MiBoxerCatalog, studioMetaMap);
        const spShell = String(spSpec.baseMod?.id || "B8");
        const spCanStEdit = Boolean((window.MiBoxerCatalog as any)?.isStencilEditable ? (window.MiBoxerCatalog as any).isStencilEditable(spShell) : false);
        const spIsStencil = spCanStEdit && Boolean(spSpec.effFacia || String(inspectedRemote.visual_model || "").startsWith("CUST_"));
        const spPeel = tilePeelMap[inspectedRemote.device_id] ?? 0;
        const spQrSurface: "stencil" | "raw" = spIsStencil && spPeel < 55 ? "stencil" : "raw";
        const spQrUrl = buildWebRemoteUrl(inspectedRemote, spQrSurface);
        const spQrSvg = buildScannableQrSvg(spQrUrl, 96);
        const spTz = normalizeTouchZones(spSpec.effTz);
        const segParts: string[] = [];
        if (spTz.hue_ring?.enabled) segParts.push(`Ring (${spTz.hue_ring.segments})`);
        if (spTz.cct_bar?.enabled) segParts.push(`CCT (${spTz.cct_bar.segments})`);
        if (spTz.bri_bar?.enabled) segParts.push(`Bri (${spTz.bri_bar.segments})`);
        if (spTz.sat_bar?.enabled) segParts.push(`Sat (${spTz.sat_bar.segments})`);
        const g = inspectedRemote.gestures;
        const gParts = [isZh ? "\u5355\u51fb" : "1x", g?.double ? (isZh ? "\u53cc\u51fb" : "2x") : "", g?.triple ? (isZh ? "\u4e09\u51fb" : "3x") : "", g?.long !== false ? (isZh ? "\u957f\u6309" : "Hold") : ""].filter(Boolean).join(" \u00B7 ");

        return (
          <div
            onClick={() => setInspectedId(null)}
            className="fixed inset-0 z-[10050] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center overflow-y-auto p-3"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-t-2 sm:border-2 bg-card shadow-2xl flex flex-col mb-safe-bottom"
            >
              <div className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${spRole.headerBannerCls}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${spRole.dotCls}`} />
                    <h2 className="text-sm sm:text-base font-extrabold truncate">{inspectedRemote.name}</h2>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${spRole.pillCls}`}>{spRole.shortLabel}</span>
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border bg-background/70">{inspectedRemote.hex_id}</span>
                    {hasSharedCctSatSlider(inspectedRemote, spShell) && (() => {
                      const wm = remoteWorkModeMap[inspectedRemote.device_id] || "white";
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            const next = wm === "white" ? "color" : "white";
                            syncRemoteWorkingMode(inspectedRemote.device_id, next);
                            if (next === "white") sendVirtualTx("set_white", 0, undefined, inspectedRemote); else sendVirtualTx("hue", lastHueByDevRef.current[inspectedRemote.device_id] ?? 330, undefined, inspectedRemote);
                          }}
                          title={wm === "white" ? dtx("wmWhiteTip") : dtx("wmColorTip")}
                          className={`text-[11px] font-bold px-2 py-0.5 rounded border cursor-pointer ${
                            wm === "color"
                              ? "bg-cyan-500/25 border-cyan-500/55 text-fuchsia-950 dark:text-fuchsia-100"
                              : "bg-amber-500/25 border-amber-500/55 text-teal-950 dark:text-teal-100"
                          }`}
                        >
                          {wm === "color" ? dtx("wmColorBadge") : dtx("wmWhiteBadge")}
                        </button>
                      );
                    })()}
                  </div>
                  <p className="text-[11px] opacity-80">{dtx("spotSubtitle")}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setInspectedId(null)}>
                  {dtx("closeBtn")} {"\u2715"}
                </Button>
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                {/* Left Stage: ONLY the native blue Peel Bar from mountPeelableStage (no duplicate top peel pill!) */}
                <div className="md:col-span-5 rounded-xl border bg-muted/20 p-3 flex flex-col items-center justify-center">
                  <div ref={spotlightStageRef} className="w-full flex items-center justify-center" />
                </div>

                {/* Right Read-Only Summary + Scannable Phone QR + Studio Launcher (Zero Edit Popups here!) */}
                <div className="md:col-span-7 flex flex-col gap-3">
                  <div className="rounded-xl border bg-background p-3 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{dtx("spotDualInterp")}</div>
                    {spIsStencil && (
                      <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5">
                        <div className="text-[10px] font-bold text-fuchsia-950 dark:text-fuchsia-200">{dtx("spotStencilBox")}</div>
                        <div className="text-xs font-mono font-semibold truncate">{spStencilMsg || dtx("spotNoPressYet")}</div>
                      </div>
                    )}
                    <div className={`rounded-lg border px-2.5 py-1.5 ${(remoteWorkModeMap[inspectedRemote.device_id] === "color" && hasSharedCctSatSlider(inspectedRemote)) ? "border-cyan-500/50 bg-cyan-500/15" : hasSharedCctSatSlider(inspectedRemote) ? "border-amber-500/45 bg-amber-500/12" : "border-violet-500/40 bg-violet-500/10"}`}>
                      <div className={`text-[10px] font-bold ${(remoteWorkModeMap[inspectedRemote.device_id] === "color" && hasSharedCctSatSlider(inspectedRemote)) ? "text-fuchsia-950 dark:text-fuchsia-200" : hasSharedCctSatSlider(inspectedRemote) ? "text-amber-950 dark:text-amber-200" : "text-violet-950 dark:text-violet-200"}`}>{dtx("spotRawBox")}</div>
                      <div className="text-xs font-mono font-semibold truncate">{spRawMsg || dtx("spotNoPressYet")}</div>
                    </div>
                  </div>

                  {/* Scannable Phone/Tablet Web Remote QR Card (switches automatically between Stencil QR & Standard QR!) */}
                  <div className="rounded-xl border bg-background p-3 flex items-center gap-3">
                    <div className="shrink-0 rounded-lg border bg-white p-1.5" dangerouslySetInnerHTML={{ __html: spQrSvg }} />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-bold">{spQrSurface === "stencil" ? dtx("spotQrStencilTitle") : dtx("spotQrRawTitle", { shell: spShell })}</span>
                        {spIsStencil && (
                          <div className="inline-flex rounded border bg-muted/40 p-0.5 gap-0.5">
                            <button
                              type="button"
                              onClick={() => { setTilePeelMap((p) => ({ ...p, [inspectedRemote.device_id]: 0 })); spotlightCtrlRef.current?.setPeel?.(0); }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${spQrSurface === "stencil" ? "bg-cyan-700 text-white" : "text-muted-foreground"}`}
                            >
                              {dtx("kioskStencilBadge")}
                            </button>
                            <button
                              type="button"
                              onClick={() => { setTilePeelMap((p) => ({ ...p, [inspectedRemote.device_id]: 100 })); spotlightCtrlRef.current?.setPeel?.(100); }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${spQrSurface === "raw" ? "bg-violet-600 text-white" : "text-muted-foreground"}`}
                            >
                              {dtx("kioskStandardBadge")}
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground leading-snug">{dtx("spotQrHint")}</div>
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => window.open(spQrUrl, "_blank")}>
                          {dtx("spotOpenWebBtn")}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Read-Only Setup Summary + Single Edit-in-Studio Action */}
                  <div className="rounded-xl border bg-muted/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div><b>{dtx("spotSegments")}</b> <span className="font-mono">{segParts.length > 0 ? segParts.join(" \u00B7 ") : dtx("spotSegmentsNone")}</span></div>
                      <div><b>{dtx("spotGestures")}</b> <span className="font-mono">{gParts}</span> {"\u00B7"} <span className="text-muted-foreground">{spRole.detailLabel}</span></div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={houseOrg.remote_areas[String(inspectedRemote.device_id)] || ""}
                        onChange={(e) => setRemoteAreaField(inspectedRemote.device_id, e.target.value)}
                        className="h-8 py-0 pl-2.5 pr-7 leading-tight rounded-md border bg-background text-xs font-semibold cursor-pointer"
                        title={dtx("areaAssignLabel")}
                      >
                        <option value="">{dtx("areaAssignLabel")} {dtx("areaUnassigned")}</option>
                        {houseOrg.areas.map((ar) => (
                          <option key={ar.id} value={ar.id}>{dtx("areaAssignLabel")} {ar.name}</option>
                        ))}
                      </select>
                      {!isVirtualShowcaseRemote(inspectedRemote) && (
                        <Button
                          size="sm"
                          variant="outline"
                          data-promote-studio-btn="1"
                          className={inspectedRemote.studio_ready ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-950 dark:text-cyan-100" : ""}
                          onClick={() => toggleStudioPromote(inspectedRemote)}
                        >
                          {inspectedRemote.studio_ready
                            ? (isZh ? "已推送至 Studio（取消）" : "Studio Ready (Toggle)")
                            : (isZh ? "推送至智能家居 Studio" : "Promote to Smart Home Studio")}
                        </Button>
                      )}
                      {!isVirtualShowcaseRemote(inspectedRemote) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-950 dark:text-emerald-100"
                          onClick={() => openPairModalFor(inspectedRemote.device_id, 1)}
                        >
                          {dtx("linkModalBtn")}
                        </Button>
                      )}
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedId(inspectedRemote.device_id);
                        setActiveZone(1);
                        setInspectedId(null);
                        setRemoteViewMode("studio");
                      }}
                    >
                      {dtx("spotFullStudioBtn")}
                    </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

            {/* =================================================================== */}
      {/* DEDICATED CUSTOM STENCILS WORKSPACE (WIP Drafts vs Active Read-Only)*/}
      {/* =================================================================== */}
      {remoteViewMode === "stencils" && (() => {
        const Cat = (window as any).MiBoxerCatalog;
        const lifecycleMap = getUnifiedLifecycleMap();

        const setRemoteLifecycle = async (rem: RegisteredRemote, nextState: "wip" | "active") => {
          await setRemoteLifecycleStage(rem.device_id, nextState);
          toast({
            title: nextState === "active"
              ? (isZh ? `「${rem.name}」已设为在用 (只读保护)` : `"${rem.name}" Promoted to Active (Read-Only)`)
              : (isZh ? `「${rem.name}」已转为 WIP 沙盒草稿` : `"${rem.name}" Moved to WIP Sandbox for Editing`),
          });
        };

        const stencilRemotes = remotes.filter((r) => {
          if (isVirtualShowcaseRemote(r) && !hasActiveShPlugin) return false;
          const mId = String(r.visual_model || r.model || "");
          const capOk = Cat?.isStencilEditable ? Boolean(Cat.isStencilEditable(mId)) : (Cat?.isStencilCapable ? Boolean(Cat.isStencilCapable(mId)) : Boolean(Cat?.isCapacitiveFlatPanel?.(mId)));
          if (!capOk) return false;
          return hasCustomStencil(r) || isVirtualShowcaseRemote(r);
        });
        const categorized = stencilRemotes.map((r) => {
          const explicit = lifecycleMap[String(r.device_id)];
          const isSh = isSmartHomeManagedRemote(r);
          const shIsWip = isSh && (explicit === "wip" || (isVirtualShowcaseRemote(r) && !r.linked_device_id && explicit !== "active" && explicit !== "promoted_sh"));
          const life: "wip" | "active" = explicit === "wip" || shIsWip ? "wip" : (isSh || explicit === "active" || explicit === "promoted_sh") ? "active" : "wip";
          const readiness = evaluateRemoteReadiness(r);
          return { rem: r, life, isSh, shIsWip, readiness };
        });

        const visibleCards = categorized.filter((item) => {
          if (stencilTabFilter === "all") return true;
          return item.life === stencilTabFilter;
        });

        const wipLCount  = categorized.filter((x) => !x.isSh && x.life === "wip").length;
        const actLCount  = categorized.filter((x) => !x.isSh && x.life === "active").length;
        const wipShCount = categorized.filter((x) => x.isSh && x.life === "wip").length;
        const actShCount = categorized.filter((x) => x.isSh && x.life === "active").length;
        const wipTotal   = wipLCount + wipShCount;
        const actTotal   = actLCount + actShCount;

        const quickCreateForUsage = (shellId: string, usageTitle: string) => {
          setWizScope("lighting");
          setWizStencilFilter("lighting");
          openConfigurator("add");
          setTimeout(() => {
            const mod = catalogModels.find((m: any) => m.id === shellId && !m.isCustom);
            if (mod) {
              setWModel(mod.id);
              setWProto(mod.proto);
              setWZones(mod.zones || 4);
              setWName(usageTitle);
            }
          }, 30);
        };

        return (
          <div className="space-y-3">
            {/* Filter Tabs + 4-Way Visual Color Legend */}
            <div className={`rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2 ${CRYSTAL_DOCK_BAR_CLS}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStencilTabFilter("wip")}
                  className={`min-h-[34px] inline-flex items-center whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition border ${
                    stencilTabFilter === "wip"
                      ? "backdrop-blur-md bg-cyan-500/18 text-cyan-950 dark:text-cyan-100 border-cyan-600/55 dark:border-cyan-400/50 shadow-2xs"
                      : "bg-white/75 dark:bg-slate-900/75 border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  ✏️ {isZh ? (String(navigator.language||"").toLowerCase().includes("hant") ? `設計草稿 (${wipTotal})` : `设计草稿 (${wipTotal})`) : `Draft Stencils (${wipTotal})`}
                </button>
                <button
                  type="button"
                  onClick={() => setStencilTabFilter("active")}
                  className={`min-h-[34px] inline-flex items-center whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition border ${
                    stencilTabFilter === "active"
                      ? "backdrop-blur-sm bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs shadow-2xs"
                      : "bg-white/75 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  ✅ {isZh ? `已核验在用 · 只读 (${actTotal})` : `Active Validated · Read-Only (${actTotal})`}
                </button>
                <button
                  type="button"
                  onClick={() => setStencilTabFilter("all")}
                  className={`min-h-[34px] inline-flex items-center whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition border ${
                    stencilTabFilter === "all"
                      ? "backdrop-blur-md bg-slate-500/14 text-slate-800 dark:bg-slate-800/80 dark:text-cyan-100 border-slate-400/40 dark:border-cyan-400/40"
                      : "bg-white/60 dark:bg-slate-900/75 border-slate-200 dark:border-slate-700/70 text-muted-foreground"
                  }`}
                >
                  {isZh ? `全部 (${categorized.length})` : `All (${categorized.length})`}
                </button>
              </div>

              {/* 4-Way Tile Color Key */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                <span className="px-2 py-0.5 rounded-md border border-dashed border-cyan-600/80 dark:border-cyan-400/70 bg-cyan-500/12 text-cyan-950 dark:text-cyan-200" title={isZh ? "仅在虚拟空间测试，待核验上线" : "Virtual sandbox testing; complete 3/3 checklist to activate"}>
                  💡 {isZh ? "灯光贴膜草稿" : "Lighting Drafts"} ({wipLCount})
                </span>
                <span className="px-2 py-0.5 rounded-md border-2 border-teal-600 bg-teal-500/15 text-teal-900 dark:text-teal-100" title={isZh ? "已通过核验，2.4GHz 实时控灯，只读保护" : "Pre-flight validated, driving live 2.4GHz lights, read-only protected"}>
                  ✅ {isZh ? "在用控灯贴膜" : "Live Lighting"} ({actLCount})
                </span>
                {hasActiveShPlugin && (
                  <>
                    <span className="px-2 py-0.5 rounded-md border border-dashed border-blue-500 bg-blue-500/12 text-blue-900 dark:text-blue-200">
                      🏠 {isZh ? "智能家居草稿 (HB/HA)" : "Smart Home Drafts"} ({wipShCount})
                    </span>
                    <span className="px-2 py-0.5 rounded-md border-2 border-blue-600 bg-blue-600/15 text-blue-950 dark:text-blue-100">
                      🏠 {isZh ? "在用智能家居贴膜" : "Live Smart Home"} ({actShCount})
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* 4 Pure-Lighting Quick Blueprints */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {[
                { shell: "B4", icon: "💡", title: isZh ? "多路房间纯灯光贴膜" : "Multi-Group Room Lighting", sub: isZh ? "1–4 路房间灯组开关 (B1–B4)" : "Clean 1, 2, 3 or 4 room light switches" },
                { shell: "B4", icon: "🎚️", title: isZh ? "双滑条调光 + 冷暖色温" : "Dual Dimmer + Kelvin CCT", sub: isZh ? "5–100% 亮度与 2700–6500K 色温滑条" : "Brightness + 2700–6500K CCT bar + 4 rooms" },
                { shell: "B0", icon: "🌙", title: isZh ? "主卧昼夜节律与夜灯" : "Bedside Circadian & Nightlight", sub: isZh ? "B0 六段色温环、阅读与 1% 微光" : "B0 6-Kelvin circadian ring & 1% night glow" },
                { shell: "B8", icon: "🏛️", title: isZh ? "全屋 8 分区纯灯光总控" : "8-Zone Residence Lighting Master", sub: isZh ? "B8 八房间灯组 + 色温氛围场景" : "B8 8-room lighting console + Kelvin scenes" },
              ].map((u, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => quickCreateForUsage(u.shell, u.title)}
                  className="rounded-xl border border-dashed border-teal-600/40 bg-white/80 dark:bg-slate-900/70 hover:border-teal-600 hover:bg-teal-500/[0.05] p-2.5 text-left cursor-pointer transition flex items-start gap-2"
                >
                  <span className="text-lg shrink-0">{u.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate text-teal-950 dark:text-teal-100">+ {u.title}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 leading-snug truncate">{u.sub}</div>
                  </div>
                </button>
              ))}
            </div>

            {/* 4-Way Color-Coded Stencil Cards with WIP Readiness Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {visibleCards.map(({ rem, life, isSh, shIsWip, readiness }) => {
                const rawShell = String(getShellFamily(rem) || rem.visual_model || "B8");
                const cleanBaseMatch = rawShell.toUpperCase().match(/\b(FUT\d+[A-Z]*|B[0-8]|T[1-4]|K[1-8]|S[12]|P[0-3])\b/);
                const cleanShell = cleanBaseMatch ? cleanBaseMatch[1] : rawShell.replace(/^CUST_/i, "").split("_")[0];
                const mod =
                  catalogModels.find((m: any) => String(m.id).toUpperCase() === cleanShell.toUpperCase()) ||
                  catalogModels.find((m: any) => m.id === rem.visual_model) ||
                  catalogModels[0];
                const rFacia = lookupRemoteFacia(rem);
                const fitSvg = (raw: string) =>
                  String(raw || "").replace(/<svg\b([^>]*)>/i, (_all, attrs) => {
                    const cleaned = String(attrs || "").replace(/\s(?:width|height)="[^"]*"/gi, "");
                    return `<svg${cleaned} style="max-height:218px;max-width:100%;width:auto;height:auto;display:block">`;
                  });

                const cardSvg =
                  mod && Cat
                    ? fitSvg(
                        Cat.renderModelSvg(
                          { ...mod, isCustom: true, facia: rFacia, touch_zones: rem.touch_zones, touchZones: rem.touch_zones },
                          { size: "large", uid: `st_tab_${rem.device_id}`, facia: rFacia, touchZones: rem.touch_zones }
                        )
                      )
                    : "";

                const bareSvg =
                  mod && Cat
                    ? fitSvg(
                        Cat.renderModelSvg(
                          { ...mod, isCustom: false, facia: undefined },
                          { size: "large", uid: `st_bare_${rem.device_id}` }
                        )
                      )
                    : "";

                const isHant = isZh && String(typeof navigator !== "undefined" ? navigator.language : "").toLowerCase().includes("hant");
                const tr3 = (en: string, hans: string, hant: string) => (!isZh ? en : (isHant ? hant : hans));

                const cardPeel = Number(tilePeelMap[rem.device_id] || 0);
                const glowKey = `glow_${rem.device_id}`;
                const cardGlow = Number(tilePeelMap[glowKey as any] || 0) === 1;

                const shPlat = getPromotedPlatformFor(rem); // "hb" | "ha"
                const isReadOnlyActive = !isSh && life === "active";

                const tileCls = isSh
                  ? (shPlat === "ha"
                      ? (shIsWip
                          ? "border-2 border-dashed border-sky-400/80 bg-gradient-to-b from-sky-50/70 to-white/85 dark:from-sky-950/30 dark:to-slate-900/75 backdrop-blur-md"
                          : "border-2 border-sky-600/75 bg-gradient-to-b from-sky-500/[0.08] to-white/85 dark:from-sky-950/35 dark:to-slate-900/75 backdrop-blur-md")
                      : (shIsWip
                          ? "border-2 border-dashed border-blue-400/80 bg-gradient-to-b from-blue-50/70 to-white/85 dark:from-blue-950/30 dark:to-slate-900/75 backdrop-blur-md"
                          : "border-2 border-blue-600/75 bg-gradient-to-b from-blue-500/[0.08] to-white/85 dark:from-blue-950/35 dark:to-slate-900/75 backdrop-blur-md"))
                  : isReadOnlyActive
                  ? "border-2 border-teal-600/75 bg-gradient-to-b from-teal-500/[0.08] to-white/85 dark:from-teal-950/35 dark:to-slate-900/75 backdrop-blur-md"
                  : "border-2 border-dashed border-cyan-600/75 dark:border-cyan-400/65 bg-gradient-to-b from-cyan-500/[0.08] to-white/85 dark:from-cyan-950/35 dark:to-slate-900/75 backdrop-blur-md";

                const badgeCls = isSh
                  ? (shPlat === "ha"
                      ? "bg-sky-500/15 text-sky-900 dark:text-sky-200 border-sky-500/45"
                      : "bg-blue-500/15 text-blue-900 dark:text-blue-200 border-blue-500/45")
                  : isReadOnlyActive
                  ? "backdrop-blur-md bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs"
                  : "backdrop-blur-md bg-cyan-500/16 text-cyan-950 dark:bg-cyan-500/20 dark:text-cyan-200 border-cyan-600/50 dark:border-cyan-400/50 shadow-2xs";

                const badgeText = isSh
                  ? (shPlat === "ha"
                      ? (shIsWip ? tr3("🩵 HA Smart Draft", "🩵 HA 智能草稿", "🩵 HA 智慧草稿") : tr3("🩵 Home Assistant", "🩵 HA 在用贴膜", "🩵 HA 在用貼膜"))
                      : (shIsWip ? tr3("💙 HB Smart Draft", "💙 HB 智能草稿", "💙 HB 智慧草稿") : tr3("💙 Homebridge", "💙 HB 在用贴膜", "💙 HB 在用貼膜")))
                  : isReadOnlyActive
                  ? tr3("✅ Live Lighting", "✅ 实时控灯已锁定", "✅ 即時控燈已鎖定")
                  : tr3(`💡 Lighting Draft (${readiness.done}/3)`, `💡 灯光草稿 (${readiness.done}/3)`, `💡 燈光草稿 (${readiness.done}/3)`);

                const cut = cardPeel * 1.45;
                const peelClip =
                  cardPeel <= 1
                    ? "none"
                    : `polygon(0% 0%, ${Math.max(0, 100 - cut)}% 0%, 100% ${Math.min(100, cut)}%, 100% 100%, 0% 100%)`;
                const curlGrad =
                  cardPeel <= 1
                    ? "none"
                    : `linear-gradient(225deg, transparent ${Math.max(0, cut * 0.66 - 3)}%, rgba(255,255,255,0.88) ${cut * 0.66}%, rgba(14,165,233,0.32) ${cut * 0.66 + 2.5}%, rgba(15,23,42,0.24) ${cut * 0.66 + 4.5}%, transparent ${cut * 0.66 + 8}%)`;

                return (
                  <div key={rem.device_id} className={`rounded-2xl p-3 flex flex-col justify-between gap-2.5 shadow-xs transition ${tileCls}`}>
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="lg-pill px-2.5 py-0.5 rounded-full backdrop-blur-md bg-white/75 text-slate-800 border border-white/85 dark:bg-slate-800/75 dark:text-cyan-100 dark:border-cyan-300/30 font-mono text-[10px] font-extrabold" title={Cat?.getModelHardwareTruth?.(cleanShell)?.silentZoneLatchPads ? "Silent zone latch pads (0 RF on 1..N/All)" : undefined}>
                        {tr3(`Shell: ${cleanShell}`, `底座: ${cleanShell}`, `底座: ${cleanShell}`)}
                        {Cat?.getModelHardwareTruth?.(cleanShell)?.silentZoneLatchPads && (
                          <span className="ml-1 text-cyan-700 dark:text-cyan-300">
                            · {rFacia?.panelMode === "dedicated_panel" || rFacia?.zoneAgnostic ? "A·0-8" : `B·1-${Number(rFacia?.activeRoomCount || 4)}`}
                          </span>
                        )}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badgeCls}`}>
                        {badgeText}
                      </span>
                    </div>

                    {/* Uncropped Full-Frame Stencil Stage with 1-Click Peel-Back & Strontium-Aluminate Night-Glow Showcase! */}
                    <div
                      className={`relative h-64 w-full rounded-xl border transition-all flex flex-col items-center justify-between p-2 overflow-hidden ${
                        cardGlow
                          ? "bg-slate-950 border-teal-400/50 shadow-[inset_0_0_26px_rgba(45,212,191,0.22)]"
                          : "bg-slate-100/70 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800"
                      }`}
                    >
                      {/* Top Interactive Showcase Controls: 1-Click Peel + Slider + 1-Click Night Glow */}
                      <div className="z-20 w-full flex items-center justify-between gap-1.5 px-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setTilePeelMap((p) => ({ ...p, [rem.device_id]: cardPeel >= 45 ? 0 : 62 }))}
                            className={`lg-pill px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer transition ${
                              cardPeel > 0
                                ? "bg-cyan-600 text-white border-cyan-400"
                                : cardGlow
                                ? "backdrop-blur-md bg-slate-900/85 text-teal-200 border-teal-400/45 hover:bg-slate-800"
                                : "backdrop-blur-md bg-white/80 text-slate-800 border-white/85 hover:bg-white dark:bg-slate-800/75 dark:text-cyan-100 dark:border-cyan-300/30 dark:hover:bg-slate-700/80"
                            }`}
                            title={tr3("Peel back custom stencil to inspect bare factory hardware underneath", "揭开定制贴膜透视底层原厂面板", "揭開自訂貼膜透視底層原廠面板")}
                          >
                            🩹 {cardPeel > 0 ? `${Math.round(cardPeel)}%` : tr3("Peel", "揭膜", "揭膜")}
                          </button>
                          {cardPeel > 0 && (
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={cardPeel}
                              onChange={(e) => setTilePeelMap((p) => ({ ...p, [rem.device_id]: Number(e.target.value) }))}
                              className="w-14 h-1.5 accent-sky-500 cursor-pointer"
                            />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setTilePeelMap((p) => ({ ...p, [glowKey]: cardGlow ? 0 : 1 }))}
                          className={`lg-pill px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer transition ${
                            cardGlow
                              ? "bg-teal-500 text-slate-950 border-teal-300 shadow-[0_0_10px_rgba(45,212,191,0.6)]"
                              : "backdrop-blur-md bg-white/80 text-slate-800 border-white/85 hover:bg-white dark:bg-slate-800/75 dark:text-cyan-100 dark:border-cyan-300/30 dark:hover:bg-slate-700/80"
                          }`}
                          title={tr3("Preview Strontium-Aluminate glow-in-the-dark cutouts", "预览夜光镂空暗室发光效果", "預覽夜光鏤空暗室發光效果")}
                        >
                          🌙 {cardGlow ? tr3("Glow ON", "夜光开", "夜光開") : tr3("Night Glow", "夜光", "夜光")}
                        </button>
                      </div>

                      {/* Dual-Layer Peel Stack (Bare Factory Hardware Underneath + Custom Stencil Overlay on Top) */}
                      <div className="relative flex-1 w-full flex items-center justify-center my-0.5">
                        {cardPeel > 0 && bareSvg && (
                          <div
                            className="absolute inset-0 flex items-center justify-center opacity-90 saturate-75"
                            dangerouslySetInnerHTML={{ __html: bareSvg }}
                          />
                        )}
                        <div
                          className="relative z-10 w-full h-full flex items-center justify-center transition-all duration-150"
                          style={{
                            clipPath: peelClip,
                            filter: cardGlow
                              ? "brightness(0.9) contrast(1.22) drop-shadow(0 0 7px rgba(74,222,128,0.68)) drop-shadow(0 0 15px rgba(45,212,191,0.42))"
                              : "drop-shadow(0 6px 12px rgba(15,23,42,0.14))",
                          }}
                          dangerouslySetInnerHTML={{ __html: cardSvg }}
                        />
                        {cardPeel > 1 && (
                          <div className="pointer-events-none absolute inset-0 z-20" style={{ background: curlGrad }} />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-1">
                        <div className="text-xs font-extrabold truncate">{rem.name.replace(/^\[(Showcase|Template)\]\s*/i, "")}</div>
                        <div className="text-[10px] font-mono text-muted-foreground shrink-0">{rem.hex_id} · {rem.num_zones}Z</div>
                      </div>

                      {/* At-a-glance Status / Readiness Strip */}
                      {!isSh && !isReadOnlyActive && (
                        <div className="rounded-lg border border-cyan-500/35 bg-cyan-500/[0.08] px-2 py-1.5 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-cyan-950 dark:text-cyan-200">
                              {tr3(`Setup ${readiness.done}/3`, `配置进度 ${readiness.done}/3`, `設定進度 ${readiness.done}/3`)}
                            </span>
                            <span className="text-cyan-800 dark:text-cyan-300 truncate ml-1">{readiness.nextTodo}</span>
                          </div>
                          <div className="flex items-center gap-1 text-[9.5px] font-semibold">
                            <span className={`px-1.5 py-0.2 rounded ${readiness.hwOk ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-200" : "bg-slate-200 dark:bg-slate-800 text-slate-600"}`}>
                              {readiness.hwOk ? "✓" : "1."} {tr3("Zones", "灯组", "燈組")}
                            </span>
                            <span className={`px-1.5 py-0.2 rounded ${readiness.surfOk ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-200" : "bg-slate-200 dark:bg-slate-800 text-slate-600"}`}>
                              {readiness.surfOk ? "✓" : "2."} {tr3("Stencil", "贴膜", "貼膜")}
                            </span>
                            <span className={`px-1.5 py-0.2 rounded ${readiness.valOk ? "bg-emerald-500/20 text-emerald-900 dark:text-emerald-200" : "bg-amber-500/20 text-amber-900 dark:text-amber-200"}`}>
                              {readiness.valOk ? "✓" : "3."} {tr3("Activate", "启用", "啟用")}
                            </span>
                          </div>
                        </div>
                      )}

                      {!isSh && isReadOnlyActive && (
                        <div className="rounded-lg border border-teal-600/30 bg-teal-500/[0.08] px-2 py-1 flex items-center justify-between text-[10px] font-bold text-teal-900 dark:text-teal-200">
                          <span>🟢 {tr3("Live 2.4GHz Lighting · Protected", "2.4GHz 实时控灯 · 已防误触锁定", "2.4GHz 即時控燈 · 已防誤觸鎖定")}</span>
                        </div>
                      )}

                      {isSh ? (
                        <div className="grid grid-cols-1 gap-1.5">
                          {shPlat === "ha" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] font-extrabold border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-950 dark:text-sky-100"
                              onClick={() => openExternalSmartHomeStudio(rem, cleanShell, "ha")}
                            >
                              {tr3("↗ 🩵 Edit in Home Assistant Studio", "↗ 🩵 前往 HA 智能工坊编辑", "↗ 🩵 前往 HA 智慧工坊編輯")}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] font-extrabold border-blue-500/50 bg-blue-500/15 hover:bg-blue-500/25 text-blue-950 dark:text-blue-100"
                              onClick={() => openExternalSmartHomeStudio(rem, cleanShell, "hb")}
                            >
                              {tr3("↗ 💙 Smart Home Overlay", "↗ 💙 智能家居贴膜", "↗ 💙 前往 Homebridge 工坊編輯")}
                            </Button>
                          )}
                          {!isVirtualShowcaseRemote(rem) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[10.5px] font-bold border-teal-600/45 text-teal-900 dark:text-teal-200"
                              onClick={() => reclaimRemoteToLighting(rem)}
                            >
                              {tr3("↩ Convert Back to Lighting-Only Stencil", "↩ 转回纯灯光控灯贴膜", "↩ 轉回純燈光控燈貼膜")}
                            </Button>
                          )}
                        </div>
                      ) : isReadOnlyActive ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] font-bold"
                            onClick={() => {
                              setKioskClosed(false);
                              setKioskParams({ hexOrId: rem.hex_id, surface: "stencil" });
                            }}
                          >
                            📱 {isZh ? "使用面板" : "Use Pad"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] font-bold border-cyan-500/50 text-cyan-900 dark:text-cyan-200"
                            onClick={() => setRemoteLifecycle(rem, "wip")}
                          >
                            {isZh ? "🔓 转为 WIP 编辑" : "🔓 Edit in WIP"}
                          </Button>
                          <Button
                            size="sm"
                            className="col-span-2 h-7 text-[11px] font-extrabold backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs"
                            onClick={() => {
                              setSelectedId(rem.device_id);
                              setStudioReadOnlyUnlock(false);
                              setRemoteViewMode("studio");
                              setStudioStep(4);
                            }}
                          >
                            🛒 {isZh ? "订购实体打印贴膜 →" : "Order Printed Stencil →"}
                          </Button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          <Button
                            size="sm"
                            className="h-7 text-[11px] font-extrabold backdrop-blur-md bg-cyan-500/16 hover:bg-cyan-500/26 text-cyan-950 dark:text-cyan-100 border border-cyan-500/50 shadow-2xs"
                            onClick={() => {
                              setSelectedId(rem.device_id);
                              setStudioReadOnlyUnlock(true);
                              setRemoteViewMode("studio");
                              setStudioStep(3);
                            }}
                          >
                            🎨 {isZh ? "继续设计" : "Edit Draft"}
                          </Button>
                          <Button
                            size="sm"
                            className="h-7 text-[11px] font-extrabold backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs"
                            onClick={() => openPreFlightValidator(rem)}
                          >
                            ✓ {isZh ? "核验并启用" : "Validate & Activate"}
                          </Button>
                          {hasActiveShPlugin && (
                            <>
                              {activeHbStudioUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className={`${activeHaStudioUrl ? "" : "col-span-2"} h-7 text-[10.5px] font-extrabold border-violet-500/50 text-violet-800 dark:text-violet-200 hover:bg-violet-500/15`}
                                  onClick={() => promoteRemoteToSmartHome(rem, "hb")}
                                >
                                  {isZh ? "↗ 移交 💙 HB" : "↗ Promote 💙 HB"}
                                </Button>
                              )}
                              {activeHaStudioUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className={`${activeHbStudioUrl ? "" : "col-span-2"} h-7 text-[10.5px] font-extrabold border-sky-500/50 text-sky-800 dark:text-sky-200 hover:bg-sky-500/15`}
                                  onClick={() => promoteRemoteToSmartHome(rem, "ha")}
                                >
                                  {isZh ? "↗ 移交 🩵 HA" : "↗ Promote 🩵 HA"}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      <div className={`space-y-2 ${remoteViewMode !== "studio" ? "hidden" : ""}`}>
        <div className={`rounded-xl px-2.5 py-1.5 space-y-1 ${CRYSTAL_DOCK_BAR_CLS}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isZh
                  ? `纯灯光遥控与面板 (${remotes.filter((x) => !isSmartHomeManagedRemote(x)).length})`
                  : `Lighting Remotes & Panels (${remotes.filter((x) => !isSmartHomeManagedRemote(x)).length})`}
              </span>
              <button
                type="button"
                onClick={() => setShowSampleShelf((v) => !v)}
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border cursor-pointer transition ${
                  showSampleShelf
                    ? "backdrop-blur-sm bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs"
                    : "bg-amber-500/10 border-amber-500/45 text-amber-900 dark:text-amber-200 hover:bg-amber-500/20"
                }`}
              >
                ✦ {isZh ? "纯灯光贴膜样板库 (B8 · B4 · B0 · K6)" : "Lighting Sample Stencils (B8 · B4 · B0 · K6)"}
              </button>
              {lastRf && lastRf.device_id ? (
                <button
                  type="button"
                  onClick={() => {
                    const existing = remotes.find((r) => r.device_id === lastRf.device_id);
                    if (existing) setSelectedId(existing.device_id);
                    else openConfigurator("add", lastRf);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-900 dark:text-emerald-200 cursor-pointer hover:bg-emerald-500/25 transition"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{lastRf.hex_id} · Z{lastRf.group_id} · {lastRf.action}</span>
                </button>
              ) : (
                <a
                  href="#/settings?tab=rf"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:underline"
                >
                  📡 {isZh ? "射频抓包分析仪 →" : "RF Packet Analyzer →"}
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 px-0.5">
            {remotes
              .filter((r) => !isSmartHomeManagedRemote(r))
              .map((r) => {
                const isSel = r.device_id === selectedId;
                const role = classifyRemoteRole(r);
                const childSt = remotes.find((c) => c.linked_device_id === r.device_id);
                const hasSt = Boolean((r as any).facia || childSt || String(r.visual_model || "").startsWith("CUST_"));
                const parentShell = getShellFamily(r) || r.visual_model;
                return (
                  <button
                    key={r.device_id}
                    type="button"
                    onClick={() => {
                      setSelectedId(r.device_id);
                      setActiveZone(1);
                      setStudioPeelPct(0);
                      if (stageCtrlRef.current?.setPeel) stageCtrlRef.current.setPeel(0);
                    }}
                    className={`shrink-0 text-left rounded-xl border px-2.5 py-1.5 transition-all cursor-pointer min-w-[155px] max-w-[210px] ${
                      isSel
                        ? "backdrop-blur-xl backdrop-blur-sm bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs shadow-md scale-[1.01]"
                        : "bg-white/75 dark:bg-slate-900/70 border-slate-200/90 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800/90"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-xs truncate">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${role.dotCls}`} />
                        <span className="truncate">{r.name.replace("[Showcase] ", "")}</span>
                      </span>
                      <span className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded font-bold shrink-0 ${
                        isSel ? "bg-slate-950/15" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}>
                        {parentShell}{hasSt ? " ✦" : ""}
                      </span>
                    </div>
                    <div className={`text-[10.5px] font-mono mt-0.5 truncate ${isSel ? "opacity-80" : "text-slate-500"}`}>
                      {r.hex_id} · {r.remote_type} · {r.num_zones}Z {hasSt ? (isZh ? "· 已贴膜" : "· Stencil") : ""}
                    </div>
                  </button>
                );
              })}
          </div>

          {showSampleShelf && (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
              <div className="text-[10.5px] font-bold text-teal-800 dark:text-teal-300 px-1">
                {isZh
                  ? "按原厂母版机型归类的纯灯光贴膜样板（点击可直接贴合到同型号遥控器或预览）："
                  : "Pure-Lighting Stencil Templates Mapped to Parent Mi-Light Hardware (Click to mount onto your matching remote or preview):"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {[
                  {
                    shell: "B8",
                    presetIdx: 0,
                    title: isZh ? "B8 八房间色温与调光总控" : "B8 8-Room Kelvin & Dimmer",
                    desc: isZh ? "1–8 区房间灯组 + 6 段昼夜色温环与双滑条" : "Zones 1–8 room lights + 6-Kelvin circadian ring & sliders",
                  },
                  {
                    shell: "B4",
                    presetIdx: 0,
                    title: isZh ? "B4 双滑条调光 + 冷暖色温" : "B4 Dual Dimmer + Kelvin CCT",
                    desc: isZh ? "顶部 5–100% 亮度与 2700–6500K 色温双滑条 + 4 房间灯" : "5–100% Brightness + 2700–6500K CCT bar above 4 rooms",
                  },
                  {
                    shell: "B0",
                    presetIdx: 0,
                    title: isZh ? "B0 主卧六段色温与夜灯套房" : "B0 Circadian & Bedside Suite",
                    desc: isZh ? "2700K–6500K 色温环、阅读灯与 1% 起夜微光" : "2700K–6500K Kelvin ring, bedside reading & 1% nightlight",
                  },
                  {
                    shell: "K6",
                    presetIdx: 0,
                    title: isZh ? "K6 昼夜色温与场景灯光旋钮" : "K6 Circadian Kelvin & Scene Dial",
                    desc: isZh ? "四段纯灯光外弧（调光/色温/灯带/夜灯）+ 7 场景键" : "4 pure-lighting arcs (Dimmer, Kelvin, Cove, Night) + 7 scenes",
                  },
                ].map((tpl) => {
                  const ownedParent = remotes.find(
                    (r) => !isVirtualShowcaseRemote(r) && String(r.visual_model || "").toUpperCase().startsWith(tpl.shell)
                  );
                  return (
                    <div
                      key={tpl.shell}
                      className="rounded-xl border border-teal-600/35 bg-teal-500/[0.05] p-2.5 flex flex-col justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="px-1.5 py-0.5 rounded backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950 font-mono text-[10px] font-extrabold">
                            Parent: {tpl.shell}
                          </span>
                          {ownedParent && (
                            <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              ✓ {ownedParent.hex_id}
                            </span>
                          )}
                        </div>
                        <div className="font-extrabold text-xs mt-1">{tpl.title}</div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">{tpl.desc}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyParentStencilPreset(tpl.shell, tpl.presetIdx, tpl.title, ownedParent || null)}
                        className="w-full h-7 rounded-lg backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs text-[11px] font-extrabold cursor-pointer transition"
                      >
                        {ownedParent
                          ? (isZh ? `✦ 贴合到 ${ownedParent.name}` : `✦ Mount on ${ownedParent.name}`)
                          : (isZh ? `预览 ${tpl.shell} 样板` : `Preview ${tpl.shell} Template`)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* MAIN WORKBENCH: Sticky Interactive Stage (Left) + 4-Step Guided Flow (Right) */}
        {(() => {
          if (remoteViewMode === "studio" && currentRemote && isSmartHomeManagedRemote(currentRemote)) {
            const firstLightRem = remotes.find((x) => !isSmartHomeManagedRemote(x));
            if (firstLightRem && firstLightRem.device_id !== selectedId) {
              setTimeout(() => setSelectedId(firstLightRem.device_id), 0);
            }
            return null;
          }
          return null;
        })()}
        {currentRemote && !isSmartHomeManagedRemote(currentRemote) && (() => {
          const isCapPanel = Boolean((window.MiBoxerCatalog as any)?.isStencilEditable ? (window.MiBoxerCatalog as any).isStencilEditable(currentCatalogModel) : ((window.MiBoxerCatalog as any)?.isStencilCapable?.(currentCatalogModel) ?? window.MiBoxerCatalog?.isCapacitiveFlatPanel?.(currentCatalogModel)));
          const curFaciaObj = lookupRemoteFacia(currentRemote);
          const hasTrueStencilFacia = isCapPanel && Boolean(
            (curFaciaObj && typeof curFaciaObj === "object" && (curFaciaObj.enabled || (curFaciaObj.pads && Object.keys(curFaciaObj.pads).length > 0))) ||
            String(currentRemote.visual_model || "").startsWith("CUST_") ||
            currentCatalogModel?.isCustom
          );
          const hasActiveSlices = isCapPanel && Boolean(
            currentRemote.touch_zones &&
            (currentRemote.touch_zones.hue_ring?.enabled ||
             currentRemote.touch_zones.cct_bar?.enabled ||
             currentRemote.touch_zones.sat_bar?.enabled ||
             currentRemote.touch_zones.bri_bar?.enabled)
          );
          const isCustomEntry = hasTrueStencilFacia;
          const isStencilLayer = isCapPanel && (hasTrueStencilFacia || hasActiveSlices);
          const isCoreZoneMaster = !isStencilLayer && controlsRealHouseLights(currentRemote);
          const outboundBridges = zoneBridges.filter(
            (b: any) => Number(b.source_device_id) === currentRemote.device_id && Number(b.target_device_id) !== currentRemote.device_id && Number(b.source_group) > 0
          );
          const remMaxZ = Math.max(1, Number(currentRemote.num_zones) || 1);
          const relayTargetIds = Array.from(new Set(outboundBridges.map((b: any) => Number(b.target_device_id))));
          const singleRelayMaster = relayTargetIds.length === 1 ? remotes.find((x) => x.device_id === relayTargetIds[0]) || null : null;
          const isFull1To1RelayBase =
            !isStencilLayer &&
            !isCoreZoneMaster &&
            Boolean(singleRelayMaster) &&
            remMaxZ === Math.max(1, Number(singleRelayMaster?.num_zones) || 1) &&
            outboundBridges.length === remMaxZ &&
            outboundBridges.every((b: any) => Number(b.source_group) === Number(b.target_group));
          const isSubZoneFanoutBase = !isStencilLayer && !isCoreZoneMaster && !isFull1To1RelayBase;
          const allowMacroAndStencilTabs = isStencilLayer;
          const shellCode = getShellFamily(currentCatalogModel || currentRemote) || currentRemote.visual_model || "B8";
          const isLargePanel = /^B8/i.test(shellCode);
          const physDimsMm = isLargePanel ? "106 × 146 mm" : /^(B0|B1|B2|B3|B4|T1|T2|T3|T4)/i.test(shellCode) ? "86 × 86 mm" : "Handheld / Custom";

          // Pricing & Bundle Math for Step 4
          const finishPrices = { removable_matte: 19, permanent_matte: 24, lexan_poly: 34 };
          const baseUnitUsd = finishPrices[podFinish];
          const addonUnitUsd = (podGlow ? 6 : 0) + (podTactile ? 8 : 0);
          const rawStencilSub = (baseUnitUsd + addonUnitUsd) * podQty;
          const multiDiscount = podQty >= 2 ? Math.round(rawStencilSub * 0.15 * 100) / 100 : 0;
          const stencilTotalUsd = rawStencilSub - multiDiscount;
          const hwUnitUsd = isLargePanel ? 36 : /^FUT089/i.test(shellCode) ? 24 : 29;
          const extraRemoteUsd = podExtraRemoteQty * hwUnitUsd;

          // Curated compatible 2.4GHz lights & controllers from 130-item catalog
          const recommendedFixtures = ENRICHED_24GHZ_CATALOG.filter((f) =>
            ["PR5", "WL5", "FUT068", "FUT066", "FUT014", "FUT104", "FUTC07", "FUT037S+"].includes(f.sku.toUpperCase())
          ).slice(0, 6);
          const fallbackFixtures = recommendedFixtures.length >= 4 ? recommendedFixtures : ENRICHED_24GHZ_CATALOG.slice(0, 6);

          const lightsBundleItems = Object.entries(podLightCart)
            .filter(([, q]) => q > 0)
            .map(([sku, qty]) => {
              const hw = ENRICHED_24GHZ_CATALOG.find((x) => x.sku === sku);
              const estPrice = /PR5|WL5|FUT03/i.test(sku) ? 22 : /FUTC/i.test(sku) ? 45 : 18;
              return { sku, qty, name: hw?.cleanName || sku, unitUsd: estPrice, lineUsd: qty * estPrice };
            });
          const lightsTotalUsd = lightsBundleItems.reduce((s, x) => s + x.lineUsd, 0);
          const grandTotalUsd = (stencilTotalUsd + extraRemoteUsd + lightsTotalUsd).toFixed(2);

          const openStencilDesignerModal = async () => {
            if (!isCapPanel) {
              toast({
                title: isZh ? "该遥控为实体按键手持款" : "Physical Button Handheld Remote",
                description: isZh
                  ? `${shellCode} 使用独立硅胶按键，不支持平面电容贴膜。请选择 B0–B8、T1–T4 或 K6 面板进行贴膜设计。`
                  : `${shellCode} uses physical push-buttons rather than a flat glass touch surface. Select a B0–B8, T1–T4 or K6 touch panel to design a custom stencil.`,
              });
              return;
            }

            if (isSmartHomeManagedRemote(currentRemote)) {
              toast({
                title: isZh ? "智能家居专属贴膜 (本网关只读)" : "Smart Home Stencil (Read-Only on Hub)",
                description: isZh
                  ? "此遥控器已关联非 Mi-Light 智能家居设备，正在为您打开 HA / Homebridge 贴膜工坊…"
                  : "This remote routes to Smart Home / non-Mi-Light devices. Opening HA / Homebridge Stencil Studio…",
              });
              openExternalSmartHomeStudio(currentRemote, shellCode);
              return;
            }

            // Ensure `/miboxer_catalog.js` and `/remote-studio.js` are loaded in browser memory (auto-retry with cache-buster if needed!)
            const ensureScript = (url: string) =>
              new Promise<boolean>((resolve) => {
                const s = document.createElement("script");
                s.src = url;
                s.async = false;
                s.onload = () => resolve(true);
                s.onerror = () => { s.remove(); resolve(false); };
                document.head.appendChild(s);
              });

            if (!window.MiBoxerCatalog && !document.querySelector('script[src*="/miboxer_catalog.js"]')) {
              await ensureScript(`/miboxer_catalog.js`);
            }
            if (!(window as any).MiLightRemoteStudio?.openFaciaDesigner) {
              await ensureScript(`/remote-studio.js`);
            }

            const studioApi = (window as any).MiLightRemoteStudio;
            if (!studioApi || typeof studioApi.openFaciaDesigner !== "function") {
              toast({
                title: isZh ? "贴膜编辑器脚本未能加载" : "Stencil Editor Script Failed to Load",
                description: isZh
                  ? "浏览器未能从网关加载 /remote-studio.js，请按 Ctrl+Shift+R 强制刷新页面后重试。"
                  : "Could not load /remote-studio.js from the Hub. Press Ctrl+Shift+R to hard-refresh and try again.",
              });
              return;
            }

            const effFacia =
              (currentRemote as any).facia ||
              (studioMetaMap as any)?.[currentRemote.hex_id]?.facia ||
              (studioMetaMap as any)?.[String(currentRemote.device_id)]?.facia ||
              (currentCatalogModel as any)?.facia;

            try {
              studioApi.openFaciaDesigner({
                model: currentCatalogModel,
                hexId: currentRemote.hex_id,
                remoteName: currentRemote.name,
                facia: effFacia,
                touchZones: currentRemote.touch_zones,
                calibration: currentRemote.calibration,
                bindRemoteByDefault: true,
                lightingOnly: true,
                initialLifecycle: ((studioMetaMap as any)?._stencil_lifecycle?.[String(currentRemote.device_id)] === "wip" || !isDeployedRemote(currentRemote)) ? "wip" : "production",
                onLifecycleChange: (st: string) => setRemoteLifecycleStage(currentRemote.device_id, st === "production" ? "active" : "wip"),
                onTestAction: (act: string, val: number, z: number, meta?: any) => sendVirtualTx(act, val, z, currentRemote, undefined, meta?.padKey),
                onSaveCustomModel: async ({ customModel, bindNow, calibration, touchZones, facia }: any) => {
                  if (customModel) {
                    await fetch("/api/remotes/custom_models", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(customModel),
                    }).catch(() => {});
                    (window as any).MiBoxerCatalog?.upsertCustomModel?.(customModel);
                  }
                  if (facia) {
                    await fetch("/api/remotes/studio_meta", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ device_id: currentRemote.device_id, hex_id: currentRemote.hex_id, facia }),
                    }).catch(() => {});
                  }
                  if (bindNow) {
                    await fetch("/api/remotes", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        ...currentRemote,
                        visual_model: customModel?.id || currentRemote.visual_model,
                        touch_zones: touchZones || currentRemote.touch_zones,
                        facia: facia,
                        calibration: calibration,
                      }),
                    });
                    await fetch("/api/remotes/studio_meta", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        device_id: currentRemote.device_id,
                        hex_id: currentRemote.hex_id,
                        facia: facia,
                        calibration: calibration,
                      }),
                    }).catch(() => {});
                  }
                  await window.MiBoxerCatalog?.syncCustomModelsFromHub?.("");
                  setCatalogTick((t) => t + 1);
                  await loadRemotes();
                  toast({
                    title: isZh ? `已保存定制贴膜「${customModel?.name || currentRemote.name}」` : `Saved Custom Stencil "${customModel?.name || currentRemote.name}"`,
                    description: bindNow
                      ? `Applied to ${currentRemote.hex_id} — use the Peel X-Ray slider on the left stage to inspect!`
                      : `Saved ${customModel?.id} to Stencil Catalog.`,
                  });
                },
                onDeleteCustomModel: async (_delId: string, baseId: string) => {
                  await fetch("/api/remotes/studio_meta", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      device_id: currentRemote.device_id,
                      hex_id: currentRemote.hex_id,
                      facia: null,
                    }),
                  }).catch(() => {});
                  setCatalogTick((t) => t + 1);
                  await loadRemotes();
                  toast({
                    title: isZh ? "已移除定制贴膜" : "Removed Custom Stencil",
                    description: `Reverted safely to factory ${baseId}.`,
                  });
                },
              });
            } catch (err: any) {
              console.error("openFaciaDesigner error:", err);
              toast({
                title: isZh ? "打开贴膜画布出错" : "Stencil Designer Error",
                description: String(err?.message || err || "Unknown error launching openFaciaDesigner"),
              });
            }
          };

          const downloadStageSvg = () => {
            const svgEl = svgStageRef.current?.querySelector("svg");
            if (!svgEl) {
              toast({ title: isZh ? "未找到矢量图形" : "SVG Stage Not Ready" });
              return;
            }
            const xml = new XMLSerializer().serializeToString(svgEl);
            const a = document.createElement("a");
            a.href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
            a.download = `miboxer-stencil-${shellCode.toLowerCase()}-${currentRemote.hex_id}.svg`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            toast({
              title: isZh ? "已下载 1:1 家庭测试打印 SVG" : "1:1 Test-Print SVG Downloaded",
              description: `${shellCode} (${physDimsMm}) vector template saved.`,
            });
          };

          const handlePodOrderExportOrCheckout = async () => {
            const orderPayload = {
              schema: "milight_remote_studio.pod_order.v1",
              created_at: new Date().toISOString(),
              fulfillment_brand: "You-Automate Custom Smart Surfaces",
              hub_hostname: window.location.hostname,
              remote: {
                device_id: currentRemote.device_id,
                hex_id: currentRemote.hex_id,
                name: currentRemote.name,
                visual_model: currentRemote.visual_model,
                base_shell: shellCode,
                dimensions_mm: physDimsMm,
                remote_type: currentRemote.remote_type,
                num_zones: currentRemote.num_zones,
                facia: currentRemote.facia || null,
                touch_zones: currentRemote.touch_zones || null,
              },
              stencil_spec: {
                quantity: podQty,
                material_tier: podFinish,
                thickness_mm: podFinish === "lexan_poly" ? 0.18 : 0.12,
                capacitive_safe_dielectric: true,
                glow_strontium_aluminate: podGlow,
                tactile_uv_rdg_gloss: podTactile,
                laser_led_pinholes: true,
                subtotal_usd: stencilTotalUsd,
              },
              hardware_bundle: {
                matching_physical_panel: podExtraRemoteQty > 0 ? { model: shellCode, qty: podExtraRemoteQty, line_usd: extraRemoteUsd } : null,
                extra_24ghz_fixtures: lightsBundleItems,
              },
              pricing_estimate_usd: {
                stencil_usd: stencilTotalUsd,
                discount_usd: multiDiscount,
                remotes_usd: extraRemoteUsd,
                fixtures_usd: lightsTotalUsd,
                estimated_total_usd: Number(grandTotalUsd),
              },
            };

            try {
              await navigator.clipboard.writeText(JSON.stringify(orderPayload, null, 2));
            } catch {}

            if (podCheckoutUrl.trim() && /^https?:\/\//i.test(podCheckoutUrl.trim())) {
              try {
                localStorage.setItem("mlrs_pod_checkout_url", podCheckoutUrl.trim());
              } catch {}
              const targetUrl = new URL(podCheckoutUrl.trim());
              targetUrl.searchParams.set("shell", shellCode);
              targetUrl.searchParams.set("finish", podFinish);
              targetUrl.searchParams.set("qty", String(podQty));
              targetUrl.searchParams.set("glow", podGlow ? "1" : "0");
              targetUrl.searchParams.set("tactile", podTactile ? "1" : "0");
              targetUrl.searchParams.set("hw_qty", String(podExtraRemoteQty));
              window.open(targetUrl.toString(), "_blank", "noopener,noreferrer");
              toast({
                title: isZh ? "正在前往结账页面（订单规格已复制）" : "Opening Checkout (Spec Copied)",
                description: `${shellCode} ×${podQty} ($${grandTotalUsd} est.)`,
              });
              return;
            }

            const a = document.createElement("a");
            a.href = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(orderPayload, null, 2))}`;
            a.download = `you-automate-order-${shellCode.toLowerCase()}-${currentRemote.hex_id}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            toast({
              title: isZh ? "定制订单包已生成并下载！" : "Custom Order Spec Saved & Copied!",
              description: isZh
                ? "包含 1:1 贴膜工艺参数、夜光/盲点层与选配灯具清单。"
                : `milight_remote_studio.pod_order.v1 ($${grandTotalUsd} est.) ready for fulfillment.`,
            });
          };

          const physicalRemotes = remotes.filter(
            (r) => !(r.visual_model || "").startsWith("CUST_") && !(r.name || "").includes("[Showcase]") && r.device_id !== currentRemote.device_id
          );
          const customEntries = remotes.filter(
            (r) => ((r.visual_model || "").startsWith("CUST_") || (r.name || "").includes("[Showcase]")) && r.device_id !== currentRemote.device_id
          );
          const sortedPhys = physicalRemotes.filter((p) => areRemotesCompat(currentRemote, p));
          const linkedPhys = sortedPhys.find((r) => r.device_id === currentRemote.linked_device_id) || null;
          const isListening = pairingCustomId === currentRemote.device_id;

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* LEFT: Sticky 1:1 Interactive Faceplate & Peel Stage */}
              <div className="lg:col-span-4 xl:col-span-4 lg:sticky lg:top-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-b from-white/95 to-slate-50/90 dark:from-slate-900/95 dark:to-slate-950/90 p-2.5 shadow-sm flex flex-col items-center justify-between overflow-hidden">
                <div className="w-full flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {curRole && <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${curRole.dotCls}`} />}
                      <span className="font-extrabold text-sm truncate">{currentRemote.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      {shellCode} ({physDimsMm}) · {currentRemote.hex_id} · {currentRemote.num_zones}Z
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isCapPanel && (
                      <button
                        type="button"
                        onClick={openStencilDesignerModal}
                        className="min-h-[34px] h-8 px-2.5 rounded-lg text-[11px] font-extrabold backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs shadow-2xs cursor-pointer"
                        title={isZh ? (isStencilLayer ? "编辑此面板上的 1:1 贴膜图层" : "在此基础面板之上新建贴膜图层以解锁分区过滤与宏按键") : (isStencilLayer ? "Edit 1:1 Stencil Overlay" : "Add a Stencil Overlay layer on top of this base panel")}
                      >
                        🎨 {isStencilLayer ? (isZh ? "编辑贴膜" : "Edit Stencil") : (isZh ? "+ 叠加贴膜" : "+ Add Stencil")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setKioskClosed(false);
                        setKioskParams({ hexOrId: currentRemote.hex_id, surface: isCustomEntry ? "stencil" : "raw" });
                      }}
                      className="min-h-[34px] h-8 px-2.5 rounded-lg text-[11px] font-extrabold border border-sky-500/45 bg-sky-500/15 hover:bg-sky-500/25 text-sky-950 dark:text-sky-100 cursor-pointer"
                    >
                      📱 {isZh ? "全屏触控" : "Full Pad"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrPopover({ devId: currentRemote.device_id, surface: isCustomEntry ? "stencil" : "raw" })}
                      className="min-h-[34px] h-8 px-2 rounded-lg text-[11px] font-bold border bg-background hover:bg-accent cursor-pointer"
                    >
                      QR
                    </button>
                  </div>
                </div>

                {/* Live Interactive SVG Stage (Never unmounted across steps!) */}
                <div ref={svgStageRef} className="relative my-0.5 h-[270px] xl:h-[305px] w-full overflow-hidden flex items-center justify-center [&>div]:!max-h-full [&>div]:!h-full [&>div]:!w-full [&>div]:!min-h-0 [&>div]:!p-0.5 [&>div]:!m-0 [&>div]:flex [&>div]:flex-col [&>div]:items-center [&>div]:justify-center [&_svg]:!max-h-[255px] xl:[&_svg]:!max-h-[290px] [&_svg]:!h-auto [&_svg]:!w-auto [&_svg]:!max-w-full" />

                <div className="w-full pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                  {isCustomEntry && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-fuchsia-700 dark:text-fuchsia-300">
                        {isZh ? "贴膜掀开透视 (X-Ray Peel)" : "Stencil Peel X-Ray"}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={85}
                          value={studioPeelPct}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setStudioPeelPct(v);
                            if (stageCtrlRef.current?.setPeel) stageCtrlRef.current.setPeel(v);
                          }}
                          className="w-28 accent-fuchsia-600 cursor-pointer"
                        />
                        <span className="font-mono text-[10.5px] w-8 text-right">{studioPeelPct}%</span>
                      </div>
                    </div>
                  )}
                  <div className="text-center text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {svgCaption || (isZh ? "直接点击左侧遥控按键或色环测试交互" : "Click any button, slider or ring on the remote above to test live")}
                  </div>
                </div>
              </div>

              {/* RIGHT: 4-Step Guided Customizer & Storefront Workbench */}
              <div className="lg:col-span-8 xl:col-span-8 space-y-2.5">
                {/* Crystal Glass Stepper Bar (D20: Hide Step 3 Stencil Design completely on non-stencil handheld/rotary remotes!) */}
                <div className={`rounded-2xl p-1.5 grid grid-cols-2 ${isCapPanel ? "sm:grid-cols-4" : "sm:grid-cols-3"} gap-1.5 ${CRYSTAL_DOCK_BAR_CLS}`}>
                  {(
                    [
                      [1, isZh ? "1. 硬件与分区" : "1. Hardware & Zones", isCoreZoneMaster ? (isZh ? "主控直连灯组" : "Paired Light Zones") : isFull1To1RelayBase ? (isZh ? "1:1 镜像转发" : "1:1 Relay Mirror") : (isZh ? "型号 · 分区路由" : "Model & Zone Fan-Out"), true],
                      [2, isZh ? "2. 按键与宏分区" : "2. Touch & Macros", allowMacroAndStencilTabs ? (isZh ? "多击 · 色环切片" : "Multi-Tap & Slices") : (isZh ? "需叠加贴膜图层" : "Requires Stencil Layer"), allowMacroAndStencilTabs],
                      ...(isCapPanel ? ([[3, isZh ? "3. 贴膜外观设计" : "3. Stencil Design", allowMacroAndStencilTabs ? (isZh ? "1:1 图标 · 夜光层" : "1:1 Icons & Glow") : (isZh ? "点击 + 叠加贴膜开启" : "Add Stencil to Unlock"), allowMacroAndStencilTabs]] as const) : []),
                      [4, isZh ? (isCapPanel ? "4. 硬件与贴膜订购" : "3. 硬件与配件") : (isCapPanel ? "4. Hardware & Order" : "3. Hardware & Order"), allowMacroAndStencilTabs ? (isZh ? "贴膜 · 面板 · 灯具" : "Stencils & Hardware") : (isZh ? "备用遥控 · 配套灯具" : "Replacement & Lights"), true],
                    ] as const
                  ).map(([num, title, sub, enabled]) => {
                    const effStep = (!isCapPanel && studioStep === 3) ? 1 : ((!allowMacroAndStencilTabs && (studioStep === 2 || studioStep === 3)) ? 1 : studioStep);
                    const active = effStep === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={!enabled}
                        onClick={() => { if (enabled) setStudioStep(num); }}
                        title={!enabled ? (isZh ? "基础原厂遥控保持标准功能；叠加定制贴膜图层后即可解锁宏分区与贴膜设计" : "Base remote layer keeps standard factory behavior. Add a Stencil Overlay layer to unlock custom macros & stencil design.") : undefined}
                        className={`rounded-lg px-2.5 py-1.5 text-left transition-all border ${
                          !enabled
                            ? "border-dashed border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-60"
                            : active
                            ? "backdrop-blur-sm bg-teal-500/18 text-teal-900 dark:text-teal-100 border-teal-500/50 shadow-2xs shadow-sm cursor-pointer"
                            : "border-transparent hover:bg-white/70 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                        }`}
                      >
                        <div className="text-xs font-extrabold leading-tight truncate">{!enabled ? "🔒 " : ""}{title}</div>
                        <div className={`text-[10px] mt-0.5 truncate ${active ? "opacity-85" : "text-slate-500"}`}>{sub}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Hidden tour compatibility hook so guided tours can always trigger Stencil Designer */}
                {isCapPanel && studioStep !== 3 && (
                  <button type="button" data-hub-stencil-btn="1" onClick={openStencilDesignerModal} className="hidden" aria-hidden="true" />
                )}

                {(() => {
                  const lifeState = (studioMetaMap as any)?._stencil_lifecycle?.[String(currentRemote.device_id)];
                  const isShLocked = isSmartHomeManagedRemote(currentRemote);
                  const isRemoteActiveLocked = isShLocked || ((lifeState ? lifeState === "active" : isDeployedRemote(currentRemote)) && !studioReadOnlyUnlock);
                  if (isShLocked) {
                    return (
                      <div className="rounded-xl border-2 border-sky-500/50 bg-sky-500/10 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-extrabold text-sky-950 dark:text-sky-100">
                            🔒 {isZh ? "智能家居专属贴膜 · 本网关只读保护" : "Smart Home Remote / Stencil (Read-Only in Lighting Hub)"}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">
                            {isZh
                              ? "此遥控器已接入智能家居或包含非 Mi-Light 设备。请前往 HA / Homebridge 贴膜工坊编辑（第 4 步打印下单仍可正常使用）。"
                              : "Configured for Smart Home / non-Mi-Light devices. Edit its stencil in your HA or Homebridge Stencil Studio (Step 4 Print Ordering remains active here)."}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openExternalSmartHomeStudio(currentRemote, shellCode)}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer shrink-0 shadow-2xs"
                        >
                          ↗ {isZh ? "打开 HA / HB 贴膜工坊" : "Open HA / HB Stencil Studio"}
                        </button>
                      </div>
                    );
                  }
                  if (!isRemoteActiveLocked) {
                    const isExplicitWip = lifeState === "wip";
                    return (
                      <div className="rounded-xl border border-dashed border-indigo-500/60 bg-indigo-500/[0.08] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-extrabold text-teal-950 dark:text-teal-100">
                            🧪 {isZh ? "当前处于「测试 / 研发模式 (WIP)」" : "In Test / Work-in-Progress Mode (Unlocked)"}
                          </span>
                          <span className="text-[11px] text-slate-600 dark:text-slate-300 ml-2">
                            {isZh ? "可自由编辑贴膜、分区路由与交互测试；完成后可设为正式在用。" : "Pulled from In-Use so you can safely design stencils, plumb zones & test live."}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openPreFlightValidator(currentRemote)}
                          className="px-3 py-1 rounded-lg backdrop-blur-sm bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45 shadow-2xs text-[11px] font-extrabold cursor-pointer shrink-0"
                        >
                          ✅ {isZh ? "核验并设为在用 ✓" : "Validate & Set Active ✓"}
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div className="rounded-xl border-2 border-emerald-500/45 bg-emerald-500/10 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-extrabold text-emerald-950 dark:text-emerald-100">
                          🔒 {isZh ? "当前为「在用只读模式」" : "Active In-Use Remote (Read-Only Protection)"}
                        </span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 ml-2">
                          {isZh ? "可测试按键或前往第 4 步下单打印；如需修改配置或贴膜请先解锁。" : "Test pads or order prints safely in Step 4. Unlock to edit configuration or stencil."}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRemoteLifecycleStage(currentRemote.device_id, "wip")}
                        className="px-2.5 py-1 rounded-lg backdrop-blur-sm bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-900 dark:text-indigo-100 border border-indigo-500/45 shadow-2xs text-[11px] font-extrabold cursor-pointer shrink-0"
                      >
                        🔓 {isZh ? "解锁编辑 (WIP)" : "Unlock to Edit"}
                      </button>
                    </div>
                  );
                })()}

                {/* ========================================================= */}
                {/* STEP 1: SHELL HARDWARE, OUTPUT ROUTING & PANEL PAIRING    */}
                {/* ========================================================= */}
                {(studioStep === 1 || (!allowMacroAndStencilTabs && studioStep !== 4)) && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5 shadow-xs text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600">
                          {isZh ? "第 1 步 · 硬件身份与输出模式" : "Step 1 · Hardware Identity & Output Routing"}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {currentRemote.name} <span className="font-mono text-xs font-semibold text-slate-500">({currentRemote.hex_id})</span>
                        </h3>
                        {curRole && <p className="text-[11px] text-slate-500 mt-0.5">{curRole.detailLabel}</p>}
                      </div>
                                            <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openPairModalFor(currentRemote.device_id, activeZone >= 1 ? activeZone : vzgEditZone, "pair")}
                          className="border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-950 dark:text-emerald-100 font-extrabold cursor-pointer"
                        >
                          🔗 {isZh ? "灯具对码 / 清码向导" : "Pair / Unpair Bulbs"}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openPairModalFor(currentRemote.device_id, activeZone >= 1 ? activeZone : vzgEditZone, "unpair")}
                          className="border-rose-500/50 bg-rose-500/10 hover:bg-rose-500/20 text-rose-950 dark:text-rose-100 font-extrabold cursor-pointer"
                        >
                          🔓 {isZh ? "解绑清码" : "Unpair"}
                        </Button>
                        <Button variant="outline" size="sm" disabled={(((studioMetaMap as any)?._stencil_lifecycle?.[String(currentRemote.device_id)] ?? (isDeployedRemote(currentRemote) ? "active" : "wip")) === "active") && !studioReadOnlyUnlock} onClick={() => openConfigurator("edit")} className="h-8 text-xs font-bold">
                          {isZh ? "更换外壳 / 改名" : "Edit Faceplate & ID"}
                        </Button>
                        <Button variant="destructive" size="sm" disabled={(((studioMetaMap as any)?._stencil_lifecycle?.[String(currentRemote.device_id)] ?? (isDeployedRemote(currentRemote) ? "active" : "wip")) === "active") && !studioReadOnlyUnlock} onClick={deleteSelectedRemote} className="h-8 text-xs font-bold">
                          {isZh ? "删除" : "Delete"}
                        </Button>
                      </div>
                    </div>

                    {/* 4-LAYER CONTEXT-AWARE ROUTING & ZONE INSPECTOR */}
                    {isCoreZoneMaster ? (
                      /* ================= LAYER 1: CORE PAIRED ZONE MASTER (e.g. Main FUT089 0x125C) ================= */
                      (() => {
                        const maxZ = Math.max(1, Number(currentRemote.num_zones) || 8);
                        const selZ = Math.min(Math.max(1, activeZone || 1), maxZ);
                        const pairedZones = allAliasEntries.filter((a) => Number(a.device_id) === currentRemote.device_id);
                        const curAliasObj = pairedZones.find((a) => Number(a.zone) === selZ);
                        const stackInfo = resolveStackForZone(sharedStacksMap, currentRemote.device_id, selZ, currentRemote.remote_type);
                        const totalBulbsInZone = stackInfo.entries.reduce((acc: number, it: any) => acc + (Number(it?.entry?.qty ?? it?.qty) || 1), 0);
                        const zoneProf = houseOrg.zone_profiles[`${currentRemote.device_id}:${selZ}`];
                        const ledMeta = getZoneLedMeta(zoneProf?.mode);
                        const nonRelayCandidates = remotes.filter(
                          (cand) =>
                            cand.device_id !== currentRemote.device_id &&
                            !isSmartHomeManagedRemote(cand) &&
                            !controlsRealHouseLights(cand) &&
                            cand.remote_type === currentRemote.remote_type &&
                            !curIncomingRelays.some((inc) => inc.device_id === cand.device_id)
                        );

                        return (
                          <div className="space-y-2.5">
                            <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/[0.07] px-3 py-2 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45">
                                    {isZh ? "★ 核心主控遥控 (基础层)" : "★ Core Zone Master (Base Layer)"}
                                  </span>
                                  <span className="font-extrabold text-xs text-emerald-950 dark:text-emerald-100">
                                    {isZh
                                      ? `2.4GHz 硬件直连 ${pairedZones.length} 个实体灯光分区`
                                      : `Direct 2.4 GHz RF Master Paired to ${pairedZones.length} House Light Zones`}
                                  </span>
                                </div>
                                <span className="font-mono text-[10.5px] text-emerald-800 dark:text-emerald-200 font-bold">
                                  {String(currentRemote.remote_type || 'fut089').toUpperCase()} · {maxZ}Z
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                {isZh
                                  ? "此实体遥控器直接与家中 Mi-Light 灯具对码，工作台仅提供与原厂核心遥控一致的分区灯具管理、对码/清码与镜像转发配置。"
                                  : "Directly paired to your physical Mi-Light receivers. Locked to authentic factory zone behavior — click any zone below to inspect its configured lights, pair/unpair bulbs, or manage relayed wall panels right from here."}
                              </p>
                            </div>

                            {/* Interactive Zone 1..8 Selector Pills */}
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-extrabold text-xs">
                                  {isZh ? "点击分区查看已配置灯具与对码操作：" : "Click a Zone to Inspect Configured Lights & Pair/Unpair Bulbs:"}
                                </span>
                                <span className="text-[10.5px] font-mono text-slate-500">
                                  {isZh ? `已命名 ${pairedZones.length}/${maxZ} 区` : `${pairedZones.length}/${maxZ} zones named`}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                {Array.from({ length: maxZ }, (_, idx) => idx + 1).map((z) => {
                                  const al = pairedZones.find((a) => Number(a.zone) === z);
                                  const st = resolveStackForZone(sharedStacksMap, currentRemote.device_id, z, currentRemote.remote_type);
                                  const qty = st.entries.reduce((s: number, x: any) => s + (Number(x?.entry?.qty ?? x?.qty) || 1), 0);
                                  const isSel = z === selZ;
                                  return (
                                    <button
                                      key={z}
                                      type="button"
                                      onClick={() => {
                                        setActiveZone(z);
                                        setVzgEditZone(z);
                                      }}
                                      className={`rounded-xl border p-2 text-left cursor-pointer transition ${
                                        isSel
                                          ? "backdrop-blur-sm border-teal-500/55 bg-teal-500/18 text-teal-900 dark:text-teal-100 shadow-xs"
                                          : al
                                          ? "border-emerald-500/40 bg-white dark:bg-slate-900 hover:border-teal-500"
                                          : "border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-slate-500"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span className="font-mono text-[10.5px] font-extrabold inline-flex items-center gap-1">
                                          <span>Z{z}</span>
                                          {houseOrg.zone_profiles[`${currentRemote.device_id}:${z}`]?.mode === "rgbw" && (
                                            <span className={`px-1 rounded text-[8.5px] font-sans font-extrabold ${isSel ? "bg-slate-950/20 text-slate-950" : "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200"}`} title={isZh ? "4路 RGBW 模式：色温自动转为 W 纯白" : "4ch RGBW Mode: Kelvin CCT auto-routes to Pure White"}>
                                              🟢RGBW
                                            </span>
                                          )}
                                        </span>
                                        {qty > 0 && (
                                          <span className={`px-1.5 py-0.2 rounded text-[9.5px] font-mono font-bold ${isSel ? "bg-slate-950/15" : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"}`}>
                                            {qty} 💡
                                          </span>
                                        )}
                                      </div>
                                      <div className="font-extrabold text-[11px] truncate mt-0.5">
                                        {al ? al.alias : (isZh ? "未命名分区" : "Unassigned")}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Selected Zone Detail Card + In-Place Actions */}
                              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/70 p-3 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="px-2 py-0.5 rounded backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45 font-mono text-xs font-extrabold">
                                      Zone {selZ}
                                    </span>
                                    <span className="text-sm font-extrabold">
                                      {curAliasObj ? curAliasObj.alias : (isZh ? `分区 ${selZ}` : `Zone ${selZ}`)}
                                    </span>
                                    {(() => {
                                      const cleanLedLabel = String(ledMeta.label || "").replace(/^[\uD800-\uDBFF][\uDC00-\uDFFF]\s*|^[\u25CF\u2B24\u26AA\u26AB]\s*/, "");
                                      const mMode = zoneProf?.mode || "rgb_cct";
                                      const ledDotCss =
                                        mMode === "rgbw"
                                          ? "bg-emerald-500 shadow-[0_0_7px_rgba(16,185,129,0.85)]"
                                          : mMode === "cct"
                                          ? "bg-amber-400 shadow-[0_0_7px_rgba(251,191,36,0.85)]"
                                          : mMode === "rgb"
                                          ? "bg-rose-500 shadow-[0_0_7px_rgba(244,63,94,0.85)]"
                                          : mMode === "dimmer"
                                          ? "bg-violet-500 shadow-[0_0_7px_rgba(139,92,246,0.85)]"
                                          : "bg-sky-500 shadow-[0_0_7px_rgba(14,165,233,0.85)]";
                                      return (
                                        <span
                                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold ${ledMeta.badgeCls}`}
                                          title={isZh ? "5合1控制器对应状态指示灯颜色" : "Matches physical 5-in-1 controller status LED color"}
                                        >
                                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 border border-white/50 ${ledDotCss}`} />
                                          <span>{cleanLedLabel}</span>
                                        </span>
                                      );
                                    })()}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="min-h-[34px] h-8 px-2 text-[11px] font-bold"
                                      onClick={() => sendDirectFixtureCmd(currentRemote.device_id, currentRemote.remote_type, selZ, { status: "ON" })}
                                    >
                                      ⚡ {isZh ? "开灯" : "Test ON"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="min-h-[34px] h-8 px-2 text-[11px] font-bold"
                                      onClick={() => sendDirectFixtureCmd(currentRemote.device_id, currentRemote.remote_type, selZ, { status: "OFF" })}
                                    >
                                      {isZh ? "关灯" : "Test OFF"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="min-h-[34px] h-8 px-2.5 text-[11px] font-extrabold border-teal-600/50 bg-teal-500/10 hover:bg-teal-500/20 text-teal-950 dark:text-teal-200"
                                      onClick={() =>
                                        setFixturePickerTarget({
                                          devId: currentRemote.device_id,
                                          zone: selZ,
                                          rType: currentRemote.remote_type,
                                          title: curAliasObj ? `Z${selZ} · ${curAliasObj.alias}` : `${currentRemote.name} · Z${selZ}`,
                                        })
                                      }
                                    >
                                      💡 {isZh ? "灯具型号与数量" : "Fixtures & Qty"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="min-h-[34px] h-8 px-2.5 text-[11px] font-extrabold border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-950 dark:text-emerald-100"
                                      onClick={() => openPairModalFor(currentRemote.device_id, selZ, "pair")}
                                    >
                                      🔗 {isZh ? "对码新灯" : "Pair + Bulb"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="min-h-[34px] h-8 px-2 text-[11px] font-extrabold border-rose-500/45 bg-rose-500/10 hover:bg-rose-500/20 text-rose-900 dark:text-rose-200"
                                      onClick={() => openPairModalFor(currentRemote.device_id, selZ, "unpair")}
                                    >
                                      🔓 {isZh ? "清码" : "Unpair"}
                                    </Button>
                                  </div>
                                </div>

                                {stackInfo.entries.length > 0 ? (
                                  <div className="pt-1 space-y-1.5">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                                      {stackInfo.entries.map((ent: any, eIdx: number) => {
                                        const rawSku = String(ent?.entry?.sku || ent?.hw?.sku || ent?.sku || "").trim();
                                        const rawQty = Number(ent?.entry?.qty ?? ent?.qty) || 1;
                                        const catHit = ent?.hw || ENRICHED_24GHZ_CATALOG.find((c) => String(c?.sku || "").toUpperCase() === rawSku.toUpperCase());
                                        const dispName = catHit ? ((isZh && (catHit as any).cleanNameZh) ? (catHit as any).cleanNameZh : catHit.cleanName) : rawSku;
                                        const imgSrc = catHit?.imageUrl || catHit?.thumb || "";
                                        const specBits = [catHit?.keySpecs?.power, catHit?.keySpecs?.voltage, catHit?.categoryLabel].filter(Boolean).slice(0, 2).join(" · ");
                                        return (
                                          <button
                                            key={eIdx}
                                            type="button"
                                            onClick={() =>
                                              setFixturePickerTarget({
                                                devId: currentRemote.device_id,
                                                zone: selZ,
                                                rType: currentRemote.remote_type,
                                                title: curAliasObj ? `Z${selZ} · ${curAliasObj.alias}` : `${currentRemote.name} · Z${selZ}`,
                                              })
                                            }
                                            title={isZh ? "点击修改此分区的灯具型号或数量" : "Click to edit zone fixtures or item count"}
                                            className="group relative flex items-center gap-2.5 rounded-xl border border-teal-600/30 bg-gradient-to-br from-teal-500/[0.07] via-white to-slate-50 dark:from-teal-950/35 dark:via-slate-900 dark:to-slate-950 p-2 text-left shadow-2xs hover:border-teal-600 hover:shadow-xs transition cursor-pointer"
                                          >
                                            <div className="relative h-12 w-12 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-white flex items-center justify-center p-1 shrink-0 shadow-2xs">
                                              {imgSrc ? (
                                                <img
                                                  src={imgSrc}
                                                  alt={rawSku}
                                                  onError={(e) => {
                                                    if (catHit?.thumb && e.currentTarget.src !== catHit.thumb) {
                                                      e.currentTarget.src = catHit.thumb;
                                                    }
                                                  }}
                                                  className="h-full w-full object-contain rounded"
                                                />
                                              ) : (
                                                <span className="text-lg">💡</span>
                                              )}
                                              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45 font-mono text-[10px] font-extrabold leading-none shadow-sm ring-2 ring-white dark:ring-slate-900">
                                                ×{rawQty}
                                              </span>
                                            </div>
                                            <div className="min-w-0 flex-1">
                                              <div className="flex items-center justify-between gap-1">
                                                <span className="font-mono text-[11px] font-extrabold text-teal-800 dark:text-teal-300">{rawSku}</span>
                                                <span className="text-[9.5px] font-bold text-slate-400 group-hover:text-teal-600 transition">
                                                  {isZh ? "编辑 ✎" : "Edit ✎"}
                                                </span>
                                              </div>
                                              <div className="font-extrabold text-[11.5px] text-slate-900 dark:text-slate-100 truncate leading-snug">
                                                {dispName}
                                              </div>
                                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                                {specBits || (isZh ? `已登记 ${rawQty} 件` : `${rawQty} unit(s) paired`)}
                                              </div>
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 pt-1">
                                    <span>
                                      {curAliasObj
                                        ? (isZh ? `「${curAliasObj.alias}」已对码在线，尚未登记具体灯具型号/盏数。` : `"${curAliasObj.alias}" is paired on Zone ${selZ} — click "Fixtures & Qty" above to specify bulb type & count.`)
                                        : (isZh ? "此分区暂未登记灯具。" : "No fixture specified on this zone yet.")}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* In-Place Relayed Secondary Remotes Manager */}
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-2.5 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="font-extrabold text-xs">
                                  📡 {isZh ? `镜像转发至此主控的副遥控 / 墙面面板 (${curIncomingRelays.length})` : `Relayed Wall Panels & Secondary Remotes (${curIncomingRelays.length})`}
                                </div>
                              </div>
                              {curIncomingRelays.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {curIncomingRelays.map((rel) => {
                                    const Cat = (window as any).MiBoxerCatalog;
                                    const relShell = getShellFamily(rel) || rel.visual_model;
                                    const relMod = catalogModels.find((m: any) => m.id === rel.visual_model) || catalogModels.find((m: any) => m.id === relShell) || catalogModels[0];
                                    const relFacia = lookupRemoteFacia(rel);
                                    const miniSvg =
                                      relMod && Cat?.renderModelSvg
                                        ? Cat.renderModelSvg(
                                            { ...relMod, facia: relFacia, touch_zones: rel.touch_zones, touchZones: rel.touch_zones },
                                            { size: "thumb", uid: `rel_mini_${rel.device_id}`, facia: relFacia, touchZones: rel.touch_zones }
                                          )
                                            .replace(/\swidth="[^"]*"/, "")
                                            .replace(/\sheight="[^"]*"/, "")
                                        : "";
                                    return (
                                      <div
                                        key={rel.device_id}
                                        className="flex items-center justify-between gap-2.5 p-2 rounded-xl border border-teal-600/35 bg-white dark:bg-slate-900 shadow-2xs text-xs"
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <button
                                            type="button"
                                            onClick={() => setSelectedId(rel.device_id)}
                                            title={isZh ? "点击切换到此转发面板" : "Click to inspect this relayed panel"}
                                            className="h-12 w-12 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-1 shrink-0 overflow-hidden cursor-pointer hover:border-teal-500 transition [&>svg]:max-h-10 [&>svg]:w-auto"
                                            dangerouslySetInnerHTML={miniSvg ? { __html: miniSvg } : undefined}
                                          />
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_5px_rgba(16,185,129,0.8)]" />
                                              <span className="font-extrabold text-xs truncate">{rel.name}</span>
                                              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9.5px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                                {rel.visual_model}
                                              </span>
                                            </div>
                                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                              <span className="font-mono">{rel.hex_id}</span> · {isZh ? `1:1 镜像同步 1–${rel.num_zones}区` : `1:1 Mirroring Z1–Z${rel.num_zones}`}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setSelectedId(rel.device_id)}
                                            className="min-h-[34px] h-8 px-2 text-[10.5px] font-extrabold border-teal-600/40 text-teal-800 dark:text-teal-200"
                                          >
                                            {isZh ? "查看" : "Inspect"}
                                          </Button>
                                          <button
                                            type="button"
                                            disabled={vzgSaving}
                                            onClick={async () => {
                                              setVzgSaving(true);
                                              try {
                                                const sr = await fetch("/settings", { cache: "no-store" });
                                                const so = await sr.json();
                                                const cleaned = (Array.isArray(so.zone_bridges) ? so.zone_bridges : []).filter(
                                                  (b: any) => !(Number(b.source_device_id) === rel.device_id && Number(b.target_device_id) === currentRemote.device_id)
                                                );
                                                so.zone_bridges = cleaned;
                                                await fetch("/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(so) });
                                                setZoneBridges(cleaned);
                                              } finally {
                                                setVzgSaving(false);
                                              }
                                            }}
                                            className="px-1.5 py-1 rounded text-[10px] font-bold text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                          >
                                            {isZh ? "移除" : "Remove"}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-500">
                                  {isZh ? "暂无副面板转发至此主控遥控。" : "No secondary wall panels currently relaying through this master remote."}
                                </div>
                              )}
                              {nonRelayCandidates.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <select
                                    id="addIncomingRelaySelect"
                                    className="h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-2 text-[11px] font-semibold"
                                    defaultValue={String(nonRelayCandidates[0].device_id)}
                                  >
                                    {nonRelayCandidates.map((c) => (
                                      <option key={c.device_id} value={c.device_id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                                        {c.name} ({c.hex_id} · {c.visual_model})
                                      </option>
                                    ))}
                                  </select>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={vzgSaving}
                                    className="h-7 text-[11px] font-extrabold"
                                    onClick={async () => {
                                      const selEl = document.getElementById("addIncomingRelaySelect") as HTMLSelectElement | null;
                                      const srcId = Number(selEl?.value || 0);
                                      const srcObj = remotes.find((x) => x.device_id === srcId);
                                      if (!srcObj) return;
                                      setVzgSaving(true);
                                      try {
                                        const sr = await fetch("/settings", { cache: "no-store" });
                                        const so = await sr.json();
                                        const kept = (Array.isArray(so.zone_bridges) ? so.zone_bridges : []).filter(
                                          (b: any) => Number(b.source_device_id) !== srcObj.device_id
                                        );
                                        const zTotal = Math.min(Number(srcObj.num_zones) || 8, maxZ);
                                        for (let z = 1; z <= zTotal; z++) {
                                          kept.push({
                                            source_device_id: srcObj.device_id,
                                            source_type: srcObj.remote_type,
                                            source_group: z,
                                            target_device_id: currentRemote.device_id,
                                            target_type: currentRemote.remote_type,
                                            target_group: z,
                                          });
                                        }
                                        so.zone_bridges = kept;
                                        await fetch("/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(so) });
                                        setZoneBridges(kept);
                                      } finally {
                                        setVzgSaving(false);
                                      }
                                    }}
                                  >
                                    + {isZh ? "添加 1:1 转发副面板" : "Add 1:1 Relayed Remote"}
                                  </Button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                              <span className="text-[11px] text-slate-500">
                                🔒 {isZh ? "基础核心遥控已锁定原厂标准功能（宏与贴膜页已禁用）" : "Core base remote locked to standard factory behavior (Tabs 2 & 3 disabled)"}
                              </span>
                              <Button size="sm" variant="outline" onClick={() => setStudioStep(4)} className="h-8 px-3 text-xs font-extrabold">
                                {isZh ? "订购备用遥控 / 灯具 →" : "Replacement Remote & Lights →"}
                              </Button>
                            </div>
                          </div>
                        );
                      })()
                    ) : isFull1To1RelayBase && singleRelayMaster ? (
                      /* ================= LAYER 2: 1:1 FULL RELAY BASE PANEL (e.g. Bare Wall B8 0x4542 -> 0x125C) ================= */
                      (() => {
                        const maxZ = Math.max(1, Number(currentRemote.num_zones) || 8);
                        const masterAliases = allAliasEntries.filter((a) => Number(a.device_id) === singleRelayMaster.device_id);
                        return (
                          <div className="space-y-3.5">
                            <div className="rounded-xl border-2 border-emerald-500/45 bg-emerald-500/[0.07] p-3.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45">
                                    {isZh ? "1:1 全分区镜像转发 (基础层)" : "1:1 Full-Relay Base Panel"}
                                  </span>
                                  <span className="font-extrabold text-xs text-emerald-950 dark:text-emerald-100">
                                    {isZh
                                      ? `全部 1–${maxZ} 区完整镜像转发至「${singleRelayMaster.name}」(${singleRelayMaster.hex_id})`
                                      : `All Zones Z1–Z${maxZ} Relay 1:1 to "${singleRelayMaster.name}" (${singleRelayMaster.hex_id})`}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedId(singleRelayMaster.device_id)}
                                  className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300 hover:underline cursor-pointer"
                                >
                                  {isZh ? "查看主控遥控 →" : "Inspect Master →"}
                                </button>
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                {isZh
                                  ? "全转发基础面板默认同步控制主控的全部分区（不在基础层单独勾选过滤分区）。如需屏蔽部分分区、自定义房间图标或拆分滑条，请在此面板上叠加一层定制贴膜。"
                                  : "A 1:1 relayed base panel mirrors all zones of its master intact. To filter specific zones, rename pads, or split sliders, add a Stencil Overlay layer on top of this panel below."}
                              </p>
                            </div>

                            {/* Read-Only All-Zones Checked Summary Grid */}
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-xs">
                                  ✅ {isZh ? `已启用全部 ${maxZ} 个镜像灯光分区 (只读)` : `All ${maxZ} Mirrored House Light Zones Active (Read-Only)`}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-1.5">
                                {Array.from({ length: maxZ }, (_, idx) => idx + 1).map((z) => {
                                  const al = masterAliases.find((a) => Number(a.zone) === z);
                                  const st = resolveStackForZone(sharedStacksMap, singleRelayMaster.device_id, z, singleRelayMaster.remote_type);
                                  const qty = st.entries.reduce((s: number, x: any) => s + (Number(x?.entry?.qty ?? x?.qty) || 1), 0);
                                  return (
                                    <div
                                      key={z}
                                      className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/45 bg-emerald-500/[0.08] px-2.5 py-1.5"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="h-4 w-4 rounded backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45 flex items-center justify-center text-[10px] font-extrabold shrink-0">✓</span>
                                        <div className="min-w-0 truncate">
                                          <div className="font-extrabold text-[11px] truncate">
                                            Z{z} → {al ? al.alias : `Master Zone ${z}`}
                                          </div>
                                          <div className="font-mono text-[9.5px] text-slate-500 truncate">
                                            {singleRelayMaster.hex_id} · Z{z}{qty > 0 ? ` · ${qty} fixture(s)` : ""}{houseOrg.zone_profiles[`${singleRelayMaster.device_id}:${z}`]?.mode === "rgbw" ? (isZh ? " · 🟢4路RGBW(色温转纯白)" : " · 🟢4ch RGBW (Auto CCT→W)") : ""}
                                          </div>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => sendVirtualTx("on", 1, z, currentRemote)}
                                        className="px-2 py-0.5 rounded border border-emerald-500/40 bg-white dark:bg-slate-900 hover:bg-amber-500/20 text-[10px] font-bold cursor-pointer shrink-0"
                                      >
                                        ON
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {isCapPanel && (
                              <div className="rounded-xl border-2 border-dashed border-teal-600/50 bg-teal-500/[0.06] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                                <div>
                                  <div className="font-extrabold text-xs text-teal-950 dark:text-teal-100">
                                    🎨 {isZh ? `在「${currentRemote.name}」之上叠加定制贴膜图层` : `Add a Stencil Overlay Layer on Top of ${currentRemote.name}`}
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                    {isZh
                                      ? "保留底层 B8 原厂转发（支持掀角透视对比），同时在贴膜层过滤分区、定制房间图标与夜光打印。"
                                      : "Keeps your standard B8 base underneath (with Peel-Back X-Ray) while unlocking zone filtering, custom room icons & Tabs 2–3."}
                                  </div>
                                </div>
                                <Button
                                  size="sm"
                                  onClick={openStencilDesignerModal}
                                  className="backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs font-extrabold text-xs"
                                >
                                  + {isZh ? "新建上层贴膜 →" : "Build Stencil Overlay →"}
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      /* ================= LAYER 3 & 4: UNPAIRED SUB-ZONE FAN-OUT (e.g. 4Z FUT092 0x6AA6 in 8Z World) OR STENCIL LAYER ================= */
                      <div className="rounded-xl border border-teal-600/35 bg-teal-500/[0.04] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45">
                                {isStencilLayer
                                  ? (isZh ? "🎨 定制贴膜图层" : "🎨 Stencil Overlay Layer")
                                  : (isZh ? "🔀 跨分区多灯编组模式" : "🔀 Multi-Zone Lighting Fan-Out")}
                              </span>
                              <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                                {isSubZoneFanoutBase
                                  ? (isZh
                                      ? `将此 ${currentRemote.num_zones} 区遥控按键自由映射到全屋任意灯光分区组合`
                                      : `Map Each Button (Z1–Z${currentRemote.num_zones}) to Any Combination of Your House Light Zones`)
                                  : (isZh ? "分区与多灯扇出路由" : "Zone & 1-to-Many Lighting Group Routing")}
                              </span>
                            </div>
                            {isSubZoneFanoutBase && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                                {isZh
                                  ? "此遥控未直接绑死单一灯泡，网关可在本地将 Z1–Z4 同步扇出至多个房间灯组（例如 Z1 同时控制主筒灯+佛像灯，Z2 控制玄关灯+厨房筒灯）！"
                                  : "Because this remote isn't hard-paired to a single bulb, the Hub routes its Z1–Z" + currentRemote.num_zones + " buttons locally to any group of your 8 house zones (e.g. Z1 → Main Downlights + Budha Lamp, Z2 → Entrance + Kitchen)!"}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Un-greyed, Directly Selectable 1-to-Many Zone Group Mapper */}
                        {(() => {
                          const remMaxZones = Math.max(1, Number(currentRemote.num_zones) || 1);
                          const effSelZone = Math.min(Math.max(1, vzgEditZone), remMaxZones);
                          const curSrcBridges = zoneBridges.filter(
                            (b: any) =>
                              Number(b.source_device_id) === currentRemote.device_id &&
                              Number(b.target_device_id) !== currentRemote.device_id &&
                              Number(b.source_group) > 0
                          );
                          const activeZoneTargets = curSrcBridges.filter((b: any) => Number(b.source_group) === effSelZone);

                          const candidateMap = new Map<string, { alias: string; device_id: number; zone: number; device_type: string; isAtomic: boolean }>();
                          allAliasEntries.forEach((al) => {
                            if (al.device_id === currentRemote.device_id && al.device_type === currentRemote.remote_type) return;
                            const k = `${al.device_type}:${al.device_id}:${al.zone}`;
                            const isAt = al.device_id >= 0x9100 && al.device_id <= 0x93FF;
                            candidateMap.set(k, { ...al, isAtomic: isAt });
                          });
                          const allCandidates = Array.from(candidateMap.values()).sort((a, b) => a.zone - b.zone || a.alias.localeCompare(b.alias));

                          return (
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-1.5">
                                  {Array.from({ length: remMaxZones }, (_, idx) => idx + 1).map((z) => {
                                    const zTargets = curSrcBridges.filter((b: any) => Number(b.source_group) === z);
                                    const zCount = zTargets.length;
                                    const isSel = z === effSelZone;
                                    return (
                                      <button
                                        key={z}
                                        type="button"
                                        onClick={() => {
                                          setVzgEditZone(z);
                                          setActiveZone(z);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition flex items-center gap-1.5 ${
                                          isSel
                                            ? "backdrop-blur-sm border-teal-500/55 bg-teal-500/18 text-teal-900 dark:text-teal-100 shadow-xs"
                                            : zCount > 0
                                            ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
                                            : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-500"
                                        }`}
                                      >
                                        <span>{remMaxZones === 1 ? (isZh ? "主控键 (Z1)" : "Main Pad (Z1)") : `Z${z}`}</span>
                                        <span className={`px-1.5 rounded text-[10px] font-mono ${isSel ? "bg-slate-950/15" : zCount > 0 ? "backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45" : "bg-slate-200 dark:bg-slate-800"}`}>
                                          {zCount}💡
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {curSrcBridges.length > 0 && (
                                  <button
                                    type="button"
                                    disabled={vzgSaving}
                                    onClick={async () => {
                                      setVzgSaving(true);
                                      try {
                                        const sr = await fetch("/settings", { cache: "no-store" });
                                        const so = await sr.json();
                                        const cleaned = (Array.isArray(so.zone_bridges) ? so.zone_bridges : []).filter(
                                          (b: any) => Number(b.source_device_id) !== currentRemote.device_id
                                        );
                                        so.zone_bridges = cleaned;
                                        await fetch("/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(so) });
                                        setZoneBridges(cleaned);
                                      } finally {
                                        setVzgSaving(false);
                                      }
                                    }}
                                    className="px-2 py-1 rounded border border-rose-500/45 bg-rose-500/10 hover:bg-rose-500/25 text-rose-900 dark:text-rose-200 text-[10.5px] font-extrabold cursor-pointer"
                                  >
                                    ✂️ {isZh ? "清空映射" : "Clear All"}
                                  </button>
                                )}
                              </div>

                              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-3 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                  <span className="font-extrabold text-slate-800 dark:text-slate-100">
                                    {isZh
                                      ? `勾选按下「Z${effSelZone}」时同步控制的房间灯组 (${activeZoneTargets.length} 已选)：`
                                      : `Tick the House Light Zones controlled together by Button Z${effSelZone} (${activeZoneTargets.length} selected):`}
                                  </span>
                                  {activeZoneTargets.length > 0 && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => sendVirtualTx("on", 1, effSelZone, currentRemote)}
                                        className="px-2.5 py-0.5 rounded backdrop-blur-sm bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45 shadow-2xs font-extrabold text-[10.5px] cursor-pointer"
                                      >
                                        ⚡ {isZh ? `测试 Z${effSelZone} 开` : `Test Z${effSelZone} ON`}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => sendVirtualTx("off", 0, effSelZone, currentRemote)}
                                        className="px-2 py-0.5 rounded border hover:bg-accent font-bold text-[10.5px] cursor-pointer"
                                      >
                                        OFF
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-1.5">
                                  {allCandidates.map((cand) => {
                                    const checked = activeZoneTargets.some(
                                      (b: any) =>
                                        Number(b.target_device_id) === cand.device_id &&
                                        String(b.target_type) === cand.device_type &&
                                        Number(b.target_group) === cand.zone
                                    );
                                    const st = resolveStackForZone(sharedStacksMap, cand.device_id, cand.zone, cand.device_type);
                                    const qty = st.entries.reduce((s: number, x: any) => s + (Number(x?.entry?.qty ?? x?.qty) || 1), 0);
                                    return (
                                      <label
                                        key={`${cand.device_type}:${cand.device_id}:${cand.zone}`}
                                        className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 cursor-pointer transition ${
                                          checked
                                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100"
                                            : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 hover:border-teal-500"
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <input
                                            type="checkbox"
                                            disabled={vzgSaving}
                                            checked={checked}
                                            onChange={() =>
                                              toggleVirtualZoneTarget(
                                                currentRemote,
                                                effSelZone,
                                                cand.device_id,
                                                cand.device_type,
                                                cand.zone
                                              )
                                            }
                                            className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                                          />
                                          <div className="min-w-0 truncate">
                                            <div className="font-extrabold text-xs truncate">{cand.alias}</div>
                                            <div className="font-mono text-[10px] text-slate-500 truncate">
                                              Master Z{cand.zone} · {cand.device_type}{qty > 0 ? ` · ${qty} bulb(s)` : ""}{houseOrg.zone_profiles[`${cand.device_id}:${cand.zone}`]?.mode === "rgbw" ? (isZh ? " · 🟢RGBW转纯白" : " · 🟢RGBW Auto-W") : ""}
                                            </div>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={(ev) => {
                                            ev.preventDefault();
                                            ev.stopPropagation();
                                            sendDirectFixtureCmd(cand.device_id, cand.device_type, cand.zone, { status: "ON" });
                                          }}
                                          className="px-1.5 py-0.5 rounded border bg-background hover:bg-amber-500/20 text-[9.5px] font-mono font-bold cursor-pointer shrink-0"
                                        >
                                          ON
                                        </button>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Physical <-> Stencil Companion Binding (ONLY for Custom Stencil Layers) */}
                        {isCustomEntry && (
                          <div className={`rounded-xl border p-3 space-y-2 ${linkedPhys ? "border-emerald-500/45 bg-emerald-500/10" : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"}`}>
                            <div className="font-extrabold text-xs">
                              {linkedPhys
                                ? `🟢 ${isZh ? "已贴合实体面板：" : "Mounted onto Physical Panel: "}${linkedPhys.name} (${linkedPhys.hex_id})`
                                : `🔗 ${isZh ? `将此贴膜绑定到实体 ${shellCode} 面板` : `Mount this Stencil onto a Physical ${shellCode} Panel`}`}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={linkedPhys ? String(linkedPhys.device_id) : ""}
                                onChange={(e) => {
                                  const valId = Number(e.target.value);
                                  if (!valId) { saveRemoteLink(currentRemote, null); return; }
                                  const found = remotes.find((r) => r.device_id === valId);
                                  if (found) saveRemoteLink(currentRemote, found);
                                }}
                                className="h-8 py-0 pl-2.5 pr-7 leading-tight rounded-lg border bg-background text-xs font-semibold"
                              >
                                <option value="">{isZh ? `仅作为虚拟面板 (${currentRemote.hex_id})` : `Virtual Only (${currentRemote.hex_id})`}</option>
                                {sortedPhys.map((p) => (
                                  <option key={p.device_id} value={p.device_id}>{p.name} ({p.hex_id} · {p.visual_model})</option>
                                ))}
                              </select>
                              <Button
                                size="sm"
                                variant={isListening ? "default" : "outline"}
                                className="h-8 text-xs font-bold"
                                onClick={() => setPairingCustomId(isListening ? null : currentRemote.device_id)}
                              >
                                {isListening ? (isZh ? "取消监听" : "Cancel Listen") : (isZh ? "📡 按面板自动绑定" : "📡 Press Panel to Link")}
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-amber-500/25">
                          <span className="text-[11px] text-slate-500">
                            {allowMacroAndStencilTabs
                              ? (isZh ? "贴膜图层已激活：可继续配置多击宏与 1:1 贴膜设计" : "Stencil layer active — Tabs 2 & 3 unlocked")
                              : (isZh ? "标准实体遥控扇出模式（叠加贴膜后可解锁宏与贴膜设计）" : "Base hardware fan-out mode (add a stencil overlay to unlock Tabs 2 & 3)")}
                          </span>
                          {allowMacroAndStencilTabs ? (
                            <Button size="sm" onClick={() => setStudioStep(2)} className="h-8 px-4 text-xs font-extrabold backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs">
                              {isZh ? "下一步：按键与宏分区 →" : "Next: Touch & Macros →"}
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => setStudioStep(4)} className="h-8 px-3 text-xs font-extrabold">
                              {isZh ? "订购备用遥控 / 灯具 →" : "Replacement Remote & Lights →"}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ========================================================= */}
                {/* STEP 2: TOUCH ZONES, MULTI-TAP GESTURES & PAD TESTER      */}
                {/* ========================================================= */}
                {allowMacroAndStencilTabs && studioStep === 2 && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">
                          {isZh ? "第 2 步 · 多击手势与色环/滑条宏切片" : "Step 2 · Multi-Tap Gestures & Segmented Touch Zones"}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {isZh ? "将色环与滑条升级为独立场景宏按键" : "Turn Continuous Rings & Sliders into Discrete Macro Pads"}
                        </h3>
                      </div>
                      {isSmartHomeManagedRemote(currentRemote) ? (
                        <Button size="sm" onClick={() => openExternalSmartHomeStudio(currentRemote, shellCode)} className="h-8 px-3 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white">
                          ↗ {isZh ? "在 HA / HB 工坊配置宏分区" : "Edit Slices in Smart Home Studio"}
                        </Button>
                      ) : (
                        <Button size="sm" onClick={openMacroStudio} className="h-8 px-3 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white">
                          🎛️ {isZh ? "配置灯光手势与切片" : "Configure Lighting Slices"}
                        </Button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">1× Tap</Badge>
                      {currentRemote.gestures?.double && <Badge className="bg-sky-600 text-white">2× Double Tap</Badge>}
                      {currentRemote.gestures?.triple && <Badge className="backdrop-blur-sm bg-indigo-500/16 text-indigo-900 dark:text-indigo-100 border border-indigo-500/45">3× Triple Tap</Badge>}
                      {currentRemote.gestures?.long !== false && <Badge variant="secondary">Hold → Night / Scene</Badge>}
                      {activeSegmentedBadges.length > 0 ? (
                        activeSegmentedBadges.map((b, idx) => (
                          <Badge key={idx} className="backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45">{b}</Badge>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {isZh ? "当前为标准连续调光模式（点击右上角可将色环切分为 2–12 个独立按键）" : "Standard continuous ring/sliders active (click Configure above to slice into 2–12 macro buttons)."}
                        </span>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-[11px] uppercase tracking-wider text-slate-500">
                          {isZh ? "测试目标通道 (Active Zone)" : "Active Test Zone"}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {[0, ...Array.from({ length: Math.min(currentRemote.num_zones, 8) }, (_, i) => i + 1)].map((z) => (
                            <button
                              key={z}
                              type="button"
                              onClick={() => setActiveZone(z)}
                              className={`min-h-[34px] h-8 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                                activeZone === z
                                  ? "backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950 border-slate-900 dark:border-white"
                                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-accent"
                              }`}
                            >
                              {z === 0 ? "All" : `Z${z}`}
                            </button>
                          ))}
                        </div>
                      </div>

                      {curTz && (curTz.hue_ring.enabled || curTz.cct_bar.enabled || curTz.sat_bar.enabled || curTz.bri_bar.enabled) && (
                        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-2.5 space-y-1.5">
                          <div className="text-[11px] font-extrabold text-sky-800 dark:text-sky-200">
                            {isZh ? `已激活切片宏按键 (Z${activeZone})` : `Active Segmented Macro Pads (Z${activeZone})`}
                          </div>
                          {(["hue_ring", "cct_bar", "sat_bar", "bri_bar"] as const).map((sk) => {
                            const sc = curTz[sk];
                            if (!sc.enabled || !(sc.zone_mask & activeZoneBit)) return null;
                            const pref = sk === "hue_ring" ? "hue_seg_" : sk === "cct_bar" ? "cct_seg_" : sk === "sat_bar" ? "sat_seg_" : "bri_seg_";
                            return (
                              <div key={sk} className="flex flex-wrap gap-1.5">
                                {Array.from({ length: sc.segments }, (_, i) => {
                                  const lbl = sc.labels[i] || `#${i + 1}`;
                                  return (
                                    <Button
                                      key={i}
                                      size="sm"
                                      variant="outline"
                                      className="h-7 text-xs border-sky-500/50 bg-white dark:bg-slate-900"
                                      onClick={() => sendVirtualTx(`${pref}${i + 1}`, i + 1, activeZone, currentRemote, lbl)}
                                    >
                                      #{i + 1}: {lbl}
                                    </Button>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-4 gap-1.5">
                        <Button size="sm" className="h-8 backdrop-blur-sm bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45 shadow-2xs font-bold" onClick={() => sendVirtualTx("on", 0)}>I (ON)</Button>
                        <Button size="sm" variant="destructive" className="h-8 font-bold" onClick={() => sendVirtualTx("off", 0)}>O (OFF)</Button>
                        <Button size="sm" variant="outline" className="h-8 font-semibold" onClick={() => sendVirtualTx("set_white", 0)}>W (White)</Button>
                        <Button size="sm" variant="outline" className="h-8 font-semibold" onClick={() => sendVirtualTx("night_mode", 0)}>Night</Button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                      <Button variant="outline" size="sm" onClick={() => setStudioStep(1)} className="h-8 text-xs font-bold">
                        ← {isZh ? "上一步" : "Back"}
                      </Button>
                      <Button size="sm" onClick={() => setStudioStep(3)} className="h-8 px-4 text-xs font-extrabold">
                        {isZh ? "下一步：贴膜外观设计 →" : "Next: Stencil Design →"}
                      </Button>
                    </div>
                  </div>
                )}

                {/* ========================================================= */}
                {/* STEP 3: 1:1 MM CAPACITIVE STENCIL & FACEPLATE DESIGNER    */}
                {/* ========================================================= */}
                {allowMacroAndStencilTabs && studioStep === 3 && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-fuchsia-600">
                          {isZh ? "第 3 步 · Mi-Light 1:1 灯光贴膜工坊" : "Step 3 · Mi-Light 1:1 Lighting Stencil Studio"}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {isZh ? `定制 ${shellCode} 专属图标、房间文字与夜光盲点` : `Customize ${shellCode} Icons, Room Labels & Tactile Layers`}
                        </h3>
                      </div>
                      {isCapPanel && (
                        isSmartHomeManagedRemote(currentRemote) ? (
                          <Button
                            size="sm"
                            data-hub-stencil-btn="1"
                            onClick={() => openExternalSmartHomeStudio(currentRemote, shellCode)}
                            className="h-8 px-3.5 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white"
                          >
                            ↗ {isZh ? "前往 HA / HB 智能贴膜工坊编辑" : "Edit in HA / HB Smart Stencil Studio"}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            data-hub-stencil-btn="1"
                            onClick={openStencilDesignerModal}
                            className="h-8 px-3.5 text-xs font-extrabold bg-fuchsia-600 hover:bg-fuchsia-700 text-white"
                          >
                            💡 {currentCatalogModel?.isCustom ? (isZh ? "编辑纯灯光贴膜画布" : "Edit Lighting Stencil") : (isZh ? "打开 Mi-Light 灯光贴膜画布" : "Launch Lighting Stencil Studio")}
                          </Button>
                        )
                      )}
                    </div>

                    {(() => {
                      const cp = window.MiBoxerCatalog?.getCertifiedProfile?.(currentCatalogModel);
                      if (!cp) return null;
                      const lr = cp.lightingRules || {};
                      return (
                        <details data-confirmed-ops-card="1" open className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-[11px] space-y-1">
                          <summary className="cursor-pointer font-extrabold text-emerald-800 dark:text-emerald-300">
                            ✅ {isZh ? "已射频认证 · 已确认照明操作" : "RF Certified · Confirmed Lighting Operation"} ({cp.model} · {cp.confirmedProto})
                          </summary>
                          <div className="text-slate-700 dark:text-slate-200 leading-snug">
                            <b>{lr.colorCapabilities?.label || "Standard"}</b> · Z{(lr.activeZones || [1]).join(",Z")} · {lr.linkingProcedure || ""} / {lr.unlinkingProcedure || ""}
                          </div>
                        </details>
                      );
                    })()}
                    {isCapPanel ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1">
                          <div className="font-extrabold text-xs">📐 {physDimsMm} (1:1 mm)</div>
                          <p className="text-[11px] text-slate-500">
                            {isZh ? "0.12–0.18mm 超薄介电层，100% 保留原厂玻璃电容灵敏度与指示灯微孔。" : "0.12–0.18 mm dielectric thickness keeps 100% native glass touch sensitivity & laser LED pinholes."}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1">
                          <div className="font-extrabold text-xs text-emerald-900 dark:text-emerald-300">🌙 {isZh ? "铝酸锶长效夜光层" : "Strontium Aluminate Glow"}</div>
                          <p className="text-[11px] text-slate-500">
                            {isZh ? "夜间无需摸黑找开关，图标微光清晰可辨且不刺眼。" : "Precision icon knockouts softly illuminate room & scene symbols in dark hallways."}
                          </p>
                        </div>
                        <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 space-y-1">
                          <div className="font-extrabold text-xs text-violet-900 dark:text-violet-300">⠿ {isZh ? "UV 浮雕盲操触点" : "Raised UV Tactile Bumps"}</div>
                          <p className="text-[11px] text-slate-500">
                            {isZh ? "解决纯平玻璃面板容易误触的痛点，指尖一摸即准。" : "RDG_GLOSS micro-raised tactile locator rings let your fingers feel every zone pad without looking."}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2">
                        <div className="font-extrabold text-xs text-amber-950 dark:text-amber-200">
                          {isZh ? `当前选中为手持按键遥控器 (${shellCode})` : `${shellCode} is a Handheld Push-Button Remote`}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {isZh
                            ? "平面电容贴膜专用于 B8 / B4 / B0 / T4 等钢化玻璃墙壁面板。你可以点击上方栏中的 B8 面板或新建虚拟 B8 面板来进入完整贴膜画布！"
                            : "Full-surface capacitive overlays are designed for flat glass wall panels (B8, B4, B0, T1–T4). Click any B8 / B4 / B0 panel in the top ribbon—or create a Virtual B8 Panel—to launch the full 1:1 Stencil Canvas."}
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-800/30">
                      <div>
                        <div className="font-extrabold text-xs">🖨️ {isZh ? "免费 1:1 家庭纸样测试打印 (SVG)" : "Free 1:1 Home Paper Test-Fit (SVG)"}</div>
                        <div className="text-[11px] text-slate-500">
                          {isZh ? "下单前可先用普通打印机按 100% 比例打印核对尺寸与孔位。" : "Print at 100% scale on paper to test your room labels on the wall before ordering."}
                        </div>
                      </div>
                      <Button variant="outline" size="sm" onClick={downloadStageSvg} className="h-8 text-xs font-bold">
                        ⬇ {isZh ? "下载 1:1 SVG 矢量图" : "Download 1:1 SVG"}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                      <Button variant="outline" size="sm" onClick={() => setStudioStep(2)} className="h-8 text-xs font-bold">
                        ← {isZh ? "上一步" : "Back"}
                      </Button>
                      <Button size="sm" onClick={() => setStudioStep(4)} className="h-8 px-4 text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white">
                        {isZh ? "下一步：定制贴膜与选购硬件 →" : "Next: Order Stencil & Hardware →"}
                      </Button>
                    </div>
                  </div>
                )}

                {/* ========================================================= */}
                {/* STEP 4: STOREFRONT — CUSTOM STENCIL + REMOTES + LIGHTS    */}
                {/* ========================================================= */}
                {studioStep === 4 && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                          {isZh ? "第 4 步 · 1:1 激光贴膜打印与硬件清单直达" : "Step 4 · Custom Print-on-Demand & Hardware Shopping List"}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {isZh ? "一键订购激光精裁贴膜、实体墙壁面板与配套灯具" : "Order Your Precision Stencil, Wall Panels & Extra 2.4 GHz Lights"}
                        </h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200">
                        🌍 {isZh ? "全球直发 (AU · UK · EU · US)" : "Ships Globally (AU · UK · EU · US)"}
                      </span>
                    </div>

                    {/* 1. Custom Stencil Material & Tactile Options */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs">
                          1. {isZh ? `${shellCode} 定制电容贴膜材质 (${physDimsMm})` : `${shellCode} Custom Capacitive Overlay (${physDimsMm})`}
                        </span>
                        {podQty >= 2 && (
                          <span className="text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400">
                            ✦ {isZh ? "已享多件 85 折优惠 (-15%)" : "15% Multi-Switch Discount Applied!"}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(
                          [
                            ["removable_matte", isZh ? "可移无痕哑光膜" : "Removable Matte", "$19", isZh ? "租房友好 · 零残胶随时换" : "Peel & reposition cleanly"],
                            ["permanent_matte", isZh ? "建筑级磨砂永固膜" : "Architectural Matte", "$24", isZh ? "抗指纹涂层 · 墙面丝滑触感" : "Anti-fingerprint satin finish"],
                            ["lexan_poly", isZh ? "Lexan 聚碳酸酯硬膜" : "Pro Lexan Poly", "$34", isZh ? "0.18mm 工业级耐磨面板层" : "0.18mm rigid OEM fascia"],
                          ] as const
                        ).map(([k, name, price, desc]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setPodFinish(k)}
                            className={`rounded-xl border-2 p-2.5 text-left cursor-pointer transition ${
                              podFinish === k
                                ? "border-cyan-600 bg-cyan-500/12 text-slate-900 dark:text-white"
                                : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                            }`}
                          >
                            <div className="flex items-center justify-between font-extrabold text-xs">
                              <span>{name}</span>
                              <span className="text-cyan-700 dark:text-cyan-300">{price}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">{desc}</div>
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 cursor-pointer bg-slate-50/70 dark:bg-slate-800/50">
                            <input type="checkbox" checked={podGlow} onChange={(e) => setPodGlow(e.target.checked)} className="rounded accent-emerald-600" />
                            <span className="font-bold text-[11px]">🌙 {isZh ? "夜光图标层 (+$6)" : "Glow-in-the-Dark Legends (+$6)"}</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 cursor-pointer bg-slate-50/70 dark:bg-slate-800/50">
                            <input type="checkbox" checked={podTactile} onChange={(e) => setPodTactile(e.target.checked)} className="rounded accent-cyan-600" />
                            <span className="font-bold text-[11px]">⠿ {isZh ? "UV 盲操凸点 (+$8)" : "Raised UV Tactile Bumps (+$8)"}</span>
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={`https://go.smartspaces.dev/buy?sku=${encodeURIComponent(shellCode)}&region=AU&store=amazon&fallback=${encodeURIComponent("https://www.amazon.com.au/s?k=MiBoxer+" + shellCode)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="lg-pill min-h-[34px] px-2.5 py-1 rounded-full text-[11px] font-extrabold border border-slate-300 dark:border-cyan-400/35 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-cyan-100 inline-flex items-center gap-1"
                          >
                            🛒 {isZh ? "Amazon / AliExpress 硬件清单 ↗" : "+ Hardware Shopping List (Amazon/AliExpress) ↗"}
                          </a>
                        </div>

                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1">
                          <span className="text-[11px] font-semibold text-slate-500">{isZh ? "贴膜数量：" : "Overlays:"}</span>
                          <button type="button" onClick={() => setPodQty((q) => Math.max(1, q - 1))} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 font-extrabold cursor-pointer">−</button>
                          <span className="font-mono font-extrabold w-5 text-center">{podQty}</span>
                          <button type="button" onClick={() => setPodQty((q) => q + 1)} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 font-extrabold cursor-pointer">+</button>
                        </div>
                      </div>
                    </div>

                    {/* 2. Add Matching Physical MiBoxer Wall Panel / Remote */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-xs">
                          2. {isZh ? `增配原厂实体 ${shellCode} 2.4GHz 面板 / 遥控器` : `Need an Extra Physical ${shellCode} Panel / Remote?`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isZh
                            ? `双控走廊、床头或新房间加装原装 MiBoxer ${shellCode}（已实测兼容双射频网关）· $${hwUnitUsd}/台`
                            : `Add genuine MiBoxer ${shellCode} hardware for multi-way hallways or bedrooms ($${hwUnitUsd} ea).`}
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1.5 rounded-lg border bg-white dark:bg-slate-900 px-2 py-1">
                        <button type="button" onClick={() => setPodExtraRemoteQty((q) => Math.max(0, q - 1))} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 font-extrabold cursor-pointer">−</button>
                        <span className="font-mono font-extrabold w-5 text-center">{podExtraRemoteQty}</span>
                        <button type="button" onClick={() => setPodExtraRemoteQty((q) => q + 1)} className="w-6 h-6 rounded backdrop-blur-sm bg-emerald-500/16 text-emerald-900 dark:text-emerald-100 border border-emerald-500/45 font-extrabold cursor-pointer">+</button>
                      </div>
                    </div>

                    {/* 3. Add Extra 2.4GHz Bulbs, Downlights & 5-in-1 Strip Controllers */}
                    <div className="space-y-2">
                      <div className="font-extrabold text-xs">
                        3. {isZh ? "顺便增配同频 2.4GHz 灯具与 5合1 灯带控制器" : "Add Compatible 2.4 GHz Bulbs, Downlights & Strip Controllers"}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {fallbackFixtures.map((fx) => {
                          const q = podLightCart[fx.sku] || 0;
                          const unitEst = /PR5|WL5|FUT03/i.test(fx.sku) ? 22 : /FUTC/i.test(fx.sku) ? 45 : 18;
                          return (
                            <div key={fx.sku} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-950/40">
                              <div className="flex items-center gap-2 min-w-0">
                                <img src={fx.thumb || fx.imageUrl} alt={fx.sku} className="w-8 h-8 rounded object-contain bg-white border p-0.5 shrink-0" />
                                <div className="min-w-0">
                                  <div className="font-extrabold text-[11px] truncate">{fx.sku} · ${unitEst}</div>
                                  <div className="text-[10px] text-slate-500 truncate">{isZh ? fx.cleanNameZh || fx.cleanName : fx.cleanName}</div>
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-1 shrink-0">
                                {q > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setPodLightCart((p) => ({ ...p, [fx.sku]: Math.max(0, q - 1) }))}
                                    className="w-6 h-6 rounded border text-xs font-extrabold cursor-pointer"
                                  >
                                    −
                                  </button>
                                )}
                                {q > 0 && <span className="font-mono font-extrabold text-xs w-4 text-center">{q}</span>}
                                <button
                                  type="button"
                                  onClick={() => setPodLightCart((p) => ({ ...p, [fx.sku]: q + 1 }))}
                                  className="h-6 px-2 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-[10.5px] font-extrabold cursor-pointer"
                                >
                                  {q > 0 ? "+" : (isZh ? "+ 加购" : "+ Add")}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Checkout Summary Bar */}
                    <div className="rounded-2xl border-2 border-rose-500/40 bg-rose-500/5 p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-500">
                            {podQty}× {shellCode} Stencil
                            {podExtraRemoteQty > 0 ? ` + ${podExtraRemoteQty}× ${shellCode} Panel` : ""}
                            {lightsBundleItems.length > 0 ? ` + ${lightsBundleItems.reduce((s, x) => s + x.qty, 0)}× Lights` : ""}
                          </div>
                          <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                            {isZh ? `预估总计：$${grandTotalUsd} USD` : `Estimated Bundle: $${grandTotalUsd} USD`}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button variant="outline" size="sm" onClick={downloadStageSvg} className="h-9 text-xs font-bold">
                            🖨️ {isZh ? "1:1 纸样" : "1:1 SVG"}
                          </Button>
                          <button
                            type="button"
                            onClick={handlePodOrderExportOrCheckout}
                            className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm cursor-pointer transition"
                          >
                            🛒 {podCheckoutUrl.trim() ? (isZh ? "前往 Stripe 结账 →" : "Proceed to Checkout →") : (isZh ? "生成定制订单包 (POD)" : "Order Custom Bundle →")}
                          </button>
                        </div>
                      </div>
                      <details className="text-[10.5px] text-slate-500">
                        <summary className="cursor-pointer font-semibold hover:text-slate-800 dark:hover:text-slate-200">
                          {isZh ? "⚙️ 店主设置：绑定 Stripe / 在线商店结账链接 (可选)" : "⚙️ Storefront Endpoint (Optional Stripe / Shop Checkout URL)"}
                        </summary>
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            type="url"
                            value={podCheckoutUrl}
                            onChange={(e) => {
                              setPodCheckoutUrl(e.target.value);
                              try { localStorage.setItem("mlrs_pod_checkout_url", e.target.value.trim()); } catch {}
                            }}
                            placeholder="https://you-automate.com/checkout"
                            className="flex-1 min-h-[34px] h-8 px-2.5 rounded border bg-background text-xs font-mono"
                          />
                        </div>
                      </details>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* ======================================================================= */}
      {/* MODAL 1: Gestures & Graphical Segmented Ring / Slider Macro-Pad Editor  */}
      {/* ======================================================================= */}
      {macroOpen && currentRemote && (
        <div className="fixed inset-0 z-[10050] bg-black/60 backdrop-blur-sm flex items-center justify-center overflow-y-auto p-4">
          <div className="bg-background text-foreground border rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold">Gestures &amp; Segmented Ring / Slider Configurator</h2>
                <p className="text-xs text-muted-foreground">
                  {currentRemote.name} ({currentRemote.visual_model} • {currentRemote.hex_id}) — synced live to ESP32 Hub &amp; Homebridge
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setMacroOpen(false)}>
                ✕ Close
              </Button>
            </div>

            {/* Section 1: Button Press Gestures (Short, Long, 2x Double, 3x Triple) */}
            <div className="rounded-xl border p-4 space-y-4 bg-muted/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">1. Button Multi-Tap &amp; Hold Gestures</h3>
                  <p className="text-xs text-muted-foreground">
                    Tip: Leave 2× and 3× OFF if you want instant 0ms single-tap response without a multi-tap wait window.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span>Multi-Tap Window:</span>
                  <Input
                    type="number"
                    min={180}
                    max={750}
                    step={20}
                    value={editGestures.window_ms}
                    onChange={(e) => setEditGestures((g) => ({ ...g, window_ms: Number(e.target.value) || 360 }))}
                    className="w-20 h-8 text-xs font-mono"
                   name="mlh_rem_field_11" aria-label="Remote control input"/>
                  <span>ms</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ["short", "Short Press (1×)", "Standard tap (ON, OFF, S+, S-)"],
                    ["long", "Long Press (Hold)", "Hold OFF ~1s -> night_mode"],
                    ["double", "Double Tap (2×)", "Emits on_double, off_double..."],
                    ["triple", "Triple Tap (3×)", "Emits on_triple, s+_triple..."],
                  ] as const
                ).map(([gKey, gTitle, gSub]) => (
                  <div key={gKey} className="rounded-lg border bg-background p-3 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{gTitle}</span>
                      <Switch
                        checked={Boolean(editGestures[gKey])}
                        onCheckedChange={(v) => setEditGestures((prev) => ({ ...prev, [gKey]: v }))}
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground">{gSub}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2: Graphical Ring & Slider Divider */}
            <div className="rounded-xl border p-4 space-y-4">
              <div>
                <h3 className="text-sm font-bold">2. Divide Color Wheel &amp; Sliders into Action Buttons</h3>
                <p className="text-xs text-muted-foreground">
                  Convert continuous analog touch rings/bars into discrete, debounced button regions (with 140ms RF finger-settle protection).
                </p>
              </div>

              {/* Surface Selector Tabs */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["hue_ring", "🎨 Color Wheel / Ring"],
                    ["cct_bar", "🌡️ CCT Temp Bar"],
                    ["sat_bar", "💧 Saturation Bar"],
                    ["bri_bar", "☀️ Brightness Slider"],
                  ] as const
                ).map(([sKey, sLabel]) => (
                  <Button
                    key={sKey}
                    size="sm"
                    variant={activeSurfaceTab === sKey ? "default" : "outline"}
                    onClick={() => setActiveSurfaceTab(sKey)}
                  >
                    {sLabel} {editTouch[sKey].enabled ? `(${editTouch[sKey].segments})` : ""}
                  </Button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-2">
                {/* Interactive Live Graphical SVG Wheel / Bar Preview */}
                <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border bg-muted/30 p-4 min-h-[230px]">
                  {activeSurfaceTab === "hue_ring" ? (
                    <svg viewBox="0 0 200 200" className="w-48 h-48">
                      <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth="36" />
                      {Array.from({ length: curSurf.segments }, (_, i) => {
                        const span = 360 / curSurf.segments;
                        const sDeg = (curSurf.offset_deg || 0) + i * span;
                        const eDeg = sDeg + span;
                        const hueColor = `hsl(${Math.round(((sDeg + span / 2) % 360 + 360) % 360)}, 82%, 52%)`;
                        const lp = polarPoint(100, 100, 70, sDeg + span / 2);
                        return (
                          <g key={i}>
                            <path
                              d={describeRingWedge(100, 100, 50, 90, sDeg, eDeg)}
                              fill={curSurf.enabled ? hueColor : "#94a3b8"}
                              fillOpacity={curSurf.enabled ? 0.85 : 0.25}
                              stroke="#0f172a"
                              strokeWidth="2"
                            />
                            <text
                              x={lp.x}
                              y={lp.y + 4}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="800"
                              fill="#ffffff"
                            >
                              {i + 1}
                            </text>
                          </g>
                        );
                      })}
                      <circle cx="100" cy="100" r="46" className="fill-background" />
                      <text x="100" y="97" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">
                        {curSurf.enabled ? `${curSurf.segments} Slices` : "Continuous"}
                      </text>
                      <text x="100" y="112" textAnchor="middle" fontSize="9" fill="#64748b">
                        hue_seg_1..{curSurf.segments}
                      </text>
                    </svg>
                  ) : (
                    <svg viewBox="0 0 240 90" className="w-full max-w-[250px] h-28">
                      {Array.from({ length: curSurf.segments }, (_, i) => {
                        const w = 220 / curSurf.segments;
                        const x = 10 + i * w;
                        return (
                          <g key={i}>
                            <rect
                              x={x + 2}
                              y={22}
                              width={w - 4}
                              height={44}
                              rx={6}
                              fill={curSurf.enabled ? "#0284c7" : "#94a3b8"}
                              fillOpacity={curSurf.enabled ? 0.85 : 0.25}
                              stroke="#0f172a"
                              strokeWidth="1.5"
                            />
                            <text x={x + w / 2} y={48} textAnchor="middle" fontSize="12" fontWeight="800" fill="#ffffff">
                              Slot {i + 1}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>

                {/* Controls: Enable, Segment Count, Rotation, Zone Mask & Custom Slice Labels */}
                <div className="md:col-span-7 space-y-4">
                  <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                    <div>
                      <div className="text-sm font-bold">Enable Segmented Button Mode</div>
                      <div className="text-xs text-muted-foreground">
                        When OFF, surface behaves as a standard smooth analog control.
                      </div>
                    </div>
                    <Switch
                      checked={curSurf.enabled}
                      onCheckedChange={(v) => updateSurfaceField(activeSurfaceTab, { enabled: v })}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-medium">
                        Number of Divisions ({activeSurfaceTab === "hue_ring" ? "2–12 Slices" : "2–6 Slots"}):{" "}
                        <b>{curSurf.segments}</b>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={activeSurfaceTab === "hue_ring" ? 12 : 6}
                        value={curSurf.segments}
                        onChange={(e) => updateSurfaceField(activeSurfaceTab, { segments: Number(e.target.value) })}
                        className="w-full accent-primary mt-1.5"
                       name="mlh_rem_field_12" aria-label="Remote control input"/>
                    </div>

                    {activeSurfaceTab === "hue_ring" && (
                      <div>
                        <div className="text-xs font-medium">Wheel Rotation Offset ({curSurf.offset_deg || 0}°)</div>
                        <div className="flex gap-1.5 mt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() => updateSurfaceField("hue_ring", { offset_deg: 0 })}
                          >
                            0° Split
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            onClick={() =>
                              updateSurfaceField("hue_ring", { offset_deg: -Math.round(180 / curSurf.segments) })
                            }
                          >
                            Center #1 at Top
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Per-Zone Scope Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div className="text-xs font-medium">Active on Zones (Keep lighting zones continuous while turning AC/Shade zones into Macro Pads!)</div>
                      <button
                        type="button"
                        className="text-xs text-primary hover:underline"
                        onClick={() =>
                          updateSurfaceField(activeSurfaceTab, {
                            zone_mask: curSurf.zone_mask === 0xffff ? 1 << activeZone : 0xffff,
                          })
                        }
                      >
                        {curSurf.zone_mask === 0xffff ? `Only Zone ${activeZone}` : "Select All Zones"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[0, ...Array.from({ length: Math.min(currentRemote.num_zones, 8) }, (_, k) => k + 1)].map((z) => {
                        const bit = 1 << z;
                        const on = (curSurf.zone_mask & bit) !== 0;
                        return (
                          <Button
                            key={z}
                            size="sm"
                            variant={on ? "default" : "outline"}
                            className="min-h-[34px] h-8 px-2.5 text-xs"
                            onClick={() => updateSurfaceField(activeSurfaceTab, { zone_mask: curSurf.zone_mask ^ bit })}
                          >
                            {z === 0 ? "Z0" : `Z${z}`}
                          </Button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Per-Segment Action Button Labels */}
                  <div>
                    <div className="text-xs font-medium">Custom Button Labels (Published in MQTT &amp; Homebridge Mapper)</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-1.5 max-h-36 overflow-y-auto pr-1">
                      {Array.from({ length: curSurf.segments }, (_, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                          <span className="text-xs font-mono font-bold w-6">#{i + 1}</span>
                          <Input
                            value={curSurf.labels[i] || ""}
                            placeholder={`Button ${i + 1}`}
                            onChange={(e) => {
                              const nextLabels = [...curSurf.labels];
                              nextLabels[i] = e.target.value;
                              updateSurfaceField(activeSurfaceTab, { labels: nextLabels });
                            }}
                            className="h-8 text-xs"
                           name="mlh_rem_field_13" aria-label="Remote control input"/>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border p-4 bg-muted/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    🔒 Idle-Timeout Child &amp; Safety Lock
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Automatically locks smart-home actions (garage doors, gates, blinds, AC, MQTT/HomeKit triggers) when this remote hasn&apos;t been used for a while, requiring a 3-tap unlock sequence.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none font-medium">
                  <input
                    type="checkbox"
                    checked={editChildLock.enabled}
                    onChange={(e) => setEditChildLock({ ...editChildLock, enabled: e.target.checked })}
                    className="h-4 w-4"
                   name="mlh_rem_field_14" aria-label="Remote control input"/>
                  Enable Child Lock
                </div>
              </div>
              {editChildLock.enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t">
                  <div className="space-y-1">
                    <div className="text-xs font-medium">Auto-Lock After Inactivity</div>
                    <select
                      value={editChildLock.timeout_sec}
                      onChange={(e) => setEditChildLock({ ...editChildLock, timeout_sec: Number(e.target.value) })}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs"
                     name="mlh_rem_field_15" aria-label="Remote option selector">
                      <option value={60}>After 1 minute idle (Testing / High Security)</option>
                      <option value={120}>After 2 minutes idle</option>
                      <option value={300}>After 5 minutes idle (Recommended)</option>
                      <option value={900}>After 15 minutes idle</option>
                      <option value={1800}>After 30 minutes idle</option>
                      <option value={3600}>After 60 minutes idle</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium">3-Tap Unlock Key Sequence (within 6s)</div>
                    <select
                      value={editChildLock.sequence}
                      onChange={(e) => setEditChildLock({ ...editChildLock, sequence: e.target.value })}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs"
                     name="mlh_rem_field_16" aria-label="Remote option selector">
                      <option value="on_off_on">Tap: ON → OFF → ON (Works on all 1Z / 4Z / 8Z remotes)</option>
                      <option value="z1_z2_z3">Tap: Zone 1 ON → Zone 2 ON → Zone 3 ON (1 – 2 – 3)</option>
                      <option value="off_off_on">Tap: OFF → OFF → ON</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button variant="outline" onClick={() => setMacroOpen(false)}>
                Cancel
              </Button>
              {(window as any).MiLightRemoteStudio && currentRemote && (<Button variant="outline" onClick={() => { setMacroOpen(false); (document.querySelector("[data-hub-stencil-btn]") as HTMLElement)?.click(); }}>🎨 Open Stencil Studio</Button>)}<Button onClick={saveMacroStudio}>Save Gestures &amp; Touch Zones</Button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 2: Upper Child-Stencil Showcase + Lower Parent Hardware Carousel  */}
      {/* ======================================================================= */}
      {modalOpen && (() => {
        const Cat = (window as any).MiBoxerCatalog;

        const stripFinishSuffix = (id: string): string => {
          const raw = String(id || "").trim();
          return /-(B|W)$/i.test(raw) ? raw.replace(/-(B|W)$/i, "") : raw;
        };

        // 1. Deduplicate Real Mi-Light Parent Hardware for the Lower Carousel
        const rawHardwareOnly = catalogModels.filter((m: any) => !m.isCustom && !m.virtualOnly && m.deviceRole !== "receiver_switch" && !String(m.id || "").startsWith("CUST_"));
        const familyMap = new Map<string, { primary: any; whiteMod: any | null; blackMod: any | null }>();

        for (const m of rawHardwareOnly) {
          const canon = stripFinishSuffix(m.id);
          const isBlack = /-B$/i.test(m.id) || /\bblack\b/i.test(String(m.name || ""));
          const cur = familyMap.get(canon) || { primary: m, whiteMod: null, blackMod: null };
          if (isBlack) cur.blackMod = m;
          else {
            cur.whiteMod = m;
            cur.primary = m;
          }
          familyMap.set(canon, cur);
        }

        const parentCarouselList = Array.from(familyMap.entries()).map(([canonId, entry]) => {
          const rep = entry.whiteMod || entry.primary;
          const z = Number(rep.zones) || 1;
          const isPanelOrPuck = rep.cat === "panel" || /^(B[0-8]|T[1-4]|K[0-9]|P[1-3]|S[12])/i.test(canonId);
          const isCap = Boolean((Cat as any)?.isStencilEditable ? (Cat as any).isStencilEditable(rep) : ((Cat as any)?.isStencilCapable ? (Cat as any).isStencilCapable(rep) : (Cat?.isCapacitiveFlatPanel?.(rep) || /^(B[0-8]|T[1-4])/i.test(canonId))));
          const supportedCounts = new Set<number>([z >= 8 ? 8 : z]);
          if (/^(B[1-4]|T[1-4])$/i.test(canonId)) {
            supportedCounts.add(2);
            supportedCounts.add(3);
            supportedCounts.add(4);
          }
          if (/^K6$/i.test(canonId)) {
            supportedCounts.add(1);
            supportedCounts.add(2);
            supportedCounts.add(3);
            supportedCounts.add(4);
          }
          return {
            canonId,
            rep,
            whiteMod: entry.whiteMod,
            blackMod: entry.blackMod,
            nativeZones: z,
            supportedCounts,
            isPanelOrPuck,
            isCap,
          };
        });

        parentCarouselList.sort((a, b) => {
          if (a.isCap !== b.isCap) return a.isCap ? -1 : 1;
          if (a.isPanelOrPuck !== b.isPanelOrPuck) return a.isPanelOrPuck ? -1 : 1;
          return a.canonId.localeCompare(b.canonId);
        });

        const q = wizSearch.trim().toLowerCase();
        const filteredParents = parentCarouselList.filter((fam) => {
          if (wizFormFilter === "panel" && !fam.isPanelOrPuck) return false;
          if (wizFormFilter === "handheld" && fam.isPanelOrPuck) return false;
          if (wizGroupFilter !== "all" && !fam.supportedCounts.has(wizGroupFilter)) return false;
          if (q && !`${fam.canonId} ${fam.rep.name || ""} ${fam.rep.proto || ""}`.toLowerCase().includes(q)) return false;
          return true;
        });

        const activeCanonId = stripFinishSuffix(wModel);
        const activeParent =
          filteredParents.find((f) => f.canonId.toUpperCase() === activeCanonId.toUpperCase()) ||
          parentCarouselList.find((f) => f.canonId.toUpperCase() === activeCanonId.toUpperCase()) ||
          filteredParents[0] ||
          parentCarouselList[0];

        const activeParentIdx = filteredParents.findIndex((f) => f.canonId === activeParent?.canonId);
        const wMod = activeParent?.whiteMod || null;
        const bMod = activeParent?.blackMod || null;
        const activeBaseMod =
          catalogModels.find((m: any) => m.id === wModel && !m.isCustom) ||
          activeParent?.rep ||
          catalogModels[0];

        // 2. Gather Stencils Strictly for the ONE Active Parent Remote in the Lower Carousel
        const buildStencilsForActiveParent = (canonId: string, finishModId: string) => {
          const isDark = /-B$/i.test(finishModId);
          const themeName = isDark ? "matte_black" : "clean_white";
          const padStyle = isDark ? "dark_pill" : "keycap";
          const upper = canonId.toUpperCase();

          const items: Array<{
            id: string;
            label: string;
            usageTag: string;
            status: "factory" | "active" | "wip" | "sample_light" | "sample_smart";
            groupHint?: number;
            facia: any;
            touch_zones: any;
          }> = [];

          items.push({
            id: "__bare_factory__",
            label: isZh ? `原厂标准面板 (${finishModId})` : `Factory ${finishModId} (No Stencil)`,
            usageTag: isZh ? "原厂按键" : "Standard Layout",
            status: "factory",
            facia: null,
            touch_zones: null,
          });

          if (!activeParent?.isCap) return items;

          remotes.forEach((rem) => {
            const rShell = stripFinishSuffix(getShellFamily(rem) || rem.visual_model || "").toUpperCase();
            if (rShell !== upper) return;
            const rFacia = lookupRemoteFacia(rem);
            if (!rFacia) return;
            const customLife = (studioMetaMap as any)?._stencil_lifecycle?.[String(rem.device_id)];
            const isAct = customLife ? customLife === "active" : (!isVirtualShowcaseRemote(rem) && isDeployedRemote(rem));
            items.push({
              id: `rem_${rem.device_id}`,
              label: rem.name.replace(/^\[(Showcase|Template|WIP)\]\s*/i, ""),
              usageTag: isAct ? (isZh ? "在用定制 (只读保护)" : "Active Deployed") : (isZh ? "草稿定制 (WIP)" : "WIP Custom Draft"),
              status: isAct ? "active" : "wip",
              facia: JSON.parse(JSON.stringify(rFacia)),
              touch_zones: JSON.parse(JSON.stringify(rem.touch_zones || {})),
            });
          });

          catalogModels.forEach((cm: any) => {
            if (!cm.isCustom) return;
            const pBase = stripFinishSuffix(String(cm.baseModel || cm.base || "")).toUpperCase();
            if (pBase !== upper) return;
            if (items.some((x) => x.label === cm.name)) return;
            const cmLife = (studioMetaMap as any)?._model_lifecycle?.[cm.id] || "wip";
            items.push({
              id: `cat_${cm.id}`,
              label: cm.name || cm.id,
              usageTag: cmLife === "active" ? (isZh ? "已启用模板" : "Active Custom") : (isZh ? "草稿模板 (WIP)" : "WIP Custom"),
              status: cmLife === "active" ? "active" : "wip",
              facia: JSON.parse(JSON.stringify(cm.facia || {})),
              touch_zones: JSON.parse(JSON.stringify(cm.touch_zones || cm.touchZones || {})),
            });
          });

          if (/^B0$/i.test(upper)) {
            items.push({
              id: "lt_b0_1grp",
              label: isZh ? "单房主灯 + 夜灯贴膜" : "1-Group Room & Nightlight",
              usageTag: isZh ? "纯灯光 · 1组" : "Lighting · 1 Group",
              status: "sample_light",
              groupHint: 1,
              touch_zones: {
                hue_ring: { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ["", "", "", ""] },
                bri_bar: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                cct_bar: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                sat_bar: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
              },
              facia: {
                enabled: true, theme: themeName, panelTitle: isZh ? "主卧灯光" : "SUITE LIGHT",
                defaultPadStyle: padStyle, showLedPinhole: true, hideLogo: true,
                pads: {
                  btn_on:  { style: padStyle, icon: "sun",  label: isZh ? "开灯" : "On" },
                  btn_off: { style: padStyle, icon: "moon", label: isZh ? "夜灯/关" : "Off" },
                  btn_w:   { style: padStyle, icon: "bulb", label: isZh ? "暖白" : "Warm" },
                  btn_m:   { style: padStyle, icon: "sun",  label: isZh ? "日光" : "Day" },
                },
              },
            });
          }

          if (/^K6$/i.test(upper)) {
            items.push({
              id: "lt_k6_4scene",
              label: isZh ? "K6 四场景纯调光花瓣" : "K6 4-Scene Lighting Dial",
              usageTag: isZh ? "纯灯光 · 旋钮" : "Lighting · Dial",
              status: "sample_light",
              groupHint: 1,
              touch_zones: {
                hue_ring: { enabled: true, segments: 4, offset_deg: -45, zone_mask: 65535, labels: ["Warm", "Read", "Bright", "Night"] },
                sat_bar: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                bri_bar: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                cct_bar: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
              },
              facia: {
                enabled: true, theme: themeName, panelTitle: isZh ? "调光旋钮" : "LIGHT DIAL",
                defaultPadStyle: padStyle, showLedPinhole: true, hideLogo: true,
                pads: {
                  hue_seg_1: { style: "minimal", icon: "sun",   label: isZh ? "暖光" : "Warm" },
                  hue_seg_2: { style: "minimal", icon: "bulb",  label: isZh ? "阅读" : "Read" },
                  hue_seg_3: { style: "minimal", icon: "sun",   label: isZh ? "全亮" : "Bright" },
                  hue_seg_4: { style: "minimal", icon: "moon",  label: isZh ? "夜灯" : "Night" },
                  btn_on:    { style: padStyle,  icon: "power", label: isZh ? "开关" : "Power" },
                },
              },
            });
          }

          if (/^(B[1-4]|T[1-4])$/i.test(upper)) {
            items.push(
              {
                id: `lt_${upper.toLowerCase()}_2grp`,
                label: isZh ? "双回路灯组 (主灯+灯带)" : "2-Group Dual Light Switch",
                usageTag: isZh ? "纯灯光 · 2组" : "Lighting · 2 Groups",
                status: "sample_light",
                groupHint: 2,
                touch_zones: {
                  hue_ring: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                },
                facia: {
                  enabled: true, theme: themeName, panelTitle: isZh ? "双路灯光" : "2-GROUP LIGHTS",
                  defaultPadStyle: padStyle, showLedPinhole: true, hideLogo: true,
                  pads: {
                    z1_on: { style: padStyle, icon: "bulb", label: isZh ? "主灯" : "Main" },
                    z2_on: { style: padStyle, icon: "sun",  label: isZh ? "灯带" : "Strip" },
                    z3_on: { style: "blank" }, z3_off: { style: "blank" },
                    z4_on: { style: "blank" }, z4_off: { style: "blank" },
                  },
                },
              },
              {
                id: `lt_${upper.toLowerCase()}_3grp`,
                label: isZh ? "三回路灯组 (筒灯/吊灯/灯带)" : "3-Group Trio Light Switch",
                usageTag: isZh ? "纯灯光 · 3组" : "Lighting · 3 Groups",
                status: "sample_light",
                groupHint: 3,
                touch_zones: {
                  hue_ring: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                },
                facia: {
                  enabled: true, theme: themeName, panelTitle: isZh ? "三路灯光" : "3-GROUP LIGHTS",
                  defaultPadStyle: padStyle, showLedPinhole: true, hideLogo: true,
                  pads: {
                    z1_on: { style: padStyle, icon: "bulb", label: isZh ? "筒灯" : "Down" },
                    z2_on: { style: padStyle, icon: "sun",  label: isZh ? "吊灯" : "Pendant" },
                    z3_on: { style: padStyle, icon: "moon", label: isZh ? "灯带" : "Strip" },
                    z4_on: { style: "blank" }, z4_off: { style: "blank" },
                  },
                },
              },
              {
                id: `lt_${upper.toLowerCase()}_4grp`,
                label: isZh ? "四路房间具名灯光面板" : "4-Group Named Room Lights",
                usageTag: isZh ? "纯灯光 · 4组" : "Lighting · 4 Groups",
                status: "sample_light",
                groupHint: 4,
                touch_zones: {
                  hue_ring: { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                  sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                },
                facia: {
                  enabled: true, theme: themeName, panelTitle: isZh ? "四区灯光" : "4-ZONE LIGHTS",
                  defaultPadStyle: padStyle, showLedPinhole: true, hideLogo: true,
                  pads: {
                    z1_on: { style: padStyle, icon: "bulb", label: isZh ? "客厅" : "Living" },
                    z2_on: { style: padStyle, icon: "sun",  label: isZh ? "厨房" : "Kitchen" },
                    z3_on: { style: padStyle, icon: "bulb", label: isZh ? "餐厅" : "Dining" },
                    z4_on: { style: padStyle, icon: "moon", label: isZh ? "走廊" : "Hall" },
                  },
                },
              }
            );
          }

          if (/^B8$/i.test(upper)) {
            items.push({
              id: "lt_b8_8grp",
              label: isZh ? "八路全屋房间灯光贴膜" : "8-Group Whole-Home Lights",
              usageTag: isZh ? "纯灯光 · 8组" : "Lighting · 8 Groups",
              status: "sample_light",
              groupHint: 8,
              touch_zones: {
                hue_ring: { enabled: false, segments: 4, offset_deg: 0, zone_mask: 65535, labels: ["", "", "", ""] },
                cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                bri_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
                sat_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ["", ""] },
              },
              facia: {
                enabled: true, theme: themeName, panelTitle: isZh ? "全屋八区灯光" : "HOME LIGHTING",
                defaultPadStyle: padStyle, showLedPinhole: true, hideLogo: true,
                pads: {
                  z1_on: { style: padStyle, icon: "bulb", label: "Living" },
                  z2_on: { style: padStyle, icon: "bulb", label: "Kitchen" },
                  z3_on: { style: padStyle, icon: "bulb", label: "Dining" },
                  z4_on: { style: padStyle, icon: "bulb", label: "Master" },
                  z5_on: { style: padStyle, icon: "bulb", label: "Bed 2" },
                  z6_on: { style: padStyle, icon: "bulb", label: "Study" },
                  z7_on: { style: padStyle, icon: "bulb", label: "Hall" },
                  z8_on: { style: padStyle, icon: "moon", label: "Patio" },
                },
              },
            });
          }

          const lightPresets = Cat?.getSamplePresetsForModel?.(upper, { tier: "lighting" }) || [];
          lightPresets.forEach((pr: any, idx: number) => {
            const fCopy = JSON.parse(JSON.stringify(pr.facia || {}));
            if (fCopy.bgImage?.presetId && Cat?.buildDynamicFaciaArtwork) {
              fCopy.bgImage.dataUrl = Cat.buildDynamicFaciaArtwork(upper, pr.touch_zones, fCopy.bgImage.presetId);
            }
            items.push({
              id: `ltcat_${upper.toLowerCase()}_${pr.id || idx}`,
              label: pr.name || `${upper} Lighting Preset #${idx + 1}`,
              usageTag: isZh ? "💡 纯灯光样板" : "💡 Lighting Sample",
              status: "sample_light",
              facia: fCopy,
              touch_zones: JSON.parse(JSON.stringify(pr.touch_zones || {})),
            });
          });

          if (hasActiveShPlugin && wizScope === "smarthome") {
            const samplePresets = Cat?.getSamplePresetsForModel?.(upper, { tier: "smarthome" }) || [];
            samplePresets.forEach((pr: any, idx: number) => {
              const fCopy = JSON.parse(JSON.stringify(pr.facia || {}));
              if (fCopy.bgImage?.presetId && Cat?.buildDynamicFaciaArtwork) {
                fCopy.bgImage.dataUrl = Cat.buildDynamicFaciaArtwork(upper, pr.touch_zones, fCopy.bgImage.presetId);
              }
              items.push({
                id: `sh_${upper.toLowerCase()}_${pr.id || idx}`,
                label: pr.name || `${upper} Smart Preset #${idx + 1}`,
                usageTag: isZh ? "智能家居多设备" : "Smart Home Multi-Device",
                status: "sample_smart",
                facia: fCopy,
                touch_zones: JSON.parse(JSON.stringify(pr.touch_zones || {})),
              });
            });
          }

          return items;
        };

        const rawUpperStencils = activeParent
          ? buildStencilsForActiveParent(activeParent.canonId, activeBaseMod?.id || activeParent.canonId)
          : [];

        const visibleUpperStencils = rawUpperStencils.filter((st) => {
          if (wizStencilFilter === "all") return true;
          if (wizStencilFilter === "lighting") return st.status === "factory" || st.status === "sample_light";
          if (wizStencilFilter === "smarthome") return st.status === "sample_smart";
          if (wizStencilFilter === "custom") return st.status === "active" || st.status === "wip";
          return true;
        });

        const selectParentInCarousel = (fam: typeof parentCarouselList[number]) => {
          const preferBlack = /-B$/i.test(wModel) && fam.blackMod;
          const targetMod = preferBlack ? fam.blackMod : (fam.whiteMod || fam.rep);
          setWModel(targetMod.id);
          if (pairStep === 0) setWProto(targetMod.proto);
          setWZones(targetMod.zones || 4);
          setSelectedChildStencil(null);
          if (modalMode === "add") {
            const areaObj = houseOrg.areas.find((a) => a.id === recAreaId);
            setWName(areaObj ? `${areaObj.name} ${targetMod.id}` : `${targetMod.id} Switch`);
          }
        };

        const stepCarousel = (delta: number) => {
          if (filteredParents.length === 0) return;
          const nextIdx = activeParentIdx < 0 ? 0 : (activeParentIdx + delta + filteredParents.length) % filteredParents.length;
          selectParentInCarousel(filteredParents[nextIdx]);
        };

        return createPortal(
          <div className="fixed inset-0 z-[10050] bg-slate-950/75 backdrop-blur-xs flex items-start sm:items-center justify-center overflow-y-auto p-2 sm:p-4">
            <div className="my-auto bg-background text-foreground border rounded-t-3xl sm:rounded-2xl shadow-2xl w-full sm:w-[96vw] max-w-[1440px] max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] h-[min(calc(100dvh-16px),860px)] sm:h-[min(calc(100dvh-32px),760px)] flex flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 sm:px-5 py-2.5 bg-muted/25 shrink-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-sm sm:text-base font-extrabold">
                    {isZh ? "选择原厂遥控器与配套贴膜" : "Choose Mi-Light Switch & Matching Stencil"}
                  </h2>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45 border border-amber-400">
                    {isZh ? "💡 灯光工坊 · 纯灯光" : "💡 Lighting Studio"}
                  </span>
                  {hasActiveShPlugin && (
                    <div className="inline-flex rounded-xl border bg-background p-0.5 gap-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setWizScope("lighting");
                          setWizStencilFilter("lighting");
                        }}
                        className={`px-2.5 py-1 rounded-lg font-extrabold cursor-pointer transition ${
                          wizScope === "lighting" ? "backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        💡 {isZh ? "纯灯光" : "Lights Only"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWizScope("smarthome");
                          setWizStencilFilter("smarthome");
                        }}
                        className={`px-2.5 py-1 rounded-lg font-extrabold cursor-pointer transition ${
                          wizScope === "smarthome" ? "bg-violet-600 text-white" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        🏠 {isZh ? "智能家居 (HB/HA)" : "Smart Home (HB/HA)"}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 text-xs shrink-0">
                  <Input
                    className="min-h-[38px] text-base sm:text-xs !w-40 sm:!w-44 shrink-0 font-semibold"
                    value={wName}
                    onChange={(e) => setWName(e.target.value)}
                    placeholder={isZh ? "开关名称 (如: 客厅面板)" : "Switch Name"}
                  />
                  <select
                    value={recAreaId}
                    onChange={(e) => setRecAreaId(e.target.value)}
                    className="min-h-[38px] shrink-0 rounded-md border bg-background px-2 text-base sm:text-xs font-semibold"
                  >
                    {houseOrg.areas.map((ar) => (
                      <option key={ar.id} value={ar.id}>{ar.name}</option>
                    ))}
                  </select>
                  <Input
                    className="min-h-[38px] text-base sm:text-xs font-mono !w-24 shrink-0"
                    value={wHex}
                    onChange={(e) => setWHex(e.target.value)}
                    title={pairStep >= 1 ? "Captured from 2.4GHz RF!" : "2.4GHz Hex ID (Press physical remote to auto-fill)"}
                  />
                  <Button variant="outline" size="sm" onClick={() => setModalOpen(false)} className="min-h-[38px] min-w-[38px] shrink-0 text-xs">
                    ✕
                  </Button>
                </div>
              </div>

              {/* Wave 7A: Explicit 2-Card Remote Onboarding Choice (Physical RF Sniff vs. Virtual Stencil-First) + Zone X Latch Guardrail */}
              <div className="shrink-0 px-3.5 py-2.5 border-b border-cyan-500/25 bg-cyan-500/[0.06] dark:bg-cyan-950/30 space-y-2 text-[11.5px]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPairBypassed(false);
                      setModalSniffBanner(isZh ? "📡 正在监听 2.4GHz 射频… 请按实体遥控器任意键自动填充 Hex ID。" : "📡 Listening on 2.4 GHz RF… Press any key on your physical remote to auto-fill Hex ID.");
                    }}
                    className={`min-h-[44px] text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                      !pairBypassed
                        ? "bg-cyan-700 text-white border-cyan-400 shadow-xs"
                        : "bg-white/85 dark:bg-slate-900/80 text-slate-900 dark:text-slate-100 border-cyan-500/35 hover:bg-cyan-500/12"
                    }`}
                  >
                    <div className="font-extrabold text-xs">📡 {isZh ? "配对实体 2.4G 遥控器（射频抓包）" : "Pair Physical 2.4G Remote (RF Sniff)"}</div>
                    <div className={`text-[10.5px] mt-0.5 ${!pairBypassed ? "text-cyan-100" : "text-slate-600 dark:text-slate-300"}`}>
                      {isZh ? "按一下实体按键自动捕获 Hex ID 与协议" : "Press any real key to auto-capture Hex ID & protocol"}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPairBypassed(true);
                      const rnd = "0x" + (0x4000 + Math.floor(Math.random() * 0x4FFF)).toString(16).toUpperCase();
                      setWHex(rnd);
                      setModalSniffBanner(isZh ? `✨ 虚拟面板外壳 ${rnd} 已就绪（无需实体硬件，可直接设计并测试贴膜）。` : `✨ Virtual Remote Shell ${rnd} ready — design & dry-run stencils without physical hardware yet.`);
                    }}
                    className={`min-h-[44px] text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                      pairBypassed
                        ? "bg-cyan-700 text-white border-cyan-400 shadow-xs"
                        : "bg-white/85 dark:bg-slate-900/80 text-slate-900 dark:text-slate-100 border-cyan-500/35 hover:bg-cyan-500/12"
                    }`}
                  >
                    <div className="font-extrabold text-xs">✨ {isZh ? "创建虚拟遥控器（贴膜优先）" : "Create Virtual Remote (Stencil-First)"}</div>
                    <div className={`text-[10.5px] mt-0.5 ${pairBypassed ? "text-cyan-100" : "text-slate-600 dark:text-slate-300"}`}>
                      {isZh ? "零硬件门槛，自动分配虚拟 Hex ID 用于贴膜与 3D 联动" : "No hardware required — allocates virtual Hex ID to design stencils now"}
                    </div>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{modalSniffBanner}</span>
                  {Number(activeParent?.nativeZones || 1) > 1 && (
                    <span className="px-2 py-0.5 rounded-full border border-cyan-600/40 bg-white/80 dark:bg-slate-900/80 text-cyan-900 dark:text-cyan-200 font-bold text-[10.5px]">
                      🔒 {isZh ? `Zone 1–${activeParent?.nativeZones} 硬件通道锁存：共享滑条/色环/M/W/S± 仅作用于当前聚焦分区` : `Active-Zone Latching: Shared Bri/CCT/Wheel/M/W/S± apply to the selected zone (1–${activeParent?.nativeZones})`}
                    </span>
                  )}
                </div>
              </div>

              {/* UPPER WINDOW: Stencils Designed for the ONE Selected Parent */}
              <div className="flex-1 min-h-0 flex flex-col border-b bg-gradient-to-b from-slate-50/80 to-white dark:from-slate-900/70 dark:to-slate-950 p-3.5 sm:p-4 gap-2.5 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950 font-mono text-xs font-extrabold">
                      {activeParent?.canonId || wModel}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold">
                      {isZh
                        ? `适配 ${activeParent?.canonId || wModel} 的可用贴膜与定制方案 (${visibleUpperStencils.length})`
                        : `Available Stencils & Designs for ${activeParent?.canonId || wModel} (${visibleUpperStencils.length})`}
                    </span>

                    {activeParent && wMod && bMod && (
                      <div className="inline-flex rounded-lg border bg-background p-0.5 gap-0.5 text-[11px] ml-1">
                        <button
                          type="button"
                          onClick={() => setWModel(wMod.id)}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            wModel === wMod.id ? "backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950" : "text-muted-foreground"
                          }`}
                        >
                          ⚪ {isZh ? "白壳" : "White"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setWModel(bMod.id)}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            wModel === bMod.id ? "backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950" : "text-muted-foreground"
                          }`}
                        >
                          ⚫ {isZh ? "黑壳" : "Black"}
                        </button>
                      </div>
                    )}
                  </div>

                  {/^PUSH[12](-3)?$/i.test(activeParent?.canonId || wModel) && (
                    <div data-push-pairing-helper="1" className="w-full rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-slate-900 dark:text-slate-100">
                      <strong>🔌 {isZh ? "暗装按压模块配对：" : "In-Wall Push Pairing: "}</strong>
                      {isZh
                        ? "短按模块背面 SET 键 3×（或外接开关 S1）配对网关（SET 5× 解绑），再选择网关灯光、智能家居或混合模式。"
                        : "Press the module's rear SET button 3× (or tap wired switch S1) to link with the Hub (5× SET to unpair) — then choose Hub Light Relay, Smart Home Studio, or Hybrid."}
                    </div>
                  )}

                  {activeParent?.isCap && (
                    <div className="inline-flex rounded-xl border bg-background p-0.5 gap-0.5 text-[11px]">
                      {(
                        [
                          ["all", isZh ? "全部方案" : "All"],
                          ["lighting", isZh ? "💡 灯光贴膜" : "💡 Lighting"],
                          ...(wizScope === "smarthome" ? [["smarthome", isZh ? "🏠 智能家居" : "🏠 Smart Home"]] : []),
                          ["custom", isZh ? "★ 我的定制 (WIP/在用)" : "★ My Custom"],
                        ] as Array<[string, string]>
                      ).map(([fk, fl]) => (
                        <button
                          key={fk}
                          type="button"
                          onClick={() => setWizStencilFilter(fk as any)}
                          className={`px-2.5 py-0.5 rounded-lg font-bold cursor-pointer ${
                            wizStencilFilter === fk ? "bg-cyan-700 text-white" : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {fl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-h-0 flex items-stretch gap-3 overflow-x-auto pb-1 pt-0.5 px-0.5">
                  {visibleUpperStencils.map((st) => {
                    const isSelected =
                      (st.status === "factory" && selectedChildStencil === null) ||
                      (selectedChildStencil && selectedChildStencil.id === st.id);

                    const renderMod =
                      st.facia && activeBaseMod
                        ? {
                            ...activeBaseMod,
                            isCustom: true,
                            baseModel: activeBaseMod.id,
                            facia: st.facia,
                            touch_zones: st.touch_zones,
                            touchZones: st.touch_zones,
                          }
                        : activeBaseMod;

                    const stSvg =
                      renderMod && Cat
                        ? Cat.renderModelSvg(renderMod, {
                            size: "large",
                            uid: `up_st_${activeBaseMod?.id}_${st.id}`,
                            facia: st.facia || undefined,
                            touchZones: st.touch_zones || undefined,
                          })
                            .replace(/\swidth="[^"]*"/, "")
                            .replace(/\sheight="[^"]*"/, "")
                        : "";

                    const badgeStyle =
                      st.status === "active"
                        ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40"
                        : st.status === "wip"
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/40"
                        : st.status === "sample_light"
                        ? "bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/40"
                        : st.status === "sample_smart"
                        ? "bg-cyan-500/15 text-fuchsia-800 dark:text-fuchsia-200 border-cyan-500/40"
                        : "bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700";

                    return (
                      <div
                        key={st.id}
                        onClick={() => {
                          if (st.status === "factory") {
                            setSelectedChildStencil(null);
                          } else {
                            setSelectedChildStencil({
                              id: st.id,
                              label: st.label,
                              desc: st.usageTag,
                              category: st.status === "sample_light" ? "lighting" : st.status === "sample_smart" ? "smarthome" : "custom",
                              facia: st.facia,
                              touch_zones: st.touch_zones,
                            });
                            if (st.groupHint) setWZones(st.groupHint);
                          }
                        }}
                        className={`shrink-0 w-[225px] sm:w-[245px] rounded-2xl border-2 p-3 flex flex-col justify-between transition-all cursor-pointer ${
                          isSelected
                            ? "border-fuchsia-600 bg-cyan-500/[0.06] shadow-md ring-2 ring-fuchsia-500/30"
                            : "border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border truncate ${badgeStyle}`}>
                            {st.status === "active" ? "🔒 " : st.status === "wip" ? "🚧 " : ""}{st.usageTag}
                          </span>
                          {isSelected && <span className="text-fuchsia-600 font-extrabold text-xs">✓</span>}
                        </div>

                        <div
                          className="flex-1 min-h-[155px] flex items-center justify-center my-1.5 overflow-hidden [&>svg]:max-h-[175px] [&>svg]:w-auto [&>svg]:max-w-full [&>svg]:drop-shadow-sm"
                          dangerouslySetInnerHTML={{ __html: stSvg }}
                        />

                        <div className="space-y-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-xs font-extrabold truncate text-center" title={st.label}>
                            {st.label}
                          </div>
                          <div className="grid grid-cols-1 gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const chosen =
                                  st.status === "factory"
                                    ? null
                                    : {
                                        id: st.id,
                                        label: st.label,
                                        desc: st.usageTag,
                                        category: (st.status === "sample_light" ? "lighting" : st.status === "sample_smart" ? "smarthome" : "custom") as any,
                                        facia: st.facia,
                                        touch_zones: st.touch_zones,
                                      };
                                setSelectedChildStencil(chosen);
                                saveRemoteConfig(false, chosen, "active");
                              }}
                              className="w-full h-7 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-[11px] font-extrabold cursor-pointer transition"
                            >
                              ✓ {isZh ? "选用并启用 (只读保护)" : "Select & Use"}
                            </button>

                            {activeParent?.isCap && st.status !== "factory" && (
                              (st.status === "sample_smart" || isNonMiLightStencilData(st.facia)) ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setModalOpen(false);
                                    openExternalSmartHomeStudio(null, activeParent.canonId);
                                  }}
                                  className="w-full h-7 rounded-lg border border-sky-500/50 bg-sky-500/10 hover:bg-sky-500/20 text-sky-800 dark:text-sky-200 text-[11px] font-extrabold cursor-pointer transition"
                                  title={isZh ? "智能家居多设备贴膜请在 HA / Homebridge 贴膜工坊中定制" : "Smart Home stencils are customized in your HA / Homebridge Stencil Studio"}
                                >
                                  ↗ {isZh ? "在 HA/HB 工坊定制" : "Customize in HA/HB"}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const chosen = {
                                      id: st.id,
                                      label: st.label,
                                      desc: st.usageTag,
                                      category: "lighting" as const,
                                      facia: st.facia,
                                      touch_zones: st.touch_zones,
                                    };
                                    setSelectedChildStencil(chosen);
                                    saveRemoteConfig(true, chosen, "wip");
                                  }}
                                  className="w-full h-7 rounded-lg border border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 text-fuchsia-800 dark:text-fuchsia-200 text-[11px] font-extrabold cursor-pointer transition"
                                >
                                  💡 {isZh ? "在灯光工坊定制 (WIP)" : "Customize Lighting"}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {activeParent?.isCap && (
                    <button
                      type="button"
                      onClick={() => {
                        if (wizScope === "smarthome") {
                          setModalOpen(false);
                          openExternalSmartHomeStudio(null, activeParent.canonId);
                          return;
                        }
                        setSelectedChildStencil(null);
                        saveRemoteConfig(true, null, "wip");
                      }}
                      className="shrink-0 w-[210px] sm:w-[225px] rounded-2xl border-2 border-dashed border-fuchsia-400/70 dark:border-cyan-500/50 bg-cyan-500/[0.03] hover:bg-cyan-500/[0.09] p-4 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer transition group"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-fuchsia-600/15 border border-cyan-500/40 text-fuchsia-600 dark:text-fuchsia-300 flex items-center justify-center text-3xl font-light group-hover:scale-105 transition">
                        +
                      </div>
                      <div className="text-xs font-extrabold text-fuchsia-950 dark:text-fuchsia-100">
                        {isZh ? `从空白新建 ${activeParent.canonId} 贴膜` : `Create New ${activeParent.canonId} Stencil`}
                      </div>
                      <div className="text-[10.5px] text-muted-foreground leading-snug">
                        {isZh
                          ? "在 1:1 画布中自由设计灯光、风扇、窗帘或全屋场景贴膜 (保存至 WIP 草稿)"
                          : "Start with a blank 1:1 faceplate for lights, fans, blinds or room scenes (opens as WIP draft)"}
                      </div>
                    </button>
                  )}
                </div>
              </div>

              {/* LOWER CAROUSEL: RF Remote Mi-Light Panels & Remotes */}
              <div className="h-[225px] sm:h-[235px] shrink-0 bg-muted/20 p-3 sm:px-4 flex flex-col justify-between gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {isZh ? "底部滚轮：选择底层原厂 Mi-Light 面板 / 遥控器" : "Parent Mi-Light Hardware Carousel"}
                    </span>
                    <div className="inline-flex rounded-lg border bg-background p-0.5 gap-0.5 text-[10.5px]">
                      {(
                        [
                          ["all", isZh ? "全部" : "All"],
                          [1, "1Z"],
                          [2, "2Z"],
                          [3, "3Z"],
                          [4, "4Z"],
                          [8, "8Z"],
                        ] as const
                      ).map(([gKey, gLbl]) => (
                        <button
                          key={String(gKey)}
                          type="button"
                          onClick={() => setWizGroupFilter(gKey)}
                          className={`px-2 py-0.5 rounded font-extrabold cursor-pointer ${
                            wizGroupFilter === gKey ? "backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950" : "text-muted-foreground"
                          }`}
                        >
                          {gLbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Input
                      placeholder={isZh ? "筛选型号 (B8, K6...)" : "Jump to B8, K6, FUT089..."}
                      value={wizSearch}
                      onChange={(e) => setWizSearch(e.target.value)}
                      className="h-7 text-xs w-36 sm:w-44"
                    />
                    <Button type="button" variant="outline" size="sm" className="min-h-[34px] h-8 px-2.5 text-xs font-extrabold" onClick={() => stepCarousel(-1)}>
                      ◀
                    </Button>
                    <Button type="button" variant="outline" size="sm" className="min-h-[34px] h-8 px-2.5 text-xs font-extrabold" onClick={() => stepCarousel(1)}>
                      ▶
                    </Button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 flex items-stretch gap-2.5 overflow-x-auto pb-1 px-0.5">
                  {filteredParents.map((fam) => {
                    const isCenter = activeParent?.canonId === fam.canonId;
                    const thumbMod = isCenter && /-B$/i.test(wModel) && fam.blackMod ? fam.blackMod : (fam.whiteMod || fam.rep);
                    const hwSvg = Cat
                      ? Cat.renderModelSvg(thumbMod, { size: "thumb", uid: `low_car_${thumbMod.id}` })
                          .replace(/<svg\b([^>]*)>/i, (_all, attrs) => `<svg${String(attrs || "").replace(/\s(?:width|height)="[^"]*"/gi, "")}>`)
                      : "";

                    return (
                      <button
                        key={fam.canonId}
                        type="button"
                        onClick={() => selectParentInCarousel(fam)}
                        className={`shrink-0 w-[138px] sm:w-[150px] rounded-xl border-2 p-2 flex flex-col items-center justify-between transition-all cursor-pointer ${
                          isCenter
                            ? "border-slate-900 dark:border-white bg-white dark:bg-slate-900 shadow-md scale-[1.02]"
                            : "border-slate-200/80 dark:border-slate-800 bg-background/70 opacity-80 hover:opacity-100 hover:border-slate-400"
                        }`}
                      >
                        <div className="w-full flex items-center justify-between text-[9.5px] font-mono font-bold">
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800">{fam.nativeZones}Z</span>
                          {fam.isCap && <span className="text-fuchsia-600 dark:text-fuchsia-400 font-sans font-extrabold">✦ Panel</span>}
                        </div>
                        <div
                          className="h-20 w-full flex items-center justify-center overflow-hidden [&>svg]:h-full [&>svg]:max-h-18 [&>svg]:w-auto"
                          dangerouslySetInnerHTML={{ __html: hwSvg }}
                        />
                        <div className="w-full text-center border-t border-slate-100 dark:border-slate-800 pt-1">
                          <div className="text-xs font-extrabold truncate">{fam.canonId}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* =================================================================== */}
      {/* MODAL 3: Guided Homebridge & Home Assistant Mi-Light Plugin Setup   */}
      {/* =================================================================== */}
      {hbHaGuideOpen && (
        <div
          onClick={() => setHbHaGuideOpen(false)}
          className="fixed inset-0 z-[10050] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center overflow-y-auto p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">
                  🔌 {isZh ? "智能家居桥接向导" : "Smart Home Integration Concierge"}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {isZh
                    ? "将 Mi-Light 遥控面板接入 Homebridge (HomeKit) 或 Home Assistant"
                    : "Connect Your Remotes to Homebridge (Apple Home) & Home Assistant"}
                </h2>
              </div>
              <Button variant="outline" size="sm" onClick={() => setHbHaGuideOpen(false)}>✕</Button>
            </div>

            <div className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
              mqttConfigured ? "border-emerald-500/45 bg-emerald-500/10" : "border-amber-500/45 bg-amber-500/10"
            }`}>
              <div>
                <div className="font-extrabold text-xs">
                  {mqttConfigured
                    ? `🟢 ${isZh ? "第 1 步已完成：MQTT 已连接" : "Step 1 Ready: Hub MQTT Configured"} (${hubSettings?.mqtt_server})`
                    : `⚠️ ${isZh ? "第 1 步：请先填写 MQTT 服务器地址" : "Step 1: Point Hub to Your MQTT Broker (Mosquitto)"}`}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  {isZh
                    ? "开启 MQTT 并设置状态/动作前缀后，所有按键、多击与色环切片都会毫秒级推送至智能家居。"
                    : "Once MQTT is set in Settings → MQTT, every button tap, hold, slider & petal slice streams live."}
                </div>
              </div>
              <a
                href="#/settings"
                onClick={() => setHbHaGuideOpen(false)}
                className="px-3 py-1.5 rounded-lg backdrop-blur-sm bg-slate-500/14 text-slate-800 dark:text-slate-100 border border-slate-400/40 dark:bg-white dark:text-slate-950 font-extrabold text-[11px] shrink-0"
              >
                {isZh ? "打开 MQTT 设置 →" : "MQTT Settings →"}
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 bg-slate-50/60 dark:bg-slate-800/40">
                <div className="font-extrabold text-sm text-indigo-700 dark:text-indigo-300">🟣 Homebridge (Apple HomeKit)</div>
                <p className="text-[11px] text-slate-500">
                  {isZh
                    ? "在 Homebridge UI 插件搜索或终端安装官方配套插件，自动发现遥控按键、多档风扇与窗帘："
                    : "Install the companion Homebridge plugin to expose stateless buttons, 1–6 speed fans & blind sliders to Apple Home:"}
                </p>
                <pre className="rounded-lg bg-slate-900 text-slate-100 p-2 font-mono text-[10.5px] overflow-x-auto">npm install -g homebridge-milight-remote</pre>
                <div className="text-[10.5px] text-slate-500">
                  Hub URL: <code className="font-mono font-bold">http://{window.location.hostname}</code>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 bg-slate-50/60 dark:bg-slate-800/40">
                <div className="font-extrabold text-sm text-sky-700 dark:text-sky-300">🔵 Home Assistant (HACS)</div>
                <p className="text-[11px] text-slate-500">
                  {isZh
                    ? "在 HACS 添加自定义集成仓库，一键绑定全屋实体、风扇档位循环与贴膜同步："
                    : "Add the HACS integration to map any HA light, cover, fan speed or script directly onto your MiBoxer pads:"}
                </p>
                <pre className="rounded-lg bg-slate-900 text-slate-100 p-2 font-mono text-[10.5px] overflow-x-auto">ha-milight-remote-studio</pre>
                <div className="text-[10.5px] text-slate-500">
                  Auto-syncs <code className="font-mono font-bold">/api/remotes</code> &amp; 1:1 Stencils.
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setSmartBridgeOverride("lighting");
                  try { localStorage.setItem("mlrs_hub_scope_mode", "lighting"); } catch {}
                  setHbHaGuideOpen(false);
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {isZh ? "暂不使用，保持「纯灯光模式」" : "Keep Hub in Standalone Lights-Only Mode"}
              </button>
              <Button
                size="sm"
                onClick={() => {
                  setSmartBridgeOverride("smarthome");
                  try { localStorage.setItem("mlrs_hub_scope_mode", "smarthome"); } catch {}
                  setHbHaGuideOpen(false);
                }}
                className="bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs"
              >
                ✓ {isZh ? "开启 HB / HA 智能家居映射视图" : "Enable Smart Home Mapping View"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PASS B: INTERACTIVE PRE-FLIGHT SURFACE VALIDATOR MODAL */}
      {validatorTargetId !== null && (() => {
        const vRem = remotes.find((x) => x.device_id === validatorTargetId);
        if (!vRem) return null;
        const rdy = evaluateRemoteReadiness(vRem);
        const maxZ = Math.max(1, Number(vRem.num_zones) || 1);
        const vFacia = lookupRemoteFacia(vRem);
        const customPads = vFacia?.pads && typeof vFacia.pads === "object"
          ? Object.entries(vFacia.pads).filter(([, p]: any) => p && p.style !== "blank")
          : [];
        const hasZone7Rgbw =
          allAliasEntries.some((a) => a.device_id === vRem.device_id && a.zone === 7 && houseOrg.zone_profiles[`${a.device_id}:7`]?.mode === "rgbw") ||
          zoneBridges.some((b: any) => Number(b.source_device_id) === vRem.device_id && Number(b.target_group) === 7 && houseOrg.zone_profiles[`${b.target_device_id}:7`]?.mode === "rgbw");

        const surfaceSteps: Array<{ id: string; label: string; sub: string; fire: () => void }> = [
          {
            id: "master_on_off",
            label: isZh ? "1. 总控开 / 关响应核验 (Master ON/OFF)" : "1. Master Power ON / OFF Surface",
            sub: isZh ? "验证全区总开与总关指令路由正常" : "Verify Master All-Zones ON/OFF routing",
            fire: () => { if (validatorLiveRf) sendVirtualTx("on", 1, 0, vRem); },
          },
          {
            id: "zone_channels",
            label: isZh ? `2. 分区按键通道核验 (Z1–Z${maxZ})` : `2. Zone Channel Pads (Z1–Z${maxZ})`,
            sub: customPads.length > 0
              ? (isZh ? `已检测到 ${customPads.length} 个定制贴膜控制键` : `${customPads.length} custom stencil control pad(s) mapped`)
              : (isZh ? `核验 Z1–Z${maxZ} 分区目标灯组响应` : `Verify Z1–Z${maxZ} mapped light targets respond`),
            fire: () => { if (validatorLiveRf) sendVirtualTx("on", 1, 1, vRem); },
          },
          {
            id: "dimmer_cct_surface",
            label: isZh ? "3. 调光滑条 / 色温与特殊通道核验" : "3. Dimmer, Kelvin CCT & Receiver Profiles",
            sub: hasZone7Rgbw
              ? (isZh ? "含 Zone 7 🟢 4路 RGBW (PR5 色温自动转 W 纯白) 智能路由" : "Includes Zone 7 🟢 4ch RGBW (PR5 Auto CCT→Pure White) check")
              : (isZh ? "验证亮度 5–100% 与冷暖色温过渡平滑" : "Verify 5–100% brightness & 2700–6500K Kelvin sweep"),
            fire: () => { if (validatorLiveRf) sendVirtualTx("brightness", 75, 1, vRem); },
          },
        ];

        const allChecked = surfaceSteps.every((s) => Boolean(validatorChecks[s.id]));

        const vBaseMod = String(vRem.visual_model || "B8").replace(/^CUST_/, "");
        const vBaseSvg = (typeof window !== "undefined" && (window as any).MiBoxerCatalog?.renderModelSvg)
          ? (window as any).MiBoxerCatalog.renderModelSvg(vBaseMod, { activeZone: 1, scale: 0.62 })
          : `<div class="font-mono text-xs py-6">${vBaseMod}</div>`;
        const vStencilSvg = (typeof window !== "undefined" && (window as any).MiBoxerCatalog?.renderModelSvg)
          ? (window as any).MiBoxerCatalog.renderModelSvg(vBaseMod, { activeZone: 1, scale: 0.62, facia: vFacia || null, touchZones: vRem.touch_zones || null })
          : vBaseSvg;
        const vPeelVal = Number(tilePeelMap[vRem.device_id] ?? 22);

        return (
          <div className="fixed inset-0 z-[10050] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center overflow-y-auto p-3" data-stencil-test-modal="1">
            <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-teal-600/60 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-sm bg-teal-500/16 text-teal-900 dark:text-teal-100 border border-teal-500/45">
                    {isZh ? "✓ 贴膜测试与启用" : "✓ Test & Activate Stencil"}
                  </span>
                  <h3 className="text-sm font-extrabold mt-1">
                    {vRem.name} <span className="font-mono text-xs text-slate-500">({vRem.hex_id} · {vRem.visual_model})</span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setValidatorTargetId(null)}
                  className="min-w-[38px] min-h-[38px] px-2 py-1 rounded-full border hover:bg-accent font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Live 1:1 Stencil SVG + Interactive X-Ray Peel Slider (D16) */}
              <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/[0.06] dark:bg-slate-950/60 p-2.5 space-y-2" data-xray-stage="1">
                <div className="relative w-full h-[176px] flex items-center justify-center overflow-hidden">
                  <div className="absolute inset-2 flex items-center justify-center [&>svg]:max-h-[156px] [&>svg]:w-auto" dangerouslySetInnerHTML={{ __html: vBaseSvg }} />
                  <div
                    className="absolute inset-2 flex items-center justify-center [&>svg]:max-h-[156px] [&>svg]:w-auto transition-all duration-75"
                    style={{ clipPath: `inset(0 0 ${vPeelVal}% 0)` }}
                    dangerouslySetInnerHTML={{ __html: vStencilSvg }}
                  />
                </div>
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[11px] font-extrabold text-cyan-900 dark:text-cyan-200 whitespace-nowrap">🩹 {isZh ? "X-Ray 揭膜透视" : "X-Ray Peel"}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vPeelVal}
                    data-xray-peel-slider="1"
                    onChange={(e) => setTilePeelMap((prev) => ({ ...prev, [vRem.device_id]: Number(e.target.value) }))}
                    className="flex-1 accent-cyan-600 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] font-extrabold w-8 text-right">{vPeelVal}%</span>
                </div>
              </div>

              {/* Automated Configuration Audit */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[11px]">
                    {isZh ? "自动配置体检：" : "Automated Configuration Audit:"}
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[10.5px] font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={validatorLiveRf}
                      onChange={(e) => setValidatorLiveRf(e.target.checked)}
                      className="rounded accent-teal-600"
                    />
                    <span>{isZh ? "同步发送 2.4GHz 实灯信号" : "Also pulse Live 2.4GHz RF"}</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                  <span className={`px-2 py-0.5 rounded-md border ${rdy.hwOk ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200" : "border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200"}`}>
                    {rdy.hwOk ? "✓ " : "⚠ "}{isZh ? "射频与分区路由" : "RF & Zone Routing"}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md border ${rdy.surfOk ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200" : "border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200"}`}>
                    {rdy.surfOk ? "✓ " : "⚠ "}{isZh ? "贴膜按键无悬空" : "Control Pads Mapped"}
                  </span>
                </div>
              </div>

              {/* Interactive Walk-Through Checklist */}
              <div className="space-y-2">
                <div className="font-extrabold text-[11px] text-slate-700 dark:text-slate-200">
                  {isZh ? "逐项点击测试并确认控制面：" : "Step Through & Confirm Each Control Surface:"}
                </div>
                {surfaceSteps.map((st) => {
                  const done = Boolean(validatorChecks[st.id]);
                  return (
                    <div
                      key={st.id}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 transition ${
                        done
                          ? "border-emerald-500 bg-emerald-500/10"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs">{done ? "✅ " : "○ "}{st.label}</div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5">{st.sub}</div>
                      </div>
                      <Button
                        size="sm"
                        variant={done ? "outline" : "default"}
                        className={`min-h-[34px] h-8 px-2.5 text-[11px] font-extrabold shrink-0 ${done ? "border-emerald-600 text-emerald-800 dark:text-emerald-200" : "backdrop-blur-sm bg-teal-500/15 hover:bg-teal-500/25 text-teal-900 dark:text-teal-100 border border-teal-500/45 shadow-2xs"}`}
                        onClick={() => {
                          st.fire();
                          setValidatorChecks((prev) => ({ ...prev, [st.id]: !prev[st.id] }));
                        }}
                      >
                        {done ? (isZh ? "已通过 ✓" : "Verified ✓") : (isZh ? "⚡ 测试并确认" : "⚡ Test & Confirm")}
                      </Button>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const allMap: Record<string, boolean> = {};
                    surfaceSteps.forEach((s) => { allMap[s.id] = true; });
                    setValidatorChecks(allMap);
                  }}
                  className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                >
                  {isZh ? "全部标记已核验" : "Mark All Verified"}
                </button>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setValidatorTargetId(null)}>
                    {isZh ? "返回 WIP" : "Keep in WIP"}
                  </Button>
                  <Button
                    size="sm"
                    disabled={!allChecked}
                    onClick={() => markValidatedAndActivate(vRem)}
                    className="h-8 px-3.5 text-xs font-extrabold bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white"
                  >
                    ✅ {isZh ? "正式启用并只读锁定" : "Activate & Lock Read-Only"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      <Day2GuidedRemoteSheet
        open={Boolean(day2Target)}
        onClose={() => setDay2Target(null)}
        remote={day2Target}
        lights={((lightStates?.data || []) as any[]).map((g: any) => ({
          key: `${g.device.device_type}:${g.device.device_id}:${g.device.group_id}`,
          label: `${g.device.alias} (${String(g.device.device_type || "").toUpperCase()} Ch${g.device.group_id})`,
        }))}
        initialTab={day2Tab}
        isZh={isZh}
        onSaved={(updated) => {
          setRemotes((prev) => prev.map((x) => (x.device_id === updated.device_id ? { ...x, ...updated } : x)));
          setDay2Target(updated);
        }}
        onReplace={(rem) => {
          setDay2Target(null);
          setReplaceOldTarget(rem);
          setReplaceModalOpen(true);
        }}
      />
      <ReplaceRemoteModal
        open={replaceModalOpen}
        onClose={() => setReplaceModalOpen(false)}
        remotes={remotes.filter((x: any) => !isVirtualShowcaseRemote(x))}
        initialOldRemote={replaceOldTarget}
        isZh={isZh}
        onReplaced={() => {
          fetch("/api/remotes").then((r) => r.json()).then((d) => {
            if (Array.isArray(d)) setRemotes(d);
          }).catch(() => {});
        }}
      />
      <LivePhysicalMirrorModal
        open={mirrorModal.open}
        onClose={() => setMirrorModal((p) => ({ ...p, open: false }))}
        initialModel={mirrorModal.model}
        initialHex={mirrorModal.hex}
        remoteName={mirrorModal.name}
        isZh={isZh}
        testMode={mirrorModal.testMode}
      />
    </div>
  );
}
