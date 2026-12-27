import * as React from "react";
import { createPortal } from "react-dom";
import { RotateCcw, AlertTriangle, CheckCircle2, ShieldAlert, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

type ResetMode = "soft_day_zero" | "factory_wipe";

export function ResetDayZeroModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const { toast } = useToast();

  const [mode, setMode] = React.useState<ResetMode>("soft_day_zero");
  const [confirmText, setConfirmText] = React.useState("");
  const [counts, setCounts] = React.useState<{ lights: number | null; remotes: number | null }>({
    lights: null,
    remotes: null,
  });
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState("");
  const [wipeDone, setWipeDone] = React.useState(false);
  useModalDismiss(open, onClose, { blockDismiss: busy });
  const [holdPct, setHoldPct] = React.useState(0);

  const holdTimerRef = React.useRef<number | null>(null);
  const holdStartRef = React.useRef<number>(0);

  const stopHold = React.useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldPct(0);
  }, []);

  React.useEffect(() => {
    if (!open) {
      stopHold();
      return;
    }
    setMode("soft_day_zero");
    setConfirmText("");
    setErrorMsg("");
    setWipeDone(false);
    setHoldPct(0);
    let cancelled = false;
    Promise.all([
      fetch("/gateways", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch("/api/remotes", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ]).then(([gw, rm]) => {
      if (cancelled) return;
      setCounts({
        lights: Array.isArray(gw) ? gw.length : 0,
        remotes: Array.isArray(rm) ? rm.length : (Array.isArray(rm?.remotes) ? rm.remotes.length : 0),
      });
    });
    return () => {
      cancelled = true;
      stopHold();
    };
  }, [open, stopHold]);

  const executeReset = React.useCallback(async () => {
    if (busy || wipeDone) return;
    stopHold();
    setBusy(true);
    setErrorMsg("");
    try {
      const resp = await fetch("/api/system/day-zero-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, confirm: "RESET" }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      try {
        localStorage.removeItem("mlrs_day_zero_dismissed_v1");
        localStorage.removeItem("mlrs_standalone_confirmed_v1");
        localStorage.removeItem("mlrs_day_zero_standalone_v1");
        localStorage.removeItem("mlrs_gateways_cache_v1");
      } catch {}

      if (mode === "factory_wipe") {
        setWipeDone(true);
        toast({
          title: isZh ? "正在恢复出厂设置并重启" : "Factory wipe initiated",
          description: isZh
            ? "请等待 10 秒后连接热点 MiBoxer-Hub-XXXXXX (192.168.4.1)"
            : "Wait ~10s, then join MiBoxer-Hub-XXXXXX (192.168.4.1).",
        });
      } else {
        window.dispatchEvent(new CustomEvent("mlrs-day-zero-reset-done", { detail: { mode } }));
        toast({
          title: isZh ? "已恢复新机初始状态" : "Reset to Day Zero complete",
          description: isZh
            ? "已清空灯具与遥控器，Wi-Fi 与射频引脚已保留。"
            : "Lights and remotes cleared. Wi-Fi and radio pins kept intact.",
        });
        window.location.hash = "#/dashboard?guide=1";
        onClose();
      }
    } catch (e: any) {
      setErrorMsg(e?.message || (isZh ? "重置失败" : "Reset failed"));
    } finally {
      setBusy(false);
    }
  }, [busy, wipeDone, mode, isZh, toast, onClose, stopHold]);

  const startHold = () => {
    if (busy || wipeDone) return;
    stopHold();
    holdStartRef.current = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - holdStartRef.current) / 1500) * 100));
      setHoldPct(pct);
      if (pct >= 100) {
        stopHold();
        void executeReset();
      }
    }, 35);
  };

  if (!open || typeof document === "undefined") return null;

  const typedOk = confirmText.trim().toUpperCase() === "RESET";
  const countSummary =
    counts.lights === null || counts.remotes === null
      ? (isZh ? "正在读取当前设备数量..." : "Checking current devices...")
      : isZh
      ? `将清除 ${counts.lights} 个灯光分区 · ${counts.remotes} 支遥控器`
      : `Will clear ${counts.lights} Light Zones · ${counts.remotes} Remotes`;

  return createPortal(
    <div
      className="fixed inset-0 z-[2147483610] flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-md"
      onClick={() => { if (!busy) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-reset-day-zero-modal="1"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border border-cyan-500/40 dark:border-cyan-400/35 bg-white dark:bg-slate-900 backdrop-blur-2xl shadow-2xl p-4 sm:p-5 space-y-3.5 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2 tracking-tight">
              <RotateCcw size={18} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
              <span>{isZh ? "恢复新机初始状态" : "Reset to Day Zero"}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {isZh
                ? "选择软重置（保留 Wi-Fi 与射频引脚）或完全出厂擦除。"
                : "Choose soft reset (keeps Wi-Fi & radio pins) or full factory wipe."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={isZh ? "关闭" : "Close"}
            className="h-9 w-9 rounded-full border border-slate-300/70 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {wipeDone ? (
          <div className="rounded-2xl border border-amber-500/45 bg-amber-500/12 p-4 space-y-2 text-xs">
            <div className="font-extrabold flex items-center gap-2 text-amber-950 dark:text-amber-100">
              <CheckCircle2 size={16} />
              <span>{isZh ? "网关正在重启至配网热点" : "Hub rebooting to setup Wi-Fi AP"}</span>
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
              {isZh
                ? "等待约 10 秒后，手机连接热点 MiBoxer-Hub-XXXXXX（或 ESPXXXXXX，密码 milightHub），并打开 http://192.168.4.1 重新配网。"
                : "Wait about 10 seconds, join Wi-Fi AP MiBoxer-Hub-XXXXXX (or ESPXXXXXX, password milightHub), and open http://192.168.4.1."}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2.5">
              <button
                type="button"
                data-reset-mode="soft_day_zero"
                onClick={() => setMode("soft_day_zero")}
                className={`w-full text-left rounded-2xl border p-3.5 transition cursor-pointer ${
                  mode === "soft_day_zero"
                    ? "border-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 ring-1 ring-cyan-500/50 text-slate-900 dark:text-slate-50"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold">
                    🧹 {isZh ? "重置设备与遥控器（保留 Wi-Fi 与射频引脚）" : "Reset Devices & Remotes to Day Zero"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-700 text-white shrink-0">
                    {isZh ? "推荐" : "Recommended"}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-1">
                  {isZh
                    ? "清空全部灯光分区、别名、遥控器、/remotes.bak 与状态缓存；保留 Wi-Fi、主机名与 PAN211x 引脚（约 2 秒）。"
                    : "Clears all light zones, aliases, remotes, /remotes.bak, and cached states while keeping Wi-Fi, hostname, and radio pins (< 2s)."}
                </p>
                <div className="mt-1.5 text-[11px] font-mono font-bold text-cyan-900 dark:text-cyan-200 tabular-nums">
                  {countSummary}
                </div>
              </button>

              <button
                type="button"
                data-reset-mode="factory_wipe"
                onClick={() => setMode("factory_wipe")}
                className={`w-full text-left rounded-2xl border p-3.5 transition cursor-pointer ${
                  mode === "factory_wipe"
                    ? "border-amber-600 bg-amber-50 dark:bg-amber-950/60 ring-1 ring-amber-500/50 text-slate-900 dark:text-slate-50"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100"
                }`}
              >
                <div className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{isZh ? "完全恢复出厂设置（擦除 Wi-Fi 并重启至热点）" : "Full Factory Wipe (Erase Wi-Fi & Reboot to Setup AP)"}</span>
                </div>
                <p className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-1">
                  {isZh
                    ? "删除全部配置与 Wi-Fi 凭据，重启进入 MiBoxer-Hub-XXXXXX（或 ESPXXXXXX）192.168.4.1 配网模式。"
                    : "Deletes /config.json, remotes, aliases, states, and NVS Wi-Fi credentials, then reboots into MiBoxer-Hub-XXXXXX (or ESPXXXXXX) at 192.168.4.1."}
                </p>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 p-3 space-y-2.5">
              <div className="text-[11.5px] font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
                <ShieldAlert size={14} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
                <span>
                  {isZh
                    ? "请输入 RESET 确认，或长按下方按钮 1.5 秒执行："
                    : "Type RESET to confirm, or press and hold the button below for 1.5s:"}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  data-reset-confirm-input="1"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="RESET"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 text-[16px] font-mono font-bold tracking-wider text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  data-reset-submit-btn="1"
                  disabled={!typedOk || busy}
                  onClick={() => void executeReset()}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-extrabold transition shrink-0 ${
                    typedOk && !busy
                      ? mode === "factory_wipe"
                        ? "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                        : "bg-cyan-700 hover:bg-cyan-800 text-white cursor-pointer"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                  }`}
                >
                  {busy
                    ? (isZh ? "正在执行..." : "Resetting...")
                    : mode === "factory_wipe"
                    ? (isZh ? "确认完全擦除" : "Confirm Factory Wipe")
                    : (isZh ? "确认重置" : "Confirm Reset")}
                </button>
              </div>

              <button
                type="button"
                data-reset-hold-btn="1"
                disabled={busy}
                onPointerDown={startHold}
                onPointerUp={stopHold}
                onPointerCancel={stopHold}
                onPointerLeave={stopHold}
                style={{ touchAction: "none", userSelect: "none" }}
                className="relative w-full min-h-[44px] rounded-xl border border-cyan-500/40 bg-white/90 dark:bg-slate-800 text-xs font-extrabold text-cyan-950 dark:text-cyan-100 overflow-hidden cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-cyan-600/25 dark:bg-cyan-400/28 transition-[width] duration-75"
                  style={{ width: `${holdPct}%` }}
                />
                <span className="relative z-10">
                  {holdPct > 0
                    ? (isZh ? `保持按住… ${holdPct}%` : `Keep holding… ${holdPct}%`)
                    : (isZh ? "按住 1.5 秒直接执行重置" : "Hold 1.5s to Confirm Reset")}
                </span>
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 px-3 py-2 text-xs font-bold text-amber-900 dark:text-amber-100">
                {errorMsg}
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
