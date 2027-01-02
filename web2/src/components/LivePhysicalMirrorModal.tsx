import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface LivePhysicalMirrorModalProps {
  open: boolean;
  onClose: () => void;
  initialModel?: string;
  initialHex?: string;
  remoteName?: string;
  isZh?: boolean;
  testMode?: boolean;
}

export const LivePhysicalMirrorModal: React.FC<LivePhysicalMirrorModalProps> = ({
  open,
  onClose,
  initialModel = "K0",
  initialHex = "",
  remoteName = "",
  isZh = false,
  testMode = false,
}) => {
  const [modelId, setModelId] = useState<string>(initialModel || "K0");
  const [hexFilter, setHexFilter] = useState<string>(initialHex || "");
  const [pill, setPill] = useState<string>("");
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [catReady, setCatReady] = useState<boolean>(() => Boolean((window as any).MiBoxerCatalog?.renderModelSvg && (window as any).MiBoxerLivePhysicalMirror));
  const stageRef = useRef<HTMLDivElement | null>(null);
  const calRef = useRef<HTMLDivElement | null>(null);
  const calCtrlRef = useRef<any>(null);

  useEffect(() => {
    if (!open) return;
    if ((window as any).MiBoxerCatalog?.renderModelSvg && (window as any).MiBoxerLivePhysicalMirror) {
      setCatReady(true);
      return;
    }
    const ensureScript = () => {
      if (!document.querySelector('script[src*="miboxer_catalog.js"]')) {
        const s = document.createElement("script");
        s.src = "/miboxer_catalog.js";
        s.async = true;
        document.head.appendChild(s);
      }
    };
    ensureScript();
    const id = setInterval(() => {
      if ((window as any).MiBoxerCatalog?.renderModelSvg && (window as any).MiBoxerLivePhysicalMirror) {
        setCatReady(true);
        clearInterval(id);
      }
    }, 150);
    return () => clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (open) {
      setModelId(initialModel || "K0");
      setHexFilter(initialHex || "");
      setPill("");
      setStepIdx(0);
    }
  }, [open, initialModel, initialHex]);

  const txModels = useMemo(() => {
    if (!catReady) return [];
    const cat = (window as any).MiBoxerCatalog;
    const list = Array.isArray(cat?.MODELS) ? cat.MODELS : [];
    return list.filter((m: any) => m && m.deviceRole !== "receiver_switch" && !/^CUST_/i.test(String(m.id || "")));
  }, [open, catReady]);

  const bareSvg = useMemo(() => {
    if (!catReady) return "";
    const cat = (window as any).MiBoxerCatalog;
    if (!cat || typeof cat.renderModelSvg !== "function") return "";
    try {
      return cat.renderModelSvg(modelId, { size: "full", facia: null });
    } catch {
      return "";
    }
  }, [modelId, open, catReady]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !catReady) return;
    const mir = (window as any).MiBoxerLivePhysicalMirror;
    if (!mir || typeof mir.attachLiveMirror !== "function") return;
    const calKey = hexFilter.trim() ? `rf:${hexFilter.trim().toUpperCase().replace(/^0X/, "0x")}` : `model:${modelId.toUpperCase()}`;
    if (calCtrlRef.current?.destroy) {
      try { calCtrlRef.current.destroy(); } catch {}
      calCtrlRef.current = null;
    }
    if (calRef.current && typeof mir.mountKnobCalibrationBar === "function" && mir.isRotaryModel?.(modelId)) {
      calCtrlRef.current = mir.mountKnobCalibrationBar({
        container: calRef.current,
        getSvgEl: () => stageRef.current?.querySelector("svg") || null,
        modelId,
        remoteKey: calKey,
        lang: isZh ? "zh-CN" : "en",
      });
    } else if (calRef.current) {
      calRef.current.innerHTML = "";
    }
    const ctrl = mir.attachLiveMirror({
      container: stageRef.current,
      getSvgEl: () => stageRef.current?.querySelector("svg") || null,
      modelId,
      remoteKey: calKey,
      filterHex: hexFilter.trim() || undefined,
      pollUrl: "/api/remotes/events",
      pollMs: 200,
      lang: isZh ? "zh-CN" : "en",
      onCalibrated: (info: any) => { calCtrlRef.current?.update?.(info); },
      onCalProgress: (info: any) => { calCtrlRef.current?.update?.(info); },
      onEndStopDrift: () => { calCtrlRef.current?.showEndStopDrift?.(); },
      onEvent: (_ev: any, res: any, pillText: string) => {
        setPill(pillText);
        if (res) calCtrlRef.current?.update?.(res);
      },
    });
    return () => {
      ctrl?.stop?.();
      if (calCtrlRef.current?.destroy) {
        try { calCtrlRef.current.destroy(); } catch {}
        calCtrlRef.current = null;
      }
    };
  }, [open, catReady, modelId, hexFilter, isZh]);

  if (!open) return null;

  const stepSurface = () => {
    const mir = (window as any).MiBoxerLivePhysicalMirror;
    const sv = stageRef.current?.querySelector("svg");
    if (!mir || !sv || typeof mir.getModelMirrorSurfaces !== "function") return;
    const surfs = mir.getModelMirrorSurfaces(modelId) || [];
    if (!surfs.length) return;
    const sf = surfs[stepIdx % surfs.length];
    setStepIdx((v) => v + 1);
    mir.applyPacket(sv, sf.sampleEvent, { modelId, lang: isZh ? "zh-CN" : "en", holdMs: 1400 });
    setPill(
      mir.formatEventPill(
        { event_id: stepIdx + 1, hex_id: (hexFilter || "0xTEST").replace(/^0X/i, "0x"), ...sf.sampleEvent },
        isZh ? "zh-CN" : "en",
        { modelId }
      )
    );
  };

  return createPortal(
    <div
      data-live-physical-mirror-modal="1"
      className="fixed inset-0 z-[10080] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[440px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold truncate">
              {testMode
                ? (isZh ? "🧪 测试按键旋钮镜像" : "🧪 Test Surface Mirror")
                : (isZh ? "📡 实时物理镜像" : "📡 Live Physical Mirror")}
              {remoteName ? ` · ${remoteName}` : ""}
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mt-0.5">
              {isZh
                ? "2.4GHz 射频仅识别协议族与 16 位 ID；请在下方手动选择型号并操作实体遥控确认联动。"
                : "2.4 GHz RF detects protocol family + 16-bit ID; pick your model visually and move your physical remote to confirm."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[38px] min-w-[38px] shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={modelId}
            onChange={(e) => { setModelId(e.target.value); setStepIdx(0); }}
            className="flex-1 min-w-[140px] min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-sm font-semibold"
          >
            {txModels.length
              ? txModels.map((m: any) => <option key={m.id} value={m.id}>{m.id}</option>)
              : <option value={modelId}>{modelId}</option>}
          </select>
          <input
            value={hexFilter}
            onChange={(e) => setHexFilter(e.target.value)}
            placeholder={isZh ? "全部 ID (或 0x12AB)" : "Any ID (or 0x12AB)"}
            className="w-36 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-mono"
          />
        </div>

        <div
          ref={stageRef}
          data-live-mirror-stage="1"
          className="h-[230px] rounded-xl border border-cyan-500/30 bg-sky-50/70 dark:bg-slate-800/70 flex items-center justify-center overflow-hidden p-2"
          dangerouslySetInnerHTML={{ __html: bareSvg }}
        />

        <div ref={calRef} data-w70-web2-cal="1" className="w-full" />

        <div
          data-live-mirror-pill="1"
          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100 text-[11.5px] font-extrabold flex items-center justify-center text-center"
        >
          {pill || (isZh ? "等待物理射频事件或点击下方测试…" : "Waiting for physical RF event — move remote or step test below")}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-mirror-step-btn="1"
            onClick={stepSurface}
            className="flex-1 min-h-[40px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold px-3 cursor-pointer"
          >
            {isZh ? "▶ 模拟下一控制面" : "▶ Step Next Surface"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs font-bold cursor-pointer"
          >
            {isZh ? "关闭" : "Close"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
