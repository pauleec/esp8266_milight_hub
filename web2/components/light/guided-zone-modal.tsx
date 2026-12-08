import React, { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { hsvaToRgba } from "@uiw/color-convert";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Link2,
  Pencil,
  Plus,
  Power,
  Search,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Unlink2,
  Wand2,
} from "lucide-react";
import { schemas } from "@/api/api-zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ENRICHED_24GHZ_CATALOG, EnrichedCatalogFixture } from "./offline-catalog-thumbs";
import {
  TileCompactModeControls,
  computeModeCycleDurationSec,
  extractActiveHardwareMode,
  getHardwareModeSpec,
} from "./hardware-modes";
import {
  CustomZoneGroupDef,
  HouseAreaDef,
  ReceiverLedMode,
  localizeAreaName,
} from "@/lib/house-org-sync";

type GatewayItem = z.infer<typeof schemas.GatewayListItem>;
type TrackMode = "bri" | "cct" | "hue" | "sat";

export interface GuidedZoneSavePayload {
  alias: string;
  device_type: z.infer<typeof schemas.RemoteType>;
  device_id: number;
  group_id: number;
  area_id: string;
  led_mode: ReceiverLedMode;
  selected_sku?: string;
  selected_qty?: number;
}

const LIGHT_TYPE_PROFILES: Array<{
  mode: ReceiverLedMode;
  defaultProto: z.infer<typeof schemas.RemoteType>;
  titleEn: string;
  titleZh: string;
  subEn: string;
  subZh: string;
  swatchCls: string;
}> = [
  {
    mode: "rgb_cct",
    defaultProto: "fut089" as any,
    titleEn: "RGB + CCT (Full Color & White)",
    titleZh: "五路全彩 + 双色温 (RGB+CCT)",
    subEn: "Best for MiBoxer RGB+CCT bulbs, downlights, garden lights & 5-in-1 strips (8-ch FUT089)",
    subZh: "适用于全彩冷暖球泡、筒灯、庭院灯及五合一控制器 (默认8通道 FUT089)",
    swatchCls: "bg-gradient-to-r from-rose-500 via-amber-400 to-sky-400",
  },
  {
    mode: "cct",
    defaultProto: "cct" as any,
    titleEn: "Dual White (Warm / Cool CCT)",
    titleZh: "双色温白光 (暖白 / 冷白 CCT)",
    subEn: "2700K–6500K tunable white downlights & 2-wire CCT LED strips",
    subZh: "适用于 2700K–6500K 双色温筒灯及二合一色温灯带",
    swatchCls: "bg-gradient-to-r from-amber-400 via-amber-100 to-sky-300",
  },
  {
    mode: "rgbw",
    defaultProto: "rgbw" as any,
    titleEn: "RGBW (Color + Dedicated White)",
    titleZh: "四路彩光 + 单白光 (RGBW)",
    subEn: "Legacy 4-zone RGBW bulbs & 4-channel strip controllers",
    subZh: "适用于四分区 RGBW 灯泡与四路灯带控制器",
    swatchCls: "bg-gradient-to-r from-fuchsia-500 via-emerald-400 to-amber-200",
  },
  {
    mode: "dimmer",
    defaultProto: "cct" as any,
    titleEn: "Single-Color Dimmer / Smart Relay",
    titleZh: "单色调光 / 智能通断模块",
    subEn: "Single-channel LED dimmers, TRIAC wall dimmers & smart switches",
    subZh: "适用于单色灯带调光器、可控硅调光与通断器",
    swatchCls: "bg-gradient-to-r from-slate-600 to-amber-200",
  },
];

export function maxChannelsForProtocol(proto: string): number {
  if (proto === "fut089") return 8;
  if (proto === "rgb" || proto === "fut020") return 1;
  return 4;
}

export function allocateCollisionFreeSlot(
  existingLights: GatewayItem[],
  proto: string,
  excludeLight?: GatewayItem | null
): { device_id: number; group_id: number } {
  const maxCh = maxChannelsForProtocol(proto);
  const occupied = new Set<string>();
  const existingHubIds: number[] = [];

  for (const l of existingLights) {
    if (
      excludeLight &&
      l.device.device_id === excludeLight.device.device_id &&
      l.device.group_id === excludeLight.device.group_id &&
      l.device.device_type === excludeLight.device.device_type
    ) {
      continue;
    }
    occupied.add(`${l.device.device_type}:${l.device.device_id}:${l.device.group_id}`);
    if (l.device.device_type === proto && l.device.device_id > 0) {
      if (!existingHubIds.includes(l.device.device_id)) {
        existingHubIds.push(l.device.device_id);
      }
    }
  }

  // First try open channels 1..maxCh on existing Hub Device IDs of the same protocol so 8-zone virtual remotes pack cleanly
  for (const devId of existingHubIds) {
    for (let ch = 1; ch <= maxCh; ch++) {
      if (!occupied.has(`${proto}:${devId}:${ch}`)) {
        return { device_id: devId, group_id: ch };
      }
    }
  }

  // Otherwise mint a clean deterministic 16-bit Device ID in 0x3A10..0x3AFF with zero collision across ANY protocol
  const allDevIds = new Set(existingLights.map((l) => Number(l.device.device_id)));
  for (let candidate = 0x3a11; candidate <= 0x7eff; candidate += 0x0013) {
    if (!allDevIds.has(candidate)) {
      return { device_id: candidate, group_id: 1 };
    }
  }
  return { device_id: 0x3a99, group_id: 1 };
}

function inferLedModeAndProtoFromFixture(hw: EnrichedCatalogFixture): {
  mode: ReceiverLedMode;
  proto: z.infer<typeof schemas.RemoteType>;
} {
  const caps = new Set(hw.capabilities || []);
  if (caps.has("rgb_cct") || caps.has("spi_ddp")) {
    return { mode: "rgb_cct", proto: "fut089" as any };
  }
  if (caps.has("rgbw")) {
    return { mode: "rgbw", proto: "rgbw" as any };
  }
  if (caps.has("rgb")) {
    return { mode: "rgb", proto: "rgb" as any };
  }
  if (caps.has("cct")) {
    return { mode: "cct", proto: "cct" as any };
  }
  return { mode: "dimmer", proto: "cct" as any };
}

function fmtHex(id: number): string {
  return `0x${Math.max(0, Number(id) || 0).toString(16).toUpperCase().padStart(4, "0")}`;
}

export function GuidedZoneWizardModal(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  isZh: boolean;
  editTarget: GatewayItem | null;
  existingLights: GatewayItem[];
  areas: HouseAreaDef[];
  defaultAreaId: string;
  initialAreaId?: string;
  initialLedMode?: ReceiverLedMode;
  initialSku?: string;
  initialQty?: number;
  onSaveZone: (payload: GuidedZoneSavePayload, isEdit: boolean) => Promise<GatewayItem | null>;
  onLaunchPairWizard: (light: GatewayItem) => void;
}) {
  const {
    open,
    onOpenChange,
    isZh,
    editTarget,
    existingLights,
    areas,
    defaultAreaId,
    initialAreaId,
    initialLedMode,
    initialSku,
    initialQty,
    onSaveZone,
    onLaunchPairWizard,
  } = props;

  const isEdit = Boolean(editTarget);
  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState("");
  const [ledMode, setLedMode] = useState<ReceiverLedMode>("rgb_cct");
  const [proto, setProto] = useState<z.infer<typeof schemas.RemoteType>>("fut089" as any);
  const [selectedSku, setSelectedSku] = useState<string>("");
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);

  const [manualRf, setManualRf] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [deviceIdText, setDeviceIdText] = useState("0x3A11");
  const [groupId, setGroupId] = useState<number>(1);

  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [createdLight, setCreatedLight] = useState<GatewayItem | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrMsg("");
    setSaving(false);
    setCreatedLight(null);
    setCatalogSearch("");
    setShowCatalogPicker(false);

    if (editTarget) {
      setName(editTarget.device.alias || "");
      setAreaId(initialAreaId ?? "");
      setLedMode(initialLedMode || "rgb_cct");
      setProto(editTarget.device.device_type);
      setSelectedSku(initialSku || "");
      setSelectedQty(initialQty && initialQty > 0 ? initialQty : 1);
      setManualRf(true);
      setShowAdvanced(false);
      setDeviceIdText(fmtHex(editTarget.device.device_id));
      setGroupId(Number(editTarget.device.group_id) || 1);
    } else {
      const defProto = "fut089" as any;
      const autoSlot = allocateCollisionFreeSlot(existingLights, defProto, null);
      setName("");
      setAreaId(defaultAreaId !== "all" ? defaultAreaId : (areas[0]?.id || ""));
      setLedMode("rgb_cct");
      setProto(defProto);
      setSelectedSku("");
      setSelectedQty(1);
      setManualRf(false);
      setShowAdvanced(false);
      setDeviceIdText(fmtHex(autoSlot.device_id));
      setGroupId(autoSlot.group_id);
    }
  }, [open, editTarget]);

  // Keep auto-allocated RF address updated whenever protocol changes in Auto mode
  useEffect(() => {
    if (!open || isEdit || manualRf) return;
    const autoSlot = allocateCollisionFreeSlot(existingLights, proto, null);
    setDeviceIdText(fmtHex(autoSlot.device_id));
    setGroupId(autoSlot.group_id);
  }, [proto, manualRf, open, isEdit]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const list = ENRICHED_24GHZ_CATALOG.filter((f) => !(f.capabilities || []).includes("sensor"));
    if (!q) return list.slice(0, 18);
    return list
      .filter(
        (f) =>
          f.sku.toLowerCase().includes(q) ||
          (f.cleanName || "").toLowerCase().includes(q) ||
          (f.cleanNameZh || "").toLowerCase().includes(q) ||
          (f.category || "").toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [catalogSearch]);

  const chosenFixture = useMemo(
    () => (selectedSku ? ENRICHED_24GHZ_CATALOG.find((f) => f.sku.toUpperCase() === selectedSku.toUpperCase()) || null : null),
    [selectedSku]
  );

  const maxChannels = maxChannelsForProtocol(proto);

  const parsedDevId = useMemo(() => {
    const raw = deviceIdText.trim();
    if (/^0x[0-9a-fA-F]{1,4}$/.test(raw)) return parseInt(raw, 16);
    if (/^[0-9]{1,5}$/.test(raw)) {
      const n = parseInt(raw, 10);
      return n >= 1 && n <= 65535 ? n : NaN;
    }
    return NaN;
  }, [deviceIdText]);

  const slotCollision = useMemo(() => {
    if (Number.isNaN(parsedDevId)) return null;
    return existingLights.find(
      (l) =>
        (!editTarget || l.device.id !== editTarget.device.id) &&
        l.device.device_type === proto &&
        Number(l.device.device_id) === parsedDevId &&
        Number(l.device.group_id) === groupId
    );
  }, [existingLights, editTarget, proto, parsedDevId, groupId]);

  const handlePickLightProfile = (p: (typeof LIGHT_TYPE_PROFILES)[number]) => {
    setLedMode(p.mode);
    if (!isEdit || !manualRf) {
      setProto(p.defaultProto);
    }
  };

  const handlePickFixture = (hw: EnrichedCatalogFixture) => {
    setSelectedSku(hw.sku);
    const inferred = inferLedModeAndProtoFromFixture(hw);
    setLedMode(inferred.mode);
    if (!isEdit) {
      setProto(inferred.proto);
    }
    if (!name.trim()) {
      setName(hw.sku);
    }
    setShowCatalogPicker(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg("");
    const trimmed = name.trim();
    if (!trimmed) {
      setErrMsg(isZh ? "请输入分区名称（例如：厨房筒灯）" : "Please enter a zone name (e.g. Kitchen Downlights).");
      return;
    }
    if (
      existingLights.some(
        (l) =>
          (!editTarget || l.device.id !== editTarget.device.id) &&
          (l.device.alias || "").trim().toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setErrMsg(isZh ? `分区名称「${trimmed}」已存在，请换一个名称。` : `A zone named "${trimmed}" already exists.`);
      return;
    }
    if (Number.isNaN(parsedDevId) || parsedDevId <= 0 || parsedDevId > 0xffff) {
      setErrMsg(isZh ? "设备 ID 必须是 0x0001–0xFFFF 之间的十六进制或十进制数字。" : "Device ID must be between 0x0001 and 0xFFFF.");
      return;
    }
    const safeGroup = Math.max(1, Math.min(maxChannels, groupId));
    setSaving(true);
    try {
      const saved = await onSaveZone(
        {
          alias: trimmed,
          device_type: proto,
          device_id: parsedDevId,
          group_id: safeGroup,
          area_id: areaId,
          led_mode: ledMode,
          selected_sku: selectedSku || undefined,
          selected_qty: selectedQty,
        },
        isEdit
      );
      if (isEdit) {
        onOpenChange(false);
      } else if (saved) {
        setCreatedLight(saved);
      } else {
        onOpenChange(false);
      }
    } catch (err: any) {
      setErrMsg(err?.message || (isZh ? "保存失败，请重试" : "Failed to save zone. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-extrabold">
            <Wand2 size={18} className="text-emerald-600 shrink-0" />
            {createdLight
              ? isZh
                ? `分区「${createdLight.device.alias}」已创建！现在对码实体灯具吗？`
                : `Zone "${createdLight.device.alias}" Created — Pair Bulb Now?`
              : isEdit
              ? isZh
                ? `编辑灯光分区：${editTarget?.device.alias}`
                : `Edit Lighting Zone — ${editTarget?.device.alias}`
              : isZh
              ? "新建智能灯光分区（自动分配无冲突射频通道）"
              : "Add New Lighting Zone (Best-Practice Guided Setup)"}
          </DialogTitle>
        </DialogHeader>

        {createdLight ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-1.5">
              <div className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                {isZh ? "✅ 独立射频地址已就绪（无任何通道冲突）" : "✅ Dedicated Collision-Free RF Slot Ready"}
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-300">
                {isZh
                  ? `协议：${createdLight.device.device_type.toUpperCase()} · 虚拟遥控 ID：${fmtHex(createdLight.device.device_id)} · 通道 Ch${createdLight.device.group_id}`
                  : `Protocol: ${createdLight.device.device_type.toUpperCase()} · Hub Virtual ID: ${fmtHex(createdLight.device.device_id)} · Channel Ch${createdLight.device.group_id}`}
              </div>
              <p className="text-[11.5px] text-slate-600 dark:text-slate-400 pt-1">
                {isZh
                  ? "最佳实践提示：让 ESP32 Hub 作为该回路的主对码地址，之后任何实体墙面面板或遥控器都可以通过「协议中继 / 虚拟编组」零重新断电直接联动此灯！"
                  : "Best-practice tip: Pair physical bulbs directly to this clean Hub slot once. Any wall panels or handheld remotes can then control it via Virtual Zones or Protocol Relay without ever climbing a ladder to re-pair!"}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="cursor-pointer font-bold"
              >
                {isZh ? "稍后再对码（完成）" : "Pair Later (Done)"}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const target = createdLight;
                  onOpenChange(false);
                  setTimeout(() => onLaunchPairWizard(target), 80);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold gap-1.5 cursor-pointer"
              >
                <Link2 size={14} />
                {isZh ? "立即对码实体灯具（断电通电3秒向导）" : "Pair Physical Bulb Now (3s Power-On Wizard)"}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {/* Step 1: Zone Name & Area */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {isZh ? "1. 分区名称" : "1. Zone / Circuit Name"}
                </label>
                <Input
                  autoFocus
                  autoComplete="off"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isZh ? "例如：客厅主灯 / 院子围栏灯带" : "e.g. Alfresco Strip, Dining Pendants"}
                  className="h-9 text-sm font-semibold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {isZh ? "所属灯光群组" : "Light Group"}
                </label>
                <select
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold cursor-pointer"
                >
                  <option value="">{isZh ? "未分配群组" : "Unassigned"}</option>
                  {areas.map((ar) => (
                    <option key={ar.id} value={ar.id}>
                      {localizeAreaName(ar, isZh)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Step 2: Pick MiBoxer Fixture OR Broad Light Capability */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {isZh ? "2. 灯具或控制器类型（自动匹配最佳射频协议）" : "2. Light Type or MiBoxer Model (Auto-Selects RF Protocol)"}
                </label>
                <button
                  type="button"
                  onClick={() => setShowCatalogPicker((v) => !v)}
                  className="text-[11px] font-extrabold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Search size={12} />
                  {showCatalogPicker
                    ? isZh
                      ? "收起 130 款型号库"
                      : "Hide 130-Model Catalog"
                    : chosenFixture
                    ? isZh
                      ? `更换型号（已选 ${chosenFixture.sku}）`
                      : `Change Model (${chosenFixture.sku})`
                    : isZh
                    ? "从 130 款 MiBoxer 灯具库中精确选择..."
                    : "Pick exact model from 130-Fixture Catalog..."}
                </button>
              </div>

              {chosenFixture && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/45 bg-rose-500/8 px-3 py-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={chosenFixture.thumb || chosenFixture.imageUrl}
                      alt={chosenFixture.sku}
                      className="w-9 h-9 rounded bg-white object-contain p-0.5 border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {chosenFixture.sku} · {isZh ? chosenFixture.cleanNameZh || chosenFixture.cleanName : chosenFixture.cleanName || chosenFixture.title}
                      </div>
                      <div className="text-[10.5px] text-slate-500">
                        {chosenFixture.keySpecs?.power || ""} · {isZh ? "自动匹配协议：" : "Auto protocol:"}{" "}
                        <span className="font-mono font-bold text-rose-600">{proto.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10.5px] font-bold text-slate-500">{isZh ? "数量" : "Qty"}</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={selectedQty}
                      onChange={(e) => setSelectedQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-12 h-7 px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-extrabold text-center"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedSku("")}
                      className="text-[11px] font-bold text-slate-400 hover:text-rose-600 px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}

              {showCatalogPicker && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/80 p-2.5 space-y-2">
                  <Input
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder={isZh ? "搜索型号（如 FUT104、FUT066、FUTC01、SR5、TRI-C1）..." : "Search SKU or light type (e.g. FUT104, downlight, garden, SR5, TRI-C1)..."}
                    className="h-8 text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {filteredCatalog.map((hw) => (
                      <button
                        key={hw.id}
                        type="button"
                        onClick={() => handlePickFixture(hw)}
                        className="flex items-center gap-2 p-1.5 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-rose-400 text-left cursor-pointer transition"
                      >
                        <img
                          src={hw.thumb || hw.imageUrl}
                          alt={hw.sku}
                          className="w-8 h-8 rounded object-contain bg-white p-0.5 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-extrabold text-slate-900 dark:text-slate-100 truncate">
                            {hw.sku} {hw.keySpecs?.power ? `· ${hw.keySpecs.power}` : ""}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {isZh ? hw.cleanNameZh || hw.cleanName || hw.title : hw.cleanName || hw.title}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LIGHT_TYPE_PROFILES.map((p) => {
                  const active = ledMode === p.mode;
                  return (
                    <button
                      key={p.mode}
                      type="button"
                      onClick={() => handlePickLightProfile(p)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                        active
                          ? "border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-300"
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full mt-0.5 shrink-0 border border-black/15 ${p.swatchCls}`} />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
                          {isZh ? p.titleZh : p.titleEn}
                        </div>
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          {isZh ? p.subZh : p.subEn}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Auto-Allocated RF Summary + Collapsible Advanced Manual / Clone Remote Drawer */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-extrabold">
                    {manualRf
                      ? isZh
                        ? "手动 / 克隆射频地址"
                        : "Manual / Cloned RF Slot"
                      : isZh
                      ? "自动无冲突分配"
                      : "Auto-Allocated RF Slot"}
                  </span>
                  <span className="font-mono text-xs">
                    {proto.toUpperCase()} · {deviceIdText} · {isZh ? `通道 ${groupId}` : `Channel ${groupId}`} (1–{maxChannels})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  {showAdvanced
                    ? isZh
                      ? "收起高级射频设置"
                      : "Hide Advanced RF"
                    : isZh
                    ? "高级：克隆已有遥控器 / 修改通道"
                    : "Advanced: Clone Existing Remote / Manual Channel"}
                  {showAdvanced ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              </div>

              {showAdvanced && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {isZh
                      ? "说明：每个虚拟遥控器 ID (0x0001–0xFFFF) 拥有 4 个（如 RGB+CCT / CCT）或 8 个（FUT089 / B8）独立分组通道。Hub 支持创建不限数量的虚拟遥控器 ID，因此没有任何 4×8 的分区上限！仅当您的灯泡已经绑定在某个实体遥控器上且不想重新对码时，才需在此输入该遥控器的 ID 与通道。"
                      : "How RF Slots work: Each 16-bit Device ID (0x0001–0xFFFF) carries 4 channels (RGB+CCT / CCT / RGBW) or 8 channels (FUT089 / B8). Because the Hub can mint thousands of Device IDs, there is NO 4×8 zone limit. Only edit these if cloning an existing physical remote already paired to a bulb."}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                        {isZh ? "2.4GHz 射频协议 (Remote Type)" : "2.4GHz RF Protocol (Remote Type)"}
                      </label>
                      <select
                        value={proto}
                        onChange={(e) => {
                          const nextP = e.target.value as z.infer<typeof schemas.RemoteType>;
                          setProto(nextP);
                          setManualRf(true);
                          const nextMax = maxChannelsForProtocol(nextP);
                          if (groupId > nextMax) setGroupId(1);
                        }}
                        className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                      >
                        {Object.values(schemas.RemoteType.Values).map((rt) => (
                          <option key={rt} value={rt}>
                            {rt.toUpperCase()} ({maxChannelsForProtocol(rt)} {isZh ? "通道" : "ch"})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                          {isZh ? "16位设备 ID (十六进制或十进制)" : "16-Bit Device ID (Hex or Decimal)"}
                        </label>
                        {!isEdit && manualRf && (
                          <button
                            type="button"
                            onClick={() => {
                              setManualRf(false);
                              const autoS = allocateCollisionFreeSlot(existingLights, proto, null);
                              setDeviceIdText(fmtHex(autoS.device_id));
                              setGroupId(autoS.group_id);
                            }}
                            className="text-[10px] font-extrabold text-emerald-600 hover:underline cursor-pointer"
                          >
                            {isZh ? "恢复自动分配" : "Reset to Auto"}
                          </button>
                        )}
                      </div>
                      <Input
                        value={deviceIdText}
                        onChange={(e) => {
                          setManualRf(true);
                          setDeviceIdText(e.target.value);
                        }}
                        placeholder="0x3A11"
                        className="h-8 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                      {isZh
                        ? `分组通道号 (Channel / Group 1–${maxChannels})`
                        : `Channel / Group Slot (1–${maxChannels} for ${proto.toUpperCase()})`}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: maxChannels }, (_, i) => i + 1).map((ch) => {
                        const usedBy = existingLights.find(
                          (l) =>
                            (!editTarget || l.device.id !== editTarget.device.id) &&
                            l.device.device_type === proto &&
                            Number(l.device.device_id) === parsedDevId &&
                            Number(l.device.group_id) === ch
                        );
                        const selected = groupId === ch;
                        return (
                          <button
                            key={ch}
                            type="button"
                            title={usedBy ? `${isZh ? "已被占用：" : "Used by: "}${usedBy.device.alias}` : `Ch${ch}`}
                            onClick={() => {
                              setManualRf(true);
                              setGroupId(ch);
                            }}
                            className={`h-8 min-w-[38px] px-2 rounded-lg text-xs font-extrabold border cursor-pointer transition ${
                              selected
                                ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900"
                                : usedBy
                                ? "bg-amber-500/10 border-amber-400/50 text-amber-800 dark:text-amber-300"
                                : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            Ch{ch}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {slotCollision && (
                <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-lg px-2.5 py-1.5">
                  {isZh
                    ? `⚠️ 注意：此射频通道当前已绑定给「${slotCollision.device.alias}」，保存后两个磁贴将控制同一组物理灯泡。`
                    : `⚠️ Note: This RF slot is already used by "${slotCollision.device.alias}". Both tiles would control the same physical circuit.`}
                </div>
              )}
            </div>

            {errMsg && (
              <div className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                {errMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">
                {isZh ? "取消" : "Cancel"}
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white font-extrabold gap-1.5 cursor-pointer"
              >
                <Check size={14} />
                {saving
                  ? isZh
                    ? "保存中..."
                    : "Saving..."
                  : isEdit
                  ? isZh
                    ? "保存分区修改"
                    : "Save Zone Changes"
                  : isZh
                  ? "创建分区"
                  : "Create Lighting Zone"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ==============================================================================
// CONSENSUS GROUP MASTER TILE ("All Lights" + Per-Area Master Tiles)
// ==============================================================================
// Strict Consensus Rule:
//   - Only displays active color / white CCT glow & swatch when EITHER:
//       (a) Activated directly via this Group Master Tile and ZERO member zones
//           have diverged since activation, OR
//       (b) Every member zone in the group is ON and shares the exact same mode
//           (RGB vs CCT), hue/sat or kelvin, and brightness within ±3%.
//   - The moment ANY single member zone turns off or changes brightness/color/CCT
//     independently (via physical RF remote, MQTT, or individual tile), consensus
//     breaks immediately and the tile renders neutral frosted slate grey ("Mixed").
export interface GroupConsensusSnapshot {
  status: "unified_on" | "diverged" | "all_off";
  onCount: number;
  totalCount: number;
  level: number;
  isRgb: boolean;
  kelvin: number;
  kelvinLabelK: number;
  h: number;
  s: number;
  rgb: { r: number; g: number; b: number };
  activeMode?: number | null;
}

export function evaluateGroupConsensus(
  members: GatewayItem[],
  computeAura: (l: GatewayItem) => {
    isOn: boolean;
    level: number;
    isRgb: boolean;
    hsv: { h: number; s: number };
    cct: { k: number; r: number; g: number; b: number };
    rgb: { r: number; g: number; b: number };
  },
  activatedStamp: {
    active: boolean;
    sigByZone: Record<string, string>;
  } | null
): GroupConsensusSnapshot {
  const totalCount = members.length;
  if (totalCount === 0) {
    return {
      status: "all_off",
      onCount: 0,
      totalCount: 0,
      level: 0,
      isRgb: false,
      kelvin: 50,
      kelvinLabelK: 4600,
      h: 30,
      s: 80,
      rgb: { r: 148, g: 163, b: 184 },
    };
  }

  const auras = members.map((m) => ({ light: m, aura: computeAura(m) }));
  const onList = auras.filter((x) => x.aura.isOn);
  const onCount = onList.length;

  if (onCount === 0) {
    return {
      status: "all_off",
      onCount: 0,
      totalCount,
      level: 0,
      isRgb: false,
      kelvin: 50,
      kelvinLabelK: 4600,
      h: 30,
      s: 80,
      rgb: { r: 148, g: 163, b: 184 },
    };
  }

  // If not all members are ON, the group is immediately diverged / partial!
  if (onCount < totalCount) {
    const avgLvl = Math.round(onList.reduce((s, x) => s + x.aura.level, 0) / onCount);
    return {
      status: "diverged",
      onCount,
      totalCount,
      level: avgLvl,
      isRgb: false,
      kelvin: 50,
      kelvinLabelK: 4600,
      h: 30,
      s: 80,
      rgb: { r: 148, g: 163, b: 184 },
    };
  }

  // All members are ON — check strict state consensus (or intact UI group activation stamp)
  const first = auras[0];
  const baseMode = extractActiveHardwareMode(first.light.state as any);
  const baseIsRgb = first.aura.isRgb;
  const baseLvl = first.aura.level;
  const baseKv = typeof first.light.state.kelvin === "number" ? first.light.state.kelvin : 50;
  const baseH = first.aura.hsv.h;
  const baseS = first.aura.hsv.s;

  let allMatchNaturally = true;
  for (let i = 1; i < auras.length; i++) {
    const cur = auras[i];
    const curMode = extractActiveHardwareMode(cur.light.state as any);
    if (baseMode !== curMode) {
      allMatchNaturally = false;
      break;
    }
    if (Math.abs(cur.aura.level - baseLvl) > 3) {
      allMatchNaturally = false;
      break;
    }
    if (baseMode !== null) {
      // All members so far are running the exact same hardware mode & brightness!
      continue;
    }
    const curCapsColor = cur.light.device.device_type !== "cct" && cur.light.device.device_type !== "fut091";
    if (curCapsColor && cur.aura.isRgb !== baseIsRgb) {
      allMatchNaturally = false;
      break;
    }
    if (baseIsRgb && curCapsColor) {
      const dh = Math.min(Math.abs(cur.aura.hsv.h - baseH), 360 - Math.abs(cur.aura.hsv.h - baseH));
      if (dh > 6 || Math.abs(cur.aura.hsv.s - baseS) > 6) {
        allMatchNaturally = false;
        break;
      }
    } else if (!baseIsRgb) {
      const kv = typeof cur.light.state.kelvin === "number" ? cur.light.state.kelvin : 50;
      if (Math.abs(kv - baseKv) > 5) {
        allMatchNaturally = false;
        break;
      }
    }
  }

  // Strict Consensus: ONLY report `unified_on` ("Synced") when ALL member zones genuinely match
  // brightness (±3%) AND color/CCT mode, AND have not drifted since UI activation!
  let stampIntact = true;
  if (activatedStamp && !activatedStamp.active) {
    stampIntact = false;
  } else if (activatedStamp?.active) {
    stampIntact = auras.every(({ light, aura }) => {
      const zk = `${light.device.device_type}:${light.device.device_id}:${light.device.group_id}`;
      const mAct = extractActiveHardwareMode(light.state as any) ?? 0;
      const curSig = `${aura.isOn ? 1 : 0}|${aura.level}|${mAct ? `M${mAct}` : aura.isRgb ? "rgb" : "cct"}|${light.state.kelvin ?? 50}|${aura.hsv.h}|${aura.hsv.s}`;
      return activatedStamp.sigByZone[zk] === curSig;
    });
  }

  if (!allMatchNaturally || (activatedStamp !== null && !stampIntact)) {
    const avgLvl = Math.round(auras.reduce((s, x) => s + x.aura.level, 0) / totalCount);
    return {
      status: "diverged",
      onCount,
      totalCount,
      level: avgLvl,
      isRgb: false,
      kelvin: 50,
      kelvinLabelK: 4600,
      h: 30,
      s: 80,
      rgb: { r: 148, g: 163, b: 184 },
    };
  }

  const rgb = baseIsRgb
    ? hsvaToRgba({ h: baseH, s: baseS, v: 100, a: 1 })
    : { r: first.aura.cct.r, g: first.aura.cct.g, b: first.aura.cct.b };

  return {
    status: "unified_on",
    onCount,
    totalCount,
    level: baseLvl,
    isRgb: baseIsRgb,
    kelvin: baseKv,
    kelvinLabelK: first.aura.cct.k,
    h: baseH,
    s: baseS,
    rgb: { r: rgb.r, g: rgb.g, b: rgb.b },
    activeMode: baseMode,
  };
}

// === MLRS_GROUP_POLAR_COIN_START ===
function GroupPolarHueSatCoin({
  hue,
  sat,
  isRgb,
  onChange,
}: {
  hue: number;
  sat: number;
  isRgb: boolean;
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
    if (!el) return;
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
      title="Group 2D Hue (angle) + Saturation (center = pure white 0%, rim = vivid 100% RGB)"
      onPointerDown={(e) => {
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
        width: 48,
        height: 48,
        background:
          "radial-gradient(circle, #ffffff 0%, rgba(255,255,255,0.88) 17%, rgba(255,255,255,0.38) 46%, rgba(255,255,255,0) 72%), conic-gradient(from 0deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)",
      }}
      className="relative rounded-full shrink-0 border border-slate-300 dark:border-slate-600 shadow-inner select-none touch-none cursor-crosshair"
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

function groupHsvToRgb(h: number, s: number): { r: number; g: number; b: number } {
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const c = sat;
  const hh = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hh < 1) [r1, g1, b1] = [c, x, 0];
  else if (hh < 2) [r1, g1, b1] = [x, c, 0];
  else if (hh < 3) [r1, g1, b1] = [0, c, x];
  else if (hh < 4) [r1, g1, b1] = [0, x, c];
  else if (hh < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = 1 - c;
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}
// === MLRS_GROUP_POLAR_COIN_END ===

export function ConsensusGroupMasterTile(props: {
  groupKey: string;
  titleEn: string;
  titleZh: string;
  swatchName?: string;
  swatchFillCss?: string;
  isZh: boolean;
  isInspected?: boolean;
  onInspectToggle?: () => void;
  isCustom?: boolean;
  onEditCustomGroup?: () => void;
  onDeleteCustomGroup?: () => void;
  applyTargets?: Array<{ groupKey: string; label: string }>;
  onApplyToGroup?: (targetGroupKey: string) => void;
  members: GatewayItem[];
  consensus: GroupConsensusSnapshot;
  supportsColor: boolean;
  supportsCct: boolean;
  speedStep?: number;
  onSelectGroupMode?: (modeNum: number) => void;
  onStepGroupSpeed?: (delta: -1 | 1) => void;
  renderSliderTrack: (opts: {
    trackMode: TrackMode;
    consensus: GroupConsensusSnapshot;
  }) => React.ReactNode;
  trackMode: TrackMode;
  onTrackModeChange: (m: TrackMode) => void;
  onApplyGroupCommand: (
    patch: Record<string, any>,
    optimistic: Record<string, any>,
    hsvOverride?: { h: number; s: number }
  ) => void;
  presets: Array<{
    id: string;
    nameEn: string;
    nameZh: string;
    swatch: string;
    needsColor?: boolean;
    needsCct?: boolean;
    h?: number;
    s?: number;
    patch: Record<string, any>;
    optimistic: Record<string, any>;
  }>;
}) {
  const {
    titleEn,
    titleZh,
    swatchName,
    swatchFillCss,
    isZh,
    isInspected,
    onInspectToggle,
    isCustom,
    onEditCustomGroup,
    onDeleteCustomGroup,
    applyTargets,
    onApplyToGroup,
    members,
    consensus,
    supportsColor,
    supportsCct,
    speedStep = 5,
    onSelectGroupMode,
    onStepGroupSpeed,
    renderSliderTrack,
    trackMode,
    onTrackModeChange,
    onApplyGroupCommand,
    presets,
  } = props;

  if (members.length < 1) return null;

  const isUnified = consensus.status === "unified_on";
  const grpModeSpec = isUnified ? getHardwareModeSpec(consensus.activeMode) : null;
  const grpModeDur = grpModeSpec ? computeModeCycleDurationSec(grpModeSpec, speedStep) : 3.5;
  const isDiverged = consensus.status === "diverged";
  const anyOn = consensus.onCount > 0;

  const cardStyle: React.CSSProperties = isUnified
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.16) 0%, rgba(99, 102, 241, 0.04) 100%)`,
        borderColor: isInspected
          ? "#e11d48"
          : `rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.65)`,
        boxShadow: `0 6px 20px -6px rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.38)`,
      }
    : {
        borderColor: isInspected ? "#e11d48" : undefined,
      };

  return (
    <article
      tabIndex={0}
      style={cardStyle}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onInspectToggle?.();
        }
      }}
      onClick={(e) => {
        const el = e.target as HTMLElement;
        if (el.closest('button, [role="switch"], [role="slider"], input, select, a, [data-no-card-select="1"]')) return;
        onInspectToggle?.();
      }}
      className={`relative overflow-hidden rounded-2xl border-2 pt-3.5 px-3.5 pb-3 flex flex-col justify-between gap-2.5 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        isInspected
          ? "ring-2 ring-rose-500/50 "
          : "hover:border-indigo-400/70 dark:hover:border-indigo-500/60 "
      }${
        isUnified
          ? "bg-white/95 dark:bg-slate-900/95"
          : isDiverged
          ? "bg-slate-100/95 dark:bg-slate-900/80 border-slate-300/90 dark:border-slate-700"
          : "bg-indigo-50/40 dark:bg-slate-900/70 border-indigo-200/75 dark:border-indigo-950/90"
      }`}
    >
      {/* Architectural Stacked Top Bar so Group Tiles are instantly distinguishable from single Zone Tiles */}
      <div
        className="absolute inset-x-0 top-0 h-1.5"
        style={{
          backgroundImage: grpModeSpec ? grpModeSpec.previewGradient : undefined,
          backgroundSize: grpModeSpec ? "200% 100%" : undefined,
          animation: grpModeSpec ? `mbx-bar-shimmer ${grpModeDur}s linear infinite` : undefined,
          background: !grpModeSpec
            ? isUnified
              ? `linear-gradient(90deg, rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}), rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.55))`
              : isDiverged
              ? "repeating-linear-gradient(90deg, #64748b 0px, #64748b 10px, #cbd5e1 10px, #cbd5e1 16px)"
              : "linear-gradient(90deg, #6366f1, #8b5cf6)"
            : undefined,
          opacity: isUnified ? 0.98 : 0.55,
        }}
      />

      {/* Row 1: Stacked Group Emblem + FULL Priority Group Title + Controls */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onInspectToggle?.()}
              title={isZh ? "打开群组精调面板" : "Open Group Inspector"}
              style={
                isUnified
                  ? {
                      backgroundColor: `rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.20)`,
                      borderColor: `rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.65)`,
                    }
                  : undefined
              }
              className={`relative w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition cursor-pointer mt-0.5 ${
                isUnified
                  ? "bg-white dark:bg-slate-800 shadow-xs"
                  : "bg-indigo-500/10 dark:bg-indigo-500/15 border-indigo-300/60 dark:border-indigo-800 text-indigo-600 dark:text-indigo-300"
              }`}
            >
              <Layers
                size={17}
                style={{
                  color: isUnified ? `rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b})` : undefined,
                }}
              />
              <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-extrabold leading-tight shadow-2xs">
                {consensus.totalCount}
              </span>
            </button>

            {/* Full Untruncated Group Name (2-line wrap priority!) */}
            <button
              type="button"
              onClick={() => onInspectToggle?.()}
              className="text-left font-extrabold text-[14px] sm:text-[14.5px] leading-snug text-slate-900 dark:text-slate-50 hover:text-indigo-600 dark:hover:text-indigo-400 transition line-clamp-2 break-words flex-1 cursor-pointer"
            >
              {isZh ? titleZh : titleEn}
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            {isCustom && onEditCustomGroup && (
              <button
                type="button"
                onClick={onEditCustomGroup}
                title={isZh ? "编辑群组名称与成员" : "Edit group name & members"}
                className="p-1.5 rounded-lg border bg-white/80 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400 cursor-pointer transition focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Pencil size={12} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onInspectToggle?.()}
              title={isZh ? "打开色盘与动态模式面板" : "Open Color Wheel & Effects"}
              className={`p-1.5 rounded-lg border cursor-pointer transition focus-visible:ring-2 focus-visible:ring-rose-500 ${
                isInspected
                  ? "bg-rose-600 border-rose-600 text-white"
                  : "bg-white/85 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-400"
              }`}
            >
              <Sliders size={13} />
            </button>
            <Switch
              checked={isUnified || anyOn}
              onCheckedChange={(checked) =>
                onApplyGroupCommand(
                  { state: checked ? "ON" : "OFF" },
                  { state: checked ? "ON" : "OFF" }
                )
              }
            />
          </div>
        </div>

        {/* Live Color / White Swatch + Tiny Emerald Sync Dot (or Mixed / Off Status) */}
        <div className="flex flex-wrap items-center gap-1.5 pl-0.5 text-[11px] font-bold">
          {isUnified ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md border border-black/15 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 shadow-2xs shrink-0">
                <span
                  className="w-3.5 h-3.5 rounded-[4px] border border-black/20 shrink-0"
                  style={
                    grpModeSpec
                      ? { animation: `${grpModeSpec.keyframe} ${grpModeDur}s ${grpModeSpec.timingFn} infinite` }
                      : {
                          backgroundColor: swatchFillCss || `rgb(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b})`,
                          boxShadow: `0 0 8px rgba(${consensus.rgb.r}, ${consensus.rgb.g}, ${consensus.rgb.b}, 0.65)`,
                        }
                  }
                />
                <span className="text-[10.5px] font-extrabold text-slate-900 dark:text-slate-100 leading-none">
                  {grpModeSpec
                    ? `${grpModeSpec.code} · ${isZh ? grpModeSpec.shortZh : grpModeSpec.shortEn}`
                    : swatchName || (consensus.isRgb ? `H${consensus.h}°` : `${consensus.kelvinLabelK}K`)}
                </span>
                <span
                  title={isZh ? `全组 ${consensus.totalCount} 个分区同步一致` : `All ${consensus.totalCount} zones in sync`}
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                />
              </span>
              <span className="text-[10.5px] text-slate-600 dark:text-slate-300">
                {consensus.isRgb
                  ? `${consensus.level}% · H${consensus.h}° · S${consensus.s}%`
                  : `${consensus.level}% · ${consensus.kelvinLabelK}K`}
              </span>
            
              {/* Mode Pill (`RGB+Sat` / `White CCT` / `✨ M1–M9`) matching Individual Zone Tiles — Clickable to flip Group Mode! */}
              {grpModeSpec ? (
                <button
                  type="button"
                  data-group-mode-pill="scene"
                  onClick={() =>
                    supportsCct
                      ? onApplyGroupCommand(
                          { state: "ON", kelvin: consensus.kelvin ?? 50 },
                          { state: "ON", kelvin: consensus.kelvin ?? 50, color_mode: "color_temp", bulb_mode: "white" }
                        )
                      : undefined
                  }
                  title={isZh ? "当前为硬件动态模式（点击切回白光）" : "Running hardware dynamic mode (click to switch to White CCT)"}
                  className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border border-fuchsia-400/70 bg-fuchsia-500/15 text-fuchsia-900 dark:text-fuchsia-100 cursor-pointer hover:bg-fuchsia-500/25 transition leading-none shrink-0"
                >
                  ✨ {grpModeSpec.code}
                </button>
              ) : consensus.isRgb ? (
                <button
                  type="button"
                  data-group-mode-pill="rgb"
                  onClick={() => {
                    if (!supportsCct) return;
                    const kv = typeof consensus.kelvin === "number" ? consensus.kelvin : 50;
                    onApplyGroupCommand(
                      { state: "ON", kelvin: kv },
                      { state: "ON", kelvin: kv, color_mode: "color_temp", bulb_mode: "white" }
                    );
                  }}
                  title={
                    supportsCct
                      ? isZh
                        ? "当前为彩光模式 · 点击将整组切换为色温白光"
                        : "RGB Color + Sat mode · Click to switch group to White CCT"
                      : undefined
                  }
                  className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border border-fuchsia-300 dark:border-fuchsia-800 bg-fuchsia-500/15 text-fuchsia-900 dark:text-fuchsia-200 cursor-pointer hover:bg-fuchsia-500/25 transition leading-none shrink-0"
                >
                  {isZh ? "彩光 RGB+Sat" : "RGB+Sat"}
                </button>
              ) : (
                <button
                  type="button"
                  data-group-mode-pill="cct"
                  onClick={() => {
                    if (!supportsColor) return;
                    const h = consensus.h || 30;
                    const s = Math.max(25, consensus.s || 80);
                    const c = consensus.rgb;
                    onApplyGroupCommand(
                      { state: "ON", color: c },
                      { state: "ON", color_mode: "rgb", bulb_mode: "color" },
                      { h, s }
                    );
                  }}
                  title={
                    supportsColor
                      ? isZh
                        ? "当前为色温白光模式 · 点击将整组切换为 RGB 彩光"
                        : "White CCT mode · Click to switch group to RGB+Sat"
                      : undefined
                  }
                  className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border border-amber-300/90 dark:border-amber-700 bg-amber-500/15 text-amber-950 dark:text-amber-200 cursor-pointer hover:bg-amber-500/25 transition leading-none shrink-0"
                >
                  {isZh ? "色温白光" : "White CCT"}
                </button>
              )}
            </>
          ) : isDiverged ? (
            <span
              title={
                isZh
                  ? "组内分区状态不一；操作此卡片即可统一同步"
                  : "Zones differ; adjust slider or tap a preset to unify"
              }
              className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md border border-slate-300/90 dark:border-slate-700 bg-slate-200/75 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
            >
              <span className="w-2.5 h-2.5 rounded-[3px] bg-slate-400 dark:bg-slate-500 shrink-0" />
              <span className="text-[10px] font-extrabold leading-none">
                {isZh ? `混合状态 · ${consensus.onCount}/${consensus.totalCount} 开启` : `Mixed · ${consensus.onCount}/${consensus.totalCount} On`}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 text-slate-500 text-[10px] font-extrabold">
              <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
              {isZh ? `已关闭 · ${consensus.totalCount} 个分区` : `Off · ${consensus.totalCount} Zones`}
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Unified Group 2D Polar Hue/Saturation Coin + Dual Individual Bri & CCT Sliders */}
      <div className="flex items-center gap-2.5 py-0.5" data-no-card-select="1">
        {supportsColor && (
          <GroupPolarHueSatCoin
            hue={consensus.h}
            sat={consensus.s}
            isRgb={anyOn && consensus.isRgb}
            onChange={(nextH, nextS) => {
              if (nextS < 13 && supportsCct) {
                const kv = typeof consensus.kelvin === "number" ? consensus.kelvin : 50;
                onApplyGroupCommand(
                  { state: "ON", kelvin: kv, command: "set_white" },
                  { state: "ON", kelvin: kv, color_mode: "color_temp", bulb_mode: "white" }
                );
              } else {
                const effS = Math.max(15, nextS);
                const rgb = groupHsvToRgb(nextH, effS);
                onApplyGroupCommand(
                  { state: "ON", color: rgb },
                  { state: "ON", color: rgb, color_mode: "rgb", bulb_mode: "color" },
                  { h: nextH, s: effS }
                );
              }
            }}
          />
        )}
        <div className="flex-1 min-w-0 space-y-1.5">
          {renderSliderTrack({ trackMode: "bri", consensus })}
          {supportsCct && renderSliderTrack({ trackMode: "cct", consensus })}
        </div>
      </div>

      {/* Row 3: 1-Tap Scene Presets + Subset `Apply to ▾` Dropdown */}
      <div className="flex flex-wrap items-center gap-1 pt-0.5">
        {presets
          .filter((p) => (!p.needsColor || supportsColor) && (!p.needsCct || supportsCct))
          .map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onApplyGroupCommand(
                  preset.patch,
                  preset.optimistic,
                  preset.h !== undefined && preset.s !== undefined ? { h: preset.h, s: preset.s } : undefined
                )
              }
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white/90 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: preset.swatch }} />
              {isZh ? preset.nameZh : preset.nameEn}
            </button>
          ))}

        {supportsColor && onSelectGroupMode && onStepGroupSpeed && (
          <TileCompactModeControls
            isZh={isZh}
            activeMode={grpModeSpec ? grpModeSpec.id : null}
            speedStep={speedStep}
            onSelectMode={onSelectGroupMode}
            onStepSpeed={onStepGroupSpeed}
          />
        )}

        {applyTargets && applyTargets.length > 0 && onApplyToGroup && (
          <select
            data-no-card-select="1"
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (val) onApplyToGroup(val);
            }}
            title={isZh ? "将此群组状态同步至其他群组" : "Copy this group's state to another group"}
            className="h-5 px-1.5 rounded-md text-[10px] font-extrabold border border-indigo-400/50 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-900 dark:text-indigo-200 cursor-pointer"
          >
            <option value="">{isZh ? "应用至 ▾" : "Apply to ▾"}</option>
            {applyTargets.map((t) => (
              <option key={t.groupKey} value={t.groupKey} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                → {t.label}
              </option>
            ))}
          </select>
        )}

        {isCustom && onDeleteCustomGroup && (
          <button
            type="button"
            onClick={onDeleteCustomGroup}
            title={isZh ? "移除此自定义群组（保留成员分区）" : "Remove custom group (keeps member zones)"}
            className="ml-auto p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 size={11} />
          </button>
        )}
      </div>
    </article>
  );
}

export function CustomGroupBuilderModal(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  isZh: boolean;
  lights: GatewayItem[];
  areas: HouseAreaDef[];
  zoneAreaByProfileKey: Record<string, string>;
  editGroup: CustomZoneGroupDef | null;
  onSaveGroup: (group: CustomZoneGroupDef) => Promise<void>;
  onDeleteGroup?: (groupId: string) => Promise<void>;
}) {
  const {
    open,
    onOpenChange,
    isZh,
    lights,
    areas,
    zoneAreaByProfileKey,
    editGroup,
    onSaveGroup,
    onDeleteGroup,
  } = props;

  const [name, setName] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    if (editGroup) {
      setName(editGroup.name);
      setSelectedKeys(editGroup.member_keys || []);
    } else {
      setName("");
      setSelectedKeys([]);
    }
  }, [open, editGroup]);

  const toggleMember = (zk: string) => {
    setSelectedKeys((prev) => (prev.includes(zk) ? prev.filter((k) => k !== zk) : [...prev, zk]));
  };

  const selectAreaMembers = (areaId: string) => {
    const matching = lights
      .filter((l) => (zoneAreaByProfileKey[`${l.device.device_id}:${l.device.group_id}`] || "") === areaId)
      .map((l) => `${l.device.device_type}:${l.device.device_id}:${l.device.group_id}`);
    setSelectedKeys((prev) => Array.from(new Set([...prev, ...matching])));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErr(isZh ? "请输入群组名称（如：楼下灯光 / 晚间氛围灯）" : "Please enter a group name (e.g. Downstairs Lights).");
      return;
    }
    if (selectedKeys.length < 2) {
      setErr(isZh ? "请至少勾选 2 个成员灯光分区。" : "Please select at least 2 member zones for a group tile.");
      return;
    }
    await onSaveGroup({
      id: editGroup?.id || `grp_${Date.now().toString(36)}`,
      name: trimmed,
      member_keys: selectedKeys,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
            <Layers size={18} className="text-indigo-600 shrink-0" />
            {editGroup
              ? isZh
                ? `编辑群组磁贴：${editGroup.name}`
                : `Edit Group Tile — ${editGroup.name}`
              : isZh
              ? "新建自定义群组总控磁贴（同步至 HomeKit 与 Alexa）"
              : "Create Custom Group Tile (Exposed to Siri & Alexa)"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              {isZh ? "群组名称（同时作为 Siri / Alexa 语音灯名）" : "Group Name (Also Exposed as Light Name in Siri & Alexa)"}
            </label>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isZh ? "例如：楼下灯光 / 门厅与庭院" : "e.g. Downstairs Lights, Front & Garden"}
              className="h-9 text-sm font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <label className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                {isZh
                  ? `勾选成员分区（已选 ${selectedKeys.length}/${lights.length}）`
                  : `Select Member Zones (${selectedKeys.length}/${lights.length} selected)`}
              </label>
              <div className="flex items-center gap-1 flex-wrap">
                {areas.map((ar) => (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() => selectAreaMembers(ar.id)}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-indigo-400 cursor-pointer"
                  >
                    + {localizeAreaName(ar, isZh)}
                  </button>
                ))}
                {selectedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedKeys([])}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    {isZh ? "清空" : "Clear"}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
              {lights.map((l) => {
                const zk = `${l.device.device_type}:${l.device.device_id}:${l.device.group_id}`;
                const checked = selectedKeys.includes(zk);
                const arId = zoneAreaByProfileKey[`${l.device.device_id}:${l.device.group_id}`] || "";
                const arObj = areas.find((a) => a.id === arId);
                return (
                  <label
                    key={zk}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                      checked
                        ? "border-indigo-500 bg-indigo-500/10 text-indigo-950 dark:text-indigo-100"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(zk)}
                      className="rounded accent-indigo-600"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{l.device.alias}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {arObj ? `${localizeAreaName(arObj, isZh)} · ` : ""}
                        {l.device.device_type.toUpperCase()} Ch{l.device.group_id}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {err && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
              {err}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {editGroup && onDeleteGroup ? (
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  await onDeleteGroup(editGroup.id);
                  onOpenChange(false);
                }}
                className="text-rose-600 border-rose-300 hover:bg-rose-50 font-bold gap-1 cursor-pointer"
              >
                <Trash2 size={13} />
                {isZh ? "删除群组" : "Delete Group"}
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">
                {isZh ? "取消" : "Cancel"}
              </Button>
              <Button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold gap-1.5 cursor-pointer"
              >
                <Check size={14} />
                {editGroup ? (isZh ? "保存群组" : "Save Group") : (isZh ? "创建群组磁贴" : "Create Group Tile")}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
