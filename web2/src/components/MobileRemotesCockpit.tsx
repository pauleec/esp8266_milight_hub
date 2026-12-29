import * as React from "react";
import { useI18n } from "@/lib/i18n";
import { useLightState } from "@/lib/light-state";
import { useSettings } from "@/lib/settings";
import { Day2GuidedRemoteSheet, Day2RemoteTab } from "@/components/remotes/day2-guided-remote-sheet";

interface RemoteItem {
  device_id: number;
  hex_id: string;
  remote_type: string;
  visual_model: string;
  base_model?: string;
  name: string;
  topic_prefix: string;
  num_zones: number;
  active: boolean;
  child_lock?: { enabled: boolean; timeout_sec: number; sequence: string; locked?: boolean };
}

interface GatewayItem {
  device: { id: number; alias: string; device_id: number; device_type: string; group_id: number };
  state: {
    state?: string;
    status?: string;
    level?: number;
    brightness?: number;
    kelvin?: number;
    color_temp?: number;
    hue?: number;
    saturation?: number;
    bulb_mode?: string;
    color_mode?: string;
    effect?: string;
    color?: { r: number; g: number; b: number };
  };
}

interface Props {
  onOpenDesktopStudio?: (subView?: string, hexId?: string) => void;
}

const I18N_MAP = {
  en: {
    dualRadio: "Dual-Radio Active",
    singleRadio: "2.4 GHz Active",
    workbench: "Full Workbench ↗",
    remotesHdr: "REMOTES & PANELS",
    detectAdd: "+ Pair Remote",
    searchPh: "Filter remotes...",
    zone1: "Zone",
    zoneN: "Zones",
    routingHdr: "OUTPUT ROUTING",
    liveShort: "💡 RF Lights",
    virtShort: "🖥️ Virtual",
    bothShort: "✨ Both",
    liveDesc: "2.4 GHz RF Relay Only",
    virtDesc: "MQTT / Smart Home Only",
    bothDesc: "2.4 GHz RF Lights + Smart Home",
    quickHdr: "QUICK TOOLS",
    gestures: "Gestures",
    stencils: "Stencils",
    lockOn: "Locked",
    lockOff: "Child Lock",
    pair3Tap: "Pair Bulbs",
    zonesHdr: "LIGHTING ZONES",
    allOn: "All On",
    allOff: "All Off",
    candleWarm: "Candle",
    warmWhite: "Warm",
    neutralWhite: "Neutral",
    coolDay: "Daylight",
    rgbColor: "RGB",
    nightMode: "Night",
    standby: "Off",
    snifferOn: "Sniffer",
    dropped: "dropped",
    emptyRemotes: "No remotes paired yet. Tap + Pair Remote to detect a 2.4 GHz remote.",
    on: "ON",
    off: "OFF",
    zPrefix: "Z",
  },
  zh: {
    dualRadio: "双射频在线",
    singleRadio: "2.4 GHz 在线",
    workbench: "完整工作台 ↗",
    remotesHdr: "遥控器与面板",
    detectAdd: "+ 配对遥控",
    searchPh: "筛选遥控器...",
    zone1: "分区",
    zoneN: "分区",
    routingHdr: "信号输出路由",
    liveShort: "💡 仅实体灯",
    virtShort: "🖥️ 仅联动",
    bothShort: "✨ 双路同步",
    liveDesc: "仅 2.4 GHz 硬件射频直发",
    virtDesc: "仅 MQTT / 智能家居桥接",
    bothDesc: "实体灯具 + 智能家居双路同步",
    quickHdr: "快捷工具",
    gestures: "手势切片",
    stencils: "1:1 贴膜",
    lockOn: "童锁已锁",
    lockOff: "童锁关闭",
    pair3Tap: "灯具对码",
    zonesHdr: "灯光分区控制",
    allOn: "全开",
    allOff: "全关",
    candleWarm: "烛光暖白",
    warmWhite: "温馨暖白",
    neutralWhite: "自然柔白",
    coolDay: "冷白日光",
    rgbColor: "幻彩",
    nightMode: "夜灯",
    standby: "已关",
    snifferOn: "监听",
    dropped: "丢包",
    emptyRemotes: "暂未配置遥控器，请点击“+ 配对遥控”。",
    on: "开启",
    off: "关闭",
    zPrefix: "分区",
  },
};

function detectDarkDom(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const saved = localStorage.getItem("theme") || localStorage.getItem("vite-ui-theme") || "";
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch (_) {}
  return (
    document.documentElement.classList.contains("dark") ||
    Boolean(document.body && document.body.classList.contains("dark"))
  );
}

function resolveZoneCrystal(
  st: GatewayItem["state"] | undefined,
  optimisticOn: boolean | undefined,
  optimisticBri: number | undefined,
  isDark: boolean,
  L: typeof I18N_MAP.en
) {
  const rawOn = st?.state === "ON" || st?.status === "ON";
  const isOn = optimisticOn !== undefined ? optimisticOn : rawOn;
  const isNight = isOn && (st?.bulb_mode === "night" || st?.effect === "night_mode");

  if (!isOn) {
    return {
      isOn: false,
      rgb: "148, 163, 184",
      accentHex: isDark ? "#64748b" : "#94a3b8",
      modeLabel: L.standby,
      kelvinText: "",
      pct: 0,
      cardStyle: {},
      pillStyle: {},
      dotStyle: { backgroundColor: isDark ? "#475569" : "#cbd5e1" },
    };
  }

  const rawPct = optimisticBri ?? st?.level ?? (st?.brightness != null ? Math.round((st.brightness / 255) * 100) : 100);
  const pct = isNight ? 5 : Math.max(1, Math.min(100, Number(rawPct) || 100));
  const inRgb = st?.color_mode === "rgb" || st?.bulb_mode === "color";

  let rgb = "245, 158, 11";
  let accentHex = "#f59e0b";
  let modeLabel = L.warmWhite;
  let kelvinText = "";

  if (isNight) {
    rgb = "129, 140, 248";
    accentHex = "#818cf8";
    modeLabel = L.nightMode;
  } else if (inRgb && st?.color && typeof st.color.r === "number") {
    const { r, g, b } = st.color;
    rgb = `${r}, ${g}, ${b}`;
    accentHex = `rgb(${r}, ${g}, ${b})`;
    modeLabel = L.rgbColor;
  } else {
    const mired = st?.color_temp ?? (st?.kelvin != null ? Math.round(370 - (Number(st.kelvin) / 100) * 217) : 260);
    const approxK = Math.round(1000000 / Math.max(153, Math.min(370, mired)));
    kelvinText = `${approxK}K`;
    if (approxK <= 3100) {
      rgb = "245, 158, 11";
      accentHex = "#f59e0b";
      modeLabel = approxK <= 2800 ? L.candleWarm : L.warmWhite;
    } else if (approxK <= 4700) {
      rgb = "234, 179, 8";
      accentHex = "#eab308";
      modeLabel = L.neutralWhite;
    } else {
      rgb = "14, 165, 233";
      accentHex = "#0ea5e9";
      modeLabel = L.coolDay;
    }
  }

  return {
    isOn: true,
    rgb,
    accentHex,
    modeLabel,
    kelvinText,
    pct,
    cardStyle: {
      background: isDark
        ? `radial-gradient(125% 140% at 0% 0%, rgba(${rgb}, 0.24) 0%, rgba(${rgb}, 0.06) 60%, rgba(15, 23, 42, 0.78) 100%)`
        : `radial-gradient(125% 140% at 0% 0%, rgba(${rgb}, 0.17) 0%, rgba(${rgb}, 0.04) 60%, rgba(255, 255, 255, 0.92) 100%)`,
      borderColor: `rgba(${rgb}, ${isDark ? "0.52" : "0.45"})`,
      boxShadow: `0 4px 14px -4px rgba(${rgb}, ${isDark ? "0.24" : "0.16"})`,
    },
    pillStyle: {
      backgroundColor: `rgba(${rgb}, ${isDark ? "0.22" : "0.16"})`,
      borderColor: `rgba(${rgb}, 0.55)`,
      color: isDark ? "#f8fafc" : "#0f172a",
    },
    dotStyle: {
      backgroundColor: accentHex,
      boxShadow: `0 0 8px rgba(${rgb}, 0.75)`,
    },
  };
}

export const MobileRemotesCockpit: React.FC<Props> = ({ onOpenDesktopStudio }) => {
  const i18nCtx: any = useI18n?.() || {};
  const lightCtx: any = useLightState?.() || {};
  const settingsCtx: any = useSettings?.() || {};

  const liveGateways: GatewayItem[] = React.useMemo(() => {
    const arr = lightCtx?.lightStates?.data || lightCtx?.lights || lightCtx?.data;
    return Array.isArray(arr) ? arr : [];
  }, [lightCtx?.lightStates?.data, lightCtx?.lights, lightCtx?.data]);

  const settings = settingsCtx?.settings || {};

  const readIsZh = React.useCallback(() => {
    const ctxLang = String(i18nCtx?.lang || i18nCtx?.language || i18nCtx?.locale || "").toLowerCase();
    if (ctxLang.startsWith("zh")) return true;
    if (typeof document !== "undefined") {
      const htmlLang = (document.documentElement.getAttribute("lang") || "").toLowerCase();
      if (htmlLang.startsWith("zh")) return true;
    }
    try {
      const saved = (localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("milight_studio_lang") || "").toLowerCase();
      if (saved.startsWith("zh")) return true;
    } catch (_) {}
    return false;
  }, [i18nCtx?.lang, i18nCtx?.language, i18nCtx?.locale]);

  const [isZh, setIsZh] = React.useState<boolean>(readIsZh);
  const [isDark, setIsDark] = React.useState<boolean>(detectDarkDom);
  const [catalogLoaded, setCatalogLoaded] = React.useState<boolean>(() =>
    typeof window !== "undefined" && Boolean((window as any).MiBoxerCatalog?.renderModelSvg)
  );

  const [about, setAbout] = React.useState<any>({});
  const [remotes, setRemotes] = React.useState<RemoteItem[]>(() => {
    const c = (typeof window !== "undefined" ? (window as any).__mlrsRemotesCache : null);
    return Array.isArray(c) ? c : [];
  });
  const [fallbackGateways, setFallbackGateways] = React.useState<GatewayItem[]>([]);
  const [studioMeta, setStudioMeta] = React.useState<any>({});
  const [selectedHex, setSelectedHex] = React.useState<string>("");
  const [highlightedHex, setHighlightedHex] = React.useState<string>(() => {
    if (typeof window === "undefined") return "";
    const hq = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?")) : "";
    return (new URLSearchParams(hq).get("highlight") || "").toUpperCase();
  });
  React.useEffect(() => {
    const syncHl = () => {
      const hq = window.location.hash.includes("?") ? window.location.hash.slice(window.location.hash.indexOf("?")) : "";
      const hl = (new URLSearchParams(hq).get("highlight") || "").toUpperCase();
      if (hl) { setHighlightedHex(hl); setSelectedHex(hl); }
    };
    window.addEventListener("hashchange", syncHl);
    return () => window.removeEventListener("hashchange", syncHl);
  }, []);
  React.useEffect(() => {
    if (!highlightedHex) return;
    setSelectedHex(highlightedHex);
    const t = window.setTimeout(() => setHighlightedHex(""), 4500);
    return () => window.clearTimeout(t);
  }, [highlightedHex]);
  const [search, setSearch] = React.useState<string>("");
  const [lifecycleTab, setLifecycleTab] = React.useState<"lighting" | "wip" | "samples">("lighting");

  const [optimisticOnMap, setOptimisticOnMap] = React.useState<Record<string, boolean>>({});
  const [optimisticBriMap, setOptimisticBriMap] = React.useState<Record<string, number>>({});
  const [day2Open, setDay2Open] = React.useState<boolean>(false);
  const [day2Tab, setDay2Tab] = React.useState<Day2RemoteTab>("remap");

  React.useEffect(() => {
    const onHubCmd = (e: any) => {
      const detail = e?.detail;
      const act = typeof detail === "string" ? detail : String(detail?.action || "");
      if (act === "open-day2-remote") {
        const nextTab = (detail?.tab === "purpose" || detail?.tab === "failsafe" || detail?.tab === "controls") ? detail.tab : "remap";
        setDay2Tab(nextTab);
        if (detail?.hexId) setSelectedHex(String(detail.hexId).toUpperCase());
        setDay2Open(true);
      }
    };
    window.addEventListener("mlrs-hub-cmd", onHubCmd as EventListener);
    if (window.location.hash.includes("day2=")) {
      const m = /day2=(remap|purpose|failsafe|controls)/i.exec(window.location.hash);
      if (m) { setDay2Tab(m[1].toLowerCase() as Day2RemoteTab); setDay2Open(true); }
    }
    return () => window.removeEventListener("mlrs-hub-cmd", onHubCmd as EventListener);
  }, []);

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => {
      const d = detectDarkDom();
      if (document.documentElement.classList.contains("dark") !== d) document.documentElement.classList.toggle("dark", d);
      if (document.body && document.body.classList.contains("dark") !== d) document.body.classList.toggle("dark", d);
      setIsDark(d);
      setIsZh(readIsZh());
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "lang"] });
    if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("storage", sync);
    return () => {
      obs.disconnect();
      window.removeEventListener("storage", sync);
    };
  }, [readIsZh]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as any;
    if (w.MiBoxerCatalog?.renderModelSvg) {
      setCatalogLoaded(true);
      return;
    }
    const existing = document.querySelector('script[src*="miboxer_catalog.js"]');
    if (!existing) {
      const s = document.createElement("script");
      s.src = "/miboxer_catalog.js?v=w59";
      s.async = true;
      s.onload = () => setCatalogLoaded(Boolean(w.MiBoxerCatalog?.renderModelSvg));
      document.head.appendChild(s);
    } else {
      const t = setInterval(() => {
        if (w.MiBoxerCatalog?.renderModelSvg) {
          setCatalogLoaded(true);
          clearInterval(t);
        }
      }, 250);
      return () => clearInterval(t);
    }
  }, []);

  const loadRemotesAndMeta = React.useCallback(async () => {
    try {
      let list: RemoteItem[] = [];
      let fetchedOk = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const r = await fetch("/api/remotes", { cache: "no-store" });
          if (r.ok) {
            const rmRes = await r.json();
            list = Array.isArray(rmRes) ? rmRes : (rmRes?.remotes || []);
            fetchedOk = true;
            break;
          }
        } catch (_) {}
        if (attempt < 2) await new Promise((res) => setTimeout(res, attempt === 0 ? 450 : 1000));
      }
      if (fetchedOk) {
        // Put real physical remotes first so the user lands immediately on their house remotes!
        const sorted = [...list].sort((a, b) => {
          const aVirt = Number(a.visual_model?.startsWith("CUST_") || a.name?.includes("[Showcase]"));
          const bVirt = Number(b.visual_model?.startsWith("CUST_") || b.name?.includes("[Showcase]"));
          return aVirt - bVirt;
        });
        setRemotes(sorted);
        if (typeof window !== "undefined") (window as any).__mlrsRemotesCache = sorted;
        if (sorted.length > 0) {
          setSelectedHex(prev => (prev && sorted.some(x => x.hex_id === prev)) ? prev : sorted[0].hex_id);
        }
      }
      const [ab, sm] = await Promise.all([
        fetch("/about", { cache: "no-store" }).then(r => r.ok ? r.json() : {}).catch(() => ({})),
        fetch("/api/remotes/studio_meta", { cache: "no-store" }).then(r => r.ok ? r.json() : {}).catch(() => ({})),
      ]);
      setAbout(ab || {});
      setStudioMeta(sm || {});
      if (liveGateways.length === 0) {
        const gw = await fetch("/gateways", { cache: "no-store" }).then(r => r.ok ? r.json() : []).catch(() => []);
        if (Array.isArray(gw) && gw.length > 0) setFallbackGateways(gw);
      }
      await (window as any).MiBoxerCatalog?.syncCustomModelsFromHub?.("");
    } catch (_) {}
  }, [liveGateways.length]);

  React.useEffect(() => {
    loadRemotesAndMeta();
    const onRef = () => { void loadRemotesAndMeta(); };
    window.addEventListener("mlrs-remotes-updated", onRef);
    window.addEventListener("hashchange", onRef);
    return () => {
      window.removeEventListener("mlrs-remotes-updated", onRef);
      window.removeEventListener("hashchange", onRef);
    };
  }, [loadRemotesAndMeta]);

  const gateways = liveGateways.length > 0 ? liveGateways : fallbackGateways;
  const L = isZh ? I18N_MAP.zh : I18N_MAP.en;

  const classifyMobBucket = React.useCallback((r: RemoteItem): "lighting" | "wip" | "samples" => {
    const nm = String(r.name || "");
    const vm = String(r.visual_model || "");
    const hx = String(r.hex_id || "").toUpperCase();
    if (/^CUST_B[048]_3D_/i.test(vm) || /\[(hb\s+)?showcase\]|\[sample\]|示范|示例/i.test(nm) || /^0X(30D|3DB|4BB|S)/i.test(hx)) return "samples";
    if (/virtual.*base|\(smart\s*home\)/i.test(nm) || hx === "0X4B80") return "wip";
    return "lighting";
  }, []);

  const bucketCounts = React.useMemo(() => {
    const c = { lighting: 0, wip: 0, samples: 0 };
    remotes.forEach((r) => { c[classifyMobBucket(r)]++; });
    return c;
  }, [remotes, classifyMobBucket]);

  const bucketRemotes = React.useMemo(() => {
    const list = remotes.filter((r) => classifyMobBucket(r) === lifecycleTab);
    return list.length ? list : remotes;
  }, [remotes, lifecycleTab, classifyMobBucket]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bucketRemotes;
    return bucketRemotes.filter(r =>
      r.name.toLowerCase().includes(q) ||
      r.hex_id.toLowerCase().includes(q) ||
      r.visual_model.toLowerCase().includes(q)
    );
  }, [bucketRemotes, search]);

  const activeRemote = React.useMemo(
    () => bucketRemotes.find(r => r.hex_id.toUpperCase() === selectedHex.toUpperCase()) || filtered[0] || bucketRemotes[0] || remotes[0] || null,
    [bucketRemotes, remotes, filtered, selectedHex]
  );

  const findGatewayForZone = React.useCallback((rem: RemoteItem, zNum: number): GatewayItem | undefined => {
    const direct = gateways.find(
      g => Number(g.device.device_id) === Number(rem.device_id) && Number(g.device.group_id) === zNum
    );
    if (direct) return direct;
    const bridges: any[] = settings?.zone_bridges || [];
    const zb = bridges.find(
      b => Number(b.source_device_id) === Number(rem.device_id) && Number(b.source_group) === zNum
    );
    if (zb) {
      return gateways.find(
        g => Number(g.device.device_id) === Number(zb.target_device_id) && Number(g.device.group_id) === Number(zb.target_group)
      );
    }
    return undefined;
  }, [gateways, settings?.zone_bridges]);

  const getRoutingMode = (r: RemoteItem | null): "live" | "virtual" | "both" => {
    if (!r) return "both";
    const metaMode = studioMeta?.[r.hex_id]?.routing_mode || studioMeta?.[r.hex_id]?.facia?.routing_mode;
    if (metaMode === "live" || metaMode === "virtual" || metaMode === "both") return metaMode;
    const bridges: any[] = settings?.zone_bridges || [];
    const hasBridge = bridges.some(b => Number(b.source_device_id) === Number(r.device_id));
    if (!r.active && hasBridge) return "live";
    if (r.active && !hasBridge && r.device_id !== 0x125C) return "virtual";
    return "both";
  };

  const setRoutingMode = async (mode: "live" | "virtual" | "both") => {
    if (!activeRemote) return;
    const nextActive = mode !== "live";
    setStudioMeta((prev: any) => ({
      ...prev,
      [activeRemote.hex_id]: { ...(prev?.[activeRemote.hex_id] || {}), routing_mode: mode }
    }));
    setRemotes(prev => prev.map(x => x.hex_id === activeRemote.hex_id ? { ...x, active: nextActive } : x));
    await fetch("/api/remotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...activeRemote, active: nextActive })
    }).catch(() => {});
    await fetch("/api/remotes/studio_meta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hex_id: activeRemote.hex_id,
        device_id: activeRemote.device_id,
        facia: { ...(studioMeta?.[activeRemote.hex_id]?.facia || {}), routing_mode: mode }
      })
    }).catch(() => {});
  };

  const toggleChildLock = async () => {
    if (!activeRemote) return;
    const nextLocked = !Boolean(activeRemote.child_lock?.locked);
    setRemotes(prev => prev.map(x =>
      x.hex_id === activeRemote.hex_id
        ? { ...x, child_lock: { ...(x.child_lock || { enabled: true, timeout_sec: 300, sequence: "on_off_on" }), locked: nextLocked } }
        : x
    ));
    await fetch("/api/remotes/lock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: activeRemote.device_id, locked: nextLocked })
    }).catch(() => {});
  };

  const sendZonePut = async (zoneNum: number, gw: GatewayItem | undefined, payload: Record<string, any>) => {
    if (!activeRemote) return;
    const devId = gw ? gw.device.device_id : activeRemote.device_id;
    const rType = gw ? gw.device.device_type : activeRemote.remote_type;
    const zKey = `${devId}:${zoneNum}`;

    if (payload.state !== undefined) {
      setOptimisticOnMap(prev => ({ ...prev, [zKey]: payload.state === "ON" }));
    }
    if (typeof payload.level === "number") {
      setOptimisticBriMap(prev => ({ ...prev, [zKey]: payload.level }));
      setOptimisticOnMap(prev => ({ ...prev, [zKey]: payload.level > 0 }));
    }

    try {
      await fetch(`/gateways/${devId}/${rType}/${zoneNum}?blockOnQueue=true&fmt=normalized`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (typeof lightCtx?.lightStates?.refetch === "function") {
        setTimeout(() => lightCtx.lightStates.refetch(), 220);
      }
    } catch (_) {}
  };

  const renderCatalogThumb = (r: RemoteItem, maxW = 36, maxH = 42) => {
    const wCat = typeof window !== "undefined" ? (window as any).MiBoxerCatalog : null;
    if (catalogLoaded && wCat && typeof wCat.renderModelSvg === "function") {
      try {
        const models: any[] = wCat.MODELS || [];
        let modelArg: any = r.visual_model || "FUT089";
        const exact = models.find((m: any) => m.id === r.visual_model);
        if (exact) {
          modelArg = exact;
        } else if (r.visual_model?.startsWith("CUST_")) {
          const baseId = r.base_model || studioMeta?.[r.hex_id]?.base_model || (r.visual_model.includes("B0") ? "B0" : r.visual_model.includes("B4") ? "B4-B" : "B8");
          const baseM = models.find((m: any) => m.id === baseId) || models[0];
          const facia = studioMeta?.[r.hex_id]?.facia;
          if (baseM) modelArg = { ...baseM, id: r.visual_model, baseModel: baseM.id, isCustom: true, facia };
        } else {
          const byProto = models.find((m: any) => m.proto === r.remote_type);
          if (byProto) modelArg = byProto;
        }
        const rawSvg = String(wCat.renderModelSvg(modelArg, { scale: 0.22 }) || "");
        if (rawSvg.includes("<svg")) {
          const sizedSvg = rawSvg.replace(
            /<svg\b([^>]*)>/i,
            (_full, attrs) => {
              const cleaned = attrs.replace(/\b(?:width|height)="[^"]*"/gi, "");
              return `<svg ${cleaned} style="max-width:${maxW}px;max-height:${maxH}px;width:auto;height:auto;display:block;">`;
            }
          );
          return <div className="flex items-center justify-center w-full h-full" dangerouslySetInnerHTML={{ __html: sizedSvg }} />;
        }
      } catch (_) {}
    }
    return <span className="text-[10px] font-mono font-bold opacity-60">{(r.visual_model || "RF").slice(0, 4)}</span>;
  };

  const curRoute = getRoutingMode(activeRemote);
  const isSingleTdd = Boolean((about as any)?.tdd_active || (about as any)?.radio_topology === "single_tdd");
  const dualActive = Boolean(about?.radio2?.dual_rx_active);
  const radioBadge = isSingleTdd
    ? (isZh ? "单射频收发一体" : "Single-Radio TDD")
    : dualActive ? L.dualRadio : L.singleRadio;
  const zoneCount = Math.max(1, Math.min(8, Number(activeRemote?.num_zones || 8)));

  // Translucent Crystal Glass Tokens (Daylight & Midnight Dark)
  const crystalShell = isDark
    ? "bg-slate-950/75 border-slate-800/90 text-slate-100 backdrop-blur-md"
    : "bg-white/80 border-slate-200/90 text-slate-900 backdrop-blur-md shadow-xs";
  const crystalBar = isDark
    ? "bg-slate-900/75 border-slate-800/90"
    : "bg-slate-50/85 border-slate-200/80";
  const crystalCard = isDark
    ? "bg-slate-900/65 border-slate-800 hover:border-slate-700 text-slate-100"
    : "bg-white/90 border-slate-200/85 hover:border-slate-300 text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]";
  const crystalActiveCard = isDark
    ? "bg-sky-500/14 border-sky-400/60 text-white shadow-[0_0_14px_-3px_rgba(56,189,248,0.28)]"
    : "bg-sky-500/10 border-sky-400/65 text-slate-950 shadow-[0_2px_10px_-3px_rgba(14,165,233,0.2)]";
  const crystalActionPill = isDark
    ? "backdrop-blur-sm bg-sky-500/16 hover:bg-sky-500/25 border-sky-400/45 text-sky-200"
    : "backdrop-blur-sm bg-sky-500/12 hover:bg-sky-500/20 border-sky-400/50 text-sky-800";
  const txtMuted = isDark ? "text-slate-400" : "text-slate-500";

  return (
    <div className={`w-full max-w-full min-w-0 rounded-2xl border overflow-hidden transition-colors ${crystalShell}`}><style>{`html,body{max-width:100vw;overflow-x:hidden;}`}</style>
      {/* Desktop/Tablet Sub-Status Strip (Hidden on <640px mobile so all 8 zones fit on one screen!) */}
      <div className={`hidden sm:flex px-3 py-2 border-b items-center justify-between gap-2 ${crystalBar}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
            isDark ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-300" : "bg-emerald-500/10 border-emerald-500/35 text-emerald-800"
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {radioBadge}
          </span>
          <span className={`text-[10.5px] font-mono truncate ${txtMuted}`}>
            {about?.ip_address || "192.168.7.121"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenDesktopStudio && onOpenDesktopStudio("pair")}
            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition ${crystalActionPill}`}
          >
            {L.detectAdd}
          </button>
          {onOpenDesktopStudio && (
            <button
              type="button"
              onClick={() => onOpenDesktopStudio("studio", activeRemote?.hex_id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                isDark ? "bg-slate-800/80 border-slate-700 text-slate-300" : "bg-white/90 border-slate-300/80 text-slate-700"
              }`}
            >
              {L.workbench}
            </button>
          )}
        </div>
      </div>

      {/* PHONE (<640px) ROW 1: Compact 3-tab lifecycle bar + +Pair (<=36px) */}
      <div className={`sm:hidden px-2 py-1.5 border-b flex items-center gap-1.5 ${crystalBar}`}>
        <div className="grid grid-cols-3 gap-1 flex-1 min-w-0" data-mob-lifecycle-tabs="1">
          {([
            ["lighting", isZh ? "💡照明" : "💡Lights", bucketCounts.lighting],
            ["wip", isZh ? "🛠️草稿" : "🛠️Drafts", bucketCounts.wip],
            ["samples", isZh ? "🏡示例" : "🏡Demo", bucketCounts.samples],
          ] as const).map(([k, lbl, cnt]) => {
            const act = lifecycleTab === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setLifecycleTab(k);
                  const first = remotes.find((rr) => classifyMobBucket(rr) === k);
                  if (first) setSelectedHex(first.hex_id);
                }}
                className={`h-[30px] px-1 rounded-lg border text-[10.5px] font-extrabold flex items-center justify-center gap-0.5 truncate cursor-pointer ${act ? crystalActiveCard : crystalCard}`}
              >
                <span className="truncate">{lbl}</span>
                <span className="opacity-70 text-[9.5px]">{cnt}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => onOpenDesktopStudio && onOpenDesktopStudio("pair")}
          className={`h-[30px] px-2.5 rounded-lg text-[10.5px] font-extrabold border shrink-0 whitespace-nowrap cursor-pointer ${crystalActionPill}`}
        >
          {isZh ? "+配对" : "+Pair"}
        </button>
      </div>

      {/* PHONE (<640px) ROW 2: Slim 48px horizontal remote selector strip */}
      <div className={`sm:hidden w-full max-w-full min-w-0 overflow-hidden px-2 py-1 border-b ${crystalBar}`}>
        <div className="w-full max-w-full min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar" style={{ WebkitOverflowScrolling: "touch" }}>
          {bucketRemotes.map(r => {
            const sel = activeRemote?.hex_id === r.hex_id;
            return (
              <button
                key={r.hex_id}
                type="button"
                onClick={() => setSelectedHex(r.hex_id)}
                className={`shrink-0 h-[40px] w-[124px] px-1.5 py-1 rounded-lg border text-left flex items-center gap-1.5 cursor-pointer transition ${
                  sel ? crystalActiveCard : crystalCard
                }`}
              >
                <div className={`w-6 h-8 rounded flex items-center justify-center shrink-0 p-0.5 border ${
                  isDark ? "bg-slate-950/80 border-slate-800" : "bg-slate-50 border-slate-200/70"
                }`}>
                  {renderCatalogThumb(r, 20, 26)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10.5px] font-extrabold leading-tight truncate">
                    {r.name.replace(/^\[(?:HB )?Showcase\]\s*/i, "")}
                  </div>
                  <div className={`text-[9.5px] font-mono truncate ${txtMuted}`}>
                    {Math.max(1, r.num_zones)}Z · {r.hex_id.replace(/^0x/i, "")}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* TABLET (640px..960px): 2-COLUMN NANO-BANANA MASTER-DETAIL SPLIT | PHONE: FULL-WIDTH INSPECTOR */}
      <div className="w-full max-w-full min-w-0 grid grid-cols-1 sm:grid-cols-12">
        {/* LEFT SIDEBAR (Tablet >= 640px only) */}
        <div className={`hidden sm:block sm:col-span-5 p-3 border-r ${crystalBar}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-[10.5px] font-extrabold tracking-wider uppercase ${txtMuted}`}>
              {L.remotesHdr} ({remotes.length})
            </span>
          </div>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={L.searchPh}
            className={`w-full px-3 py-1.5 mb-2.5 rounded-xl text-xs border outline-none transition ${
              isDark
                ? "bg-slate-950/80 border-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-sky-400"
                : "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-sky-500"
            }`}
          />
          <div className="space-y-1.5 max-h-[580px] overflow-y-auto pr-0.5">
            {filtered.map(r => {
              const sel = activeRemote?.hex_id === r.hex_id;
              const rMode = getRoutingMode(r);
              const rBadge = rMode === "live" ? L.liveShort : rMode === "virtual" ? L.virtShort : L.bothShort;
              const zCnt = Math.max(1, r.num_zones || 1);
              return (
                <button
                  key={r.hex_id}
                  type="button"
                  onClick={() => setSelectedHex(r.hex_id)}
                  className={`w-full text-left p-2 rounded-xl border cursor-pointer transition flex items-center gap-2.5 ${
                    sel ? crystalActiveCard : crystalCard
                  }`}
                >
                  <div className={`w-10 h-11 rounded-lg flex items-center justify-center shrink-0 p-1 border ${
                    isDark ? "bg-slate-950/85 border-slate-800" : "bg-slate-50 border-slate-200/70"
                  }`}>
                    {renderCatalogThumb(r, 32, 38)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-xs leading-tight truncate">{r.name}</div>
                    <div className={`text-[10.5px] truncate mt-0.5 font-mono ${txtMuted}`}>
                      {r.hex_id} • {(r.visual_model || r.remote_type).toUpperCase()}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${
                        isDark ? "bg-slate-800/80 border-slate-700 text-slate-300" : "bg-slate-100 border-slate-200 text-slate-700"
                      }`}>
                        {zCnt} {zCnt === 1 ? L.zone1 : L.zoneN}
                      </span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${
                        rMode === "both"
                          ? (isDark ? "border-emerald-500/40 text-emerald-300 bg-emerald-500/12" : "border-emerald-400/50 text-emerald-800 bg-emerald-500/10")
                          : rMode === "live"
                            ? (isDark ? "border-amber-500/40 text-amber-300 bg-amber-500/12" : "border-amber-400/50 text-amber-800 bg-amber-500/10")
                            : (isDark ? "border-violet-500/40 text-violet-300 bg-violet-500/12" : "border-violet-400/50 text-violet-800 bg-violet-500/10")
                      }`}>
                        {rBadge}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT INSPECTOR: COMPACT HEADER + INLINE ROUTING + SINGLE-SCREEN 2×4 ZONES GRID! */}
        <div className="w-full max-w-full min-w-0 sm:col-span-7 p-2 sm:p-3 space-y-2">
          {activeRemote ? (
            <>
              {/* ROW 3 (<=74px combined): Selected Remote Identity + Actions + Inline Routing */}
              <div
                data-remote-hex={String(activeRemote.hex_id || "").toUpperCase()}
                data-remote-highlighted={highlightedHex && highlightedHex === String(activeRemote.hex_id || "").toUpperCase() ? "1" : undefined}
                className={`p-1.5 sm:p-2 rounded-xl border space-y-1.5 ${crystalBar} ${
                  highlightedHex && highlightedHex === String(activeRemote.hex_id || "").toUpperCase() ? "ring-4 ring-cyan-500 shadow-lg" : ""
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-9 h-10 rounded-lg flex items-center justify-center shrink-0 p-0.5 border ${
                      isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                    }`}>
                      {renderCatalogThumb(activeRemote, 28, 34)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[13.5px] sm:text-sm font-extrabold tracking-tight leading-snug line-clamp-2">
                        {activeRemote.name}
                      </h2>
                      <div className={`text-[10.5px] mt-0.5 truncate ${txtMuted}`}>
                        {zoneCount}-{zoneCount === 1 ? "Zone" : "Zones"} · {(activeRemote.visual_model || activeRemote.remote_type || "Remote").toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    <button
                      type="button"
                      data-open-day2-remote={activeRemote.hex_id}
                      onClick={() => { setDay2Tab("remap"); setDay2Open(true); }}
                      className={`min-h-[40px] px-1 rounded-lg border text-[10px] font-extrabold cursor-pointer flex flex-col items-center justify-center gap-0.5 ${crystalActionPill}`}
                    >
                      <span>⚙️</span><span>{isZh ? "编辑" : "Edit"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const fn = (window as any).MiLightRemoteStudio?.openUniversalRemoteQrModal;
                        if (typeof fn === "function") fn(activeRemote, { platform: "esp32" });
                      }}
                      className={`min-h-[40px] px-1 rounded-lg border text-[10px] font-extrabold cursor-pointer flex flex-col items-center justify-center gap-0.5 ${crystalActionPill}`}
                    >
                      <span>📱</span><span>{isZh ? "扫码" : "QR"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const fn = (window as any).MiLightRemoteStudio?.openUniversalRemoteWebTwin;
                        if (typeof fn === "function") fn(activeRemote, { platform: "esp32" });
                      }}
                      className={`min-h-[40px] px-1 rounded-lg border text-[10px] font-extrabold cursor-pointer flex flex-col items-center justify-center gap-0.5 ${crystalActionPill}`}
                    >
                      <span>↗</span><span>{isZh ? "打开" : "Open"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { window.location.hash = `#/remotes?view=stencils&remote=${activeRemote.hex_id}`; }}
                      className={`min-h-[40px] px-1 rounded-lg border text-[10px] font-bold cursor-pointer flex flex-col items-center justify-center gap-0.5 ${crystalCard}`}
                    >
                      <span>🪄</span><span>{isZh ? "贴膜" : "Labels"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleChildLock}
                      className={`min-h-[40px] px-1 rounded-lg border text-[10px] font-bold cursor-pointer flex flex-col items-center justify-center gap-0.5 ${crystalCard}`}
                    >
                      <span>{activeRemote.child_lock?.locked ? "🔒" : "🔓"}</span><span>{isZh ? "童锁" : "Lock"}</span>
                    </button>
                  </div>
                </div>

                {/* Inline Compact 3-Segment Routing Pill Row */}
                <div className="grid grid-cols-3 gap-1">
                  {([
                    ["live", isZh ? "💡 仅射频" : "💡 Hub"],
                    ["virtual", isZh ? "🖥️ 智能家居" : "🖥️ Smart Home"],
                    ["both", isZh ? "✨ 混合" : "✨ Hybrid"],
                  ] as const).map(([key, label]) => {
                    const active = curRoute === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setRoutingMode(key)}
                        className={`h-[26px] px-1.5 rounded-md text-[10.5px] font-extrabold border text-center cursor-pointer transition ${
                          active ? crystalActiveCard : crystalCard
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ROW 4: ALL 8 LIGHTING ZONES IN A COMPACT 2×4 GRID (Fits cleanly above bottom nav on 393×852 & 375×667!) */}
              <div>
                <div className="flex items-center justify-between mb-1 px-0.5">
                  <span className={`text-[10px] font-extrabold tracking-wider uppercase ${txtMuted}`}>
                    {L.zonesHdr} (1–{zoneCount})
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5" data-esp32-zones-grid="1">
                  {Array.from({ length: zoneCount }, (_, idx) => idx + 1).map(zNum => {
                    const gw = findGatewayForZone(activeRemote, zNum);
                    const effDevId = gw ? gw.device.device_id : activeRemote.device_id;
                    const optKey = `${effDevId}:${zNum}`;
                    const vis = resolveZoneCrystal(gw?.state, optimisticOnMap[optKey], optimisticBriMap[optKey], isDark, L);

                    return (
                      <button
                        key={zNum}
                        type="button"
                        data-esp32-zone-tile={zNum}
                        onClick={() => sendZonePut(zNum, gw, { state: vis.isOn ? "OFF" : "ON", status: vis.isOn ? "OFF" : "ON" })}
                        style={{ ...vis.cardStyle, touchAction: "manipulation" }}
                        className={`min-h-[42px] h-[44px] px-2 py-1 rounded-xl border text-left flex items-center justify-between gap-1.5 cursor-pointer transition ${crystalCard}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="w-2 h-2 rounded-full shrink-0" style={vis.dotStyle} />
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold leading-tight truncate">
                              <span className={`font-mono text-[9.5px] mr-0.5 ${txtMuted}`}>Z{zNum}</span>
                              {gw?.device?.alias || `${L.zone1} ${zNum}`}
                            </div>
                            <div className={`text-[9.5px] leading-tight truncate ${vis.isOn ? (isDark ? "text-slate-300" : "text-slate-600") : txtMuted}`}>
                              {vis.isOn ? `${vis.pct}%` : L.standby}
                            </div>
                          </div>
                        </div>
                        <span
                          style={vis.isOn ? vis.pillStyle : undefined}
                          className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold border shrink-0 ${
                            vis.isOn
                              ? ""
                              : (isDark ? "bg-slate-800/70 border-slate-700 text-slate-400" : "bg-slate-100/90 border-slate-200 text-slate-500")
                          }`}
                        >
                          {vis.isOn ? L.on : L.off}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className={`p-5 rounded-2xl border border-cyan-500/30 bg-white/80 dark:bg-slate-900/75 text-center space-y-3`}>
              <div className={`text-xs font-bold ${txtMuted}`}>{L.emptyRemotes}</div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => { void loadRemotesAndMeta(); }}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-extrabold cursor-pointer"
                >
                  {isZh ? "🔄 刷新列表" : "🔄 Refresh"}
                </button>
                <a
                  href="#/dashboard?guide=1"
                  onClick={() => {
                    try { localStorage.removeItem("mlrs_day_zero_dismissed_v1"); } catch {}
                    window.setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "open-day-zero" })), 140);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold inline-flex items-center justify-center"
                >
                  {isZh ? "启动新机引导向导" : "Launch Day-Zero Guided Setup"}
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slim Hardware Telemetry Footer (Desktop/Tablet only so mobile keeps 8 zones above the fold!) */}
      <div className={`hidden sm:block px-3 py-1.5 border-t text-center text-[10.5px] font-mono ${txtMuted} ${crystalBar}`}>
        {`${L.snifferOn} CSN=${about?.radio2?.csn_pin ?? 15} CE=${about?.radio2?.ce_pin ?? 16}`}
        {" • "}
        {about?.queue_stats?.dropped_packets ?? 0} {L.dropped}
      </div>

      <Day2GuidedRemoteSheet
        open={day2Open}
        onClose={() => setDay2Open(false)}
        remote={activeRemote ? { ...activeRemote } : null}
        lights={(liveGateways.length > 0 ? liveGateways : fallbackGateways).map((g) => ({
          key: `${g.device.device_type}:${g.device.device_id}:${g.device.group_id}`,
          label: `${g.device.alias} (${g.device.device_type.toUpperCase()} Ch${g.device.group_id})`,
        }))}
        initialTab={day2Tab}
        isZh={isZh}
        onSaved={(updated) => {
          setRemotes((prev) => prev.map((x) => (x.device_id === updated.device_id ? { ...x, ...updated } : x)));
        }}
        onReplace={(target) => {
          setDay2Open(false);
          window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: { action: "replace-remote", hexId: target?.hex_id } }));
        }}
      />
    </div>
  );
};
