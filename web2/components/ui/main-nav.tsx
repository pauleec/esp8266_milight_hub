import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import * as React from "react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { NavLink, Link } from "@/components/ui/link";
import { Settings, Sun, Moon, Lightbulb, Gamepad2, Radio } from "lucide-react";
import { useSettings } from "@/lib/settings";
import { CRYSTAL_DOCK_BAR_CLS } from "@/lib/house-org-sync";

function ThemeSwitcher() {
  const { theme, toggleTheme } = useSettings();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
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
  const [hash, setHash] = useState<string>(() => (typeof window !== "undefined" ? window.location.hash : "#/dashboard"));

  useEffect(() => {
    const sync = () => setHash(window.location.hash || "#/dashboard");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const isRfTab = hash.startsWith("#/settings") && hash.includes("tab=rf");
  const isSettingsTab = hash.startsWith("#/settings") && !isRfTab;
  const isRemotesTab = hash.startsWith("#/remotes");
  const isDashTab = !isRemotesTab && !hash.startsWith("#/settings");

  return (
    <>
      {/* Top Bar: Compact 48px on phone, 60px on tablet/desktop */}
      <div className="w-full">
        <div className="flex h-12 md:h-15 items-center px-1 sm:px-3 justify-between gap-2">
          <div className="flex items-center min-w-0">
            <Link
              className="hover:text-slate-900 dark:hover:text-slate-100 text-slate-900 dark:text-slate-100 text-sm sm:text-lg font-extrabold truncate"
              href="#/dashboard"
            >
              {!isLoading && settings?.hostname && settings.hostname.trim().toLowerCase() !== "milight-hub"
                ? `MiLight Hub · ${settings.hostname.trim()}`
                : "MiLight Hub"}
            </Link>
            <nav
              className={cn(
                "hidden md:flex items-center space-x-5 lg:space-x-6 mx-6",
                className
              )}
              {...props}
            >
              <NavLink href="#/dashboard">Dashboard</NavLink>
              <NavLink href="#/remotes">Remotes</NavLink>
            </nav>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <Link
              href="#/settings"
              className="hidden md:inline-flex text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <Settings size={22} />
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Floating Crystal Glass Bottom Navigation Dock (< 768px) */}
      <nav
        aria-label="Mobile Navigation"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        className="md:hidden fixed bottom-2.5 inset-x-3 z-40 pointer-events-none flex justify-center"
      >
        <div
          data-no-i18n="1"
          className={`pointer-events-auto w-full max-w-md rounded-2xl px-2 py-1.5 grid grid-cols-4 gap-1 ${CRYSTAL_DOCK_BAR_CLS}`}
        >
          <a
            href="#/dashboard"
            className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10.5px] font-extrabold transition ${
              isDashTab
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Lightbulb size={16} className="mb-0.5" />
            <span>{isZh ? "灯光" : "Lights"}</span>
          </a>
          <a
            href="#/remotes"
            className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10.5px] font-extrabold transition ${
              isRemotesTab
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Gamepad2 size={16} className="mb-0.5" />
            <span>{isZh ? "遥控" : "Remotes"}</span>
          </a>
          <a
            href="#/settings?tab=rf"
            className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10.5px] font-extrabold transition ${
              isRfTab
                ? "bg-rose-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Radio size={16} className="mb-0.5" />
            <span>{isZh ? "抓包" : "RF Diag"}</span>
          </a>
          <a
            href="#/settings"
            className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10.5px] font-extrabold transition ${
              isSettingsTab
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Settings size={16} className="mb-0.5" />
            <span>{isZh ? "设置" : "Settings"}</span>
          </a>
        </div>
      </nav>
    </>
  );
}
