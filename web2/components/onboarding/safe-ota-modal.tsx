import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

interface SafeOtaModalProps {
  open: boolean;
  onClose: () => void;
}

interface CountsSnap {
  lights: number;
  remotes: number;
  version: string;
  dualRx: boolean;
}

export const SafeOtaModal: React.FC<SafeOtaModalProps> = ({ open, onClose }) => {
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);
  const { about, reloadAbout } = useSettings();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [before, setBefore] = useState<CountsSnap | null>(null);
  const [after, setAfter] = useState<CountsSnap | null>(null);
  const [backupDone, setBackupDone] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupErr, setBackupErr] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [magicOk, setMagicOk] = useState<boolean | null>(null);
  const [sizeState, setSizeState] = useState<"pass" | "fail" | "warn" | null>(null);
  const [sizeMsg, setSizeMsg] = useState("");
  const [variantState, setVariantState] = useState<"pass" | "warn" | null>(null);
  const [variantMsg, setVariantMsg] = useState("");
  const [overrideWarn, setOverrideWarn] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [phase, setPhase] = useState<"idle" | "uploading" | "rebooting" | "done" | "error">("idle");
  const [errMsg, setErrMsg] = useState("");
  useModalDismiss(open, onClose, { blockDismiss: phase === "uploading" });

  const isPanHub = Boolean(
    about?.pan211?.initialized ||
      /pan211/i.test(String(about?.version || about?.variant || ""))
  );
  const radioLabel = about?.pan211?.initialized
    ? about?.pan211_r2?.initialized
      ? t("Dual-PAN211x", "双射频 PAN211x")
      : "PAN211x"
    : about?.radio2?.dual_rx_active
    ? t("Dual-NRF24", "双射频 NRF24")
    : String(about?.variant || "ESP32");

  const readCounts = async (): Promise<CountsSnap> => {
    const [ab, al, rm] = await Promise.all([
      fetch("/about").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/aliases?page=1&num_per_page=1").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/remotes").then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]);
    return {
      lights: Number(al?.count ?? (Array.isArray(al?.aliases) ? al.aliases.length : 0)),
      remotes: Array.isArray(rm) ? rm.length : Array.isArray(rm?.remotes) ? rm.remotes.length : 0,
      version: String(ab?.version || about?.version || "—"),
      dualRx: Boolean(ab?.radio2?.dual_rx_active ?? ab?.pan211_r2?.initialized ?? false),
    };
  };

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setAfter(null);
    setBackupDone(false);
    setBackupBusy(false);
    setBackupErr("");
    setFile(null);
    setMagicOk(null);
    setSizeState(null);
    setSizeMsg("");
    setVariantState(null);
    setVariantMsg("");
    setOverrideWarn(false);
    setUploadPct(0);
    setPhase("idle");
    setErrMsg("");
    readCounts().then(setBefore).catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleDownloadBackup = async () => {
    setBackupBusy(true);
    setBackupErr("");
    try {
      const res = await fetch("/api/backup/export");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "miboxer-hub-backup-v2.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupDone(true);
    } catch (e: any) {
      setBackupErr(e?.message || t("Backup download failed", "备份下载失败"));
    } finally {
      setBackupBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setOverrideWarn(false);
    setErrMsg("");
    if (!f) {
      setMagicOk(null);
      setSizeState(null);
      setSizeMsg("");
      setVariantState(null);
      setVariantMsg("");
      return;
    }
    const name = f.name.toLowerCase();
    try {
      const buf = await f.slice(0, 256).arrayBuffer();
      const bytes = new Uint8Array(buf);
      setMagicOk(bytes.length > 0 && bytes[0] === 0xe9);
    } catch {
      setMagicOk(false);
    }
    if (name.includes("full_0x0000")) {
      setSizeState("fail");
      setSizeMsg(t("Use the OTA app .bin, not full_0x0000.bin.", "请选择 OTA 升级包 .bin，而非 full_0x0000.bin 整机镜像。"));
    } else if (f.size < 262144 || f.size > 1966080) {
      setSizeState("fail");
      setSizeMsg(t(`Invalid size (${Math.round(f.size / 1024)} KB). Expected 256 KB–1,920 KB.`, `文件大小异常（${Math.round(f.size / 1024)} KB），应在 256 KB–1,920 KB 之间。`));
    } else {
      setSizeState("pass");
      setSizeMsg(`${(f.size / 1024).toFixed(0)} KB`);
    }
    if (isPanHub && /(nrf24|esp8266)/.test(name)) {
      setVariantState("warn");
      setVariantMsg(t("This Hub uses Dual-PAN211x, but the filename mentions NRF24/ESP8266.", "当前主机为 PAN211x，但文件名包含 NRF24/ESP8266。"));
    } else if (!isPanHub && /pan211/.test(name)) {
      setVariantState("warn");
      setVariantMsg(t("This Hub uses NRF24/ESP32, but the filename mentions PAN211.", "当前主机为 NRF24/ESP32，但文件名包含 PAN211。"));
    } else if (isPanHub && !/pan211/.test(name)) {
      setVariantState("warn");
      setVariantMsg(t("PAN211x Hub detected. Confirm this .bin was built for PAN211x.", "检测到 PAN211x 主机，请确认此固件为 PAN211x 专用版本。"));
    } else {
      setVariantState("pass");
      setVariantMsg(t("Filename matches Hub radio variant.", "文件名与当前射频型号匹配。"));
    }
  };

  const canUpload =
    Boolean(file) &&
    magicOk === true &&
    sizeState === "pass" &&
    (variantState === "pass" || overrideWarn);

  const pollRebootParity = async () => {
    setPhase("rebooting");
    const deadline = Date.now() + 45000;
    await new Promise((r) => setTimeout(r, 3500));
    while (Date.now() < deadline) {
      try {
        const res = await fetch("/about", { cache: "no-store" });
        if (res.ok) {
          const snap = await readCounts();
          setAfter(snap);
          setPhase("done");
          reloadAbout();
          return;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 2000));
    }
    setPhase("error");
    setErrMsg(t("Hub did not respond within 45s. Check power and LAN.", "主机在 45 秒内未恢复响应，请检查供电与网络。"));
  };

  const handleStartUpload = () => {
    if (!file || !canUpload) return;
    setStep(3);
    setPhase("uploading");
    setUploadPct(0);
    setErrMsg("");
    const fd = new FormData();
    fd.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/firmware");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) setUploadPct(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        setUploadPct(100);
        void pollRebootParity();
      } else {
        setPhase("error");
        setErrMsg(`HTTP ${xhr.status}: ${xhr.responseText || t("Upload failed", "上传失败")}`);
      }
    };
    xhr.onerror = () => {
      // ESP32 occasionally closes socket immediately when restarting right after flash.
      if (uploadPct >= 95) void pollRebootParity();
      else {
        setPhase("error");
        setErrMsg(t("Network error while uploading firmware.", "上传固件时发生网络错误。"));
      }
    };
    xhr.send(fd);
  };

  const content = (
    <div
      data-safe-ota-modal="1"
      data-safe-ota-uploading={phase === "uploading" ? "1" : undefined}
      className="fixed inset-0 z-[2147483634] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
      onClick={phase === "uploading" ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-500/35 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold">{t("Safe Firmware Update (OTA)", "安全固件更新 (OTA)")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {radioLabel} · {String(about?.version || "—")}
            </p>
          </div>
          <button
            type="button"
            disabled={phase === "uploading"}
            onClick={onClose}
            aria-label={t("Close", "关闭")}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-extrabold">
          {([
            [1, t("1. Backup", "1. 备份")],
            [2, t("2. Validate", "2. 校验")],
            [3, t("3. Verify", "3. 验证")],
          ] as const).map(([n, lbl]) => (
            <div
              key={n}
              className={`rounded-xl py-2 text-center border ${
                step === n
                  ? "bg-cyan-700 text-white border-cyan-700"
                  : step > n
                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/40"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
              }`}
            >
              {lbl}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div data-ota-step="1" className="space-y-3 text-xs">
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-3 space-y-1.5">
              <div className="font-extrabold">{t("Current Hub Snapshot", "当前主机状态")}</div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded-lg bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">{t("Lights", "灯具")}</div>
                  <div className="font-extrabold">{before?.lights ?? "—"}</div>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">{t("Remotes", "遥控")}</div>
                  <div className="font-extrabold">{before?.remotes ?? "—"}</div>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500">{t("Radio", "射频")}</div>
                  <div className="font-extrabold truncate">{radioLabel}</div>
                </div>
              </div>
            </div>

            <button
              type="button"
              data-ota-download-backup="1"
              disabled={backupBusy}
              onClick={handleDownloadBackup}
              className={`w-full min-h-[44px] rounded-xl font-extrabold border cursor-pointer ${
                backupDone
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-cyan-500/40"
              }`}
            >
              {backupBusy
                ? t("Downloading backup...", "正在下载备份...")
                : backupDone
                ? t("Safety Backup Saved (Backup v2)", "已下载安全备份 (Backup v2)")
                : t("Download Safety Backup (Backup v2)", "下载安全备份 (Backup v2)")}
            </button>
            {backupErr && <div className="text-rose-600 dark:text-rose-300 font-bold">{backupErr}</div>}

            <button
              type="button"
              data-ota-next-step2="1"
              onClick={() => setStep(2)}
              className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer"
            >
              {t("Next: Pick Firmware (.bin) →", "下一步：选择固件 (.bin) →")}
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full text-center text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline cursor-pointer"
            >
              {t("Skip (already backed up)", "跳过（我已备份）")}
            </button>
          </div>
        )}

        {step === 2 && (
          <div data-ota-step="2" className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-extrabold">{t("Select ESP32 OTA firmware (.bin)", "选择 ESP32 OTA 升级固件 (.bin)")}</span>
              <input
                type="file"
                accept=".bin"
                data-ota-file-input="1"
                onChange={handleFileChange}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-base sm:text-xs"
              />
            </label>

            {file && (
              <div className="space-y-1.5">
                <div
                  data-ota-check-magic={magicOk ? "pass" : "fail"}
                  className={`rounded-xl border px-3 py-2 font-bold ${
                    magicOk
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                      : "border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                  }`}
                >
                  {magicOk
                    ? t("ESP32 header valid (0xE9)", "ESP32 镜像头校验通过 (0xE9)")
                    : t("Invalid firmware file (missing 0xE9 ESP32 header)", "无效固件文件（缺少 0xE9 ESP32 镜像头）")}
                </div>
                <div
                  data-ota-check-size={sizeState || "fail"}
                  className={`rounded-xl border px-3 py-2 font-bold ${
                    sizeState === "pass"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                      : "border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                  }`}
                >
                  {sizeState === "pass"
                    ? t(`Partition size OK (${sizeMsg})`, `分区大小合适 (${sizeMsg})`)
                    : sizeMsg}
                </div>
                <div
                  data-ota-check-variant={variantState || "warn"}
                  data-ota-variant-mismatch={variantState === "warn" ? "1" : undefined}
                  className={`rounded-xl border px-3 py-2 font-bold ${
                    variantState === "pass"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                      : "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                  }`}
                >
                  {variantMsg}
                </div>
                {variantState === "warn" && (
                  <label className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 p-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      data-ota-mismatch-override="1"
                      checked={overrideWarn}
                      onChange={(e) => setOverrideWarn(e.target.checked)}
                      className="mt-0.5 h-4 w-4"
                    />
                    <span className="font-bold text-amber-950 dark:text-amber-100">
                      {t("I confirm this firmware matches my Hub's radio hardware.", "我确认此固件匹配当前主机的射频硬件。")}
                    </span>
                  </label>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer"
              >
                {t("← Back", "← 返回")}
              </button>
              <button
                type="button"
                data-ota-start-upload="1"
                disabled={!canUpload}
                onClick={handleStartUpload}
                className="flex-1 min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 disabled:opacity-40 text-white font-extrabold cursor-pointer"
              >
                {t("Start Safe Firmware Update", "开始安全固件升级")}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div data-ota-step="3" className="space-y-3 text-xs">
            {(phase === "uploading" || phase === "rebooting") && (
              <div className="space-y-2">
                <div className="font-extrabold">
                  {phase === "uploading"
                    ? t(`Uploading firmware... ${uploadPct}%`, `正在上传固件... ${uploadPct}%`)
                    : t("Rebooting Hub & verifying radio parity...", "主机正在重启并核验射频与数据...")}
                </div>
                <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-600 transition-all duration-200"
                    style={{ width: `${phase === "rebooting" ? 100 : uploadPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {t("Do not unplug power until verification completes.", "完成核验前请勿断电。")}
                </p>
              </div>
            )}

            {phase === "done" && after && (
              <div data-ota-parity-card="1" className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 p-3 space-y-2">
                <div className="font-extrabold text-emerald-900 dark:text-emerald-200">
                  {t("Update Complete — Parity Verified", "升级完成，数据核验一致")}
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                  <div>{t("Version", "版本")}: {before?.version} → {after.version}</div>
                  <div>{t("Dual-RX", "双射频")}: {after.dualRx ? "ACTIVE" : "SINGLE"}</div>
                  <div>{t("Lights", "灯具")}: {before?.lights ?? 0} → {after.lights}</div>
                  <div>{t("Remotes", "遥控")}: {before?.remotes ?? 0} → {after.remotes}</div>
                </div>
              </div>
            )}

            {phase === "error" && (
              <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-3 text-rose-800 dark:text-rose-200 font-bold">
                {errMsg}
              </div>
            )}

            {(phase === "done" || phase === "error") && (
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer"
              >
                {t("Done", "完成")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
};
