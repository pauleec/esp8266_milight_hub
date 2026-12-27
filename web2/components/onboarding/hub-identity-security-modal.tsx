import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

interface HubIdentitySecurityModalProps {
  open: boolean;
  onClose: () => void;
}

const IPV4_RE = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

export const HubIdentitySecurityModal: React.FC<HubIdentitySecurityModalProps> = ({ open, onClose }) => {
  useModalDismiss(open, onClose);
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);
  const { settings } = useSettings();

  const [hostname, setHostname] = useState("miboxer-hub");
  const [authEnabled, setAuthEnabled] = useState(false);
  const [adminUser, setAdminUser] = useState("admin");
  const [adminPass, setAdminPass] = useState("");
  const [adminPassConfirm, setAdminPassConfirm] = useState("");
  const [staticIp, setStaticIp] = useState("");
  const [staticGw, setStaticGw] = useState("");
  const [staticMask, setStaticMask] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [okMsg, setOkMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    setOkMsg("");
    const apply = (s: any) => {
      setHostname(String(s?.hostname || "miboxer-hub").toLowerCase().replace(/[^a-z0-9-]/g, ""));
      const hasAuth = Boolean(s?.admin_password && String(s.admin_password).length > 0);
      setAuthEnabled(hasAuth);
      setAdminUser(String(s?.admin_username || "admin"));
      setAdminPass("");
      setAdminPassConfirm("");
      setStaticIp(String(s?.wifi_static_ip || ""));
      setStaticGw(String(s?.wifi_static_ip_gateway || ""));
      setStaticMask(String(s?.wifi_static_ip_netmask || ""));
    };
    apply(settings);
    fetch("/settings").then((r) => (r.ok ? r.json() : null)).then((s) => { if (s) apply(s); }).catch(() => {});
  }, [open]);

  if (!open) return null;

  const cleanHost = hostname.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/^-+|-+$/g, "") || "miboxer-hub";

  const handleSave = async () => {
    setErr("");
    setOkMsg("");
    const patch: Record<string, any> = {};
    if (cleanHost !== String(settings?.hostname || "")) {
      patch.hostname = cleanHost;
    }
    if (authEnabled) {
      if (adminPass || !settings?.admin_password) {
        if (!adminPass) {
          setErr(t("Enter an admin password or turn password protection off.", "请输入管理员密码或关闭密码保护。"));
          return;
        }
        if (adminPass !== adminPassConfirm) {
          setErr(t("Passwords do not match.", "两次输入的密码不一致。"));
          return;
        }
        patch.admin_username = adminUser.trim() || "admin";
        patch.admin_password = adminPass;
      } else if (adminUser.trim() !== String(settings?.admin_username || "")) {
        patch.admin_username = adminUser.trim() || "admin";
      }
    } else if (settings?.admin_password) {
      patch.admin_password = "";
    }

    const sIp = staticIp.trim();
    const sGw = staticGw.trim();
    const sMask = staticMask.trim();
    for (const [label, val] of [
      ["Static IP", sIp],
      ["Gateway", sGw],
      ["Netmask", sMask],
    ]) {
      if (val && !IPV4_RE.test(val)) {
        setErr(t(`Invalid ${label} address.`, `${label} 格式无效。`));
        return;
      }
    }
    if (sIp !== String(settings?.wifi_static_ip || "")) patch.wifi_static_ip = sIp;
    if (sGw !== String(settings?.wifi_static_ip_gateway || "")) patch.wifi_static_ip_gateway = sGw;
    if (sMask !== String(settings?.wifi_static_ip_netmask || "")) patch.wifi_static_ip_netmask = sMask;

    if (Object.keys(patch).length === 0) {
      setOkMsg(t("No changes needed.", "没有需要保存的更改。"));
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setOkMsg(t(`Saved. Access Hub at http://${cleanHost}.local`, `已保存。可通过 http://${cleanHost}.local 访问主机。`));
    } catch (e: any) {
      setErr(e?.message || t("Save failed", "保存失败"));
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div
      data-hub-identity-modal="1"
      className="fixed inset-0 z-[2147483633] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-500/35 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl p-4 space-y-3 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold">{t("Hub Name & Admin Security", "主机命名与安全密码")}</h3>
            <p className="text-slate-600 dark:text-slate-300">
              {t("Only changed fields update; Wi-Fi and radio pins stay intact.", "仅更新修改项，保留现有 Wi-Fi 与射频引脚。")}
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

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <label className="block space-y-1">
            <span className="font-extrabold">{t("Hub Hostname", "主机域名")}</span>
            <input
              type="text"
              data-hub-hostname-input="1"
              value={hostname}
              onChange={(e) => setHostname(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs font-mono"
            />
          </label>
          <div className="text-[11px] font-mono text-cyan-800 dark:text-cyan-200">
            http://{cleanHost}.local
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <label className="flex items-center justify-between gap-2 cursor-pointer min-h-[44px]">
            <span className="font-extrabold">{t("Enable Admin Password", "启用管理员登录密码")}</span>
            <input
              type="checkbox"
              data-hub-auth-toggle="1"
              checked={authEnabled}
              onChange={(e) => setAuthEnabled(e.target.checked)}
              className="h-5 w-5"
            />
          </label>
          {authEnabled && (
            <div className="space-y-2">
              <p className="text-[11px] text-amber-800 dark:text-amber-200 font-semibold">
                {t("Write down your password before saving.", "保存前请牢记或记录新密码。")}
              </p>
              <input
                type="text"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                placeholder={t("Username", "用户名")}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs"
              />
              <input
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder={t("New password", "新密码")}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs"
              />
              <input
                type="password"
                value={adminPassConfirm}
                onChange={(e) => setAdminPassConfirm(e.target.value)}
                placeholder={t("Confirm password", "确认密码")}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs"
              />
            </div>
          )}
        </div>

        <details className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
          <summary className="min-h-[36px] flex items-center font-extrabold cursor-pointer">
            {t("Optional Static IP (Advanced)", "可选静态 IP（高级）")}
          </summary>
          <div className="space-y-2 pt-2">
            <input
              type="text"
              value={staticIp}
              onChange={(e) => setStaticIp(e.target.value)}
              placeholder={t("Static IP (e.g. 192.168.1.50)", "静态 IP（例如 192.168.1.50）")}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs font-mono"
            />
            <input
              type="text"
              value={staticGw}
              onChange={(e) => setStaticGw(e.target.value)}
              placeholder={t("Gateway (e.g. 192.168.1.1)", "网关（例如 192.168.1.1）")}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs font-mono"
            />
            <input
              type="text"
              value={staticMask}
              onChange={(e) => setStaticMask(e.target.value)}
              placeholder={t("Netmask (e.g. 255.255.255.0)", "子网掩码（例如 255.255.255.0）")}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base sm:text-xs font-mono"
            />
          </div>
        </details>

        {err && <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 font-bold text-rose-800 dark:text-rose-200">{err}</div>}
        {okMsg && <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-bold text-emerald-800 dark:text-emerald-200">{okMsg}</div>}

        <button
          type="button"
          data-hub-identity-save-btn="1"
          disabled={busy}
          onClick={handleSave}
          className="w-full min-h-[44px] rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold cursor-pointer"
        >
          {busy ? t("Saving...", "保存中...") : t("Save Hub Identity & Security", "保存主机名称与安全设置")}
        </button>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
};
