import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

interface BackupMigrateModalProps {
  open: boolean;
  onClose: () => void;
}

interface ParsedPreview {
  isBinary: boolean;
  fileName: string;
  sizeBytes: number;
  version: number;
  lights: number;
  remotes: number;
  zoneBridges: number;
  hasMqtt: boolean;
  sourceRadio: string;
  rawJson?: any;
}

function detectTargetRadioLabel(about: any, isZh: boolean): string {
  if (about?.pan211?.initialized) {
    return about?.pan211_r2?.initialized
      ? (isZh ? "双射频 PAN211x" : "Dual-PAN211x")
      : "PAN211x";
  }
  if (about?.radio2?.dual_rx_active) {
    return isZh ? "双射频 NRF24" : "Dual-NRF24";
  }
  return String(about?.variant || "ESP32");
}

export const BackupMigrateModal: React.FC<BackupMigrateModalProps> = ({ open, onClose }) => {
  useModalDismiss(open, onClose);
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);
  const { about, reloadAbout } = useSettings();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [liveCounts, setLiveCounts] = useState<{ lights: number; remotes: number; bridges: number } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [sameBoardOverwrite, setSameBoardOverwrite] = useState(false);
  const [disableMqtt, setDisableMqtt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSelectedFile(null);
    setPreview(null);
    setSameBoardOverwrite(false);
    setDisableMqtt(false);
    setErrorMsg("");
    setResult(null);
    Promise.all([
      fetch("/aliases?page=1&num_per_page=1").then((r) => r.json()).catch(() => null),
      fetch("/api/remotes").then((r) => r.json()).catch(() => []),
      fetch("/settings").then((r) => r.json()).catch(() => null),
    ]).then(([al, rm, st]) => {
      const lights = Number(al?.count ?? (Array.isArray(al?.aliases) ? al.aliases.length : 0));
      const remotes = Array.isArray(rm) ? rm.length : 0;
      const bridges = Array.isArray(st?.zone_bridges) ? st.zone_bridges.length : 0;
      setLiveCounts({ lights, remotes, bridges });
    });
  }, [open]);

  if (!open) return null;

  const targetRadioLabel = detectTargetRadioLabel(about, isZh);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setPreview(null);
      return;
    }
    setSelectedFile(file);
    const isBin = file.name.toLowerCase().endsWith(".bin");
    if (isBin) {
      setPreview({
        isBinary: true,
        fileName: file.name,
        sizeBytes: file.size,
        version: 2,
        lights: 0,
        remotes: 0,
        zoneBridges: 0,
        hasMqtt: false,
        sourceRadio: t("Binary Backup (.bin)", "二进制备份 (.bin)"),
      });
      setStep(2);
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const payload = parsed?.backup && typeof parsed.backup === "object" ? parsed.backup : parsed;
      if (!payload || typeof payload !== "object" || !payload.settings || typeof payload.settings !== "object") {
        setErrorMsg(t("Invalid JSON backup: missing settings object.", "无效的 JSON 备份：缺少 settings 对象。"));
        return;
      }
      const lights = Number(payload.counts?.lights ?? (Array.isArray(payload.aliases) ? payload.aliases.length : 0));
      const remotes = Number(payload.counts?.remotes ?? (Array.isArray(payload.remotes) ? payload.remotes.length : 0));
      const zoneBridges = Number(
        payload.counts?.zone_bridges ?? (Array.isArray(payload.settings?.zone_bridges) ? payload.settings.zone_bridges.length : 0)
      );
      const hasMqtt = Boolean(payload.counts?.has_mqtt ?? (payload.settings?.mqtt_server && String(payload.settings.mqtt_server).trim()));
      setPreview({
        isBinary: false,
        fileName: file.name,
        sizeBytes: file.size,
        version: Number(payload.backup_version || 2),
        lights,
        remotes,
        zoneBridges,
        hasMqtt,
        sourceRadio: String(payload.source_radio || payload.settings?.radio_interface_type || "nRF24"),
        rawJson: payload,
      });
      setStep(2);
    } catch (err: any) {
      setErrorMsg(err?.message || t("Could not parse backup file.", "无法解析备份文件。"));
    }
  };

  const handleApplyRestore = async () => {
    if (!preview || !selectedFile) return;
    setBusy(true);
    setErrorMsg("");
    const preserveHardwarePins = !sameBoardOverwrite;
    try {
      let data: any = null;
      if (preview.isBinary) {
        const fd = new FormData();
        fd.append("file", selectedFile);
        const res = await fetch(`/backup?preserve_hardware_pins=${preserveHardwarePins ? "1" : "0"}`, {
          method: "POST",
          body: fd,
        });
        data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
      } else {
        const res = await fetch("/api/backup/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            backup: preview.rawJson,
            preserve_hardware_pins: preserveHardwarePins,
            disable_mqtt: disableMqtt,
          }),
        });
        data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setResult(data);
      setStep(3);
      reloadAbout();
    } catch (err: any) {
      setErrorMsg(err?.message || t("Restore failed.", "恢复失败。"));
    } finally {
      setBusy(false);
    }
  };

  const modalContent = (
    <div
      data-backup-migrate-modal="1"
      className="fixed inset-0 z-[2147483630] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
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
              {t("Backup, Restore & Migrate Hub", "备份、恢复与跨硬件迁移")}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t(
                `Target hardware: ${targetRadioLabel} (radio pins preserved by default)`,
                `目标硬件：${targetRadioLabel}（默认保留本机射频引脚与 Wi-Fi）`
              )}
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
            [1, t("1. Export / Pick", "1. 导出或选择")],
            [2, t("2. Preview", "2. 迁移预览")],
            [3, t("3. Verified", "3. 校验完成")],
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
          <div className="space-y-3">
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-3 space-y-2">
              <div className="text-xs font-extrabold">
                {t("Export Full Backup v2 (Includes Remotes & Stencils)", "导出完整备份 v2（含遥控器与贴膜配置）")}
              </div>
              {liveCounts && (
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {t(
                    `Current hub: ${liveCounts.lights} Lights · ${liveCounts.remotes} Remotes · ${liveCounts.bridges} Zone Bridges`,
                    `当前主机：${liveCounts.lights} 个灯具 · ${liveCounts.remotes} 个遥控 · ${liveCounts.bridges} 条桥接`
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href="/api/backup/export"
                  download="miboxer-hub-backup-v2.json"
                  data-backup-export-json="1"
                  className="min-h-[44px] px-3 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold flex items-center justify-center"
                >
                  {t("Download Full JSON (.json)", "下载完整 JSON 备份 (.json)")}
                </a>
                <a
                  href="/backup"
                  download="miboxer-hub-backup-v2.bin"
                  data-backup-export-bin="1"
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-extrabold flex items-center justify-center"
                >
                  {t("Download Binary (.bin)", "下载二进制备份 (.bin)")}
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
              <div className="text-xs font-extrabold">
                {t("Restore or Migrate From Backup File", "从备份文件恢复或迁移")}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {t(
                  "Supports v2 JSON, v2 binary, and legacy v1 binary backups. Target radio pins stay protected by default.",
                  "支持 v2 JSON、v2 二进制及旧版 v1 二进制备份。默认保护目标主板射频引脚。"
                )}
              </p>
              <input
                type="file"
                accept=".json,.bin"
                data-backup-file-input="1"
                onChange={handleFilePick}
                className="w-full min-h-[44px] text-xs file:mr-3 file:min-h-[38px] file:px-3 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:text-xs file:font-bold dark:file:bg-cyan-700 cursor-pointer"
              />
            </div>
          </div>
        )}

        {step === 2 && preview && (
          <div className="space-y-3">
            <div
              data-backup-preview="1"
              className="rounded-xl border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1.5 text-xs"
            >
              <div className="font-extrabold text-emerald-950 dark:text-emerald-100">
                {preview.isBinary
                  ? t(
                      `Ready to restore ${preview.fileName} (${Math.round(preview.sizeBytes / 1024)} KB)`,
                      `准备恢复 ${preview.fileName}（${Math.round(preview.sizeBytes / 1024)} KB）`
                    )
                  : t(
                      `Found ${preview.lights} Lights, ${preview.remotes} Remotes, ${preview.zoneBridges} Zone Bridges${preview.hasMqtt ? ", MQTT Bridge" : ""}`,
                      `已识别 ${preview.lights} 个灯具、${preview.remotes} 个遥控、${preview.zoneBridges} 条桥接${preview.hasMqtt ? "、MQTT 桥接" : ""}`
                    )}
              </div>
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {sameBoardOverwrite
                  ? t(
                      `Warning: ${targetRadioLabel} radio pins will be overwritten by the backup.`,
                      `警告：将用备份中的引脚覆盖当前 ${targetRadioLabel} 射频设置。`
                    )
                  : t(
                      `Target ${targetRadioLabel} Radio Pins will be preserved (source: ${preview.sourceRadio}).`,
                      `将保留目标 ${targetRadioLabel} 射频引脚（来源：${preview.sourceRadio}）。`
                    )}
              </div>
            </div>

            <label className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                data-same-board-restore="1"
                checked={sameBoardOverwrite}
                onChange={(e) => setSameBoardOverwrite(e.target.checked)}
                className="h-4 w-4"
              />
              <span className="font-bold">
                {t("Same Board Full Restore (overwrite radio pins)", "同主板完全恢复（覆盖射频引脚）")}
              </span>
            </label>

            {!preview.isBinary && (
              <label className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  data-disable-mqtt-restore="1"
                  checked={disableMqtt}
                  onChange={(e) => setDisableMqtt(e.target.checked)}
                  className="h-4 w-4"
                />
                <span className="font-bold">
                  {t("Keep MQTT disabled on target (safe dry-run)", "恢复后保持 MQTT 关闭（安全演练）")}
                </span>
              </label>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                {t("Back", "上一步")}
              </button>
              <button
                type="button"
                disabled={busy}
                data-backup-apply-btn="1"
                onClick={handleApplyRestore}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-cyan-700 hover:bg-cyan-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                {busy
                  ? t("Restoring...", "正在恢复...")
                  : t("Apply Restore & Preserve Pins", "应用恢复并保护引脚")}
              </button>
            </div>
          </div>
        )}

        {step === 3 && result && (
          <div data-backup-done="1" className="space-y-3">
            <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 p-3 space-y-1 text-xs">
              <div className="font-extrabold text-emerald-900 dark:text-emerald-100">
                {t("Migration / Restore Complete", "恢复与迁移已完成")}
              </div>
              <div className="text-[11px]">
                {t(
                  `Lights: ${result.lights} · Remotes: ${result.remotes} · Radio: ${result.radio_interface_type} · Pins preserved: ${result.preserve_hardware_pins ? "Yes" : "No"}`,
                  `灯具：${result.lights} · 遥控：${result.remotes} · 射频：${result.radio_interface_type} · 已保留引脚：${result.preserve_hardware_pins ? "是" : "否"}`
                )}
              </div>
            </div>
            <button
              type="button"
              data-backup-done-btn="1"
              onClick={() => {
                onClose();
                window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "refresh-all" }));
              }}
              className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
            >
              {t("Done", "完成")}
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
};
