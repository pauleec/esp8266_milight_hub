import React, { useEffect, useState } from "react";
import { SmartLightingStudio } from "@/components/light/smart-lighting-studio";
import RemotesPage from "./remotes";

export function Dashboard() {
  const [workbenchExpanded, setWorkbenchExpanded] = useState(false);
  const [isGroupsTab, setIsGroupsTab] = useState<boolean>(() =>
    typeof window !== "undefined" && window.location.hash.includes("tab=groups")
  );

  useEffect(() => {
    const onHash = () => setIsGroupsTab(window.location.hash.includes("tab=groups"));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <div className={workbenchExpanded ? "w-full" : "w-full rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-card/65 shadow-xs p-2.5 grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch"}>
      {!workbenchExpanded && (
        <div className="xl:col-span-7 min-w-0">
          <SmartLightingStudio embeddedCockpit={true} sectionMode={isGroupsTab ? "groups" : "zones"} />
        </div>
      )}
      <div className={workbenchExpanded ? "w-full min-w-0" : "xl:col-span-5 min-w-0 xl:border-l border-slate-200/80 dark:border-slate-800 xl:pl-3"}>
        <RemotesPage embeddedOverview={true} onExpandChange={setWorkbenchExpanded} />
      </div>
    </div>
  );
}

export default Dashboard;
