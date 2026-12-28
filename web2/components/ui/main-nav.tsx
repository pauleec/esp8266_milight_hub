import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/components/ui/link";
import { Settings, Sun, Moon, Lightbulb, Sliders, Radio, Palette, Wrench, Plus, Layers, RefreshCw, MapPin } from "lucide-react";
import { useSettings } from "@/lib/settings";
import { CRYSTAL_DOCK_BAR_CLS } from "@/lib/house-org-sync";
import { ResetDayZeroModal } from "@/components/onboarding/reset-day-zero-modal";
import { BackupMigrateModal } from "@/components/onboarding/backup-migrate-modal";
import { SafeOtaModal } from "@/components/onboarding/safe-ota-modal";
import { HubIdentitySecurityModal } from "@/components/onboarding/hub-identity-security-modal";
import { Fut100BankModal } from "@/components/remotes/fut100-bank-modal";
import { useModalDismiss } from "@/components/ui/use-modal-dismiss";

function ThemeSwitcher() {
  const { theme, toggleTheme } = useSettings();
  return (
    <button
      type="button"
      data-theme-toggle="1"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] md:h-[34px] md:w-[34px] shrink-0 rounded-full inline-flex items-center justify-center bg-white/82 dark:bg-slate-900/80 border border-white/85 dark:border-cyan-400/35 shadow-xs text-cyan-900 hover:text-cyan-700 dark:text-cyan-100 dark:hover:text-white transition cursor-pointer"
    >
      {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}

export function MainNav({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  const { settings, isLoading } = useSettings();
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const [hash, setHash] = useState<string>(() => (typeof window !== "undefined" ? window.location.hash || "#/dashboard" : "#/dashboard"));
  const [toolsOpen, setToolsOpen] = useState<boolean>(false);
  const toolsBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const [toolsAnchor, setToolsAnchor] = useState<{ top: number; right: number }>({ top: 64, right: 16 });
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [guideCat, setGuideCat] = useState<"all" | "lights" | "remotes" | "bridge" | "care">("all");
  const [guideQ, setGuideQ] = useState<string>("");
  const [resetModalOpen, setResetModalOpen] = useState<boolean>(false);
  const [backupModalOpen, setBackupModalOpen] = useState<boolean>(false);
  const [otaModalOpen, setOtaModalOpen] = useState<boolean>(false);
  const [identityModalOpen, setIdentityModalOpen] = useState<boolean>(false);
  const [fut100ModalOpen, setFut100ModalOpen] = useState<boolean>(false);
  const [fut100Hex, setFut100Hex] = useState<string | null>(null);
  useModalDismiss(guideOpen, () => setGuideOpen(false));
  const [showTechIds, setShowTechIds] = useState<boolean>(() => {
    try { return localStorage.getItem("mlrs_show_tech_ids_v1") === "1"; } catch { return false; }
  });
  const toggleTechIds = () => {
    const next = !showTechIds;
    setShowTechIds(next);
    try { localStorage.setItem("mlrs_show_tech_ids_v1", next ? "1" : "0"); } catch {}
    window.dispatchEvent(new Event("mlrs-tech-ids-changed"));
  };

  useEffect(() => {
    const sync = () => {
      setHash(window.location.hash || "#/dashboard");
      setToolsOpen(false);
      setGuideOpen(false);
      setResetModalOpen(false);
      setBackupModalOpen(false);
      setIdentityModalOpen(false);
      setFut100ModalOpen(false);
      if (!document.querySelector('[data-safe-ota-uploading="1"]')) setOtaModalOpen(false);
    };
    const openReset = () => {
      setToolsOpen(false);
      setResetModalOpen(true);
    };
    const openBackup = () => {
      setToolsOpen(false);
      setGuideOpen(false);
      setBackupModalOpen(true);
    };
    const openOta = () => {
      setToolsOpen(false);
      setGuideOpen(false);
      setOtaModalOpen(true);
    };
    const openIdentity = () => {
      setToolsOpen(false);
      setGuideOpen(false);
      setIdentityModalOpen(true);
    };
    const openFut100 = (ev: Event) => {
      setToolsOpen(false);
      setGuideOpen(false);
      const det = (ev as CustomEvent)?.detail;
      setFut100Hex(det?.hexId ? String(det.hexId) : null);
      setFut100ModalOpen(true);
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("mlrs-open-reset-day-zero", openReset);
    window.addEventListener("mlrs-open-backup-migrate", openBackup);
    window.addEventListener("mlrs-open-safe-ota", openOta);
    window.addEventListener("mlrs-open-hub-identity", openIdentity);
    window.addEventListener("mlrs-open-fut100-banks", openFut100 as EventListener);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("mlrs-open-reset-day-zero", openReset);
      window.removeEventListener("mlrs-open-backup-migrate", openBackup);
      window.removeEventListener("mlrs-open-safe-ota", openOta);
      window.removeEventListener("mlrs-open-hub-identity", openIdentity);
      window.removeEventListener("mlrs-open-fut100-banks", openFut100 as EventListener);
    };
  }, []);

  const isRfTab = hash.startsWith("#/settings") && hash.includes("tab=rf");
  const isSettingsTab = hash.startsWith("#/settings") && !isRfTab;
  const isStencilsTab = hash.includes("view=stencils");
  const isGroupsTab = hash.startsWith("#/dashboard") && hash.includes("tab=groups");
  const isRemoteSetupTab = hash.includes("view=studio") || (hash.startsWith("#/remotes") && !isStencilsTab);
  const isOverviewTab = !isSettingsTab && !isRfTab && !isStencilsTab && !isRemoteSetupTab;

  const customHost =
    !isLoading && settings?.hostname && settings.hostname.trim().toLowerCase() !== "milight-hub"
      ? settings.hostname.trim()
      : null;

  const fireHubAction = (act: string | { action: string; [k: string]: any }) => {
    setToolsOpen(false);
    setGuideOpen(false);
    const key = typeof act === "string" ? act : act.action;
    const needsDash = ["add-zone", "add-group", "manage-areas", "setup-link", "catalog", "sync-hb", "refresh-all"].includes(key);
    const needsRem = key === "open-day2-remote" || key === "replace-remote";
    if (needsRem && !hash.startsWith("#/remotes")) {
      const qStr = key === "replace-remote"
        ? "?replace=1"
        : (typeof act === "object" && act.tab ? `?day2=${encodeURIComponent(String(act.tab))}` : "");
      window.location.hash = `#/remotes${qStr}`;
      setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: act })), 180);
      return;
    }
    if (needsDash && !hash.startsWith("#/dashboard")) {
      window.location.hash = key === "add-group" ? "#/dashboard?tab=groups" : "#/dashboard";
      setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: act })), 140);
      return;
    }
    window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: act }));
  };

  const guidedCats = [
    { id: "all" as const, icon: "✨", en: "All", zh: "全部" },
    { id: "lights" as const, icon: "💡", en: "Lights, Strips & Switches", zh: "灯具、灯带与开关" },
    { id: "remotes" as const, icon: "🎛️", en: "Remotes & Wall Dimmers", zh: "遥控与墙面调光" },
    { id: "bridge" as const, icon: "🏠", en: "Smart Bridge & Scenes", zh: "智能桥接与场景" },
    { id: "care" as const, icon: "🛡️", en: "Hub Care", zh: "主机维护" },
  ];

  const guidedRecipes = [
    { cat: "lights", icon: "💡", en: "Pair Bulb or Downlight", zh: "配对球泡或筒灯", kw: "bulb downlight rgb cct", run: () => fireHubAction({ action: "add-zone", recipe: "bulb" }) },
    { cat: "lights", icon: "〰️", en: "Pair LED Strip Controller", zh: "配对 LED 灯带控制器", kw: "strip fut035 fut036 fut037 fut038 fut039 wl5", run: () => fireHubAction({ action: "add-zone", recipe: "strip" }) },
    { cat: "lights", icon: "🔌", en: "Pair 230V Switch (ESR2)", zh: "配对 230V 双路开关 (ESR2)", kw: "esr2 relay switch 230v", run: () => fireHubAction({ action: "add-zone", recipe: "esr2" }) },
    { cat: "lights", icon: "🎚️", en: "Pair AC Triac Dimmer (TRI-C1)", zh: "配对可控硅调光器 (TRI-C1)", kw: "tri-c1 triac dimmer", run: () => fireHubAction({ action: "add-zone", recipe: "tri_c1" }) },
    { cat: "lights", icon: "🪄", en: "Adopt Light From Existing Remote", zh: "从已有遥控器接管灯具", kw: "adopt zero power cycle existing", run: () => fireHubAction({ action: "add-zone", recipe: "adopt" }) },
    { cat: "lights", icon: "🔗", en: "Unlink / Move Light (5×)", zh: "解绑或迁移灯具 (5×)", kw: "unlink unpair move 5x", run: () => fireHubAction({ action: "add-zone", recipe: "unlink" }) },
    { cat: "lights", icon: "🔢", en: "FUT100 Multi-Zone Bank (01–99) Mapper", zh: "FUT100 多分区组 (01–99) 映射", kw: "fut100 100 zone bank high strip", run: () => { setGuideOpen(false); setFut100Hex(null); setFut100ModalOpen(true); } },
    { cat: "lights", icon: "🌈", en: "SPI Pixel Remotes (B6/C6/C9/C10) Guide", zh: "SPI 幻彩遥控器说明 (B6/C6/C9/C10)", kw: "spi b6 c6 c9 c10 pixel addressable", run: () => { setGuideOpen(false); try { localStorage.removeItem("mlrs_day_zero_dismissed_v1"); } catch {} window.location.hash = "#/dashboard?guide=1&spi=1"; window.setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: { action: "add-remote", spi: true } })), 180); } },
    { cat: "remotes", icon: "📡", en: "Pair New Remote / In-Wall Switch", zh: "配对新遥控器或暗装开关", kw: "remote pair push esr2t k0s b8", run: () => fireHubAction("add-remote") },
    { cat: "remotes", icon: "🗺️", en: "Re-Map Saved Remote Zones", zh: "重新映射已保存遥控分区", kw: "remap zone edit remote", run: () => fireHubAction({ action: "open-day2-remote", tab: "remap" }) },
    { cat: "remotes", icon: "🔀", en: "Switch Remote Purpose", zh: "切换遥控器用途模式", kw: "purpose hybrid studio lighting", run: () => fireHubAction({ action: "open-day2-remote", tab: "purpose" }) },
    { cat: "remotes", icon: "🔒", en: "Child-Lock & Tap Gestures", zh: "童锁与双击手势设置", kw: "child lock gesture double triple tap", run: () => fireHubAction({ action: "open-day2-remote", tab: "controls" }) },
    { cat: "remotes", icon: "🛡️", en: "Fail-Safe Wall Switch Guide", zh: "离线直控墙面开关方案", kw: "failsafe shadow wall switch", run: () => fireHubAction({ action: "open-day2-remote", tab: "failsafe" }) },
    { cat: "remotes", icon: "🔁", en: "Replace Physical Remote", zh: "替换或升级实体遥控器", kw: "replace swap broken upgrade hex", run: () => fireHubAction({ action: "replace-remote" }) },
    { cat: "remotes", icon: "🩺", en: "Remote & RF Doctor", zh: "遥控器与射频诊断医生", kw: "doctor sniffer rf diagnostic", run: () => { setGuideOpen(false); window.location.hash = "#/sniffer"; } },
    { cat: "bridge", icon: "🔗", en: "Connect HA / Homebridge Bridge", zh: "连接 HA / Homebridge 智能桥接", kw: "mqtt home assistant homebridge bridge", run: () => { setGuideOpen(false); window.location.hash = "#/settings?tab=mqtt&guided=1"; } },
    { cat: "bridge", icon: "🚀", en: "Promote Remotes to Studio", zh: "推送遥控器至 Studio", kw: "promote studio ready remotes", run: () => { setGuideOpen(false); window.location.hash = "#/remotes"; } },
    { cat: "bridge", icon: "✨", en: "Create Multi-Light Zone Group", zh: "创建多灯分区群组", kw: "group zone multi scene", run: () => fireHubAction("add-group") },
    { cat: "care", icon: "📶", en: "Dual-Radio & RF Diagnostics", zh: "双射频与诊断信息", kw: "radio rf pan211 nrf24 diagnostics", run: () => { setGuideOpen(false); window.location.hash = "#/settings?tab=rf"; } },
    { cat: "care", icon: "💾", en: "Backup, Restore & Migrate Hub", zh: "备份、恢复与跨硬件迁移", kw: "backup restore migrate pan211 nrf24", run: () => { setGuideOpen(false); setBackupModalOpen(true); } },
    { cat: "care", icon: "⬆️", en: "Safe Firmware Update (OTA)", zh: "安全固件更新 (OTA)", kw: "ota firmware update upgrade bin", run: () => { setGuideOpen(false); setOtaModalOpen(true); } },
    { cat: "care", icon: "🏷️", en: "Rename Hub & Admin Security", zh: "主机命名与安全密码", kw: "hostname rename password security static ip wifi", run: () => { setGuideOpen(false); setIdentityModalOpen(true); } },
    { cat: "care", icon: "🔄", en: "Reset to Day Zero", zh: "恢复新机初始状态", kw: "reset day zero wipe", run: () => { setGuideOpen(false); setResetModalOpen(true); } },
    { cat: "care", icon: "ℹ️", en: "About & Firmware Version", zh: "关于与固件版本", kw: "about firmware version heap", run: () => { setGuideOpen(false); window.location.hash = "#/settings?tab=about"; } },
  ];
  const filteredRecipes = guidedRecipes.filter((r) => {
    if (guideCat !== "all" && r.cat !== guideCat) return false;
    const q = guideQ.trim().toLowerCase();
    if (!q) return true;
    return `${r.en} ${r.zh} ${r.kw}`.toLowerCase().includes(q);
  });

  const pillCls = (active: boolean) =>
    cn(
      "min-h-[38px] md:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap",
      active
        ? "bg-white dark:bg-slate-800 text-cyan-800 dark:text-cyan-200 shadow-xs border border-cyan-400/70 dark:border-cyan-500/60"
        : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white"
    );

  return (
    <>
      <header className="w-full py-1 relative z-[5000] overflow-visible">
        <div className={`flex min-h-[46px] flex-nowrap md:flex-wrap items-center px-2 sm:px-3 py-1 justify-between gap-1.5 sm:gap-2 rounded-2xl overflow-visible ${CRYSTAL_DOCK_BAR_CLS}`}>
          {/* 1. LEFT: Official MiBOXER® Website Vector Wordmark in Frosted 3D Glass Capsule + Glacier Teal Studio Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            <Link href="#/dashboard" className="min-h-[34px] inline-flex items-center gap-1.5 sm:gap-2 hover:opacity-95 transition min-w-0 shrink-0">
              <span
                aria-label="MiBOXER"
                className="inline-flex items-center justify-center px-2 sm:px-2.5 h-[34px] rounded-full bg-white/82 dark:bg-slate-900/78 border border-white/85 dark:border-cyan-400/35 lg-pill shrink-0"
              >
                <svg viewBox="0 0 136 30" className="h-[15px] min-[481px]:h-[19px] w-auto block" role="img" aria-label="MiBOXER®">
                  {/* Mi (signature crimson #e60012 / dark #ff2e3d) with flat horizontal bar dot over i */}
                  <path d="M4 23 V7 H8.2 L13 15.6 L17.8 7 H22 V23 H18.4 V12.6 L14.1 20 H11.9 L7.6 12.6 V23 Z" fill="var(--mbx-red, #e60012)" />
                  <rect x="25.2" y="7" width="5.2" height="2.7" rx="0.5" fill="var(--mbx-red, #e60012)" />
                  <rect x="26" y="11.4" width="3.6" height="11.6" rx="0.4" fill="var(--mbx-red, #e60012)" />
                  {/* BO (obsidian charcoal #231815 / dark #f8fafc) */}
                  <path fillRule="evenodd" d="M34 7 H43.6 C47 7 49 8.7 49 11.4 C49 13.3 47.9 14.5 46.2 14.9 C48.2 15.3 49.5 16.8 49.5 19.1 C49.5 21.6 47.4 23 44 23 H34 Z M37.6 10.1 V13.6 H43.1 C44.6 13.6 45.4 12.9 45.4 11.8 C45.4 10.7 44.6 10.1 43.1 10.1 Z M37.6 16.3 V19.9 H43.5 C45.1 19.9 45.9 19.2 45.9 18.1 C45.9 16.9 45.1 16.3 43.5 16.3 Z" fill="var(--mbx-ink, #231815)" />
                  <path fillRule="evenodd" d="M61 6.7 C66.2 6.7 69.6 10.1 69.6 15 C69.6 19.9 66.2 23.3 61 23.3 C55.8 23.3 52.4 19.9 52.4 15 C52.4 10.1 55.8 6.7 61 6.7 Z M61 10 C57.9 10 56.1 12 56.1 15 C56.1 18 57.9 20 61 20 C64.1 20 65.9 18 65.9 15 C65.9 12 64.1 10 61 10 Z" fill="var(--mbx-ink, #231815)" />
                  {/* X: charcoal/white forward-slash (/) crossed by crimson lightning-bolt backslash (\) extending above cap & tapering below baseline */}
                  <path d="M73.2 23 L84.8 7 H89 L77.4 23 Z" fill="var(--mbx-ink, #231815)" />
                  <path d="M72.4 3.4 L77.6 3.4 L81.5 12.8 L84.2 11.7 L89.6 27.2 L80.2 16.6 L77.6 17.7 Z" fill="var(--mbx-red, #e60012)" />
                  {/* ER (angled right cuts + extended sweeping R tail) + ® */}
                  <path d="M92.5 7 H106.8 L105.4 10.2 H96.1 V13.4 H104.8 L103.5 16.5 H96.1 V19.8 H106.8 L105.4 23 H92.5 Z" fill="var(--mbx-ink, #231815)" />
                  <path fillRule="evenodd" d="M109.5 7 H119.4 C123.1 7 125.2 8.9 125.2 12.1 C125.2 14.5 123.8 16.2 121.3 16.8 L127.4 23 H122.4 L117.4 17.2 H113.1 V23 H109.5 Z M113.1 10.1 H118.9 C120.7 10.1 121.6 10.9 121.6 12.1 C121.6 13.4 120.7 14.2 118.9 14.2 H113.1 Z" fill="var(--mbx-ink, #231815)" />
                  <circle cx="131" cy="9.2" r="3.2" fill="none" stroke="var(--mbx-ink, #231815)" strokeWidth="0.9" />
                  <text x="131" y="11.1" textAnchor="middle" fontSize="5.2" fontWeight="800" fill="var(--mbx-ink, #231815)">R</text>
                </svg>
              </span>
              <span className="hidden min-[481px]:inline-flex px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-extrabold bg-cyan-500/12 text-cyan-900 dark:text-cyan-100 border border-cyan-500/35 truncate">
                💡 {isZh ? "灯光工坊" : "Lighting Studio"}
              </span>
            </Link>
            {customHost && (
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-white/70 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-cyan-500/25">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {customHost}
              </span>
            )}
          </div>

          {/* 2. CENTER: Primary Single-Page Navigation (Hidden on <md mobile where Sticky Bottom Thumb Rail owns nav) */}
          <nav
            className={cn(
              "hidden md:flex items-center gap-1 p-1 rounded-xl bg-white/75 dark:bg-slate-900/80 border border-cyan-500/25 dark:border-cyan-400/20 overflow-x-auto max-w-full",
              className
            )}
            {...props}
          >
            <a href="#/dashboard" className={pillCls(isOverviewTab)}>
              <Lightbulb size={13.5} />
              <span>{isZh ? "灯光" : "Lights"}</span>
            </a>
            <a href="#/remotes?view=studio" className={pillCls(isRemoteSetupTab)}>
              <Sliders size={13.5} />
              <span>{isZh ? "遥控器" : "Remotes"}</span>
            </a>
          </nav>

          {/* 3. RIGHT: Color Guide (md+) + Tools ▾ + Theme + Language */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 overflow-visible">
            <button
              type="button"
              data-guide-trigger="1"
              onClick={() => setGuideOpen((v) => !v)}
              title={isZh ? "打开引导操作与图例" : "Open Guided Actions & Legend"}
              aria-label={isZh ? "引导操作" : "Guide"}
              className={cn(
                "inline-flex min-h-[44px] md:min-h-[34px] md:h-[34px] px-2 sm:px-3 rounded-full text-xs font-bold border items-center gap-1 sm:gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0",
                guideOpen
                  ? "bg-cyan-700 text-white border-cyan-700"
                  : "bg-white/90 dark:bg-slate-800 border-cyan-500/30 dark:border-cyan-400/25 text-slate-700 dark:text-slate-100 hover:border-cyan-500"
              )}
            >
              <span className="inline-flex items-center gap-0.5">
                <i className="w-1.5 h-1.5 rounded-full bg-cyan-500 inline-block" />
                <i className="w-1.5 h-1.5 rounded-full bg-sky-500 inline-block" />
                <i className="w-1.5 h-1.5 rounded-full bg-teal-500 inline-block" />
                <i className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
              </span>
              <span className="hidden min-[390px]:inline">{isZh ? "图例" : "Guide"}</span>
            </button>

            <div className="relative overflow-visible" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                ref={toolsBtnRef}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!toolsOpen && toolsBtnRef.current) {
                    const r = toolsBtnRef.current.getBoundingClientRect();
                    setToolsAnchor({
                      top: Math.round(r.bottom + 8),
                      right: Math.max(8, Math.round(window.innerWidth - r.right)),
                    });
                  }
                  setToolsOpen((v) => !v);
                }}
                style={{ touchAction: "manipulation" }}
                className={cn(
                  "min-h-[44px] md:min-h-[34px] md:h-[34px] px-2 min-[400px]:px-3 rounded-full text-xs font-extrabold border inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap shadow-xs shrink-0",
                  toolsOpen
                    ? "bg-cyan-800 text-white border-cyan-800"
                    : "bg-white/85 dark:bg-slate-900/80 border-white/85 dark:border-cyan-400/35 text-cyan-900 dark:text-cyan-100 hover:border-cyan-500"
                )}
              >
                <Wrench size={12.5} className="text-cyan-700 dark:text-cyan-300 shrink-0" />
                <span className="hidden min-[371px]:inline">{isZh ? "工具" : "Tools"}</span>
                <span className="text-[11px] opacity-75">▾</span>
              </button>

              {toolsOpen && typeof document !== "undefined" && createPortal(
                <div
                  className="fixed inset-0 z-[2147483599]"
                  style={{ touchAction: "manipulation" }}
                  onClick={() => setToolsOpen(false)}
                >
                  <div className="fixed inset-0 bg-slate-950/25 backdrop-blur-[1.5px] lg:bg-transparent lg:backdrop-blur-none" />
                  <div
                    role="menu"
                    onClick={(e) => e.stopPropagation()}
                    style={(() => {
                      const isLg = typeof window !== "undefined" && window.innerWidth >= 1024;
                      const vh = typeof window !== "undefined" ? window.innerHeight : 800;
                      const menuTop = isLg ? Math.min(toolsAnchor.top, Math.max(12, vh - 260)) : 56;
                      return {
                        top: `${menuTop}px`,
                        right: isLg ? `${toolsAnchor.right}px` : undefined,
                        maxHeight: `${Math.max(220, vh - menuTop - 12)}px`,
                        overflowY: "auto" as const,
                        zIndex: 2147483600,
                      };
                    })()}
                    className="fixed inset-x-2.5 sm:inset-x-3 mx-auto max-w-lg overscroll-contain lg:inset-x-auto lg:mx-0 lg:w-72 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl text-slate-900 dark:text-slate-100 shadow-2xl ring-1 ring-black/10 p-2.5 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-1 text-xs"
                  >
                  <div className="sm:col-span-2 px-2.5 pt-1 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {isZh ? "灯具分区与房间配置" : "Zones & Areas Setup"}
                  </div>
                  <button type="button" onClick={() => fireHubAction("add-zone")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Plus size={13} className="text-cyan-600" />
                    <span>{isZh ? "新建 / 配对灯具分区" : "Add & Pair Bulb Zone"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("add-group")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>✨</span>
                    <span>{isZh ? "+ 新建分区灯组" : "+ New Zone Group"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("manage-areas")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <MapPin size={13} className="text-sky-600" />
                    <span>{isZh ? "管理房间区域 (Areas)" : "Manage Rooms & Areas"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("setup-link")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>🔗</span>
                    <span>{isZh ? "切换卡片对码模式" : "Toggle Tile Pair/Unpair Mode"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("catalog")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>📚</span>
                    <span>{isZh ? "2.4 GHz 灯具目录 (130)" : "2.4 GHz Fixture Catalog (130)"}</span>
                  </button>

                  <div className="sm:col-span-2 my-1 border-t border-slate-200 dark:border-slate-800" />
                  <div className="sm:col-span-2 px-2.5 pt-0.5 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {isZh ? "遥控、贴膜与射频工具" : "Remotes, Stencils & RF"}
                  </div>
                  <a href="#/remotes?view=stencils" onClick={() => setToolsOpen(false)} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-cyan-800 dark:text-cyan-200">
                    <Palette size={13} className="text-cyan-600 dark:text-cyan-300" />
                    <span>{isZh ? "智能贴膜工作台" : "Smart Stencils"}</span>
                  </a>
                  <button type="button" onClick={() => fireHubAction("add-remote")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>📡</span>
                    <span>{isZh ? "配对 / 添加遥控器" : "Pair / Add Remote"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("remote-doctor")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>🩺</span>
                    <span>{isZh ? "遥控器信号诊断" : "Remote Doctor Diagnostics"}</span>
                  </button>
                  <a href="#/settings?tab=rf" onClick={() => setToolsOpen(false)} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Radio size={13} className="text-cyan-600 dark:text-cyan-300" />
                    <span>{isZh ? "2.4 GHz 实时射频抓包" : "Live 2.4 GHz Packet Sniffer"}</span>
                  </a>
                  <a href="#/settings?tab=rf&validator=1" onClick={() => setToolsOpen(false)} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-cyan-800 dark:text-cyan-200">
                    <span>🧪</span>
                    <span>{isZh ? "实体遥控按键逐键实验室校验" : "Physical Remote RF Button Validator"}</span>
                  </a>

                  <div className="sm:col-span-2 my-1 border-t border-slate-200 dark:border-slate-800" />
                  <div className="sm:col-span-2 px-2.5 pt-0.5 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {isZh ? "同步与网关设置" : "Sync & System"}
                  </div>
                  <button
                    type="button"
                    onClick={toggleTechIds}
                    className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>🔍 {isZh ? "显示 Hex 与通道编码" : "Detailed View (Hex & IDs)"}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${showTechIds ? "bg-emerald-700 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"}`}>
                      {showTechIds ? (isZh ? "开" : "ON") : (isZh ? "简" : "OFF")}
                    </span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("refresh-all")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <RefreshCw size={12.5} />
                    <span>{isZh ? "刷新全部分区与遥控状态" : "Refresh Zones & Remotes"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("sync-hb")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-cyan-700 dark:text-cyan-300">
                    <RefreshCw size={12.5} />
                    <span>{isZh ? "推送配置至 HA / Homebridge" : "Sync Homebridge / HA Discovery"}</span>
                  </button>
                  <a
                    href="#/settings?tab=about"
                    onClick={() => setToolsOpen(false)}
                    className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <span>ℹ️</span>
                    <span>{isZh ? "关于与网关运行状态" : "About & Hub Status"}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      try { localStorage.removeItem("mlrs_day_zero_dismissed_v1"); } catch {}
                      window.location.hash = "#/dashboard?guide=1";
                      window.setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "open-day-zero" })), 140);
                    }}
                    className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-cyan-800 dark:text-cyan-200"
                  >
                    <span>🧭</span>
                    <span>{isZh ? "新机引导设置向导" : "Guided Setup"}</span>
                  </button>
                  <a href="#/settings?tab=network" onClick={() => setToolsOpen(false)} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Settings size={13} />
                    <span>{isZh ? "网关硬件与 MQTT 设置" : "Hub Hardware & MQTT Settings"}</span>
                  </a>
                  <button
                    type="button"
                    data-tools-reset-day-zero="1"
                    onClick={() => {
                      setToolsOpen(false);
                      setResetModalOpen(true);
                    }}
                    className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-amber-800 dark:text-amber-300"
                  >
                    <span>🔄</span>
                    <span>{isZh ? "恢复新机初始状态..." : "Reset to Day Zero..."}</span>
                  </button>
                </div>
                </div>,
                document.body
              )}
            </div>

            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </div>

        {/* Evergreen Searchable Guided Actions Recipe Drawer */}
        {guideOpen && (
          <div
            data-guided-actions-drawer="1"
            role="dialog"
            aria-label={isZh ? "引导操作" : "Guided Actions"}
            className="mt-1.5 rounded-2xl border border-cyan-500/30 dark:border-cyan-400/25 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl p-3 pb-28 md:pb-3 max-h-[calc(100dvh-76px)] overflow-y-auto shadow-xl text-xs space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                  {isZh ? "引导操作" : "Guided Actions"}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {isZh ? "搜索或按分类启动分步向导" : "Search or pick a recipe to launch a step-by-step wizard"}
                </div>
              </div>
              <button
                type="button"
                aria-label={isZh ? "关闭引导操作" : "Close Guided Actions"}
                onClick={() => setGuideOpen(false)}
                className="min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <input
              type="search"
              data-guided-actions-search="1"
              value={guideQ}
              onChange={(e) => setGuideQ(e.target.value)}
              placeholder={isZh ? "搜索灯带、ESR2、TRI-C1、接管、遥控器..." : "Search strips, ESR2, TRI-C1, adopt, remotes..."}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />

            <div className="flex flex-wrap gap-1.5">
              {guidedCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  data-guided-cat={c.id}
                  onClick={() => setGuideCat(c.id)}
                  className={cn(
                    "min-h-[44px] px-3 rounded-full text-xs font-extrabold border inline-flex items-center gap-1 cursor-pointer transition",
                    guideCat === c.id
                      ? "bg-cyan-700 text-white border-cyan-700"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                  )}
                >
                  <span>{c.icon}</span>
                  <span>{isZh ? c.zh : c.en}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-[44vh] overflow-y-auto">
              {filteredRecipes.map((r) => (
                <button
                  key={r.en}
                  type="button"
                  data-guided-recipe={r.en}
                  onClick={r.run}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-950/60 hover:border-cyan-500/60 text-left flex items-center gap-2 cursor-pointer transition"
                >
                  <span className="text-base shrink-0">{r.icon}</span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">{isZh ? r.zh : r.en}</span>
                </button>
              ))}
              {filteredRecipes.length === 0 && (
                <div className="sm:col-span-2 lg:col-span-3 py-4 text-center text-slate-500">
                  {isZh ? "没有匹配的向导配方" : "No matching guided recipes"}
                </div>
              )}
            </div>

            <details className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <summary className="min-h-[44px] flex items-center cursor-pointer font-extrabold text-slate-700 dark:text-slate-200">
                {isZh ? "查看颜色与角色图例" : "Show Color & Role Legend"}
              </summary>
              <div className="flex flex-wrap gap-2 pb-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300/60 text-amber-800 dark:text-amber-200 font-bold">CCT (2700K–6500K)</span>
                <span className="px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-300/60 text-cyan-800 dark:text-cyan-200 font-bold">RGB+Sat</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300/60 text-slate-600 dark:text-slate-300 font-bold">{isZh ? "灰色 = 已关" : "Slate = OFF"}</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/50 text-sky-900 dark:text-sky-200 font-bold">{isZh ? "物理遥控" : "Physical RF"}</span>
                <span className="px-2 py-0.5 rounded-md bg-teal-500/15 border border-teal-400/50 text-teal-900 dark:text-teal-200 font-bold">{isZh ? "虚拟面板" : "Virtual Panel"}</span>
              </div>
            </details>

            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                {isZh ? "想重新检查射频、遥控与灯具？" : "Want to revisit the first-run setup checklist?"}
              </span>
              <button
                type="button"
                data-reopen-day-zero="1"
                onClick={() => {
                  setGuideOpen(false);
                  try { localStorage.removeItem("mlrs_day_zero_dismissed_v1"); } catch {}
                  window.location.hash = "#/dashboard?guide=1";
                  window.setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: "open-day-zero" })), 140);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold cursor-pointer transition whitespace-nowrap"
              >
                {isZh ? "重新打开初始清单" : "Re-open Day-Zero Checklist"}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Sticky Bottom Thumb Rail (<768px) — Mobbin Google Home / Hue Pattern */}
      <div
        role="navigation"
        aria-label={isZh ? "底部主导航" : "Primary mobile navigation"}
        className="md:hidden fixed bottom-0 inset-x-0 z-[5000] px-2.5 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] backdrop-blur-2xl backdrop-saturate-180 bg-white/96 dark:bg-slate-950/96 border-t border-cyan-500/30 dark:border-cyan-400/25 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.22)]"
      >
        <div className="grid grid-cols-3 gap-1 max-w-md mx-auto">
          <a
            href="#/dashboard"
            className={cn(
              "min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-extrabold transition",
              isOverviewTab
                ? "bg-cyan-600/14 dark:bg-cyan-400/18 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35"
                : "text-slate-600 dark:text-slate-300"
            )}
          >
            <Lightbulb size={17} />
            <span>{isZh ? "灯光" : "Lights"}</span>
          </a>
          <a
            href="#/remotes?view=studio"
            className={cn(
              "min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-extrabold transition",
              isRemoteSetupTab || isStencilsTab
                ? "bg-cyan-600/14 dark:bg-cyan-400/18 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35"
                : "text-slate-600 dark:text-slate-300"
            )}
          >
            <Sliders size={17} />
            <span>{isZh ? "遥控器" : "Remotes"}</span>
          </a>
          <a
            href="#/settings"
            className={cn(
              "min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-extrabold transition",
              isSettingsTab || isRfTab
                ? "bg-cyan-600/14 dark:bg-cyan-400/18 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35"
                : "text-slate-600 dark:text-slate-300"
            )}
          >
            <Settings size={17} />
            <span>{isZh ? "设置" : "Setup"}</span>
          </a>
        </div>
      </div>
      <ResetDayZeroModal open={resetModalOpen} onClose={() => setResetModalOpen(false)} />
      <BackupMigrateModal open={backupModalOpen} onClose={() => setBackupModalOpen(false)} />
      <SafeOtaModal open={otaModalOpen} onClose={() => setOtaModalOpen(false)} />
      <HubIdentitySecurityModal open={identityModalOpen} onClose={() => setIdentityModalOpen(false)} />
      <Fut100BankModal open={fut100ModalOpen} onClose={() => setFut100ModalOpen(false)} initialHex={fut100Hex} />
    </>
  );
}
