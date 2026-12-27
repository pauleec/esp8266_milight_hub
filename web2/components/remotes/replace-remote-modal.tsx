import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { useWebSocketContext } from "@/lib/websocket";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

export interface ReplaceRemoteRecord {
  device_id: number;
  hex_id: string;
  remote_type: string;
  visual_model: string;
  name: string;
  num_zones?: number;
  [k: string]: any;
}

interface ReplaceRemoteModalProps {
  open: boolean;
  onClose: () => void;
  remotes: ReplaceRemoteRecord[];
  initialOldRemote?: ReplaceRemoteRecord | null;
  isZh: boolean;
  onReplaced?: (res: any) => void;
}

const SHELL_OPTIONS = [
  { id: "K0S", proto: "fut089", label: "K0S (4-Zone Rotary)" },
  { id: "K0", proto: "fut089", label: "K0 (4-Zone Puck)" },
  { id: "FUT089", proto: "fut089", label: "FUT089 (8-Zone)" },
  { id: "B8", proto: "fut089", label: "B8 (8-Zone Wall)" },
  { id: "B4", proto: "fut089", label: "B4 (4-Zone Wall)" },
  { id: "FUT092", proto: "fut089", label: "FUT092 (4-Zone)" },
  { id: "FUT096", proto: "rgbw", label: "FUT096 (4-Zone RGBW)" },
  { id: "K2", proto: "cct", label: "K2 (CCT Ring)" },
];

function parseLiveRfPacket(msg: any): { deviceId: number; hexId: string; protocol: string; groupId: number } | null {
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
  const id16 = numId & 0xffff;
  const hexId = "0x" + id16.toString(16).toUpperCase().padStart(4, "0");
  const protocol = String(d?.rt ?? msg.remote_type ?? msg.type ?? "fut089").toLowerCase();
  const rawG = Number(d?.gi ?? msg.group_id ?? msg.group ?? 0);
  return { deviceId: id16, hexId, protocol, groupId: Number.isFinite(rawG) ? rawG : 0 };
}

export const ReplaceRemoteModal: React.FC<ReplaceRemoteModalProps> = ({
  open,
  onClose,
  remotes,
  initialOldRemote,
  isZh,
  onReplaced,
}) => {
  useModalDismiss(open, onClose);
  const t = (en: string, zh: string) => (isZh ? zh : en);
  const { lastMessage, wsConnected } = useWebSocketContext();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [oldRem, setOldRem] = useState<ReplaceRemoteRecord | null>(null);
  const [newHex, setNewHex] = useState("");
  const [newProto, setNewProto] = useState("fut089");
  const [newModel, setNewModel] = useState("K0S");
  const [manualHex, setManualHex] = useState("");
  const [keepStencil, setKeepStencil] = useState(true);
  const [retireOld, setRetireOld] = useState(true);
  const [liveSigText, setLiveSigText] = useState("");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const [result, setResult] = useState<any>(null);
  const svgRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setOldRem(initialOldRemote || null);
    setStep(initialOldRemote ? 2 : 1);
    setNewHex("");
    setNewProto(initialOldRemote?.remote_type || "fut089");
    setNewModel(initialOldRemote?.visual_model || "K0S");
    setManualHex("");
    setKeepStencil(true);
    setRetireOld(true);
    setLiveSigText("");
    setErrMsg("");
    setResult(null);
  }, [open, initialOldRemote]);

  useEffect(() => {
    if (!open || step !== 2 || !oldRem) return;
    const pkt = parseLiveRfPacket(lastMessage);
    if (!pkt) return;
    if (pkt.deviceId === (oldRem.device_id & 0xffff)) return; // ignore old remote presses
    setNewHex(pkt.hexId);
    setNewProto(pkt.protocol);
    setLiveSigText(
      t(
        `Detected ${pkt.hexId} (${pkt.protocol.toUpperCase()} Z${pkt.groupId || 1})`,
        `已捕获新遥控 ${pkt.hexId}（${pkt.protocol.toUpperCase()} 分区 ${pkt.groupId || 1}）`
      )
    );
    const cat = (window as any).MiBoxerCatalog;
    if (svgRef.current && cat?.applyLiveRfPacketToSvg) {
      const el = svgRef.current.querySelector("svg");
      if (el) cat.applyLiveRfPacketToSvg(el, { device_id: pkt.deviceId, group_id: pkt.groupId, state: "ON" }, {});
    }
  }, [lastMessage, open, step, oldRem]);

  useEffect(() => {
    if (!open || step !== 2 || !svgRef.current) return;
    const cat = (window as any).MiBoxerCatalog;
    const renderFn = cat?.renderStudioSvg || cat?.renderModelSvg;
    if (typeof renderFn !== "function") return;
    try {
      const html = renderFn(newModel, { width: 130, height: 150 });
      svgRef.current.innerHTML = html;
    } catch {}
  }, [open, step, newModel]);

  if (!open) return null;

  const confirmManual = () => {
    const clean = manualHex.trim().replace(/^0x/i, "").toUpperCase();
    if (!/^[0-9A-F]{1,4}$/.test(clean)) {
      setErrMsg(t("Enter a valid 4-digit hex ID (e.g. 0xCAFE).", "请输入有效的 4 位十六进制 ID（如 0xCAFE）。"));
      return;
    }
    const norm = "0x" + clean.padStart(4, "0");
    if (oldRem && parseInt(clean, 16) === (oldRem.device_id & 0xffff)) {
      setErrMsg(t("New remote ID must differ from the old remote.", "新遥控 ID 不能与旧遥控相同。"));
      return;
    }
    setErrMsg("");
    setNewHex(norm);
    setStep(3);
  };

  const applySwap = async () => {
    if (!oldRem || !newHex) return;
    setBusy(true);
    setErrMsg("");
    try {
      const res = await fetch("/api/remotes/replace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          old_device_id: oldRem.device_id,
          new_hex_id: newHex,
          new_remote_type: newProto,
          new_visual_model: newModel,
          keep_stencil: keepStencil,
          retire_old: retireOld,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
      setResult(data);
      if (onReplaced) onReplaced(data);
    } catch (e: any) {
      setErrMsg(e?.message || t("Replacement failed.", "替换失败。"));
    } finally {
      setBusy(false);
    }
  };

  const modalContent = (
    <div
      data-replace-remote-modal="1"
      className="fixed inset-0 z-[2147483632] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-500/35 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold">
              {t("Replace Physical Remote", "替换或升级实体遥控器")}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("Atomic hex swap preserving zone bridges, scenes, and stencil metadata.", "原子替换射频 ID，保留所有桥接、场景与贴膜元数据。")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "关闭")}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-extrabold">
          {([
            [1, t("1. Pick Old", "1. 选择旧遥控")],
            [2, t("2. Press New", "2. 按新遥控")],
            [3, t("3. Migrate", "3. 原子迁移")],
          ] as const).map(([n, lbl]) => (
            <div
              key={n}
              className={`min-h-[36px] px-2 rounded-xl flex items-center justify-center border ${
                step === n
                  ? "bg-cyan-700 text-white border-cyan-700"
                  : step > n
                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
              }`}
            >
              {lbl}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
            {remotes.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {t("No remotes registered yet.", "暂无已配对的遥控器。")}
              </div>
            ) : (
              remotes.map((r) => (
                <button
                  key={r.hex_id}
                  type="button"
                  data-replace-pick-old={r.hex_id}
                  onClick={() => {
                    setOldRem(r);
                    setNewProto(r.remote_type || "fut089");
                    setNewModel(r.visual_model || "K0S");
                    setStep(2);
                  }}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-cyan-500 bg-slate-50/70 dark:bg-slate-950/40 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{r.name || r.visual_model}</div>
                    <div className="text-[11px] font-mono text-slate-500">{r.hex_id} · {r.visual_model} · {r.num_zones || 4}Z</div>
                  </div>
                  <span className="text-xs font-extrabold text-cyan-700 dark:text-cyan-300 shrink-0">{t("Replace →", "替换 →")}</span>
                </button>
              ))
            )}
          </div>
        )}

        {step === 2 && oldRem && (
          <div className="space-y-3">
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-3 text-xs space-y-1">
              <div className="font-extrabold">
                {t(`Replacing: ${oldRem.name} (${oldRem.hex_id})`, `正在替换：${oldRem.name}（${oldRem.hex_id}）`)}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                {wsConnected
                  ? t("Press any button on the NEW physical remote now.", "请现在按下新实体遥控器的任意按键。")
                  : t("Waiting for live RF stream, or enter new ID manually below.", "正在连接射频监听流，或可在下方手动输入新遥控 ID。")}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div
                ref={svgRef}
                data-replace-svg-mirror="1"
                className="w-[140px] h-[160px] shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70 flex items-center justify-center p-2"
              />
              <div className="flex-1 w-full space-y-2 text-xs">
                {liveSigText && (
                  <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1.5 font-bold text-emerald-900 dark:text-emerald-100">
                    {liveSigText}
                  </div>
                )}
                <label className="block space-y-1">
                  <span className="font-bold text-[11px]">{t("New Remote Shell", "新遥控型号外观")}</span>
                  <select
                    data-replace-manual-model="1"
                    value={newModel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewModel(val);
                      const found = SHELL_OPTIONS.find((x) => x.id === val);
                      if (found) setNewProto(found.proto);
                    }}
                    className="w-full min-h-[44px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold"
                  >
                    {SHELL_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                  </select>
                </label>
                {newHex && (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {t(`Use Detected ${newHex} →`, `使用捕获的 ${newHex} →`)}
                  </button>
                )}
              </div>
            </div>

            <details className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 text-xs" open>
              <summary className="min-h-[36px] flex items-center cursor-pointer font-bold text-slate-700 dark:text-slate-200">
                {t("Manual / Simulated New Remote ID", "手动 / 模拟输入新遥控 ID")}
              </summary>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <input
                  type="text"
                  data-replace-manual-hex="1"
                  value={manualHex}
                  onChange={(e) => setManualHex(e.target.value)}
                  placeholder="0xCAFE"
                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-base sm:text-xs"
                />
                <button
                  type="button"
                  data-replace-confirm-new="1"
                  onClick={confirmManual}
                  className="min-h-[44px] px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  {t("Continue →", "继续 →")}
                </button>
              </div>
            </details>
          </div>
        )}

        {step === 3 && oldRem && (
          <div className="space-y-3">
            {!result ? (
              <>
                <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/[0.06] p-3 text-xs space-y-1">
                  <div className="font-extrabold">
                    {oldRem.name}: <span className="font-mono">{oldRem.hex_id}</span> → <span className="font-mono text-cyan-800 dark:text-cyan-200">{newHex}</span> ({newModel})
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t(
                      "Moves light-zone bridges, studio metadata, and linked virtual references to the new RF ID.",
                      "将灯具分区桥接、贴膜元数据及关联虚拟引用原子迁移至新射频 ID。"
                    )}
                  </div>
                </div>
                <label className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={keepStencil} onChange={(e) => setKeepStencil(e.target.checked)} className="h-4 w-4" />
                  <span className="font-bold">{t("Carry over stencil layout & labels", "保留原贴膜布局与标签")}</span>
                </label>
                <label className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={retireOld} onChange={(e) => setRetireOld(e.target.checked)} className="h-4 w-4" />
                  <span className="font-bold">{t("Retire & remove old remote entry", "移除旧遥控条目")}</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStep(2)}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    {t("Back", "上一步")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    data-replace-apply-btn="1"
                    onClick={applySwap}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {busy ? t("Migrating...", "正在迁移...") : t("Swap & Migrate Now", "立即原子替换")}
                  </button>
                </div>
              </>
            ) : (
              <div data-replace-done="1" className="space-y-3">
                <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 p-3 text-xs space-y-1">
                  <div className="font-extrabold text-emerald-900 dark:text-emerald-100">
                    {t("Remote Replaced Successfully", "遥控器替换成功")}
                  </div>
                  <div className="text-[11px] font-mono">
                    {result.old_hex} → {result.new_hex} · bridges={result.migrated_bridges} · meta={result.migrated_meta ? "yes" : "no"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  {t("Done", "完成")}
                </button>
              </div>
            )}
          </div>
        )}

        {errMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-800 dark:text-red-200">
            {errMsg}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
};
