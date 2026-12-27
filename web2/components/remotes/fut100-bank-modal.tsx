import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

interface Fut100BankModalProps {
  open: boolean;
  onClose: () => void;
  initialHex?: string | null;
}

export const Fut100BankModal: React.FC<Fut100BankModalProps> = ({ open, onClose, initialHex }) => {
  useModalDismiss(open, onClose);
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  const [remotes, setRemotes] = useState<any[]>([]);
  const [lights, setLights] = useState<{ key: string; label: string; devId: number; dtype: string; gid: number }[]>([]);
  const [selectedHex, setSelectedHex] = useState<string>("");
  const [bankIdx, setBankIdx] = useState<number>(0);
  const [bindings, setBindings] = useState<Record<string, string>>({});
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const loadData = async (preferHex?: string | null) => {
    const [rmRes, alRes] = await Promise.all([
      fetch("/api/remotes").then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch("/aliases?page=1&num_per_page=100").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const list: any[] = Array.isArray(rmRes) ? rmRes : Array.isArray(rmRes?.remotes) ? rmRes.remotes : [];
    const futs = list.filter((r) => /fut100/i.test(`${r.visual_model || ""} ${r.base_model || ""} ${r.name || ""}`));
    setRemotes(futs);
    const alList = Array.isArray(alRes?.aliases) ? alRes.aliases : [];
    setLights(
      alList.map((a: any) => ({
        key: `${a.device_type}:${a.device_id}:${a.group_id}`,
        label: a.alias || `${String(a.device_type || "").toUpperCase()} Z${a.group_id}`,
        devId: Number(a.device_id),
        dtype: String(a.device_type || "fut089"),
        gid: Number(a.group_id || 0),
      }))
    );
    const pick =
      (preferHex && futs.find((r) => String(r.hex_id || "").toUpperCase() === preferHex.toUpperCase())) || futs[0];
    if (pick) {
      setSelectedHex(String(pick.hex_id || ""));
      setBindings(pick.zone_bindings && typeof pick.zone_bindings === "object" ? { ...pick.zone_bindings } : {});
      setLabels(pick.bank_labels && typeof pick.bank_labels === "object" ? { ...pick.bank_labels } : {});
    } else {
      setSelectedHex("");
      setBindings({});
      setLabels({});
    }
  };

  useEffect(() => {
    if (!open) return;
    setBankIdx(0);
    setMsg("");
    void loadData(initialHex);
  }, [open, initialHex]);

  if (!open) return null;

  const activeRemote = remotes.find((r) => String(r.hex_id || "") === selectedHex) || null;
  const startZone = bankIdx === 0 ? 1 : bankIdx * 10 + 1;
  const endZone = bankIdx === 9 ? 99 : startZone + 9;
  const zones = Array.from({ length: endZone - startZone + 1 }, (_, i) => startZone + i);

  const handleCreateFut100 = async () => {
    setBusy(true);
    setMsg("");
    try {
      const randId = 0x9100 + Math.floor(Math.random() * 0x0e00);
      const hex = `0x${randId.toString(16).toUpperCase().padStart(4, "0")}`;
      const payload = {
        device_id: randId,
        hex_id: hex,
        remote_type: "fut089",
        visual_model: "FUT100",
        name: t("FUT100 100-Zone Remote", "FUT100 百区遥控器"),
        num_zones: 99,
        active: true,
        purpose: "hub_lights",
        zone_bindings: {},
        bank_labels: {},
      };
      const res = await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await loadData(hex);
      setMsg(t("Created FUT100 remote.", "已创建 FUT100 遥控器。"));
    } catch (e: any) {
      setMsg(e?.message || t("Create failed", "创建失败"));
    } finally {
      setBusy(false);
    }
  };

  const handleBlink = async (key: string) => {
    const l = lights.find((x) => x.key === key);
    if (!l) return;
    try {
      const url = `/gateways/0x${l.devId.toString(16).toUpperCase().padStart(4, "0")}/${l.dtype}/${l.gid}`;
      await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: "ON" }) });
      setTimeout(() => {
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: "OFF" }) }).catch(() => {});
      }, 450);
    } catch {}
  };

  const handleSave = async () => {
    if (!activeRemote) return;
    setBusy(true);
    setMsg("");
    try {
      const next = { ...activeRemote, num_zones: 99, zone_bindings: bindings, bank_labels: labels };
      const res = await fetch("/api/remotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setRemotes((prev) => prev.map((r) => (r.hex_id === activeRemote.hex_id ? next : r)));
      setMsg(t("Bank mappings saved.", "分组映射已保存。"));
    } catch (e: any) {
      setMsg(e?.message || t("Save failed", "保存失败"));
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div
      data-fut100-bank-modal="1"
      className="fixed inset-0 z-[2147483633] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-500/35 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold">{t("FUT100 Multi-Zone Bank (01–99) Mapper", "FUT100 多分区组 (01–99) 映射器")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("Map numbered banks cleanly without raw hex math.", "按编号组快速映射大空间灯具，无需计算十六进制。")}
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

        {remotes.length === 0 ? (
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-4 space-y-2.5 text-xs">
            <p className="font-bold">
              {t("No FUT100 remote is registered yet. Create one to start mapping zones 01–99.", "尚未注册 FUT100 遥控器，一键创建即可开始映射 01–99 分区。")}
            </p>
            <button
              type="button"
              data-fut100-create-btn="1"
              disabled={busy}
              onClick={handleCreateFut100}
              className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer"
            >
              {t("Create FUT100 Remote", "一键创建 FUT100 遥控器")}
            </button>
          </div>
        ) : (
          <>
            {remotes.length > 1 && (
              <select
                value={selectedHex}
                onChange={(e) => {
                  const found = remotes.find((r) => r.hex_id === e.target.value);
                  setSelectedHex(e.target.value);
                  setBindings(found?.zone_bindings || {});
                  setLabels(found?.bank_labels || {});
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs font-bold"
              >
                {remotes.map((r) => (
                  <option key={r.hex_id} value={r.hex_id}>{r.name || "FUT100"}</option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 10 }, (_, i) => {
                const s = i === 0 ? 1 : i * 10 + 1;
                const e = i === 9 ? 99 : s + 9;
                const lbl = `${String(s).padStart(2, "0")}–${String(e).padStart(2, "0")}`;
                return (
                  <button
                    key={i}
                    type="button"
                    data-fut100-bank={String(i)}
                    onClick={() => setBankIdx(i)}
                    className={`min-h-[44px] rounded-xl text-[11px] font-extrabold border cursor-pointer ${
                      bankIdx === i
                        ? "bg-cyan-700 text-white border-cyan-700"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 max-h-[44vh] overflow-y-auto pr-0.5">
              {zones.map((z) => {
                const zk = String(z);
                const zTag = `Z${String(z).padStart(2, "0")}`;
                return (
                  <div key={z} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="min-w-[44px] font-mono font-extrabold text-cyan-800 dark:text-cyan-200">{zTag}</span>
                    <select
                      value={bindings[zk] || ""}
                      onChange={(e) => setBindings((prev) => ({ ...prev, [zk]: e.target.value }))}
                      className="flex-1 min-w-[130px] min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-base sm:text-xs font-bold"
                    >
                      <option value="">{t("Unassigned", "未分配")}</option>
                      {lights.map((l) => (
                        <option key={l.key} value={l.key}>{l.label}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={labels[zk] || ""}
                      onChange={(e) => setLabels((prev) => ({ ...prev, [zk]: e.target.value }))}
                      placeholder={t("Room label", "房间备注")}
                      className="w-28 sm:w-36 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-base sm:text-xs"
                    />
                    {bindings[zk] && (
                      <button
                        type="button"
                        onClick={() => handleBlink(bindings[zk])}
                        className="min-h-[44px] px-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-[11px] font-extrabold cursor-pointer"
                      >
                        {t("Blink", "闪灯")}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              data-fut100-save-btn="1"
              disabled={busy}
              onClick={handleSave}
              className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer"
            >
              {busy ? t("Saving...", "保存中...") : t("Save Bank Mappings", "保存分区组映射")}
            </button>
          </>
        )}

        {msg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
            {msg}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
};
