import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const web2Root  = path.resolve(__dirname, "..");
const hubRoot   = path.resolve(web2Root, "..");

const remotesTsx = fs.readFileSync(path.join(web2Root, "src", "pages", "remotes.tsx"), "utf8");
const slsTsx     = fs.readFileSync(path.join(web2Root, "components", "light", "smart-lighting-studio.tsx"), "utf8");
const hosTsx     = fs.readFileSync(path.join(web2Root, "lib", "house-org-sync.tsx"), "utf8");
const mainNavTsx = fs.readFileSync(path.join(web2Root, "components", "ui", "main-nav.tsx"), "utf8");
const remoteReg  = fs.readFileSync(path.join(hubRoot, "lib", "RemoteRegistry", "RemoteRegistry.cpp"), "utf8");
const mlClient   = fs.readFileSync(path.join(hubRoot, "lib", "MiLight", "MiLightClient.cpp"), "utf8");
const mainCpp    = fs.readFileSync(path.join(hubRoot, "src", "main.cpp"), "utf8");
const remTsx     = fs.readFileSync(path.join(hubRoot, "web2", "src", "pages", "remotes.tsx"), "utf8");

const failures = [];
function assertContract(ok, msg) {
  if (!ok) failures.push(msg);
}

// Contract 1: Guided Pair / Unpair Modal must NEVER be hidden behind `false &&` on Remotes cards
assertContract(
  !/\{\s*false\s*&&[^\n]*isVirtualShowcaseRemote[\s\S]{0,180}openPairModalFor/.test(remotesTsx),
  "Remotes page Pair/Unpair button is disabled by a {false && ...} guard in remotes.tsx!"
);

// Contract 2: openPairModalFor must be reachable across Remotes page, Step 1, and Virtual Zone rows
const pairTriggerMatches = remotesTsx.match(/openPairModalFor\s*\(/g) || [];
assertContract(
  pairTriggerMatches.length >= 5,
  "Expected >= 5 openPairModalFor(...) sites in remotes.tsx; found " + pairTriggerMatches.length + "."
);

// Contract 3: pairModal must NOT return null on standalone Atomic Pool fixtures
assertContract(
  !remotesTsx.includes("if (!srcRem) return null;"),
  "pairModal still contains 'if (!srcRem) return null;' which breaks Guided Pair/Unpair on Atomic Pool lights!"
);

// Contract 4: Dashboard Lighting Studio (smart-lighting-studio.tsx) MUST route Inspector Pair & Unpair through openDashLinkWizard
assertContract(
  !/sendZoneCommand\([^)]*\{\s*command:\s*["'](?:pair|unpair)["']\s*\}/.test(slsTsx),
  "smart-lighting-studio.tsx still fires raw sendZoneCommand(..., { command: 'pair'|'unpair' }) instead of opening the Guided Link/Unlink Wizard!"
);
assertContract(
  slsTsx.includes('openDashLinkWizard(targetLight, "pair")') && slsTsx.includes('openDashLinkWizard(targetLight, "unpair")'),
  "smart-lighting-studio.tsx Inspector Pair/Unpair buttons are not wired to openDashLinkWizard(targetLight, 'pair'|'unpair')!"
);
assertContract(
  hosTsx.includes("initialMode") && hosTsx.includes('"unpair_burst"') && hosTsx.includes('"pair_burst"'),
  "DashboardLinkWizardModal in house-org-sync.tsx is missing initialMode or pair_burst / unpair_burst!"
);

// Contract 5: Dashboard Tiles & Zone Studio Inspector MUST render Live Color Swatch Patches
assertContract(
  slsTsx.includes("const inspSw = describeLiveLightSwatch(") && slsTsx.includes("const tileSw = describeLiveLightSwatch("),
  "smart-lighting-studio.tsx is missing Live Color Swatch Patches on Tiles (tileSw) or Inspector (inspSw)!"
);

// Contract 6: C++ fireSinglePairStep MUST enforce mc->setBypassBridge(true)
const pairStepIdx = remoteReg.indexOf("void RemoteRegistry::fireSinglePairStep");
const pairStepSlice = pairStepIdx >= 0 ? remoteReg.slice(pairStepIdx, pairStepIdx + 950) : "";
assertContract(
  pairStepSlice.includes("mc->setBypassBridge(true);"),
  "C++ RemoteRegistry::fireSinglePairStep is missing mc->setBypassBridge(true)!"
);

// Contract 7: C++ 1-to-Many Virtual Zone Fan-Out & Clean Navbar
assertContract(
  mlClient.includes("inMultiBridgeFanoutFlag"),
  "C++ MiLightClient.cpp is missing inMultiBridgeFanoutFlag 1-to-Many Virtual Zone Group fan-out!"
);
assertContract(
  mainNavTsx.includes('!== "milight-hub"'),
  "main-nav.tsx regressed to showing redundant ': milight-hub' default hostname!"
);

assertContract(
  slsTsx.includes('leftLabel={isZh ? "亮度" : "Brightness"}') && slsTsx.includes("setHbSyncModalOpen(true)"),
  "smart-lighting-studio.tsx is missing Inspector Brightness slider or Update HB Config sync button!"
);

assertContract(
  !mainCpp.includes("effectiveStateBulbId = srcBulb") && mainCpp.includes("bulbStateUpdater->enqueueUpdate(bulbId"),
  "src/main.cpp overwrites primary bulbId MQTT state with srcBulb instead of publishing both!"
);

assertContract(
  !remTsx.includes("if (!hasZones && mqttOn") && remTsx.includes("lookupRemoteFacia"),
  "remotes.tsx falsely locks out bridged/new lighting remotes as Smart Home Read-Only!"
);

const stuJs = fs.readFileSync(path.join(hubRoot, "remote_studio.js"), "utf8");
assertContract(
  mainCpp.includes("reloadStudioPlumbRules") && stuJs.includes("mlrsHubPlumbBox"),
  "Universal Hub Stencil Zone Plumber missing from main.cpp or remote_studio.js!"
);

assertContract(
  !stuJs.trimStart().startsWith("const ") && !stuJs.trimStart().startsWith("let "),
  "remote_studio.js has top-level const/let before IIFE which throws SyntaxError on duplicate script load!"
);

assertContract(
  stuJs.includes("[MLRS_OUTER_CLOSURE_GUARD_V1]"),
  "remote_studio.js is missing outer IIFE guard [MLRS_OUTER_CLOSURE_GUARD_V1]!"
);

if (failures.length > 0) {
  console.error("\n========================================================");
  console.error(" STUDIO CONTRACT REGRESSION GATE FAILED (" + failures.length + ")");
  console.error("========================================================");
  for (const f of failures) console.error("  - " + f);
  console.error("========================================================\n");
  process.exit(1);
}
console.log("[Contract Gate] All 7 Hub C++, Dashboard Swatch & Guided Pair/Unpair Wizard contracts verified.");