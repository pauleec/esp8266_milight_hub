import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import * as React from "react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/components/ui/link";
import { Settings, Sun, Moon, Lightbulb, Sliders, Radio, Palette, Wrench, Plus, Layers, RefreshCw, MapPin } from "lucide-react";
import { useSettings } from "@/lib/settings";
import { CRYSTAL_DOCK_BAR_CLS } from "@/lib/house-org-sync";

function ThemeSwitcher() {
  const { theme, toggleTheme } = useSettings();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="h-9 w-9 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
    >
      {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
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
    const sync = () => setHash(window.location.hash || "#/dashboard");
    const closeMenu = () => setToolsOpen(false);
    window.addEventListener("hashchange", sync);
    window.addEventListener("click", closeMenu);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("click", closeMenu);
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

  const fireHubAction = (act: string) => {
    setToolsOpen(false);
    const needsDash = ["add-zone", "add-group", "manage-areas", "setup-link", "catalog", "sync-hb", "refresh-all"].includes(act);
    if (needsDash && !hash.startsWith("#/dashboard")) {
      window.location.hash = act === "add-group" ? "#/dashboard?tab=groups" : "#/dashboard";
      setTimeout(() => window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: act })), 120);
      return;
    }
    window.dispatchEvent(new CustomEvent("mlrs-hub-cmd", { detail: act }));
  };

  const pillCls = (active: boolean) =>
    cn(
      "min-h-[36px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap",
      active
        ? "bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs border border-sky-300/70 dark:border-sky-700"
        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
    );

  return (
    <>
      <header className="w-full py-1.5 relative z-[5000] overflow-visible">
        <div className={`flex min-h-12 flex-wrap items-center px-3 py-1 justify-between gap-2.5 rounded-2xl overflow-visible ${CRYSTAL_DOCK_BAR_CLS}`}>
          {/* 1. LEFT: Brand & Tier Badge */}
          <div className="flex items-center gap-2 min-w-0">
            <Link href="#/dashboard" className="min-h-[36px] inline-flex items-center gap-2 hover:opacity-90 transition min-w-0">
              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider bg-rose-600 text-white shadow-2xs shrink-0">
                MIBOXER
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-teal-500/12 text-teal-800 dark:text-teal-200 border border-teal-500/30 truncate">
                💡 {isZh ? "灯光工坊" : "Lighting Studio"}
              </span>
            </Link>
            {customHost && (
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {customHost}
              </span>
            )}
          </div>

          {/* 2. CENTER: Primary Single-Page Navigation (Overview | Light Groups | Remote Setup | Stencil Studio) */}
          <nav
            className={cn(
              "flex items-center gap-1 p-1 rounded-xl bg-slate-100/95 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 overflow-x-auto max-w-full",
              className
            )}
            {...props}
          >
            <a href="#/dashboard" className={pillCls(isOverviewTab)}>
              <Lightbulb size={13.5} />
              <span>{isZh ? "总览" : "Overview"}</span>
            </a>
            <a href="#/remotes?view=studio" className={pillCls(isRemoteSetupTab)}>
              <Sliders size={13.5} />
              <span>{isZh ? "遥控器" : "Remotes"}</span>
            </a>
            <a href="#/remotes?view=stencils" className={pillCls(isStencilsTab)}>
              <Palette size={13.5} />
              <span>{isZh ? "贴膜" : "Stencils"}</span>
            </a>
          </nav>

          {/* 3. RIGHT: Page-Wide Color Guide + Setup & Tools ▾ + Language + Theme + Settings */}
          <div className="flex items-center gap-1.5 shrink-0 overflow-visible">
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              title={isZh ? "查看整页灯具光晕与遥控卡片颜色图例" : "Toggle page-wide Bulb Aura & Remote Card Color Guide"}
              className={cn(
                "min-h-[36px] px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap",
                guideOpen
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white/90 dark:bg-slate-800 border-slate-300/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400"
              )}
            >
              <span className="inline-flex items-center gap-0.5">
                <i className="w-1.5 h-1.5 rounded-full bg-cyan-500 inline-block" />
                <i className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block" />
                <i className="w-1.5 h-1.5 rounded-full bg-fuchsia-500 inline-block" />
                <i className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
              </span>
              <span className="hidden sm:inline">{isZh ? "图例" : "Guide"}</span>
            </button>

            <div className="relative overflow-visible" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                ref={toolsBtnRef}
                onClick={() => {
                  if (!toolsOpen && toolsBtnRef.current) {
                    const r = toolsBtnRef.current.getBoundingClientRect();
                    setToolsAnchor({
                      top: Math.round(r.bottom + 8),
                      right: Math.max(12, Math.round(window.innerWidth - r.right)),
                    });
                  }
                  setToolsOpen((v) => !v);
                }}
                className={cn(
                  "min-h-[36px] px-3.5 rounded-full text-xs font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap",
                  toolsOpen
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-slate-900"
                    : "bg-white/90 dark:bg-slate-800 border-slate-300/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-slate-400"
                )}
              >
                <Wrench size={12.5} className="text-rose-600 dark:text-rose-400" />
                <span>{isZh ? "工具 ▾" : "Tools ▾"}</span>
              </button>

              {toolsOpen && typeof document !== "undefined" && createPortal(
                <div
                  className="fixed inset-0 z-[99990]"
                  onClick={() => setToolsOpen(false)}
                >
                  <div className="fixed inset-0 bg-slate-950/25 backdrop-blur-[1.5px] lg:bg-transparent lg:backdrop-blur-none" />
                  <div
                    role="menu"
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      top: typeof window !== "undefined" && window.innerWidth >= 1024 ? `${toolsAnchor.top}px` : undefined,
                      right: typeof window !== "undefined" && window.innerWidth >= 1024 ? `${toolsAnchor.right}px` : undefined,
                    }}
                    className="fixed inset-x-3 top-[116px] sm:top-16 mx-auto max-w-lg max-h-[min(74dvh,540px)] sm:max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain lg:inset-x-auto lg:mx-0 lg:w-72 lg:max-h-[calc(100dvh-5.5rem)] rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl ring-1 ring-black/10 p-2.5 z-[99999] grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-1 text-xs"
                  >
                  <div className="sm:col-span-2 px-2.5 pt-1 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {isZh ? "灯具分区与房间配置" : "Zones & Areas Setup"}
                  </div>
                  <button type="button" onClick={() => fireHubAction("add-zone")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Plus size={13} className="text-teal-600" />
                    <span>{isZh ? "新建 / 配对灯具分区" : "Add & Pair Bulb Zone"}</span>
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
                    {isZh ? "遥控与射频工具" : "Remotes & RF Diagnostics"}
                  </div>
                  <button type="button" onClick={() => fireHubAction("add-remote")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>📡</span>
                    <span>{isZh ? "配对 / 添加遥控器" : "Pair / Add Remote"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("remote-doctor")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <span>🩺</span>
                    <span>{isZh ? "遥控器信号诊断" : "Remote Doctor Diagnostics"}</span>
                  </button>
                  <a href="#/settings?tab=rf" onClick={() => setToolsOpen(false)} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Radio size={13} className="text-rose-600" />
                    <span>{isZh ? "2.4 GHz 实时射频抓包" : "Live 2.4 GHz Packet Sniffer"}</span>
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
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${showTechIds ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-500"}`}>
                      {showTechIds ? (isZh ? "开" : "ON") : (isZh ? "简" : "OFF")}
                    </span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("refresh-all")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <RefreshCw size={12.5} />
                    <span>{isZh ? "刷新全部分区与遥控状态" : "Refresh Zones & Remotes"}</span>
                  </button>
                  <button type="button" onClick={() => fireHubAction("sync-hb")} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer text-violet-700 dark:text-violet-300">
                    <RefreshCw size={12.5} />
                    <span>{isZh ? "推送配置至 HA / Homebridge" : "Sync Homebridge / HA Discovery"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      const fn = (window as any).openStudioAboutStatusModal;
                      if (typeof fn === "function") {
                        fn({ platformName: "ESP32 Hub — Lighting Studio", hubIp: window.location.host || "192.168.7.121", isZh });
                      } else {
                        window.location.hash = "#/settings";
                      }
                    }}
                    className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <span>ℹ️</span>
                    <span>{isZh ? "关于与网关运行状态" : "About & Hub Status"}</span>
                  </button>
                  <a href="#/settings" onClick={() => setToolsOpen(false)} className="w-full text-left min-h-[38px] px-3 py-2 rounded-xl font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <Settings size={13} />
                    <span>{isZh ? "网关硬件与 MQTT 设置" : "Hub Hardware & MQTT Settings"}</span>
                  </a>
                </div>
                </div>,
                document.body
              )}
            </div>

            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>

        {/* Page-Wide Unified Color Guide Drawer (Covers BOTH Bulb Zone Auras AND Remote Card Roles!) */}
        {guideOpen && (
          <div className="mt-1.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-3 shadow-lg text-xs grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="font-extrabold text-slate-800 dark:text-slate-100">
                💡 {isZh ? "1. 灯具磁贴光晕与模式" : "1. Lighting Zone Tile Auras"}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300/60 text-amber-800 dark:text-amber-200 font-bold">CCT (2700K–6500K)</span>
                <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-300/60 text-rose-800 dark:text-rose-200 font-bold">RGB+Sat Color Aura</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300/60 text-slate-600 dark:text-slate-300 font-bold">Muted Slate = Powered OFF</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="font-extrabold text-slate-800 dark:text-slate-100">
                🎛️ {isZh ? "2. 遥控面板与贴膜卡片角色" : "2. Remote & Stencil Card Roles"}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/50 text-amber-900 dark:text-amber-200 font-bold">★ Zone Master / RF Relay</span>
                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/50 text-sky-900 dark:text-sky-200 font-bold">📡 Physical RF Remote</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-400/50 text-indigo-900 dark:text-indigo-200 font-bold">◈ Printed Hardware Stencil</span>
                <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 border border-fuchsia-400/50 text-fuchsia-900 dark:text-fuchsia-200 font-bold">⚡ Virtual Smart Panel</span>
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
