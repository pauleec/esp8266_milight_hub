import { I18nProvider } from "@/lib/i18n";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MainNav } from "@/components/ui/main-nav";
import "./index.css";
import { Dashboard } from "./pages/dashboard";
import { NotFound } from "./pages/not-found";
import SettingsPage from "./pages/settings/settings-index";
import { Toaster } from "@/components/ui/toaster";
import { WebSocketProvider } from "@/lib/websocket";
import SnifferPage from "./pages/sniffer";
import RemotesPage from "./pages/remotes";
import { SettingsProvider } from "@/lib/settings";
import { LightProvider } from "@/lib/light-state";

const PAGES = {
  "/dashboard": Dashboard,
  "/not-found": NotFound,
  "/settings": SettingsPage,
  "/sniffer": SnifferPage,
  "/remotes": RemotesPage,
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<keyof typeof PAGES | null>(
    null
  );

  useEffect(() => {
    const handleHashChange = () => {
      const rawHash = window.location.hash.slice(1);
      if (rawHash === "/sniffer") {
        window.location.hash = "#/settings?tab=rf";
        return;
      }
      const baseHash = rawHash.split("?")[0];
      const hash = (!baseHash || baseHash === "/" || baseHash === "/index.html") ? "/dashboard" : baseHash;
      setCurrentPage(hash as keyof typeof PAGES);
    };

    window.addEventListener("hashchange", handleHashChange);
    handleHashChange(); // Handle initial hash

    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  const PageComponent = currentPage
    ? PAGES[currentPage] || PAGES["/not-found"]
    : PAGES["/dashboard"];

  return (
    <I18nProvider>
    <LightProvider>
      <SettingsProvider>
        <WebSocketProvider>
          <div className="min-h-[100dvh] text-foreground flex flex-col items-center justify-start relative">
            {/* Layer 0: Pinned Full-Screen Iconic 3D Crystal ESP32 + PAN211x Silicon Die Rear Watermark (Zero Text) */}
            <div className="miboxer-crystal-wm" aria-hidden="true">
              <svg viewBox="0 0 1200 840" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="mbGlassDie" x1="260" y1="140" x2="940" y2="700" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
                    <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.11" />
                    <stop offset="100%" stopColor="#0e7490" stopOpacity="0.17" />
                  </linearGradient>
                  <linearGradient id="mbGlassCore" x1="420" y1="240" x2="780" y2="600" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#1d82c6" stopOpacity="0.08" />
                  </linearGradient>
                  <linearGradient id="mbGlassRim" x1="0" y1="0" x2="1200" y2="840" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
                    <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#0e7490" stopOpacity="0.26" />
                  </linearGradient>
                </defs>
                {/* Sweeping 2.4G RF Arcs (Left & Right) */}
                <path d="M295 250 C205 335, 205 505, 295 590" stroke="url(#mbGlassRim)" strokeWidth="14" strokeLinecap="round" opacity="0.58" />
                <path d="M210 185 C95 315, 95 525, 210 655" stroke="url(#mbGlassRim)" strokeWidth="10" strokeLinecap="round" opacity="0.40" />
                <path d="M905 250 C995 335, 995 505, 905 590" stroke="url(#mbGlassRim)" strokeWidth="14" strokeLinecap="round" opacity="0.58" />
                <path d="M990 185 C1105 315, 1105 525, 990 655" stroke="url(#mbGlassRim)" strokeWidth="10" strokeLinecap="round" opacity="0.40" />
                {/* 3-Wire SPI Leads (Top & Bottom) */}
                <g stroke="url(#mbGlassRim)" strokeWidth="12" strokeLinecap="round" opacity="0.55">
                  <line x1="510" y1="110" x2="510" y2="210" />
                  <line x1="600" y1="90" x2="600" y2="210" />
                  <line x1="690" y1="110" x2="690" y2="210" />
                  <line x1="510" y1="630" x2="510" y2="730" />
                  <line x1="600" y1="630" x2="600" y2="750" />
                  <line x1="690" y1="630" x2="690" y2="730" />
                </g>
                {/* Outer Chamfered Crystal Silicon Die */}
                <polygon
                  points="405,210 795,210 855,270 855,570 795,630 405,630 345,570 345,270"
                  fill="url(#mbGlassDie)"
                  stroke="url(#mbGlassRim)"
                  strokeWidth="4"
                />
                {/* Beveled Specular Facet */}
                <polygon
                  points="425,232 775,232 830,287 830,360 370,455 370,287"
                  fill="#ffffff"
                  opacity="0.08"
                />
                {/* Inner Sculpted PAN211x RF Core */}
                <polygon
                  points="475,295 725,295 755,325 755,515 725,545 475,545 445,515 445,325"
                  fill="url(#mbGlassCore)"
                  stroke="url(#mbGlassRim)"
                  strokeWidth="3"
                />
                <circle cx="600" cy="420" r="56" fill="#22d3ee" fillOpacity="0.09" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="3" />
                <circle cx="600" cy="420" r="22" fill="#0e7490" fillOpacity="0.16" />
              </svg>
            </div>
            <div className="w-full max-w-[1640px] mx-auto px-2 sm:px-3 pb-safe-dock md:pb-3 relative z-10">
              <MainNav />
              <main className="flex flex-col pt-1">
                {PageComponent && <PageComponent />}
              </main>
              <Toaster />
            </div>
          </div>
        </WebSocketProvider>
      </SettingsProvider>
    </LightProvider>
    </I18nProvider>
  );
}

const rootElement = document.getElementById("page");
if (rootElement) {
  rootElement.innerHTML = ""; // Clear existing contents
  const root = createRoot(rootElement);
  root.render(<App />);
} else {
  console.error("Could not find element with id 'page'");
}

// [MLRS_QR_IDLE_SOCKET_GUARD_V1]
// Closes persistent SSE streams & pauses background GET polls 5s after mobile screen lock (visibilitychange)
// so idle QR guest phones in pockets do not starve the ESP32's 6-8 lwIP socket pool. Stateless POST taps fire immediately.
;(function installMlrsQrIdleSocketGuard(global) {
  if (!global || global.__mlrsSocketGuard || typeof document === "undefined") return;
  const SLEEP_DELAY_MS = 5000;
  let sleepTimer = null;
  const trackedES = new Set();

  const state = {
    sleeping: false,
    hiddenSince: 0,
    closedStreams: 0,
    suppressedPolls: 0,
    wakeCount: 0
  };

  // 1. Track EventSource instances so we can cleanly close on sleep & reopen on wake
  if (typeof global.EventSource === "function" && !global.EventSource.__mlrsWrapped) {
    const NativeES = global.EventSource;
    function ManagedEventSource(url, dict) {
      const entry = { url, dict, es: null, listeners: [], closedByUser: false };
      function connect() {
        if (entry.closedByUser) return;
        const inst = new NativeES(url, dict);
        entry.es = inst;
        entry.listeners.forEach(([type, fn, opts]) => inst.addEventListener(type, fn, opts));
        inst.onmessage = entry.onmessage || null;
        inst.onerror   = entry.onerror || null;
        inst.onopen    = entry.onopen || null;
      }
      connect();
      entry.reconnect = connect;
      trackedES.add(entry);

      return {
        get readyState() { return entry.es ? entry.es.readyState : 2; },
        get url() { return url; },
        set onmessage(fn) { entry.onmessage = fn; if (entry.es) entry.es.onmessage = fn; },
        get onmessage() { return entry.onmessage; },
        set onerror(fn) { entry.onerror = fn; if (entry.es) entry.es.onerror = fn; },
        get onerror() { return entry.onerror; },
        set onopen(fn) { entry.onopen = fn; if (entry.es) entry.es.onopen = fn; },
        get onopen() { return entry.onopen; },
        addEventListener(type, fn, opts) {
          entry.listeners.push([type, fn, opts]);
          if (entry.es) entry.es.addEventListener(type, fn, opts);
        },
        removeEventListener(type, fn, opts) {
          entry.listeners = entry.listeners.filter(x => !(x[0] === type && x[1] === fn));
          if (entry.es) entry.es.removeEventListener(type, fn, opts);
        },
        close() {
          entry.closedByUser = true;
          trackedES.delete(entry);
          if (entry.es) entry.es.close();
        }
      };
    }
    ManagedEventSource.__mlrsWrapped = true;
    ManagedEventSource.CONNECTING = 0;
    ManagedEventSource.OPEN = 1;
    ManagedEventSource.CLOSED = 2;
    global.EventSource = ManagedEventSource;
  }

  // 2. Wrap global.fetch: NEVER block POST/PUT/DELETE commands; short-circuit background GET state polls while sleeping
  if (typeof global.fetch === "function" && !global.fetch.__mlrsWrapped) {
    const nativeFetch = global.fetch.bind(global);
    const POLL_RE = /\/(?:settings|gateways|remotes|studio\/remotes|about|overview_data|hub_dashboard|milight_remote_studio\/state)(?:\?|$)/i;
    const wrappedFetch = function(input, init) {
      const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
      if (method !== "GET" && method !== "HEAD") {
        // Stateless command tap -> wake immediately and pass straight through!
        if (state.sleeping) wakeUp("command_post");
        return nativeFetch(input, init);
      }
      const urlStr = typeof input === "string" ? input : String((input && input.url) || "");
      if (state.sleeping && POLL_RE.test(urlStr)) {
        state.suppressedPolls++;
        return Promise.resolve(new Response(JSON.stringify({ _mlrs_sleeping: true }), {
          status: 202,
          headers: { "Content-Type": "application/json" }
        }));
      }
      return nativeFetch(input, init);
    };
    wrappedFetch.__mlrsWrapped = true;
    global.fetch = wrappedFetch;
  }

  function enterSleep() {
    if (state.sleeping || document.visibilityState === "visible") return;
    state.sleeping = true;
    trackedES.forEach((entry) => {
      if (entry.es && entry.es.readyState !== 2) {
        try { entry.es.close(); state.closedStreams++; } catch (_) {}
        entry.es = null;
      }
    });
    try { global.dispatchEvent(new CustomEvent("mlrs:socket-sleep")); } catch (_) {}
  }

  function wakeUp(reason) {
    if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
    if (!state.sleeping) return;
    state.sleeping = false;
    state.hiddenSince = 0;
    state.wakeCount++;
    // Stagger SSE reconnects (100-350ms) so waking phones do not stampede ESP32 sockets
    const jitter = 100 + Math.floor(Math.random() * 250);
    setTimeout(() => {
      if (state.sleeping) return;
      trackedES.forEach((entry) => {
        if (!entry.closedByUser && !entry.es) {
          try { entry.reconnect(); } catch (_) {}
        }
      });
      try { global.dispatchEvent(new CustomEvent("mlrs:socket-wake", { detail: { reason } })); } catch (_) {}
    }, jitter);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      state.hiddenSince = Date.now();
      if (sleepTimer) clearTimeout(sleepTimer);
      sleepTimer = setTimeout(enterSleep, SLEEP_DELAY_MS);
    } else {
      wakeUp("visibility_visible");
    }
  }, { passive: true });

  global.addEventListener("pagehide", () => {
    if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
    state.hiddenSince = Date.now();
    enterSleep();
  }, { passive: true });

  global.addEventListener("pageshow", () => wakeUp("pageshow"), { passive: true });
  global.addEventListener("pointerdown", () => { if (state.sleeping) wakeUp("pointerdown"); }, { passive: true });
  global.addEventListener("touchstart", () => { if (state.sleeping) wakeUp("touchstart"); }, { passive: true });

  global.__mlrsSocketGuard = state;
})(typeof window !== "undefined" ? window : globalThis);
