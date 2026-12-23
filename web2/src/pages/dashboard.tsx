import React, { useEffect, useState } from "react";
import { SmartLightingStudio } from "@/components/light/smart-lighting-studio";

export function Dashboard() {
  const [isGroupsTab, setIsGroupsTab] = useState<boolean>(() =>
    typeof window !== "undefined" && window.location.hash.includes("tab=groups")
  );

  useEffect(() => {
    const onHash = () => setIsGroupsTab(window.location.hash.includes("tab=groups"));
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  return (
    <div className="space-y-1.5">
      {/* Pure-Lighting Launch Page (Remotes live exclusively in the dedicated Remotes tab) */}
      <div className="w-full rounded-[22px] border border-white/65 dark:border-cyan-400/22 bg-white/28 dark:bg-slate-950/32 backdrop-blur-md p-1.5 sm:p-2.5">
        <SmartLightingStudio embeddedCockpit={true} sectionMode={isGroupsTab ? "groups" : "zones"} />
      </div>
    </div>
  );
}

export default Dashboard;
