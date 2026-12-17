import React, { useEffect, useState } from "react";
import { Lightbulb, Sliders } from "lucide-react";
import { SmartLightingStudio } from "@/components/light/smart-lighting-studio";
import { useI18n } from "@/lib/i18n";
import RemotesPage from "./remotes";

export function Dashboard() {
  const { lang } = useI18n();
  const isZh = lang === "zh-CN";
  const [workbenchExpanded, setWorkbenchExpanded] = useState(false);
  const [isXlDesktop, setIsXlDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : true
  );
  const [mobilePane, setMobilePane] = useState<"lights" | "remotes">("lights");
  const [isGroupsTab, setIsGroupsTab] = useState<boolean>(() =>
    typeof window !== "undefined" && window.location.hash.includes("tab=groups")
  );

  useEffect(() => {
    const onHash = () => setIsGroupsTab(window.location.hash.includes("tab=groups"));
    const onResize = () => setIsXlDesktop(window.innerWidth >= 1280);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="space-y-2">
      {/* Mobile & Tablet (<1280px) Fast Pane Switcher — keeps Lighting Tiles clean & prevents dual-mount socket storms */}
      {!isXlDesktop && (
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/95 dark:bg-slate-900/90 border border-slate-200/85 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMobilePane("lights")}
            className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              mobilePane === "lights"
                ? "bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-xs border border-sky-300/70 dark:border-sky-700"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Lightbulb size={14} />
            <span>{isZh ? "灯光与群组控制" : "Lighting & Groups"}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("remotes")}
            className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              mobilePane === "remotes"
                ? "bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs border border-indigo-300/70 dark:border-indigo-700"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Sliders size={14} />
            <span>{isZh ? "遥控面板总览" : "Remote Cockpit"}</span>
          </button>
        </div>
      )}

      <div
        className={
          workbenchExpanded
            ? "w-full"
            : "w-full rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-card/65 shadow-xs p-2 sm:p-2.5 grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start"
        }
      >
        {!workbenchExpanded && (isXlDesktop || mobilePane === "lights") && (
          <div className="xl:col-span-7 min-w-0">
            <SmartLightingStudio embeddedCockpit={true} sectionMode={isGroupsTab ? "groups" : "zones"} />
          </div>
        )}
        {(isXlDesktop || mobilePane === "remotes" || workbenchExpanded) && (
          <div className={workbenchExpanded ? "w-full min-w-0" : "xl:col-span-5 min-w-0 xl:border-l border-slate-200/80 dark:border-slate-800 xl:pl-3"}>
            <RemotesPage embeddedOverview={true} onExpandChange={setWorkbenchExpanded} />
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
