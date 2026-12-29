import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWebSocketContext, CapturedRfFrame } from "@/lib/websocket";
import { useLightState } from "@/lib/light-state";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/lib/i18n";
import { CRYSTAL_DOCK_BAR_CLS } from "@/lib/house-org-sync";
import {
  Pause,
  Play,
  Trash2,
  Download,
  Upload,
  Copy,
  Radio,
  Layers,
  GitCompare,
  Search,
  RefreshCw,
} from "lucide-react";

function bytesToHex(packet?: number[]): string {
  if (!Array.isArray(packet)) return "";
  return packet.map((b) => Number(b || 0).toString(16).padStart(2, "0").toUpperCase()).join(" ");
}

function formatTimeMs(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

function formatHex4(id?: number): string {
  return "0x" + Number(id || 0).toString(16).toUpperCase().padStart(4, "0");
}

function summarizeUpdate(u: any): string {
  if (!u || typeof u !== "object") return "—";
  const entries = Object.entries(u);
  if (entries.length === 0) return "—";
  return entries
    .map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
}

interface DisplayRow {
  frame: CapturedRfFrame;
  repeatCount: number;
  hexBytes: string;
  cmdSummary: string;
}

export function PacketMessageDisplay() {
  const {
    capturedFrames,
    paused,
    setPaused,
    maxFrames,
    setMaxFrames,
    clearCapture,
    importCapturedFrames,
    wsConnected,
  } = useWebSocketContext();
  const { lightStates } = useLightState();
  const toast = useToast();

  const [filterText, setFilterText] = useState("");
  const [protoFilter, setProtoFilter] = useState("all");
  const [collapseBursts, setCollapseBursts] = useState(true);
  const [selectedSeq, setSelectedSeq] = useState<number | null>(null);
  const [compareSeq, setCompareSeq] = useState<number | null>(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState<boolean>(false);
  const [validatorOpen, setValidatorOpen] = useState<boolean>(false);
  const [valModel, setValModel] = useState<string>("B8");
  const [valStepIdx, setValStepIdx] = useState<number>(0);
  const [valPassed, setValPassed] = useState<Record<string, { hex: string; proto: string; gi: number; cmd: string; ts: number }>>({});
  const [remotesMap, setRemotesMap] = useState<Record<number, string>>({});
  const [remotesById, setRemotesById] = useState<Record<number, any>>({});
  const [hubSettings, setHubSettings] = useState<any>(null);
  const [viewMode, setViewMode] = useState<"doctor" | "raw">(() =>
    typeof window !== "undefined" && window.location.hash.includes("raw=1") ? "raw" : "doctor"
  );
  const doctorSvgRef = useRef<HTMLDivElement | null>(null);

  const [catalogReady, setCatalogReady] = useState<boolean>(() => typeof window !== "undefined" && Boolean((window as any).MiBoxerCatalog?.renderModelSvg));

  useEffect(() => {
    if ((!validatorOpen && viewMode !== "doctor") || catalogReady || typeof document === "undefined") return;
    const w = window as any;
    if (w.MiBoxerCatalog?.renderModelSvg) { setCatalogReady(true); return; }
    let retried = false;
    const injectScript = () => {
      const s = document.createElement("script");
      s.src = "/miboxer_catalog.js?v=w59";
      s.async = true;
      s.onload = () => { if (w.MiBoxerCatalog?.renderModelSvg) setCatalogReady(true); };
      s.onerror = () => {
        if (!retried) { retried = true; setTimeout(injectScript, 700); }
      };
      document.head.appendChild(s);
    };
    if (!document.querySelector('script[src*="miboxer_catalog.js"], script[src*="miboxer-catalog.js"]')) {
      injectScript();
    }
    const startMs = Date.now();
    const iv = setInterval(() => {
      if (w.MiBoxerCatalog?.renderModelSvg) { setCatalogReady(true); clearInterval(iv); }
      else if (Date.now() - startMs > 15000) { clearInterval(iv); }
    }, 300);
    return () => clearInterval(iv);
  }, [validatorOpen, viewMode, catalogReady]);

  const LAB_CHECKLIST = useMemo(() => {
    const isMulti = !/^(B0|FUT088|K6|K1|S2-W|S1-W|FUT087)$/i.test(valModel);
    const items = [
      { id: "z1_on",  en: "Zone 1 ON (Latch group_id=1)",       zh: "分区 1 开（锁存 group_id=1）",     expect: "on",         group: 1, padHint: "Zone 1 ON" },
      { id: "z1_bri", en: "Brightness Slider (inherits Z1)",    zh: "亮度滑条（自动继承 Z1）",           expect: "level",      group: 1, padHint: "Brightness" },
      { id: "z1_cct", en: "CCT / Kelvin Slider (inherits Z1)",  zh: "色温滑条（自动继承 Z1）",           expect: "kelvin",     group: 1, padHint: "CCT / Kelvin" },
      { id: "z1_m",   en: "M (Effect Mode on Z1)",              zh: "M 动效模式键（作用于 Z1）",         expect: "mode",       group: 1, padHint: "M" },
      { id: "z1_w",   en: "W (White Mode on Z1)",               zh: "W 白光键（作用于 Z1）",             expect: "set_white",  group: 1, padHint: "W" },
      { id: "z1_spd", en: "S+ / S- Speed (inherits Z1)",        zh: "S+ / S- 速度键（自动继承 Z1）",     expect: "speed",      group: 1, padHint: "S+/S-" },
    ];
    if (isMulti) {
      items.push(
        { id: "z2_on",  en: "Zone 2 ON (Verify latch Z1 → Z2!)", zh: "分区 2 开（验证锁存 Z1 → Z2）",    expect: "on",         group: 2, padHint: "Zone 2 ON" },
        { id: "z2_bri", en: "Brightness Slider (now group_id=2)",zh: "亮度滑条（此时应发送至 group_id=2）", expect: "level",      group: 2, padHint: "Brightness (Z2)" }
      );
    } else {
      items.push({ id: "z0_off", en: "Master OFF (Single-Zone)", zh: "总关（单分区）", expect: "off", group: 0, padHint: "OFF" });
    }
    return items;
  }, [valModel]);

  const valComplete = LAB_CHECKLIST.length > 0 && LAB_CHECKLIST.every((s) => Boolean(valPassed[s.id]));
  const valLatchVerified = Boolean(valPassed["z1_on"] && valPassed["z2_on"] && valPassed["z2_bri"] && valPassed["z2_bri"].gi === 2);

  useEffect(() => {
    if (!valComplete) return;
    try {
      const store = JSON.parse(localStorage.getItem("miboxer_rf_verified_v1") || "{}");
      store[valModel] = { rf_verified: true, verified_at: new Date().toISOString(), steps: Object.keys(valPassed).length, latch_z1_to_z2: valLatchVerified };
      localStorage.setItem("miboxer_rf_verified_v1", JSON.stringify(store));
    } catch (_) {}
  }, [valComplete, valModel, valPassed, valLatchVerified]);

  useEffect(() => {
    if (!validatorOpen || !capturedFrames.length) return;
    const latest = capturedFrames[capturedFrames.length - 1];
    const d = latest?.msg?.d;
    const u = latest?.msg?.u || {};
    const step = LAB_CHECKLIST[valStepIdx];
    if (!d || !step) return;
    const uStr = JSON.stringify(u).toLowerCase();
    const matchKey =
      (step.expect === "on" && /"state":"on"/.test(uStr)) ||
      (step.expect === "off" && /"state":"off"/.test(uStr)) ||
      (step.expect === "level" && /(level|brightness)/.test(uStr)) ||
      (step.expect === "kelvin" && /(kelvin|color_temp|temperature)/.test(uStr)) ||
      (step.expect === "set_white" && /white/.test(uStr)) ||
      (step.expect === "speed" && /speed/.test(uStr)) ||
      (step.expect === "mode" && /mode/.test(uStr));
    if (matchKey) {
      setValPassed((prev) => ({ ...prev, [step.id]: { hex: formatHex4(d.di), proto: String(d.rt || "fut089"), gi: Number(d.gi ?? 0), cmd: summarizeUpdate(u), ts: Date.now() } }));
      setValStepIdx((i) => Math.min(LAB_CHECKLIST.length - 1, i + 1));
    }
  }, [capturedFrames, validatorOpen, valStepIdx, LAB_CHECKLIST]);
  const [radioDiag, setRadioDiag] = useState<any>(null);
  const [docBaseline, setDocBaseline] = useState<{ crcFail: number; crcPass: number; decoded: number; noise: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { lang } = useI18n();
  const isZh = lang === "zh-CN";

  const exportDiagReport = () => {
    const cert = {
      schema: "remote_doctor_diag_v1",
      model: valModel,
      rf_verified: valComplete,
      latch_transition_z1_to_z2: valLatchVerified,
      verified_at: new Date().toISOString(),
      steps: LAB_CHECKLIST.map((s) => ({ id: s.id, expected_opcode: s.expect, expected_group_id: s.group, result: valPassed[s.id] || null })),
    };
    const a = document.createElement("a");
    a.href = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(cert, null, 2))}`;
    a.download = "remote_doctor_diag.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.toast({ title: isZh ? "已导出 remote_doctor_diag.json" : "Exported remote_doctor_diag.json" });
  };

  const refreshDiagnostics = () => {
    fetch("/about")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setRadioDiag(d);
          const rr = d.radio2 || {};
          setDocBaseline((prev) => prev ?? {
            crcFail: Number(rr.crc_fail ?? 0),
            crcPass: Number(rr.crc_pass ?? 0),
            decoded: Number(rr.rx_packets_decoded ?? 0),
            noise: Number(rr.noise_filtered ?? 0),
          });
        }
      })
      .catch(() => {});
    fetch("/api/remotes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d?.remotes) ? d.remotes : Array.isArray(d) ? d : [];
        const m: Record<number, string> = {};
        const byId: Record<number, any> = {};
        for (const r of list) {
          if (r?.device_id) {
            m[Number(r.device_id)] = String(r.name || "");
            byId[Number(r.device_id)] = r;
          }
        }
        setRemotesMap(m);
        setRemotesById(byId);
      })
      .catch(() => {});
    fetch("/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => { if (s) setHubSettings(s); })
      .catch(() => {});
  };

  useEffect(() => {
    refreshDiagnostics();
    const iv = window.setInterval(refreshDiagnostics, 4000);
    return () => window.clearInterval(iv);
  }, []);

  const aliasLookup = useMemo(() => {
    const m: Record<string, string> = {};
    for (const g of lightStates?.lights || []) {
      if (g?.device) {
        m[`${g.device.device_id}:${g.device.group_id}`] = g.device.alias || "";
      }
    }
    return m;
  }, [lightStates]);

  const protocols = useMemo(() => {
    const s = new Set<string>();
    for (const f of capturedFrames) {
      if (f.msg?.d?.rt) s.add(String(f.msg.d.rt));
    }
    return Array.from(s).sort();
  }, [capturedFrames]);

  const rows: DisplayRow[] = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = capturedFrames.filter((f) => {
      const d = f.msg?.d;
      if (!d) return false;
      if (protoFilter !== "all" && String(d.rt) !== protoFilter) return false;
      if (!q) return true;
      const hexId = formatHex4(d.di).toLowerCase();
      const remName = (remotesMap[d.di] || "").toLowerCase();
      const zName = (aliasLookup[`${d.di}:${d.gi}`] || "").toLowerCase();
      const pHex = bytesToHex(f.msg.p).toLowerCase();
      const cmd = summarizeUpdate(f.msg.u).toLowerCase();
      return (
        hexId.includes(q) ||
        String(d.di).includes(q) ||
        String(d.rt).toLowerCase().includes(q) ||
        remName.includes(q) ||
        zName.includes(q) ||
        pHex.includes(q) ||
        cmd.includes(q)
      );
    });

    const out: DisplayRow[] = [];
    for (const f of filtered) {
      const hexBytes = bytesToHex(f.msg.p);
      const cmdSummary = summarizeUpdate(f.msg.u);
      const prev = out[out.length - 1];
      if (
        collapseBursts &&
        prev &&
        prev.frame.msg.d.di === f.msg.d.di &&
        prev.frame.msg.d.gi === f.msg.d.gi &&
        prev.frame.msg.d.rt === f.msg.d.rt &&
        (prev.hexBytes === hexBytes || prev.cmdSummary === cmdSummary) &&
        f.ts - prev.frame.ts < 900
      ) {
        prev.repeatCount += 1;
        prev.frame = f;
        prev.hexBytes = hexBytes;
      } else {
        out.push({ frame: f, repeatCount: 1, hexBytes, cmdSummary });
      }
    }
    return out.reverse();
  }, [capturedFrames, filterText, protoFilter, collapseBursts, remotesMap, aliasLookup]);

  const selectedFrame = useMemo(() => {
    if (selectedSeq !== null) {
      const found = capturedFrames.find((f) => f.seq === selectedSeq);
      if (found) return found;
    }
    return rows[0]?.frame || null;
  }, [capturedFrames, rows, selectedSeq]);

  const compareFrame = useMemo(() => {
    if (compareSeq === null) return null;
    return capturedFrames.find((f) => f.seq === compareSeq) || null;
  }, [capturedFrames, compareSeq]);

  const exportLog = (format: "jsonl" | "csv") => {
    if (capturedFrames.length === 0) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    let content = "";
    let mime = "application/json";
    let ext = "jsonl";

    if (format === "jsonl") {
      content = capturedFrames
        .map((f) =>
          JSON.stringify({
            seq: f.seq,
            ts: f.ts,
            iso: new Date(f.ts).toISOString(),
            deltaMs: f.deltaMs,
            device_id: f.msg.d.di,
            hex_id: formatHex4(f.msg.d.di),
            group_id: f.msg.d.gi,
            remote_type: f.msg.d.rt,
            remote_name: remotesMap[f.msg.d.di] || "",
            zone_alias: aliasLookup[`${f.msg.d.di}:${f.msg.d.gi}`] || "",
            packet_hex: bytesToHex(f.msg.p),
            packet: f.msg.p,
            update: f.msg.u,
            state: f.msg.s,
            raw_msg: f.msg,
          })
        )
        .join("\n");
    } else {
      mime = "text/csv";
      ext = "csv";
      const header = "seq,time,delta_ms,hex_id,device_id,group_id,protocol,remote_name,zone_alias,command,raw_hex";
      const lines = capturedFrames.map((f) => {
        const d = f.msg.d;
        const esc = (s: string) => `"${String(s || "").replace(/"/g, '""')}"`;
        return [
          f.seq,
          formatTimeMs(f.ts),
          f.deltaMs,
          formatHex4(d.di),
          d.di,
          d.gi,
          d.rt,
          esc(remotesMap[d.di] || ""),
          esc(aliasLookup[`${d.di}:${d.gi}`] || ""),
          esc(summarizeUpdate(f.msg.u)),
          esc(bytesToHex(f.msg.p)),
        ].join(",");
      });
      content = [header, ...lines].join("\n");
    }

    const a = document.createElement("a");
    a.href = `data:${mime};charset=utf-8,${encodeURIComponent(content)}`;
    a.download = `milight-rf-capture-${stamp}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.toast({ title: isZh ? "已导出抓包日志" : "RF Capture Saved to Disk", description: `${capturedFrames.length} frames (${ext.toUpperCase()})` });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        const imported: CapturedRfFrame[] = [];
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        lines.forEach((ln, idx) => {
          const obj = JSON.parse(ln);
          const msg = obj.raw_msg || (obj.d ? obj : {
            d: { di: Number(obj.device_id || 0), gi: Number(obj.group_id || 0), rt: String(obj.remote_type || "fut089") },
            p: Array.isArray(obj.packet) ? obj.packet : [],
            u: obj.update || {},
            s: obj.state || {},
          });
          imported.push({
            seq: Number(obj.seq || idx + 1),
            ts: Number(obj.ts || Date.now()),
            deltaMs: Number(obj.deltaMs || 0),
            msg,
          });
        });
        if (imported.length > 0) {
          setPaused(true);
          importCapturedFrames(imported);
          setSelectedSeq(imported[imported.length - 1].seq);
          toast.toast({ title: isZh ? "已载入离线抓包文件" : "Loaded RF Capture Log", description: `${imported.length} frames loaded (Capture paused)` });
        }
      } catch (err) {
        toast.toast({ title: "Invalid capture file", description: "Please select a .jsonl capture file." });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const r2 = radioDiag?.radio2;
  const latestFrame = capturedFrames.length > 0 ? capturedFrames[capturedFrames.length - 1] : null;
  const latestDi = latestFrame?.msg?.d?.di ? Number(latestFrame.msg.d.di) : 0;
  const latestGi = Number(latestFrame?.msg?.d?.gi ?? 0);
  const latestRem = latestDi ? remotesById[latestDi] || null : null;
  const latestAlias = latestDi ? aliasLookup[`${latestDi}:${latestGi}`] || "" : "";
  const latestBridge = Array.isArray(hubSettings?.zone_bridges)
    ? hubSettings.zone_bridges.find((b: any) => Number(b?.src_device_id) === latestDi && Number(b?.src_group_id) === latestGi)
    : null;
  const mqttOk = Boolean(hubSettings?.mqtt_server && String(hubSettings.mqtt_server).trim().length > 0);
  const doctorModelId = String(latestRem?.visual_model || latestRem?.base_model || (latestFrame?.msg?.d?.rt === "cct" ? "K2" : "FUT089"));
  const doctorHumanDesc = useMemo(() => {
    if (!latestFrame) return "";
    const cat = typeof window !== "undefined" ? (window as any).MiBoxerCatalog : null;
    if (cat?.describeRfPacketHuman) {
      try { return String(cat.describeRfPacketHuman(latestFrame.msg, lang) || ""); } catch {}
    }
    return summarizeUpdate(latestFrame.msg?.u);
  }, [latestFrame, lang, catalogReady]);

  useEffect(() => {
    if (viewMode !== "doctor" || !catalogReady || !doctorSvgRef.current) return;
    const cat = (window as any).MiBoxerCatalog;
    if (!cat?.renderModelSvg) return;
    const rawSvg = cat.renderModelSvg(doctorModelId, { size: "thumb", uid: "rfdoc" });
    if (typeof rawSvg === "string") {
      doctorSvgRef.current.innerHTML = rawSvg.replace(/<svg\b([^>]*)>/i, (_m: string, attrs: string) =>
        `<svg${attrs.replace(/\s(width|height)="[^"]*"/gi, "")} class="max-h-[108px] w-auto">`
      );
      if (latestFrame && cat.applyLiveRfPacketToSvg) {
        try {
          const svgEl = doctorSvgRef.current.querySelector("svg");
          if (svgEl) cat.applyLiveRfPacketToSvg(svgEl, latestFrame.msg, { lang });
        } catch {}
      }
    }
  }, [viewMode, catalogReady, doctorModelId, latestFrame, lang]);

  const doctorBlinkTest = async () => {
    if (!latestDi) return;
    const rt = String(latestFrame?.msg?.d?.rt || latestRem?.remote_type || "fut089");
    const url = `/gateways/${formatHex4(latestDi)}/${rt}/${latestGi}`;
    try {
      await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: "ON" }) });
      setTimeout(() => {
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: "OFF" }) }).catch(() => {});
      }, 450);
    } catch {}
  };

  if (viewMode === "doctor") {
    return (
      <div data-rf-doctor-panel="1" className="space-y-3 pb-28 md:pb-4">
        <div className={`rounded-2xl p-3.5 space-y-3 ${CRYSTAL_DOCK_BAR_CLS}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-cyan-50 dark:bg-cyan-900/60 border border-cyan-500/40 text-cyan-950 dark:text-cyan-100">
                <span aria-hidden="true">🩺</span>
                <span>{isZh ? "遥控器与射频诊断" : "Remote & RF Doctor"}</span>
              </span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${wsConnected ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "bg-amber-500/15 text-amber-800 dark:text-amber-200"}`}>
                <span className={`w-2 h-2 rounded-full ${wsConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
                {wsConnected ? (isZh ? "实时监听中" : "Listening Live") : (isZh ? "重连中..." : "Reconnecting...")}
              </span>
            </div>
            <button
              type="button"
              data-rf-toggle-raw="1"
              onClick={() => setViewMode("raw")}
              className="min-h-[44px] px-3 rounded-xl border border-cyan-500/35 bg-white/90 dark:bg-slate-800 text-xs font-extrabold cursor-pointer"
            >
              {isZh ? "原始抓包表 →" : "Raw Packet Table →"}
            </button>
          </div>

          <div className={`rounded-2xl border p-3 text-xs font-bold flex items-center gap-2.5 ${latestFrame ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100" : "border-cyan-500/35 bg-cyan-500/10 text-cyan-950 dark:text-cyan-100"}`}>
            <span className={`h-3 w-3 rounded-full shrink-0 ${latestFrame ? "bg-emerald-500" : "bg-cyan-500 animate-pulse"}`} />
            <div className="min-w-0">
              {latestFrame
                ? `${isZh ? "最近捕获" : "Last Signal"}: ${doctorHumanDesc || summarizeUpdate(latestFrame.msg?.u)} (${isZh ? "分区" : "Zone"} ${latestGi})`
                : (isZh ? "请按一下手中任意遥控器的按键，系统将自动完成 3 项检查" : "Press any button on your remote now to run all 3 live checks")}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div data-doctor-check="radio" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold">
                  {r2?.tdd_active || r2?.radio_topology === "single_tdd"
                    ? (isZh ? "① 单射频信号与 CRC" : "① Single-Radio TDD & CRC")
                    : (isZh ? "① 双射频信号与 CRC" : "① Dual-Radio & CRC")}
                </span>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${r2?.dual_rx_active || r2?.tdd_active || r2?.radio_topology === "single_tdd" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}>
                  {r2?.tdd_active || r2?.radio_topology === "single_tdd"
                    ? (isZh ? "单射频收发一体 ACTIVE" : "Single-Radio TDD ACTIVE")
                    : r2?.dual_rx_active ? "ACTIVE" : "SINGLE"}
                </span>
              </div>
              <div className="font-mono text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                <div>{isZh ? "本次已解码" : "Decoded RX"}: <b data-doc-decoded="1">{capturedFrames.length}</b></div>
                <div>{isZh ? "本次 CRC 失败" : "CRC Fail"}: <b data-doc-crc-fail="1">{Math.max(0, Number(r2?.crc_fail ?? 0) - Number(docBaseline?.crcFail ?? r2?.crc_fail ?? 0))}</b></div>
                <div>{isZh ? "可用内存" : "Free Heap"}: {radioDiag?.free_heap ?? "—"}</div>
                <div>{isZh ? "帧间隔" : "Latency"}: {latestFrame ? `${latestFrame.deltaMs} ms` : "—"}</div>
              </div>
              <div className="flex gap-1.5">
                <button type="button" onClick={refreshDiagnostics} className="min-h-[40px] flex-1 rounded-xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer">
                  {isZh ? "刷新" : "Refresh"}
                </button>
                <button
                  type="button"
                  data-doc-reset="1"
                  onClick={async () => {
                    try { await fetch("/api/radio/reset_stats", { method: "POST" }); } catch {}
                    clearCapture();
                    setDocBaseline({ crcFail: 0, crcPass: 0, decoded: 0, noise: 0 });
                    refreshDiagnostics();
                  }}
                  className="min-h-[40px] flex-1 rounded-xl border border-cyan-500/35 bg-cyan-500/10 font-bold cursor-pointer"
                >
                  {isZh ? "重置" : "Reset"}
                </button>
              </div>
            </div>

            <div data-doctor-check="model" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold">{isZh ? "② 遥控型号与实时镜像" : "② Registered Model"}</span>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${latestRem ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}>
                  {latestRem ? (isZh ? "已注册" : "REGISTERED") : latestFrame ? (isZh ? "未注册" : "NEW") : (isZh ? "待机" : "WAITING")}
                </span>
              </div>
              <div ref={doctorSvgRef} className="h-[112px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden p-1">
                {!catalogReady && <span className="text-[11px] font-mono text-slate-500">{doctorModelId}</span>}
              </div>
              {latestRem ? (
                <div className="space-y-1.5">
                  <div className="font-bold truncate">{latestRem.name || doctorModelId} · {String(latestRem.purpose || "hub_lights")}</div>
                  <a href="#/remotes?day2=remap" className="min-h-[40px] w-full rounded-xl border border-cyan-500/40 bg-cyan-500/10 flex items-center justify-center font-extrabold">
                    {isZh ? "重映射分区" : "Re-Map Zones"}
                  </a>
                </div>
              ) : (
                <button
                  type="button"
                  data-doctor-fix-register="1"
                  onClick={() => {
                    try { localStorage.removeItem("mlrs_day_zero_dismissed_v1"); } catch {}
                    window.location.hash = "#/dashboard?guide=1";
                    setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "add-remote" })), 160);
                  }}
                  className="min-h-[40px] w-full rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer"
                >
                  {isZh ? "注册此遥控器 →" : "Register This Remote →"}
                </button>
              )}
            </div>

            <div data-doctor-check="target" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold">{isZh ? "③ 目标灯具与桥接状态" : "③ Target & Bridge"}</span>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${latestAlias || latestBridge || mqttOk ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}>
                  {latestAlias || latestBridge ? (isZh ? "已绑定" : "MAPPED") : mqttOk ? "BRIDGE OK" : (isZh ? "未绑定" : "UNMAPPED")}
                </span>
              </div>
              <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 min-h-[60px]">
                <div>{isZh ? "灯光别名" : "Light Zone"}: <b className="text-slate-900 dark:text-slate-100">{latestAlias || (latestBridge ? "Zone Bridge" : "—")}</b></div>
                <div>{isZh ? "HA/HB 桥接" : "HA/HB Bridge"}: <b className="text-slate-900 dark:text-slate-100">{mqttOk ? (isZh ? "已连接配置" : "Configured") : (isZh ? "未配置" : "Not configured")}</b></div>
                <div>{isZh ? "Studio 就绪" : "Studio Ready"}: <b className="text-slate-900 dark:text-slate-100">{latestRem?.studio_ready ? "YES" : "NO"}</b></div>
              </div>
              {latestAlias || latestBridge ? (
                <button type="button" onClick={doctorBlinkTest} className="min-h-[40px] w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer">
                  {isZh ? "闪烁测试目标灯具" : "Test Blink Target Light"}
                </button>
              ) : (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      window.location.hash = "#/dashboard";
                      setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: { action: "add-zone", recipe: "bulb" } })), 160);
                    }}
                    className="min-h-[40px] w-full rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer"
                  >
                    {isZh ? "配对灯具到此分区" : "Pair Bulb to Zone"}
                  </button>
                  <a href="#/settings?tab=mqtt&guided=1" className="min-h-[40px] w-full rounded-xl border border-cyan-500/40 bg-cyan-500/10 flex items-center justify-center font-bold">
                    {isZh ? "连接智能家居桥接" : "Connect Smart Home Bridge"}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-rf-toggle-doctor="1"
          onClick={() => setViewMode("doctor")}
          className="min-h-[44px] px-3 rounded-xl border border-cyan-500/40 bg-white dark:bg-slate-900 text-xs font-extrabold cursor-pointer"
        >
          {isZh ? "← 返回射频诊断医生" : "← Back to Guided RF Doctor"}
        </button>
      </div>
      {/* Top Diagnostic Telemetry + Toolbar */}
      <div className={`rounded-2xl p-3 space-y-2.5 ${CRYSTAL_DOCK_BAR_CLS}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-cyan-700 text-white shadow-xs">
              <Radio className="w-3.5 h-3.5" />
              {isZh ? "2.4GHz 射频协议分析仪" : "2.4 GHz RF Diagnostics & Packet Analyzer"}
            </span>
            <button
              type="button"
              onClick={() => setValidatorOpen((v) => !v)}
              className={`lg-pill min-h-[34px] px-3 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer transition ${
                validatorOpen
                  ? "bg-cyan-700 text-white border-cyan-500"
                  : "bg-white/80 dark:bg-slate-800/80 text-cyan-900 dark:text-cyan-100 border-cyan-500/40 hover:bg-cyan-500/15"
              }`}
            >
              🩺 {isZh ? "遥控诊断" : "Remote Doctor"}
            </button>
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${wsConnected ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}>
              <span className={`w-2 h-2 rounded-full ${wsConnected && !paused ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
              {paused ? (isZh ? "已暂停" : "Paused") : wsConnected ? (isZh ? "实时监听中 (:81)" : "Live Stream (:81)") : (isZh ? "重连中..." : "Reconnecting...")}
            </span>
            <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
              {capturedFrames.length} / {maxFrames} {isZh ? "帧" : "frames"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={paused ? "default" : "outline"}
              onClick={() => setPaused(!paused)}
              className="h-7 px-2.5 text-xs gap-1 font-bold"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {paused ? (isZh ? "继续抓包" : "Resume") : (isZh ? "暂停" : "Pause")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={clearCapture} className="h-7 px-2.5 text-xs gap-1 font-bold">
              <Trash2 className="w-3.5 h-3.5" />
              {isZh ? "清空" : "Clear"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={capturedFrames.length === 0}
              onClick={() => exportLog("jsonl")}
              className="h-7 px-2.5 text-xs gap-1 font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              JSONL
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={capturedFrames.length === 0}
              onClick={() => exportLog("csv")}
              className="h-7 px-2.5 text-xs gap-1 font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="h-7 px-2.5 text-xs gap-1 font-bold"
            >
              <Upload className="w-3.5 h-3.5" />
              {isZh ? "导入" : "Load"}
            </Button>
            <input ref={fileInputRef} type="file" accept=".jsonl,.json,.txt" onChange={handleImportFile} className="hidden" />
          </div>
        </div>

        {/* Dual-Radio Hardware Counters from /about */}
        {r2 && (
          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
              {r2.tdd_active || r2.radio_topology === "single_tdd"
                ? (<>{isZh ? "单射频收发一体：" : "Single-Radio TDD: "}<b className="text-emerald-600 dark:text-emerald-400">ACTIVE</b></>)
                : (<>{isZh ? "双射频监听：" : "Dual-RX: "}<b className="text-emerald-600 dark:text-emerald-400">{r2.dual_rx_active ? (isZh ? "已激活" : "ACTIVE") : (isZh ? "关闭" : "OFF")}</b> ({r2.patch_rev})</>)}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{isZh ? "开机累计 CRC 通过：" : "Since Boot CRC Pass: "}<b>{Math.max(Number(r2.crc_pass ?? 0), Number(r2.rx_packets_decoded ?? 0))}</b></span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{isZh ? "CRC失败：" : "CRC Fail: "}<b>{r2.crc_fail ?? 0}</b></span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{isZh ? "噪声过滤：" : "Noise Filtered: "}<b>{r2.noise_filtered ?? 0}</b></span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{isZh ? "已解码：" : "Decoded RX: "}<b>{r2.rx_packets_decoded ?? 0}</b></span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{isZh ? "回声过滤：" : "Echo Ignored: "}<b>{r2.self_echo_ignored ?? 0}</b></span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{isZh ? "空闲内存：" : "Heap: "}<b>{Math.round((radioDiag?.free_heap || 0) / 1024)} KB</b></span>
            <button type="button" onClick={refreshDiagnostics} className="ml-auto text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer" title="Refresh hardware counters">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Filter, Protocol, Burst Grouping & Buffer Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={isZh ? "过滤 Hex ID、遥控器名称、分区、指令或原始字节..." : "Filter by Hex ID (0x125C), remote/zone name, command, or hex bytes..."}
              className="w-full h-7 pl-8 pr-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <select
            value={protoFilter}
            onChange={(e) => setProtoFilter(e.target.value)}
            className="h-7 py-0 pl-2 pr-6 leading-tight rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="all">{isZh ? "全部协议" : "All Protocols"}</option>
            {protocols.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCollapseBursts(!collapseBursts)}
            className={`h-7 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
              collapseBursts ? "bg-sky-500/15 border-sky-500/40 text-sky-900 dark:text-sky-200" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {isZh ? "合并连发帧" : "Group Bursts"}
          </button>
          <select
            value={String(maxFrames)}
            onChange={(e) => setMaxFrames(Number(e.target.value))}
            className="h-7 py-0 pl-2 pr-6 leading-tight rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          >
            <option value="200">{isZh ? "200 帧缓存" : "200 buf"}</option>
            <option value="500">{isZh ? "500 帧缓存" : "500 buf"}</option>
            <option value="1000">{isZh ? "1000 帧缓存" : "1000 buf"}</option>
            <option value="2000">{isZh ? "2000 帧缓存" : "2000 buf"}</option>
          </select>
        </div>
      </div>

      {/* 🩺 Remote Doctor — Fixed Mobile-Stacked Crystal Modal Sheet (D14) */}
      {validatorOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2.5"
          data-w12-modal="1"
          onClick={(e) => { if (e.target === e.currentTarget) setValidatorOpen(false); }}
        >
          <div className="lg-sheet w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl border border-cyan-500/40 bg-white/95 dark:bg-slate-900/95 p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-cyan-900 dark:text-cyan-200 flex items-center gap-2 flex-wrap">
                <span>🩺 {isZh ? "遥控诊断" : "Remote Doctor"}</span>
                {valComplete && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border border-emerald-500/45 text-[10.5px] font-extrabold">
                    ✅ rf_verified
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setValidatorOpen(false)}
                aria-label={isZh ? "关闭" : "Close"}
                className="min-w-[40px] min-h-[40px] rounded-full border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 font-extrabold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={valModel}
                onChange={(e) => { setValModel(e.target.value); setValStepIdx(0); setValPassed({}); }}
                className="min-h-[38px] text-base sm:text-xs rounded-xl border border-cyan-500/40 bg-white dark:bg-slate-800 px-2.5 py-1 font-bold"
              >
                {["B8","FUT089","B4","FUT092","B3","FUT096","FUT007","C8","C12","K0","B0","K6","FUT088"].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const st = LAB_CHECKLIST[valStepIdx];
                  if (!st) return;
                  setValPassed((p) => ({ ...p, [st.id]: { hex: "0x125C", proto: "fut089", gi: st.group, cmd: `${st.expect}=OK (dry-run)`, ts: Date.now() } }));
                  setValStepIdx((i) => Math.min(LAB_CHECKLIST.length - 1, i + 1));
                }}
                className="min-h-[38px] text-xs font-bold border-cyan-500/50 text-cyan-800 dark:text-cyan-200"
              >
                ⚡ {isZh ? "模拟按键" : "Simulate"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={exportDiagReport}
                className="min-h-[38px] text-xs font-bold border-cyan-500/50 text-cyan-800 dark:text-cyan-200"
              >
                📥 {isZh ? "导出诊断报告" : "Export Report"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => { setValStepIdx(0); setValPassed({}); }} className="min-h-[38px] text-xs font-bold">
                {isZh ? "重置" : "Reset"}
              </Button>
            </div>
            <div className="flex flex-col sm:grid sm:grid-cols-[164px_1fr] gap-3 items-stretch sm:items-start" data-remote-doctor-layout="1">
              <div className="h-[172px] rounded-2xl border border-cyan-500/35 bg-cyan-500/[0.06] dark:bg-slate-950/60 p-2.5 flex flex-col items-center justify-center gap-1 overflow-hidden" data-doctor-svg-pedestal="1">
                <div className="px-2 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-extrabold animate-pulse max-w-full truncate">
                  🎯 {LAB_CHECKLIST[valStepIdx]?.padHint || "Verified"}
                </div>
                <div
                  className="w-full flex-1 min-h-0 flex items-center justify-center overflow-hidden [&>svg]:max-h-[120px] [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto drop-shadow-sm"
                  dangerouslySetInnerHTML={{
                    __html: (typeof window !== "undefined" && (window as any).MiBoxerCatalog?.renderModelSvg)
                      ? (window as any).MiBoxerCatalog.renderModelSvg(valModel, { activeZone: LAB_CHECKLIST[valStepIdx]?.group || 1, scale: 0.48 })
                      : `<div class="text-xs font-mono py-4">${valModel}</div>`,
                  }}
                />
                <div className="text-[10px] font-mono text-cyan-900 dark:text-cyan-200 font-bold">
                  {Object.keys(valPassed).length}/{LAB_CHECKLIST.length} {isZh ? "键已校验" : "verified"}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" data-doctor-steps="1">
                {LAB_CHECKLIST.map((st, idx) => {
                  const hit = valPassed[st.id];
                  const active = idx === valStepIdx && !hit;
                  return (
                    <button
                      type="button"
                      key={st.id}
                      onClick={() => setValStepIdx(idx)}
                      className={`min-h-[42px] text-left p-2 rounded-xl border transition cursor-pointer ${
                        hit
                          ? "bg-emerald-500/12 border-emerald-500/45 text-emerald-950 dark:text-emerald-100"
                          : active
                          ? "bg-cyan-500/15 border-cyan-500 ring-2 ring-cyan-400/50 text-cyan-950 dark:text-cyan-100"
                          : "bg-white/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <div className="text-[11px] font-extrabold">{hit ? "✅" : active ? "👉" : `${idx + 1}.`} {isZh ? st.zh : st.en}</div>
                      <div className="text-[10px] font-mono mt-0.5 opacity-80">
                        {hit ? `${hit.hex} · Z${hit.gi}` : active ? (isZh ? "等待按键..." : "Listening...") : `Z${st.group} · ${st.expect}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Multi-Frame Table + Deep Byte Inspector Split */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-3 items-start">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
          <div className="max-h-[62dvh] md:max-h-[540px] overflow-y-auto">
            {/* Mobile Compact Packet Card Stream (< 768px) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-slate-500">
                  {isZh
                    ? "等待 2.4GHz 射频数据包… 按下遥控器或调光即可实时捕获。"
                    : "Waiting for 2.4 GHz RF packets… Press any remote button or toggle a zone."}
                </div>
              ) : (
                rows.map(({ frame, repeatCount, hexBytes, cmdSummary }) => {
                  const d = frame.msg.d;
                  const hexId = formatHex4(d.di);
                  const remLabel = remotesMap[d.di];
                  const zLabel = aliasLookup[`${d.di}:${d.gi}`];
                  const isSel = selectedFrame?.seq === frame.seq;
                  return (
                    <div
                      key={frame.seq}
                      onClick={() => {
                        setSelectedSeq(frame.seq);
                        setMobileInspectorOpen(true);
                      }}
                      className={`p-2.5 space-y-1 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer ${
                        isSel ? "bg-cyan-500/12 dark:bg-cyan-500/18" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-extrabold text-slate-900 dark:text-white">{hexId}</span>
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-800 dark:text-violet-200 font-mono text-[10px] font-bold">
                            {d.rt}·Z{d.gi}
                          </span>
                          {repeatCount > 1 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-800 dark:text-sky-200 font-mono text-[10px] font-extrabold">
                              ×{repeatCount}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {formatTimeMs(frame.ts)} (+{frame.deltaMs}ms)
                        </span>
                      </div>
                      {(remLabel || zLabel) && (
                        <div className="text-[11px] truncate">
                          {remLabel && <b className="text-sky-700 dark:text-sky-300">{remLabel}</b>}
                          {zLabel && <span className="text-slate-500"> → {zLabel}</span>}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300 truncate">{cmdSummary}</span>
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">{hexBytes}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <table className="hidden md:table w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2 px-2.5">{isZh ? "# / 捕获时间" : "# / Time"}</th>
                  <th className="py-2 px-2">{isZh ? "帧间隔" : "Δms"}</th>
                  <th className="py-2 px-2">{isZh ? "遥控设备 / 分区" : "Device / Alias"}</th>
                  <th className="py-2 px-2">{isZh ? "协议 · 通道" : "Proto · Ch"}</th>
                  <th className="py-2 px-2">{isZh ? "解码指令" : "Decoded Command"}</th>
                  <th className="py-2 px-2.5">{isZh ? "原始射频负载 (Hex)" : "Raw RF Payload (Hex)"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center font-sans text-xs text-slate-500">
                      {isZh
                        ? "等待 2.4GHz 射频数据包… 按下任意实体遥控器或网页调光即可实时捕获多帧数据。"
                        : "Waiting for 2.4 GHz RF packets… Press any physical remote/panel button or toggle a zone to capture live frames."}
                    </td>
                  </tr>
                ) : (
                  rows.map(({ frame, repeatCount, hexBytes, cmdSummary }) => {
                    const d = frame.msg.d;
                    const hexId = formatHex4(d.di);
                    const remLabel = remotesMap[d.di];
                    const zLabel = aliasLookup[`${d.di}:${d.gi}`];
                    const isSel = selectedFrame?.seq === frame.seq;
                    const isCmp = compareFrame?.seq === frame.seq;
                    return (
                      <tr
                        key={frame.seq}
                        onClick={(e) => {
                          if (e.shiftKey && selectedFrame && selectedFrame.seq !== frame.seq) {
                            setCompareSeq(frame.seq);
                          } else {
                            setSelectedSeq(frame.seq);
                          }
                        }}
                        className={`cursor-pointer transition ${
                          isSel
                            ? "bg-cyan-500/14 dark:bg-cyan-500/22"
                            : isCmp
                            ? "bg-amber-500/12 dark:bg-amber-500/20"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <td className="py-1.5 px-2.5 whitespace-nowrap text-[11px]">
                          <span className="text-slate-400 mr-1.5">#{frame.seq}</span>
                          <span>{formatTimeMs(frame.ts)}</span>
                          {repeatCount > 1 && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-800 dark:text-sky-200 text-[10px] font-extrabold">
                              ×{repeatCount}
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 whitespace-nowrap text-[11px] text-slate-500">
                          +{frame.deltaMs}ms
                        </td>
                        <td className="py-1.5 px-2 font-sans">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-extrabold text-[11px] text-slate-900 dark:text-white">{hexId}</span>
                            {remLabel && <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300 truncate max-w-[130px]">{remLabel}</span>}
                          </div>
                          {zLabel && <div className="text-[10px] text-slate-500 truncate max-w-[170px]">→ {zLabel}</div>}
                        </td>
                        <td className="py-1.5 px-2 whitespace-nowrap text-[11px]">
                          <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-800 dark:text-violet-200 font-bold">{d.rt}</span>
                          <span className="ml-1 text-slate-600 dark:text-slate-300">Z{d.gi}</span>
                        </td>
                        <td className="py-1.5 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 max-w-[200px] truncate" title={cmdSummary}>
                          {cmdSummary}
                        </td>
                        <td className="py-1.5 px-2.5 text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {hexBytes}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Selected Frame Details + Shift-Click Frame Byte Diff */}
        <div
          className={`${
            mobileInspectorOpen
              ? "fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-t-3xl border-t-2 shadow-2xl p-4 mb-safe-bottom xl:static xl:max-h-none xl:rounded-2xl xl:border xl:shadow-none xl:p-3.5"
              : "hidden xl:block rounded-2xl border p-3.5 sticky top-3"
          } border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 text-xs`}
        >
          {mobileInspectorOpen && (
            <div className="xl:hidden flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-extrabold text-slate-500">{isZh ? "数据包字节详情" : "Packet Frame Inspector"}</span>
              <button type="button" onClick={() => setMobileInspectorOpen(false)} className="px-2 py-0.5 rounded border text-xs font-bold">
                {isZh ? "关闭 ✕" : "Close ✕"}
              </button>
            </div>
          )}
          {!selectedFrame ? (
            <div className="text-slate-500 py-8 text-center">
              {isZh ? "点击左侧任意一帧查看字节级解析（按住 Shift 点击另一帧可进行字节对比）" : "Select any frame on the left to inspect bytes (Shift+Click a second row to diff two frames)."}
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                    {isZh ? `第 #${selectedFrame.seq} 帧` : `Frame #${selectedFrame.seq}`} · {formatTimeMs(selectedFrame.ts)}
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {formatHex4(selectedFrame.msg.d.di)} ({selectedFrame.msg.d.di}) · Z{selectedFrame.msg.d.gi}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {remotesMap[selectedFrame.msg.d.di] || (isZh ? "未登记遥控器" : "Unregistered Remote")} · {selectedFrame.msg.d.rt}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(formatHex4(selectedFrame.msg.d.di));
                    toast.toast({ title: "Copied Hex ID", description: formatHex4(selectedFrame.msg.d.di) });
                  }}
                  className="h-7 px-2 text-xs gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Hex
                </Button>
              </div>

              {/* Indexed Byte Grid + Optional Diff vs Compare Frame */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[11px]">{isZh ? "原始射频字节 (B0..B8)" : "Raw RF Bytes (0..N)"}</span>
                  {compareFrame ? (
                    <button type="button" onClick={() => setCompareSeq(null)} className="text-[10px] text-amber-600 font-bold cursor-pointer">
                      {isZh ? `取消对比 (#${compareFrame.seq}) ✕` : `Clear Diff (#${compareFrame.seq}) ✕`}
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                      <GitCompare className="w-3 h-3" /> {isZh ? "按住 Shift 点击行对比" : "Shift+Click row to diff"}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-9 gap-1 font-mono text-center">
                  {(selectedFrame.msg.p || []).map((b, idx) => {
                    const cmpByte = compareFrame?.msg?.p?.[idx];
                    const changed = compareFrame !== null && cmpByte !== undefined && cmpByte !== b;
                    return (
                      <div
                        key={idx}
                        className={`rounded border p-1 ${
                          changed
                            ? "border-amber-500 bg-amber-500/20 text-amber-950 dark:text-amber-100 font-extrabold"
                            : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        }`}
                      >
                        <div className="text-[9px] text-slate-400">B{idx}</div>
                        <div className="text-[11px] font-bold">{Number(b).toString(16).padStart(2, "0").toUpperCase()}</div>
                        {changed && (
                          <div className="text-[9px] text-amber-600 dark:text-amber-300">
                            ≠{Number(cmpByte).toString(16).padStart(2, "0").toUpperCase()}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {selectedFrame.msg.u && Object.keys(selectedFrame.msg.u).length > 0 && (
                <div className="space-y-1">
                  <div className="font-extrabold text-[11px]">{isZh ? "解码指令" : "Decoded Command"}</div>
                  <pre className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2 text-[11px] font-mono overflow-x-auto">
                    {JSON.stringify(selectedFrame.msg.u, null, 2)}
                  </pre>
                </div>
              )}

              <div className="space-y-1">
                <div className="font-extrabold text-[11px]">{isZh ? "合成状态快照" : "Resulting Group State"}</div>
                <pre className="rounded-lg bg-slate-100 dark:bg-slate-800 p-2 text-[11px] font-mono max-h-44 overflow-y-auto">
                  {JSON.stringify(selectedFrame.msg.s, null, 2)}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SnifferPage() {
  return (
    <div className="w-full py-2">
      <PacketMessageDisplay />
    </div>
  );
}
