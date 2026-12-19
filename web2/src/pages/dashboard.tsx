import React, { useEffect, useState } from "react";
import { SmartLightingStudio } from "@/components/light/smart-lighting-studio";
import RemotesPage from "./remotes";

export function Dashboard() {
  const [workbenchExpanded, setWorkbenchExpanded] = useState(false);
  // Lower split-view breakpoint from 1280px -> 768px so Tablet (820x600) renders side-by-side!
  const [isSplitViewport, setIsSplitViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );
  const [isGroupsTab, setIsGroupsTab] = useState<boolean>(() =>
    typeof window !== "undefined" && window.location.hash.includes("tab=groups")
  );

  useEffect(() => {
    const onHash = () => setIsGroupsTab(window.location.hash.includes("tab=groups"));
    const onResize = () => setIsSplitViewport(window.innerWidth >= 768);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="space-y-1.5">
      {/* On <768px Mobile, zone cards start immediately above the fold; sticky bottom thumb rail navigates to Remotes / Stencils / Setup */}
      <div
        className={
          workbenchExpanded
            ? "w-full"
            : "w-full rounded-[22px] border border-white/65 dark:border-cyan-400/22 bg-white/28 dark:bg-slate-950/32 backdrop-blur-md p-1.5 sm:p-2.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
        }
      >
        {!workbenchExpanded && (
          <div className="md:col-span-7 min-w-0">
            <SmartLightingStudio embeddedCockpit={true} sectionMode={isGroupsTab ? "groups" : "zones"} />
          </div>
        )}
        {(isSplitViewport || workbenchExpanded) && (
          <div className={workbenchExpanded ? "w-full min-w-0" : "md:col-span-5 min-w-0 md:border-l border-cyan-500/20 dark:border-cyan-400/20 md:pl-3"}>
            <RemotesPage embeddedOverview={true} onExpandChange={setWorkbenchExpanded} />
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
