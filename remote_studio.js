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

/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_START === */
(function initMiBoxerKineticTiles(global) {
  if (global.MiBoxerKineticTiles) return;

  const STYLE_ID = "mbx-kinetic-tiles-global-css";
  const CSS_TEXT = `
    @keyframes mbxFanSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes mbxCurtL { 0%, 100% { transform: translateX(0px); } 50% { transform: translateX(-2.8px); } }
    @keyframes mbxCurtR { 0%, 100% { transform: translateX(0px); } 50% { transform: translateX(2.8px); } }
    /* 1. Smart Tube-Motor Roller Blind (ceiling/door drop sheet unrolling & retracting + spinning motor core) */
    @keyframes mbxRollerSheet { 0%, 100% { transform: scaleY(0.28); } 50% { transform: scaleY(1); } }
    @keyframes mbxRollerHem { 0%, 100% { transform: translateY(-9.2px); } 50% { transform: translateY(0px); } }
    /* 2. Plantation Shutters (louvers pitching open/shut + center tilt-bar vertical linkage shift) */
    @keyframes mbxLouverPitch { 0%, 100% { transform: scaleY(1); opacity: 0.92; } 50% { transform: scaleY(0.32); opacity: 0.45; } }
    @keyframes mbxTiltRod { 0%, 100% { transform: translateY(-1.1px); } 50% { transform: translateY(1.2px); } }
    @keyframes mbxSunlightPane { 0%, 100% { fill-opacity: 0.06; } 50% { fill-opacity: 0.34; } }
    /* 3. Multimodal Venetian Blinds (compound 2-phase: tilt slats open -> lift stack -> lower -> close tilt) */
    @keyframes mbxVenetianStack { 0%, 22%, 100% { transform: translateY(0px); } 52%, 72% { transform: translateY(-6.2px); } }
    @keyframes mbxVenetianSlatTilt { 0%, 100% { stroke-width: 2.2; stroke-opacity: 0.95; } 25%, 70% { stroke-width: 1.05; stroke-opacity: 0.62; } }
    @keyframes mbxAirDown { 0% { transform: translateY(-2px); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translateY(4.5px); opacity: 0; } }
    @keyframes mbxHeatUp { 0% { transform: translateY(3px); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translateY(-4.5px); opacity: 0; } }
    @keyframes mbxSpray { 0% { stroke-dashoffset: 12; opacity: 0.3; } 50% { opacity: 1; } 100% { stroke-dashoffset: 0; opacity: 0.2; } }
    @keyframes mbxRadar { 0% { transform: scale(0.58); opacity: 0.95; } 100% { transform: scale(1.36); opacity: 0; } }
    @keyframes mbxEq1 { 0%, 100% { transform: scaleY(0.35); } 50% { transform: scaleY(1); } }
    @keyframes mbxEq2 { 0%, 100% { transform: scaleY(0.95); } 45% { transform: scaleY(0.3); } }
    @keyframes mbxEq3 { 0%, 100% { transform: scaleY(0.5); } 60% { transform: scaleY(1); } }
    @keyframes mbxBulbRays { 0%, 100% { opacity: 0.42; transform: scale(0.92); } 50% { opacity: 1; transform: scale(1.1); } }
    @keyframes mbxCctShift { 0%, 100% { color: #f59e0b; } 50% { color: #0ea5e9; } }
    @keyframes mbxChevronUp { 0%, 100% { transform: translateX(0px); opacity: 0.65; } 50% { transform: translateX(2.2px); opacity: 1; } }
    @keyframes mbxChevronDn { 0%, 100% { transform: translateX(0px); opacity: 0.65; } 50% { transform: translateX(-2.2px); opacity: 1; } }
    @keyframes mbxSlotFlash { 0% { box-shadow: 0 0 0 0 rgba(14,165,233,0.65); transform: scale(1.01); } 100% { box-shadow: 0 0 0 9px rgba(14,165,233,0); transform: scale(1); } }
    @keyframes mbxSvgRipple { 0% { transform: scale(0.35); opacity: 0.95; } 100% { transform: scale(2.35); opacity: 0; } }
    @keyframes mbxSvgBadgeFloat { 0% { opacity: 0; transform: translateY(3px) scale(0.82); } 18% { opacity: 1; transform: translateY(-2px) scale(1.05); } 80% { opacity: 1; transform: translateY(-9px) scale(1); } 100% { opacity: 0; transform: translateY(-13px) scale(0.94); } }
    @keyframes mbxHoldChargeAnim { from { stroke-dashoffset: 88; } to { stroke-dashoffset: 0; } }

    .mbx-kin-box {
      width: 32px; height: 32px; min-width: 32px; border-radius: 9px;
      display: inline-flex; align-items: center; justify-content: center;
      background: radial-gradient(130% 130% at 15% 15%, rgba(var(--crgb, 14,165,233), 0.26), rgba(var(--crgb, 14,165,233), 0.07));
      border: 1px solid rgba(var(--crgb, 14,165,233), 0.42);
      color: rgb(var(--crgb, 14,165,233));
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.72);
      transition: transform 0.16s ease, box-shadow 0.16s ease;
    }
    .crys-card:hover .mbx-kin-box, .crys-card.sel .mbx-kin-box, .shwb-slot-row:hover .mbx-kin-box {
      transform: scale(1.09);
      box-shadow: 0 3px 10px rgba(var(--crgb, 14,165,233), 0.28);
    }
    .mbx-kin-box svg { width: 20px; height: 20px; overflow: visible; }
    .mbx-kin-fan { transform-origin: 12px 12px; animation: mbxFanSpin 2.2s linear infinite; }
    .crys-card:hover .mbx-kin-fan, .crys-card.sel .mbx-kin-fan { animation-duration: 0.9s; }
    .mbx-kin-wheel { transform-origin: 12px 12px; animation: mbxFanSpin 4.2s linear infinite; }
    .mbx-kin-roller-sheet { transform-origin: 12px 5.6px; animation: mbxRollerSheet 3.1s ease-in-out infinite; }
    .mbx-kin-roller-hem { animation: mbxRollerHem 3.1s ease-in-out infinite; }
    .mbx-kin-louver { transform-box: fill-box; transform-origin: center; animation: mbxLouverPitch 2.7s ease-in-out infinite; }
    .mbx-kin-tiltrod { animation: mbxTiltRod 2.7s ease-in-out infinite; }
    .mbx-kin-sunpane { animation: mbxSunlightPane 2.7s ease-in-out infinite; }
    .mbx-kin-ven-stack { animation: mbxVenetianStack 3.6s ease-in-out infinite; }
    .mbx-kin-ven-slat { animation: mbxVenetianSlatTilt 3.6s ease-in-out infinite; }
    .mbx-kin-curt-l { animation: mbxCurtL 2.6s ease-in-out infinite; }
    .mbx-kin-curt-r { animation: mbxCurtR 2.6s ease-in-out infinite; }
    .mbx-kin-cool1 { animation: mbxAirDown 1.7s ease-in-out infinite; }
    .mbx-kin-cool2 { animation: mbxAirDown 1.7s ease-in-out 0.55s infinite; }
    .mbx-kin-heat1 { animation: mbxHeatUp 1.8s ease-in-out infinite; }
    .mbx-kin-spray { stroke-dasharray: 4 3; animation: mbxSpray 1.2s linear infinite; }
    .mbx-kin-radar1 { transform-origin: 12px 12px; animation: mbxRadar 1.9s ease-out infinite; }
    .mbx-kin-radar2 { transform-origin: 12px 12px; animation: mbxRadar 1.9s ease-out 0.65s infinite; }
    .mbx-kin-eq1 { transform-origin: 9px 14.5px; animation: mbxEq1 0.85s ease-in-out infinite; }
    .mbx-kin-eq2 { transform-origin: 12px 14.5px; animation: mbxEq2 0.72s ease-in-out infinite; }
    .mbx-kin-eq3 { transform-origin: 15px 14.5px; animation: mbxEq3 0.95s ease-in-out infinite; }
    .mbx-kin-rays { transform-origin: 12px 10px; animation: mbxBulbRays 2.1s ease-in-out infinite; }
    .mbx-kin-cct { animation: mbxCctShift 3.2s ease-in-out infinite; }
    .mbx-kin-chv-up { animation: mbxChevronUp 1.3s ease-in-out infinite; }
    .mbx-kin-chv-dn { animation: mbxChevronDn 1.3s ease-in-out infinite; }
    .shwb-slot-row.mbx-slot-ping { animation: mbxSlotFlash 0.75s ease-out; border-color: #0369a1 !important; }

    /* Clean Studio Ocean-Teal Theme Override for Hybrid Remotes (eliminates heavy Homebridge-orange flood!) */
    .shwb-wrap button.shwb-rchip.role-hybrid { background: #f0fdfa !important; border: 1.5px solid #2dd4bf !important; color: #115e59 !important; }
    .shwb-rchip.role-hybrid .shwb-rdot { background: #0d9488 !important; }
    .shwb-wrap button.shwb-rchip.role-hybrid.active { background: linear-gradient(135deg, #0369a1, #0d9488) !important; border: 2px solid #0f766e !important; color: #ffffff !important; box-shadow: 0 4px 12px rgba(13,148,136,0.28) !important; }
    .shwb-kbadge.role-hybrid { background: #f0fdfa !important; color: #0f766e !important; border-color: #5eead4 !important; }

    /* === CRYSTAL_3D_SURFACE_POLISH_V1 === */
    /* 1. Outer Workbench Cards: Frosted Acrylic Panels with Top Specular Edge & Soft Ambient Depth */
    .shwb-strip-card, .shwb-stage-card, .shwb-work-card {
      background: linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(248,250,252,0.93) 100%) !important;
      border: 1px solid rgba(148,163,184,0.34) !important;
      border-top-color: rgba(255,255,255,0.95) !important;
      border-bottom: 2px solid rgba(148,163,184,0.42) !important;
      border-radius: 16px !important;
      box-shadow:
        0 10px 26px -10px rgba(15,23,42,0.10),
        0 2px 6px -1px rgba(15,23,42,0.04),
        inset 0 1px 0 rgba(255,255,255,0.95) !important;
    }

    /* 2. Remote Selector Tiles: Translucent Crystal Cards (Eliminates Flat Solid Burnt-Orange Block!) */
    .shwb-wrap button.shwb-rchip {
      border-radius: 13px !important;
      padding: 8px 12px !important;
      transition: transform 0.16s cubic-bezier(0.2,0.8,0.2,1), box-shadow 0.16s ease, border-color 0.16s ease !important;
      box-shadow:
        0 3px 8px -2px rgba(15,23,42,0.07),
        0 1px 2px rgba(15,23,42,0.04),
        inset 0 1px 0 rgba(255,255,255,0.88),
        inset 0 -2px 0 rgba(15,23,42,0.04) !important;
    }
    .shwb-wrap button.shwb-rchip:hover {
      transform: translateY(-1.5px) !important;
      box-shadow:
        0 8px 18px -4px rgba(14,165,233,0.18),
        inset 0 1px 0 rgba(255,255,255,0.95) !important;
    }
    /* Soft Frosted Pastel Tints for Inactive Remote Chips */
    .shwb-wrap button.shwb-rchip.role-hybrid {
      background: radial-gradient(130% 130% at 10% 10%, rgba(20,184,166,0.18) 0%, rgba(240,253,250,0.88) 65%, #ffffff 100%) !important;
      border: 1px solid rgba(20,184,166,0.42) !important;
      color: #0f766e !important;
    }
    .shwb-wrap button.shwb-rchip.role-phys_mqtt {
      background: radial-gradient(130% 130% at 10% 10%, rgba(14,165,233,0.17) 0%, rgba(240,249,255,0.88) 65%, #ffffff 100%) !important;
      border: 1px solid rgba(14,165,233,0.40) !important;
      color: #0369a1 !important;
    }
    .shwb-wrap button.shwb-rchip.role-virt_pure,
    .shwb-wrap button.shwb-rchip.role-stencil_virt {
      background: radial-gradient(130% 130% at 10% 10%, rgba(30, 64, 175,0.16) 0%, rgba(250,245,255,0.88) 65%, #ffffff 100%) !important;
      border: 1px solid rgba(30, 64, 175,0.38) !important;
      color: #6b21a8 !important;
    }
    .shwb-wrap button.shwb-rchip.role-zone_master {
      background: radial-gradient(130% 130% at 10% 10%, rgba(6,182,212,0.16) 0%, rgba(236,254,255,0.88) 65%, #ffffff 100%) !important;
      border: 1px solid rgba(6,182,212,0.40) !important;
      color: #155e75 !important;
    }
    /* Active Selected Remote Tile: Luminous Sapphire-Teal 3D Jewel Glass (NO MORE FLAT ORANGE!) */
    .shwb-wrap button.shwb-rchip.active,
    .shwb-wrap button.shwb-rchip.role-hybrid.active,
    .shwb-wrap button.shwb-rchip.role-phys_mqtt.active,
    .shwb-wrap button.shwb-rchip.role-zone_master.active,
    .shwb-wrap button.shwb-rchip.role-phys_relay.active {
      background:
        radial-gradient(120% 140% at 12% 8%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 52%),
        linear-gradient(135deg, #0369a1 0%, #0d9488 100%) !important;
      border: 1px solid rgba(125,211,252,0.65) !important;
      border-bottom: 2px solid #0f5257 !important;
      color: #ffffff !important;
      box-shadow:
        0 8px 20px -5px rgba(2,132,199,0.42),
        0 2px 6px rgba(13,148,136,0.22),
        inset 0 1px 1px rgba(255,255,255,0.48) !important;
    }
    .shwb-wrap button.shwb-rchip.role-virt_pure.active,
    .shwb-wrap button.shwb-rchip.role-stencil_virt.active,
    .shwb-wrap button.shwb-rchip.role-stencil_phys.active {
      background:
        radial-gradient(120% 140% at 12% 8%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 52%),
        linear-gradient(135deg, #2563eb 0%, #1e3a8a 100%) !important;
      border: 1px solid rgba(216,180,254,0.65) !important;
      border-bottom: 2px solid #4c1d95 !important;
      color: #ffffff !important;
      box-shadow:
        0 8px 20px -5px rgba(30, 64, 175,0.40),
        inset 0 1px 1px rgba(255,255,255,0.48) !important;
    }

    /* 3. The 4 Workflow Step Tabs: Sleek Tactile Segmented Crystal Cards (No Giant Solid Teal Brick!) */
    .shwb-wrap button.shwb-tab {
      border-radius: 12px !important;
      padding: 9px 12px !important;
      background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;
      border: 1px solid rgba(148,163,184,0.38) !important;
      border-bottom: 2px solid rgba(148,163,184,0.48) !important;
      box-shadow: 0 2px 5px rgba(15,23,42,0.04), inset 0 1px 0 #ffffff !important;
      transition: all 0.15s ease !important;
    }
    .shwb-wrap button.shwb-tab:hover:not(.locked):not(.active) {
      transform: translateY(-1px) !important;
      border-color: rgba(14,165,233,0.5) !important;
      background: linear-gradient(180deg, #ffffff 0%, #e0f2fe 100%) !important;
    }
    .shwb-wrap button.shwb-tab.active {
      background:
        radial-gradient(130% 140% at 10% 0%, rgba(14,165,233,0.20) 0%, rgba(20,184,166,0.08) 60%, rgba(255,255,255,0.96) 100%) !important;
      border: 1.5px solid rgba(14,165,233,0.62) !important;
      border-bottom: 2.5px solid #0369a1 !important;
      color: #0f172a !important;
      box-shadow:
        0 6px 16px -4px rgba(2,132,199,0.22),
        inset 0 1px 0 #ffffff !important;
    }
    .shwb-wrap button.shwb-tab.active .shwb-tab-t { color: #0369a1 !important; }
    .shwb-wrap button.shwb-tab.active .shwb-tab-s { color: #0f766e !important; font-weight: 700 !important; opacity: 1 !important; }

    /* 4. Slot Cards: Elevated Frosted Glass Tiles with Subtle Hover Lift */
    .shwb-slot-row {
      border-radius: 12px !important;
      padding: 8px 11px !important;
      background: linear-gradient(180deg, #ffffff 0%, rgba(248,250,252,0.92) 100%) !important;
      border: 1px solid rgba(203,213,225,0.75) !important;
      border-bottom: 2px solid rgba(148,163,184,0.42) !important;
      box-shadow: 0 2px 6px -1px rgba(15,23,42,0.04), inset 0 1px 0 #ffffff !important;
      transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease !important;
    }
    .shwb-slot-row:hover {
      transform: translateY(-1px);
      border-color: rgba(56,189,248,0.65) !important;
      box-shadow: 0 6px 14px -4px rgba(14,165,233,0.15), inset 0 1px 0 #ffffff !important;
    }
    .shwb-slot-row.mapped {
      background: radial-gradient(130% 130% at 6% 10%, rgba(14,165,233,0.14) 0%, rgba(240,249,255,0.92) 58%, #ffffff 100%) !important;
      border-color: rgba(14,165,233,0.52) !important;
    }
    .shwb-slot-row.mapped-virt {
      background: radial-gradient(130% 130% at 6% 10%, rgba(30, 64, 175,0.14) 0%, rgba(253,244,255,0.92) 58%, #ffffff 100%) !important;
      border-color: rgba(30, 64, 175,0.48) !important;
    }

    /* 5. Buttons ('Map Control', 'Edit Stencil', '+ New Virtual Remote', Zone Pills): Translucent Crystal Bevel! */
    .shwb-wrap button.shwb-btn {
      border-radius: 10px !important;
      background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;
      border: 1px solid rgba(148,163,184,0.45) !important;
      border-bottom: 2px solid rgba(100,116,139,0.38) !important;
      color: #1e293b !important;
      font-weight: 750 !important;
      box-shadow: 0 2px 4px rgba(15,23,42,0.05), inset 0 1px 0 #ffffff !important;
      transition: all 0.14s cubic-bezier(0.2,0.8,0.2,1) !important;
    }
    .shwb-wrap button.shwb-btn:hover:not(:disabled) {
      transform: translateY(-1px) !important;
      background: linear-gradient(180deg, #ffffff 0%, #e0f2fe 100%) !important;
      border-color: rgba(14,165,233,0.55) !important;
      color: #0369a1 !important;
      box-shadow: 0 4px 10px -2px rgba(14,165,233,0.20), inset 0 1px 0 #ffffff !important;
    }
    .shwb-wrap button.shwb-btn:active:not(:disabled) {
      transform: translateY(0.5px) !important;
    }

    /* Soft Frosted Jewel Pill for 'Map Control' inside Slot Cards (Replaces 9 Heavy Solid Teal Bricks!) */
    .shwb-slot-row button.shwb-btn.primary-role {
      background: linear-gradient(180deg, rgba(240,249,255,0.96) 0%, rgba(224,242,254,0.88) 100%) !important;
      border: 1px solid rgba(14,165,233,0.45) !important;
      border-bottom: 2px solid rgba(2,132,199,0.42) !important;
      color: #0369a1 !important;
      box-shadow:
        0 2px 6px -1px rgba(14,165,233,0.16),
        inset 0 1px 0 rgba(255,255,255,0.95) !important;
    }
    .shwb-slot-row button.shwb-btn.primary-role:hover:not(:disabled) {
      background: linear-gradient(135deg, #0ea5e9 0%, #0d9488 100%) !important;
      border-color: #0369a1 !important;
      color: #ffffff !important;
      box-shadow:
        0 5px 14px -3px rgba(14,165,233,0.38),
        inset 0 1px 0 rgba(255,255,255,0.45) !important;
    }

    /* Hero Action Buttons (+ New Virtual Smart Remote, Edit Stencil, Next Step): 3D Specular Glass Pill */
    #wbTopAddVirtBtn, #wbStageStencilBtn, #wbNextToStep3Btn, #wbOpenFullStencilBtn,
    .shwb-wrap button.shwb-btn.primary-teal, .shwb-wrap button.shwb-btn.primary-indigo {
      background:
        radial-gradient(120% 130% at 15% 5%, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0) 50%),
        linear-gradient(180deg, #14b8a6 0%, #0369a1 100%) !important;
      border: 1px solid rgba(125,211,252,0.55) !important;
      border-bottom: 2px solid #075985 !important;
      color: #ffffff !important;
      text-shadow: 0 1px 1px rgba(15,23,42,0.18) !important;
      box-shadow:
        0 4px 12px -2px rgba(2,132,199,0.34),
        inset 0 1px 0 rgba(255,255,255,0.52) !important;
    }
    #wbTopAddVirtBtn:hover:not(:disabled), #wbStageStencilBtn:hover:not(:disabled), #wbNextToStep3Btn:hover:not(:disabled) {
      filter: brightness(1.06);
      box-shadow:
        0 7px 18px -3px rgba(2,132,199,0.46),
        inset 0 1px 0 rgba(255,255,255,0.65) !important;
    }

    /* Zone Pills (Z1..Z8) & Sample Pill: Tactile Keycaps */
    .shwb-wrap button.shwb-zpill {
      border-radius: 8px !important;
      padding: 4px 9px !important;
      background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;
      border: 1px solid rgba(148,163,184,0.45) !important;
      border-bottom: 2px solid rgba(148,163,184,0.55) !important;
      box-shadow: inset 0 1px 0 #ffffff !important;
      font-weight: 800 !important;
    }
    .shwb-wrap button.shwb-zpill.active {
      background: linear-gradient(180deg, #0ea5e9 0%, #0369a1 100%) !important;
      border-color: #0369a1 !important;
      border-bottom: 2px solid #075985 !important;
      color: #ffffff !important;
      box-shadow: 0 3px 8px -2px rgba(2,132,199,0.42), inset 0 1px 0 rgba(255,255,255,0.45) !important;
    }

    /* Crystal Picker Modal Device Cards: Matching 3D Glass Elevation */
    .crys-card {
      border-radius: 13px !important;
      background:
        radial-gradient(130% 130% at 8% 8%, rgba(var(--crgb, 14,165,233), 0.13) 0%, rgba(255,255,255,0.96) 62%) !important;
      border: 1px solid rgba(var(--crgb, 14,165,233), 0.34) !important;
      border-bottom: 2px solid rgba(var(--crgb, 14,165,233), 0.44) !important;
      box-shadow: 0 3px 10px -3px rgba(15,23,42,0.07), inset 0 1px 0 #ffffff !important;
      transition: transform 0.15s ease, box-shadow 0.15s ease !important;
    }
    .crys-card:hover, .crys-card.sel {
      transform: translateY(-1.5px);
      background:
        radial-gradient(135% 135% at 8% 8%, rgba(var(--crgb, 14,165,233), 0.25) 0%, rgba(240,249,255,0.96) 68%) !important;
      border-color: rgba(var(--crgb, 14,165,233), 0.72) !important;
      box-shadow: 0 8px 20px -5px rgba(var(--crgb, 14,165,233), 0.28), inset 0 1px 0 #ffffff !important;
    }

  `;

  function ensureStyles(rootDoc) {
    const doc = rootDoc || document;
    if (doc.getElementById && !doc.getElementById(STYLE_ID)) {
      const st = document.createElement("style");
      st.id = STYLE_ID;
      st.textContent = CSS_TEXT;
      (doc.head || doc.documentElement || doc).appendChild(st);
    }
  }

  const ANIM_PRESETS = [
    { id: "auto",       en: "Auto 3D Kinetic",      zhHans: "\u81ea\u52a8 3D \u52a8\u6548", zhHant: "\u81ea\u52d5 3D \u52d5\u6548" },
    { id: "roller",     en: "Roller Tube Motor",    zhHans: "\u7ba1\u72b6\u5377\u5e18",     zhHant: "\u7ba1\u72c0\u6372\u7c3e" },
    { id: "plantation", en: "Plantation Shutter",   zhHans: "\u767e\u53f6\u6728\u7a97",     zhHant: "\u767e\u8449\u6728\u7a97" },
    { id: "venetian",   en: "Venetian Lift+Tilt",   zhHans: "\u5347\u964d\u7ffb\u53f6\u5e18", zhHant: "\u5347\u964d\u7ffb\u8449\u7c3e" },
    { id: "curtain",    en: "Parting Drapes",       zhHans: "\u5bf9\u5f00\u7a97\u5e18",     zhHant: "\u5c0d\u958b\u7a97\u7c3e" },
    { id: "spin",       en: "Turbine Spin",         zhHans: "\u6da1\u8f6e\u65cb\u8f6c",     zhHant: "\u6e26\u8f2a\u65cb\u8f49" },
    { id: "thermal",    en: "Airflow Wave",         zhHans: "\u51b7\u6696\u6c14\u6d41",     zhHant: "\u51b7\u6696\u6c23\u6d41" },
    { id: "glow",       en: "Radiant Halo",         zhHans: "\u5149\u6655\u547c\u5438",     zhHant: "\u5149\u6688\u547c\u5438" },
    { id: "eq",         en: "Media Pulse",          zhHans: "\u97f3\u5f8b\u8df3\u52a8",     zhHant: "\u97f3\u5f8b\u8df3\u52d5" }
  ];

  function pickLang() {
    const raw = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    if (!raw.startsWith("zh")) return "en";
    return (raw.includes("hant") || raw.includes("hk") || raw.includes("tw") || raw.includes("mo")) ? "zhHant" : "zhHans";
  }

  function getAnimPresetsLocalized() {
    const lk = pickLang();
    return ANIM_PRESETS.map((p) => ({ id: p.id, label: p[lk] || p.en }));
  }

  function resolveSceneType(item, animOverride) {
    if (animOverride && animOverride !== "auto") {
      return animOverride === "glide" ? "venetian" : animOverride;
    }
    const hay = String((item && (item.slotKey || item.kind || item.controlId || item.deviceName || item.name || "")) || "").toLowerCase();
    if (/plantation|shutter|louver/.test(hay)) return "plantation";
    if (/roller|tube|ceiling.*blind|door.*blind|shade|screen/.test(hay)) return "roller";
    if (/curtain|drape/.test(hay)) return "curtain";
    if (/venetian|slat|blind|awning|cover|garage|gate|window/.test(hay)) return "venetian";
    if (/fan|dyson|purifier|turbine/.test(hay)) return "spin";
    if (/heat|radiator|warm/.test(hay) && !/kelvin|cct/.test(hay)) return "heat";
    if (/ac|climate|thermo|cool|gree|hvac/.test(hay)) return "thermal";
    if (/pump|fountain|sprinkler|valve|water|mist|humid/.test(hay)) return "spray";
    if (/tv|media|speaker|sonos|audio|cast/.test(hay)) return "eq";
    if (/lock|security|sensor|radar/.test(hay)) return "radar";
    // Built-in default remote slot animations (so unmapped slots are animated too!)
    if (hay === "hue" || /color_wheel/.test(hay)) return "rgb_wheel";
    if (hay === "kelvin" || /color_temp|cct/.test(hay)) return "cct_wave";
    if (hay === "mode_speed_up") return "speed_up";
    if (hay === "mode_speed_down") return "speed_down";
    if (hay === "off") return "power_off";
    if (hay === "mode") return "scene_spark";
    return "glow";
  }

  function resolveAccentRgb(item, scene) {
    if (item && item.accentRgb) return item.accentRgb;
    const map = {
      roller: "13, 148, 136",
      plantation: "14, 116, 144",
      venetian: "99, 102, 241",
      curtain: "139, 92, 246",
      spin: "14, 165, 233",
      thermal: "2, 132, 199",
      heat: "234, 88, 12",
      spray: "16, 185, 129",
      eq: "236, 72, 153",
      radar: "59, 130, 246",
      rgb_wheel: "168, 85, 247",
      cct_wave: "14, 165, 233",
      speed_up: "16, 185, 129",
      speed_down: "99, 102, 241",
      power_off: "100, 116, 139",
      scene_spark: "139, 92, 246",
      glow: "14, 165, 233"
    };
    return map[scene] || "14, 165, 233";
  }

  function svgForScene(scene) {
    switch (scene) {
      case "roller":
        // Ceiling / Top-of-Door Smart Tube-Motor Roller Blind
        return '<svg viewBox="0 0 24 24" fill="none">' +
          '<rect x="4.2" y="5.5" width="15.6" height="15" rx="1.4" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.2"/>' +
          '<path d="M12 5.8v14.5M4.5 13h15" stroke="currentColor" stroke-opacity="0.16" stroke-width="1"/>' +
          '<rect x="2.6" y="2.4" width="18.8" height="3.6" rx="1.8" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.5"/>' +
          '<circle cx="4.6" cy="4.2" r="1.05" fill="currentColor"/><circle cx="19.4" cy="4.2" r="0.85" fill="currentColor" fill-opacity="0.7"/>' +
          '<g class="mbx-kin-roller-sheet"><rect x="4.8" y="5.8" width="14.4" height="12.6" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.2"/></g>' +
          '<g class="mbx-kin-roller-hem"><rect x="4.1" y="18.1" width="15.8" height="1.7" rx="0.8" fill="currentColor"/><circle cx="12" cy="20.7" r="0.9" fill="currentColor" fill-opacity="0.75"/></g>' +
        '</svg>';
      case "plantation":
        // Architectural Twin-Panel Plantation Shutters with Pitching Louvers & Center Tilt-Rod
        return '<svg viewBox="0 0 24 24" fill="none">' +
          '<rect class="mbx-kin-sunpane" x="3.5" y="3.5" width="17" height="17" rx="1.6" fill="currentColor"/>' +
          '<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="1.8" stroke="currentColor" stroke-width="1.65"/>' +
          '<line x1="12" y1="3.4" x2="12" y2="20.6" stroke="currentColor" stroke-width="1.35"/>' +
          '<g class="mbx-kin-louver"><rect x="4.6" y="5.5" width="6.2" height="1.9" rx="0.5" fill="currentColor"/><rect x="13.2" y="5.5" width="6.2" height="1.9" rx="0.5" fill="currentColor"/></g>' +
          '<g class="mbx-kin-louver"><rect x="4.6" y="8.8" width="6.2" height="1.9" rx="0.5" fill="currentColor"/><rect x="13.2" y="8.8" width="6.2" height="1.9" rx="0.5" fill="currentColor"/></g>' +
          '<g class="mbx-kin-louver"><rect x="4.6" y="12.1" width="6.2" height="1.9" rx="0.5" fill="currentColor"/><rect x="13.2" y="12.1" width="6.2" height="1.9" rx="0.5" fill="currentColor"/></g>' +
          '<g class="mbx-kin-louver"><rect x="4.6" y="15.4" width="6.2" height="1.9" rx="0.5" fill="currentColor"/><rect x="13.2" y="15.4" width="6.2" height="1.9" rx="0.5" fill="currentColor"/></g>' +
          '<g class="mbx-kin-tiltrod"><line x1="7.7" y1="4.8" x2="7.7" y2="18.2" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/><line x1="16.3" y1="4.8" x2="16.3" y2="18.2" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></g>' +
        '</svg>';
      case "venetian":
        // Multimodal Venetian Blinds (Compound Slat Tilt + Vertical Lift Stack + Ladder Cords)
        return '<svg viewBox="0 0 24 24" fill="none">' +
          '<rect x="3.8" y="4.5" width="16.4" height="15.8" rx="1.5" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.2"/>' +
          '<rect x="2.8" y="2.8" width="18.4" height="2.7" rx="1" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="1.4"/>' +
          '<line x1="7.2" y1="5.5" x2="7.2" y2="18.5" stroke="currentColor" stroke-opacity="0.35" stroke-width="0.9" stroke-dasharray="1.5 1.5"/>' +
          '<line x1="16.8" y1="5.5" x2="16.8" y2="18.5" stroke="currentColor" stroke-opacity="0.35" stroke-width="0.9" stroke-dasharray="1.5 1.5"/>' +
          '<g class="mbx-kin-ven-stack">' +
            '<path class="mbx-kin-ven-slat" d="M5 8.1h14M5 10.9h14M5 13.7h14M5 16.4h14" stroke="currentColor" stroke-linecap="round"/>' +
            '<rect x="4.5" y="18.1" width="15" height="1.7" rx="0.8" fill="currentColor"/>' +
            '<circle cx="18.2" cy="20.7" r="1.05" fill="currentColor"/>' +
          '</g>' +
        '</svg>';
      case "curtain":
        return '<svg viewBox="0 0 24 24" fill="none"><rect x="5" y="5.5" width="14" height="14" rx="1.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-opacity="0.32" stroke-width="1.2"/>' +
          '<path d="M2.5 4.5h19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
          '<g class="mbx-kin-curt-l"><path d="M4.2 4.8h6.2v14.5H4.2Z" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.4"/></g>' +
          '<g class="mbx-kin-curt-r"><path d="M13.6 4.8h6.2v14.5h-6.2Z" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.4"/></g></svg>';
      case "spin":
        return '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.2"/>' +
          '<g class="mbx-kin-fan"><path d="M12 10.2c-1.5-4.3.7-7.1 3.5-6.5 2.1.5 2.1 3.4-.9 6.1Z" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="1.4"/>' +
          '<path d="M13.8 12c4.3-1.5 7.1.7 6.5 3.5-.5 2.1-3.4 2.1-6.1-.9Z" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="1.4"/>' +
          '<path d="M12 13.8c1.5 4.3-.7 7.1-3.5 6.5-2.1-.5-2.1-3.4.9-6.1Z" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="1.4"/>' +
          '<path d="M10.2 12c-4.3 1.5-7.1-.7-6.5-3.5.5-2.1 3.4-2.1 6.1.9Z" fill="currentColor" fill-opacity="0.48" stroke="currentColor" stroke-width="1.4"/></g>' +
          '<circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>';
      case "thermal":
        return '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="3.5" width="19" height="7.5" rx="2.2" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.6"/>' +
          '<path d="M5 8.8h14" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="18.5" cy="6.2" r="0.9" fill="currentColor"/>' +
          '<path class="mbx-kin-cool1" d="M6.5 13.2c-.8 1.6.8 2.8 0 4.5M12 13.2c-.8 1.6.8 2.8 0 4.5M17.5 13.2c-.8 1.6.8 2.8 0 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
          '<path class="mbx-kin-cool2" d="M9.2 14.5c-.7 1.4.7 2.5 0 3.9M14.8 14.5c-.7 1.4.7 2.5 0 3.9" stroke="currentColor" stroke-opacity="0.72" stroke-width="1.4" stroke-linecap="round"/></svg>';
      case "heat":
        return '<svg viewBox="0 0 24 24" fill="none"><path class="mbx-kin-heat1" d="M7.5 8c-.8-1.5.8-2.6 0-4.2M12 8c-.8-1.5.8-2.6 0-4.2M16.5 8c-.8-1.5.8-2.6 0-4.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
          '<rect x="3.5" y="9.5" width="17" height="10.5" rx="2" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6"/>' +
          '<path d="M7.5 9.5v10.5M12 9.5v10.5M16.5 9.5v10.5" stroke="currentColor" stroke-width="1.35"/></svg>';
      case "spray":
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M9.5 20.5h5M12 13.5v7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
          '<rect x="9.5" y="12" width="5" height="2.6" rx="1" fill="currentColor"/>' +
          '<path class="mbx-kin-spray" d="M12 12C10 6.5 5.8 5.5 3.2 9.5M12 12c2-5.5 6.2-6.5 8.8-2.5M12 12V4.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>';
      case "eq":
        return '<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="4" width="19" height="13" rx="2.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.65"/>' +
          '<path d="M8.5 20.2h7M12 17v3.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>' +
          '<line class="mbx-kin-eq1" x1="9" y1="14.5" x2="9" y2="7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
          '<line class="mbx-kin-eq2" x1="12" y1="14.5" x2="12" y2="7.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
          '<line class="mbx-kin-eq3" x1="15" y1="14.5" x2="15" y2="8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      case "radar":
        return '<svg viewBox="0 0 24 24" fill="none"><circle class="mbx-kin-radar1" cx="12" cy="12" r="6.2" stroke="currentColor" stroke-width="1.5"/>' +
          '<circle class="mbx-kin-radar2" cx="12" cy="12" r="8.8" stroke="currentColor" stroke-width="1.3"/>' +
          '<rect x="8.2" y="10.2" width="7.6" height="6.2" rx="1.6" fill="currentColor" fill-opacity="0.36" stroke="currentColor" stroke-width="1.5"/>' +
          '<path d="M9.8 10.2V8.3a2.2 2.2 0 0 1 4.4 0v1.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
      case "rgb_wheel":
        return '<svg viewBox="0 0 24 24" fill="none"><g class="mbx-kin-wheel">' +
          '<path d="M12 3a9 9 0 0 1 7.8 4.5" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M19.8 7.5a9 9 0 0 1 0 9" stroke="#eab308" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M19.8 16.5A9 9 0 0 1 12 21" stroke="#10b981" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M12 21a9 9 0 0 1-7.8-4.5" stroke="#06b6d4" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M4.2 16.5a9 9 0 0 1 0-9" stroke="#3b82f6" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M4.2 7.5A9 9 0 0 1 12 3" stroke="#1e40af" stroke-width="3.2" stroke-linecap="round"/></g>' +
          '<circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity="0.22"/></svg>';
      case "cct_wave":
        return '<svg class="mbx-kin-cct" viewBox="0 0 24 24" fill="none">' +
          '<circle cx="12" cy="12" r="5.2" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.7"/>' +
          '<g class="mbx-kin-rays" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 2.2v2.3M12 19.5v2.3M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.2 12h2.3M19.5 12h2.3M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></g></svg>';
      case "speed_up":
        return '<svg viewBox="0 0 24 24" fill="none"><g class="mbx-kin-chv-up" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7l5 5-5 5M13 7l5 5-5 5"/></g></svg>';
      case "speed_down":
        return '<svg viewBox="0 0 24 24" fill="none"><g class="mbx-kin-chv-dn" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7l-5 5 5 5M11 7l-5 5 5 5"/></g></svg>';
      case "power_off":
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5v7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7.2 6.3a7.5 7.5 0 1 0 9.6 0" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/></svg>';
      case "scene_spark":
        return '<svg viewBox="0 0 24 24" fill="none"><g class="mbx-kin-rays"><path d="M12 3l2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1L12 3Z" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></g></svg>';
      default:
        return '<svg viewBox="0 0 24 24" fill="none"><g class="mbx-kin-rays" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">' +
          '<path d="M12 1.5v2.2M4.4 4.6l1.5 1.5M19.6 4.6l-1.5 1.5M2 11.2h2.1M19.9 11.2H22"/></g>' +
          '<path d="M9.3 18h5.4M10.1 20.8h3.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>' +
          '<path d="M12 4.3a6.1 6.1 0 0 0-3.7 11c.6.5.9 1.1.9 1.9h5.6c0-.8.3-1.4.9-1.9A6.1 6.1 0 0 0 12 4.3Z" fill="currentColor" fill-opacity="0.38" stroke="currentColor" stroke-width="1.7"/></svg>';
    }
  }

  function renderTileSquircle(dev, animOverride) {
    ensureStyles(document);
    const sc = resolveSceneType(dev, animOverride || (dev && dev.animStyle));
    const rgb = resolveAccentRgb(dev, sc);
    return '<div class="mbx-kin-box" style="--crgb:' + rgb + '">' + svgForScene(sc) + '</div>';
  }

  const SVG_NS = "http://www.w3.org/2000/svg";

  function ensureFxLayer(svgEl) {
    if (!svgEl) return null;
    ensureStyles(svgEl.ownerDocument || document);
    let g = svgEl.querySelector("g.mbx-virtual-fx-layer");
    if (!g) {
      g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("class", "mbx-virtual-fx-layer");
      g.style.pointerEvents = "none";
      svgEl.appendChild(g);
    }
    return g;
  }

  function startHoldCharge(svgEl, x, y, durationMs) {
    const g = ensureFxLayer(svgEl);
    if (!g) return null;
    stopHoldCharge(svgEl);
    const wrap = document.createElementNS(SVG_NS, "g");
    wrap.setAttribute("class", "mbx-hold-charger");
    wrap.setAttribute("transform", "translate(" + (x || 0).toFixed(1) + "," + (y || 0).toFixed(1) + ")");

    const bgRing = document.createElementNS(SVG_NS, "circle");
    bgRing.setAttribute("r", "14");
    bgRing.setAttribute("fill", "rgba(14,165,233,0.12)");
    bgRing.setAttribute("stroke", "rgba(14,165,233,0.28)");
    bgRing.setAttribute("stroke-width", "2.2");

    const arc = document.createElementNS(SVG_NS, "circle");
    arc.setAttribute("r", "14");
    arc.setAttribute("fill", "none");
    arc.setAttribute("stroke", "#0369a1");
    arc.setAttribute("stroke-width", "3");
    arc.setAttribute("stroke-linecap", "round");
    arc.setAttribute("stroke-dasharray", "88");
    arc.setAttribute("stroke-dashoffset", "88");
    arc.setAttribute("transform", "rotate(-90)");
    arc.style.animation = "mbxHoldChargeAnim " + (durationMs || 550) + "ms linear forwards";

    wrap.appendChild(bgRing);
    wrap.appendChild(arc);
    g.appendChild(wrap);
    svgEl.__mbxActiveCharger = wrap;
    return wrap;
  }

  function stopHoldCharge(svgEl) {
    if (svgEl && svgEl.__mbxActiveCharger) {
      try { svgEl.__mbxActiveCharger.remove(); } catch (_) {}
      svgEl.__mbxActiveCharger = null;
    }
  }

  function fireGestureBurst(svgEl, x, y, gesture) {
    const g = ensureFxLayer(svgEl);
    if (!g) return;
    stopHoldCharge(svgEl);

    const cfgMap = {
      single_tap: { rings: 1, colors: ["#06b6d4"], badge: "1\u00d7" },
      double_tap: { rings: 2, colors: ["#1e40af", "#06b6d4"], badge: "2\u00d7 DOUBLE" },
      triple_tap: { rings: 3, colors: ["#1e40af", "#ec4899", "#10b981"], badge: "3\u00d7 TRIPLE \u2728" },
      long_hold:  { rings: 2, colors: ["#0369a1", "#1e3a8a"], badge: "HOLD \u26a1" }
    };
    const spec = cfgMap[gesture] || cfgMap.single_tap;

    const grp = document.createElementNS(SVG_NS, "g");
    grp.setAttribute("transform", "translate(" + (x || 0).toFixed(1) + "," + (y || 0).toFixed(1) + ")");

    for (let i = 0; i < spec.rings; i++) {
      const c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("r", String(10 + i * 2.5));
      c.setAttribute("fill", "none");
      c.setAttribute("stroke", spec.colors[i % spec.colors.length]);
      c.setAttribute("stroke-width", String(2.6 - i * 0.4));
      c.style.transformOrigin = "0px 0px";
      c.style.animation = "mbxSvgRipple " + (460 + i * 130) + "ms cubic-bezier(0.16,1,0.3,1) " + (i * 85) + "ms forwards";
      grp.appendChild(c);
    }

    if (gesture !== "single_tap") {
      const pillG = document.createElementNS(SVG_NS, "g");
      pillG.style.animation = "mbxSvgBadgeFloat 820ms ease-out forwards";
      const txtStr = spec.badge;
      const w = Math.max(26, txtStr.length * 5.6 + 10);

      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", String(-w / 2));
      rect.setAttribute("y", "-24");
      rect.setAttribute("width", String(w));
      rect.setAttribute("height", "13");
      rect.setAttribute("rx", "6.5");
      rect.setAttribute("fill", spec.colors[0]);

      const txt = document.createElementNS(SVG_NS, "text");
      txt.setAttribute("x", "0");
      txt.setAttribute("y", "-15.2");
      txt.setAttribute("text-anchor", "middle");
      txt.setAttribute("fill", "#ffffff");
      txt.setAttribute("font-size", "7.2");
      txt.setAttribute("font-weight", "900");
      txt.setAttribute("font-family", "system-ui,-apple-system,sans-serif");
      txt.textContent = txtStr;

      pillG.appendChild(rect);
      pillG.appendChild(txt);
      grp.appendChild(pillG);
    }

    g.appendChild(grp);
    setTimeout(() => { try { grp.remove(); } catch (_) {} }, 960);
  }

  function renderSliderPlasma(svgEl, x, y, valText, accentColor) {
    const g = ensureFxLayer(svgEl);
    if (!g || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const col = accentColor || "#0ea5e9";

    const crumb = document.createElementNS(SVG_NS, "circle");
    crumb.setAttribute("cx", x.toFixed(1));
    crumb.setAttribute("cy", y.toFixed(1));
    crumb.setAttribute("r", "5.2");
    crumb.setAttribute("fill", col);
    crumb.setAttribute("fill-opacity", "0.45");
    crumb.style.transition = "all 320ms ease-out";
    g.appendChild(crumb);
    requestAnimationFrame(() => {
      crumb.setAttribute("r", "1.2");
      crumb.setAttribute("fill-opacity", "0");
    });
    setTimeout(() => { try { crumb.remove(); } catch (_) {} }, 340);

    let hud = svgEl.__mbxSliderHud;
    if (!hud) {
      hud = document.createElementNS(SVG_NS, "g");
      const halo = document.createElementNS(SVG_NS, "circle");
      halo.setAttribute("r", "9.5");
      halo.setAttribute("fill", "rgba(14,165,233,0.18)");
      halo.setAttribute("stroke", col);
      halo.setAttribute("stroke-width", "2.2");
      hud.__halo = halo;

      const pill = document.createElementNS(SVG_NS, "rect");
      pill.setAttribute("y", "-25");
      pill.setAttribute("height", "13");
      pill.setAttribute("rx", "6.5");
      pill.setAttribute("fill", "#0f172a");
      pill.setAttribute("stroke", col);
      pill.setAttribute("stroke-width", "1.1");
      hud.__pill = pill;

      const lbl = document.createElementNS(SVG_NS, "text");
      lbl.setAttribute("x", "0");
      lbl.setAttribute("y", "-16.1");
      lbl.setAttribute("text-anchor", "middle");
      lbl.setAttribute("fill", "#f8fafc");
      lbl.setAttribute("font-size", "7.3");
      lbl.setAttribute("font-weight", "800");
      lbl.setAttribute("font-family", "ui-monospace,Consolas,monospace");
      hud.__lbl = lbl;

      hud.appendChild(halo);
      hud.appendChild(pill);
      hud.appendChild(lbl);
      g.appendChild(hud);
      svgEl.__mbxSliderHud = hud;
    }
    hud.setAttribute("transform", "translate(" + x.toFixed(1) + "," + y.toFixed(1) + ")");
    hud.__halo.setAttribute("stroke", col);
    hud.__pill.setAttribute("stroke", col);
    const disp = String(valText || "");
    const pw = Math.max(24, disp.length * 5.2 + 10);
    hud.__pill.setAttribute("x", String(-pw / 2));
    hud.__pill.setAttribute("width", String(pw));
    hud.__lbl.textContent = disp;

    clearTimeout(svgEl.__mbxSliderHudTimer);
    svgEl.__mbxSliderHudTimer = setTimeout(() => {
      if (svgEl.__mbxSliderHud) {
        try { svgEl.__mbxSliderHud.remove(); } catch (_) {}
        svgEl.__mbxSliderHud = null;
      }
    }, 520);
  }

  function attachCapacitiveSliderFx(svgEl) {
    if (!svgEl || svgEl.__mbxSliderFxBound) return;
    svgEl.__mbxSliderFxBound = true;

    function toSvgPt(clientX, clientY) {
      try {
        if (svgEl.createSVGPoint && svgEl.getScreenCTM) {
          const pt = svgEl.createSVGPoint();
          pt.x = clientX; pt.y = clientY;
          const ctm = svgEl.getScreenCTM();
          if (ctm) return pt.matrixTransform(ctm.inverse());
        }
      } catch (_) {}
      return null;
    }

    let activeAnalogEl = null;
    svgEl.addEventListener("pointerdown", (ev) => {
      const hit = ev.target && ev.target.closest && ev.target.closest(".mbx-hit");
      if (!hit) return;
      const act = String(hit.getAttribute("data-act") || "");
      const isDual = hit.getAttribute("data-dual-slider") === "1";
      if (isDual || ["hue", "brightness", "kelvin", "color_temp", "saturation"].includes(act) || act.includes("_seg_")) {
        activeAnalogEl = hit;
      }
    }, true);

    window.addEventListener("pointermove", (ev) => {
      if (!activeAnalogEl) return;
      const pt = toSvgPt(ev.clientX, ev.clientY);
      if (!pt) return;
      const act = String(activeAnalogEl.getAttribute("data-act") || "slider");
      const bb = activeAnalogEl.getBBox ? activeAnalogEl.getBBox() : null;
      let valStr = act.toUpperCase();
      let col = "#0ea5e9";
      if (act === "hue" && bb && bb.width > 10) {
        const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
        const deg = Math.round(((Math.atan2(pt.y - cy, pt.x - cx) * 180 / Math.PI) + 450) % 360);
        col = "hsl(" + deg + ", 92%, 54%)";
        valStr = deg + "\u00b0 RGB";
      } else if (bb && (bb.width > 4 || bb.height > 4)) {
        const horiz = bb.width >= bb.height;
        const frac = Math.max(0, Math.min(1, horiz ? ((pt.x - bb.x) / Math.max(1, bb.width)) : (1 - (pt.y - bb.y) / Math.max(1, bb.height))));
        const pct = Math.round(frac * 100);
        if (act === "kelvin" || act === "color_temp") {
          const k = Math.round(2700 + frac * (6500 - 2700));
          col = frac < 0.5 ? "#f59e0b" : "#38bdf8";
          valStr = k + "K";
        } else {
          col = act === "brightness" ? "#eab308" : "#0ea5e9";
          valStr = pct + "%";
        }
      }
      renderSliderPlasma(svgEl, pt.x, pt.y, valStr, col);
    }, true);

    const clearAnalog = () => { activeAnalogEl = null; };
    window.addEventListener("pointerup", clearAnalog, true);
    window.addEventListener("pointercancel", clearAnalog, true);
  }

  global.MiBoxerKineticTiles = {
    getAnimPresetsLocalized,
    renderTileSquircle,
    startHoldCharge,
    stopHoldCharge,
    fireGestureBurst,
    renderSliderPlasma,
    attachCapacitiveSliderFx
  };
})(typeof window !== "undefined" ? window : globalThis);
/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_END === */

/*!
 * Smart Spaces Suite — MiBoxer Capacitive Stencil Studio & Catalog
 * Copyright (C) 2025-2026 Paul Craton (You-Automate)
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
// [MLRS_OUTER_CLOSURE_GUARD_V1]
;(function() {
// [MLRS_NLS_I18N_START]
;(function mlrsRuntimeInit(root, DICTS) {
  if (root.MLRS_I18N && root.MLRS_I18N.__v === 2) return;

  const normKey = (s) => String(s || '').replace(/\uFE0F/g, '').replace(/\s+/g, ' ').trim();
  const NORM_EXACT = {};
  const COMPILED_PATTERNS = {};

  Object.keys(DICTS).forEach((code) => {
    const map = {};
    const ex = DICTS[code].exact || {};
    Object.keys(ex).forEach((k) => { map[normKey(k)] = ex[k]; });
    NORM_EXACT[code] = map;
    COMPILED_PATTERNS[code] = (DICTS[code].patterns || []).map(([rx, rep]) => [new RegExp(rx), rep]);
  });

  const STORAGE_KEY = 'mlrs_ui_lang_v1';
  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();
  const observedRoots = new WeakSet();
  let currentLang = 'en';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICTS[saved]) currentLang = saved;
  } catch (_e) {}

  function translateFragments(str, dict) {
    let out = str;
    const frags = dict.fragments || [];
    for (let i = 0; i < frags.length; i++) {
      const [src, dst] = frags[i];
      if (out.includes(src)) out = out.split(src).join(dst);
    }
    return out;
  }

  function translateString(raw, lang) {
    if (!raw || lang === 'en' || !DICTS[lang]) return raw;
    const dict = DICTS[lang];
    const lead = (raw.match(/^\s*/) || [''])[0];
    const trail = (raw.match(/\s*$/) || [''])[0];
    const core = raw.slice(lead.length, raw.length - trail.length);
    if (!core) return raw;

    if (dict.exact && Object.prototype.hasOwnProperty.call(dict.exact, core)) {
      return lead + dict.exact[core] + trail;
    }
    const nk = normKey(core);
    if (NORM_EXACT[lang] && Object.prototype.hasOwnProperty.call(NORM_EXACT[lang], nk)) {
      return lead + NORM_EXACT[lang][nk] + trail;
    }
    const pats = COMPILED_PATTERNS[lang] || [];
    for (let i = 0; i < pats.length; i++) {
      const [rx, rep] = pats[i];
      if (rx.test(core)) {
        const replaced = core.replace(rx, rep);
        return lead + translateFragments(replaced, dict) + trail;
      }
    }
    const fragOut = translateFragments(core, dict);
    return fragOut !== core ? (lead + fragOut + trail) : raw;
  }

  let applying = false;
  function processRoot(rootNode) {
    if (!rootNode) return;
    applying = true;
    try {
      const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, null);
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (!p) continue;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'TEXTAREA') continue;
        if (p.closest && (p.closest('[data-mlrs-no-i18n="1"]') || p.closest('svg'))) continue;

        const curVal = n.nodeValue || '';
        if (!curVal.trim()) continue;

        if (!origTextMap.has(n)) {
          origTextMap.set(n, curVal);
        } else if (currentLang !== 'en') {
          const prevOrig = origTextMap.get(n);
          const expected = translateString(prevOrig, currentLang);
          if (curVal !== expected && curVal !== prevOrig) {
            origTextMap.set(n, curVal);
          }
        } else {
          origTextMap.set(n, curVal);
        }

        const base = origTextMap.get(n);
        const target = currentLang === 'en' ? base : translateString(base, currentLang);
        if (n.nodeValue !== target) n.nodeValue = target;
      }

      if (rootNode.querySelectorAll) {
        rootNode.querySelectorAll('[title],[placeholder]').forEach((el) => {
          if (el.closest && el.closest('[data-mlrs-no-i18n="1"]')) return;
          let rec = origAttrMap.get(el);
          if (!rec) { rec = {}; origAttrMap.set(el, rec); }
          ['title', 'placeholder'].forEach((attr) => {
            if (!el.hasAttribute(attr)) return;
            const v = el.getAttribute(attr) || '';
            if (!rec[attr]) rec[attr] = v;
            const nextV = currentLang === 'en' ? rec[attr] : translateString(rec[attr], currentLang);
            if (v !== nextV) el.setAttribute(attr, nextV);
          });
        });
        mountSwitchersIn(rootNode);
        rootNode.querySelectorAll('*').forEach((el) => {
          if (el.shadowRoot) observeTarget(el.shadowRoot);
        });
      }
    } finally {
      applying = false;
    }
  }

  function createSwitcherEl() {
    const wrap = document.createElement('span');
    wrap.setAttribute('data-mlrs-lang-sw', '1');
    wrap.setAttribute('data-mlrs-no-i18n', '1');
    wrap.style.cssText = 'display:inline-flex;align-items:center;border:1px solid rgba(2,132,199,0.45);border-radius:999px;overflow:hidden;background:rgba(2,132,199,0.08);font-size:11.5px;font-weight:800;line-height:1;flex-shrink:0;vertical-align:middle;';
    const mkBtn = (code, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-lang-code', code);
      const active = currentLang === code;
      b.style.cssText = 'border:none;cursor:pointer;padding:5px 9px;font-size:11px;font-weight:800;transition:all 0.15s;' +
        (active ? 'background:#0369a1;color:#ffffff;' : 'background:transparent;color:inherit;opacity:0.82;');
      b.textContent = label;
      b.onclick = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        setLanguage(code);
      };
      return b;
    };
    wrap.appendChild(mkBtn('en', '\uD83C\uDF10 EN'));
    wrap.appendChild(mkBtn('zh-CN', '\u7B80\u4F53\u4E2D\u6587'));
    return wrap;
  }

  function refreshAllSwitcherButtons(rootNode) {
    if (!rootNode || !rootNode.querySelectorAll) return;
    rootNode.querySelectorAll('[data-mlrs-lang-sw="1"] [data-lang-code]').forEach((b) => {
      const active = b.getAttribute('data-lang-code') === currentLang;
      b.style.background = active ? '#0369a1' : 'transparent';
      b.style.color = active ? '#ffffff' : 'inherit';
      b.style.opacity = active ? '1' : '0.82';
    });
  }

  function mountSwitchersIn(rootNode) {
    if (!rootNode || !rootNode.querySelectorAll) return;
    rootNode.querySelectorAll('.hdr .actions').forEach((act) => {
      if (!act.querySelector('[data-mlrs-lang-sw="1"]')) act.insertBefore(createSwitcherEl(), act.firstChild);
    });
    rootNode.querySelectorAll('.mlrs-topbar').forEach((tb) => {
      if (!tb.querySelector('[data-mlrs-lang-sw="1"]')) {
        const closeBtn = tb.querySelector('button:last-of-type');
        if (closeBtn && closeBtn.parentElement === tb) {
          const rightGrp = document.createElement('div');
          rightGrp.style.cssText = 'display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;';
          tb.insertBefore(rightGrp, closeBtn);
          rightGrp.appendChild(createSwitcherEl());
          rightGrp.appendChild(closeBtn);
        } else {
          tb.appendChild(createSwitcherEl());
        }
      }
    });
    rootNode.querySelectorAll('.nav-bar > div:last-child, header.top-bar .top-right').forEach((bar) => {
      if (!bar.querySelector('[data-mlrs-lang-sw="1"]')) bar.insertBefore(createSwitcherEl(), bar.firstChild);
    });
    refreshAllSwitcherButtons(rootNode);
  }

  const allRoots = new Set();
  let scheduled = false;
  function scheduleSweep() {
    if (scheduled) return;
    scheduled = true;
    Promise.resolve().then(() => {
      scheduled = false;
      allRoots.forEach((r) => processRoot(r));
    });
  }

  function observeTarget(target) {
    if (!target || observedRoots.has(target)) return;
    observedRoots.add(target);
    allRoots.add(target);
    const obs = new MutationObserver(() => {
      if (!applying) scheduleSweep();
    });
    obs.observe(target, { childList: true, subtree: true, characterData: true });
    processRoot(target);
  }

  function setLanguage(lang) {
    if (!DICTS[lang]) lang = 'en';
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (_e) {}
    allRoots.forEach((r) => {
      refreshAllSwitcherButtons(r);
      processRoot(r);
    });
    try { window.dispatchEvent(new CustomEvent('mlrs-lang-changed', { detail: { lang } })); } catch (_e) {}
  }

  function boot() {
    if (document.body) observeTarget(document.body);
    document.querySelectorAll('*').forEach((el) => {
      if (el.shadowRoot) observeTarget(el.shadowRoot);
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (ev) => {
      if (ev.key === STORAGE_KEY && ev.newValue && DICTS[ev.newValue] && ev.newValue !== currentLang) {
        setLanguage(ev.newValue);
      }
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      setTimeout(boot, 0);
    }
    setInterval(() => {
      if (document.body && !observedRoots.has(document.body)) observeTarget(document.body);
      document.querySelectorAll('milight-remote-studio-panel').forEach((el) => {
        if (el.shadowRoot && !observedRoots.has(el.shadowRoot)) observeTarget(el.shadowRoot);
      });
    }, 600);
  }

  root.MLRS_I18N = {
    __v: 2,
    t: (str, lang) => translateString(String(str || ''), lang || currentLang),
    getLanguage: () => currentLang,
    setLanguage,
    observeTarget,
    dictionaries: DICTS
  };
})(typeof window !== "undefined" ? window : globalThis, {"en":{"meta":{"language":"English","code":"en","direction":"ltr","note":"Master English UI strings for MiBoxer / MiBOXER Remote & Panel Studio. Code comments and identifiers remain in English."},"exact":{"MiBoxer Visual Remote & Panel Studio":"MiBoxer Visual Remote & Panel Studio","1:1 finger-aligned reticles & peelable capacitive stencils (":"1:1 finger-aligned reticles & peelable capacitive stencils (","🟢 Physical RF":"🟢 Physical RF","🟠 Virtual UI":"🟠 Virtual UI","Live Dispatch":"Live Dispatch","🧩 Sample Remotes & Stencils":"🧩 Sample Remotes & Stencils","🪄 Recommend Remote":"🪄 Recommend Remote","🩺 Remote Doctor":"🩺 Remote Doctor","REMOTE DOCTOR":"REMOTE DOCTOR","🎨 Stencil Studio":"🎨 Stencil Studio","🔄 Sync Remotes":"🔄 Sync Remotes","⏳ Syncing Hub…":"⏳ Syncing Hub…","Hub #/remotes ↗":"Hub #/remotes ↗","🏠 3D Twin ↗":"🏠 3D Twin ↗","Loading registered remotes...":"Loading registered remotes...","🧭 What would you like to do today?":"🧭 What would you like to do today?","👋 What would you like to do today?":"👋 What would you like to do today?","(Bare Build Walkthrough, Templates, Device Mapping, POD Export)":"(Bare Build Walkthrough, Templates, Device Mapping, POD Export)","Pick a guided workflow below to jump straight in:":"Pick a guided workflow below to jump straight in:","Show 6 Workflows ▾":"Show 6 Workflows ▾","Hide Options ▴":"Hide Options ▴","Browse Sample Remotes & Stencils":"Browse Sample Remotes & Stencils","Recommend Remote for My Devices":"Recommend Remote for My Devices","Build Remote from Bare Glass":"Build Remote from Bare Glass","Map Buttons & Sliders to Devices":"Map Buttons & Sliders to Devices","Guided Studio Showcase":"Guided Studio Showcase","1:1 Print Sheet & Luminous POD":"1:1 Print Sheet & Luminous POD","Live 2.4 GHz RF vs Virtual Screen Reticles":"Live 2.4 GHz RF vs Virtual Screen Reticles","Physical MiBoxer wall-panel touches glow Green (RF) while screen clicks/drags glow Amber (UI) with 1:1 finger tracking.":"Physical MiBoxer wall-panel touches glow Green (RF) while screen clicks/drags glow Amber (UI) with 1:1 finger tracking.","Real-World Peel-Back Custom Stencils":"Real-World Peel-Back Custom Stencils","Visual Button & Gesture Mapper (Zero YAML Required)":"Visual Button & Gesture Mapper (Zero YAML Required)","Physical Finger Position Calibration":"Physical Finger Position Calibration","1:1 Millimeter SVG, 10 mm Ruler Print & POD JSON":"1:1 Millimeter SVG, 10 mm Ruler Print & POD JSON","Fullscreen Capacitive Stencil Studio":"Fullscreen Capacitive Stencil Studio","Design custom multi-zone room icons, mask unused buttons, and configure Step-Cycle (1 to 6) + Long-Hold pads.":"Design custom multi-zone room icons, mask unused buttons, and configure Step-Cycle (1 to 6) + Long-Hold pads.","Open Stencil Studio":"Open Stencil Studio","◀ Prev":"◀ Prev","Next ▶":"Next ▶","Pulse Live Demo":"Pulse Live Demo","✕ Hide":"✕ Hide","Test 2x Double Tap":"Test 2x Double Tap","Highlight Calibration":"Highlight Calibration","Download 1:1 SVG":"Download 1:1 SVG","1. Remotes & Stencils":"1. Remotes & Stencils","🧩 All Samples":"🧩 All Samples","All":"All","My Hub":"My Hub","✨ Samples":"✨ Samples","Capacitive Panel":"Capacitive Panel","Handheld RF":"Handheld RF","Idle — press remote or drag faceplate":"Idle — press remote or drag faceplate","Hardware Faceplate":"Hardware Faceplate","Click or drag wheel, sliders, or stencil pads":"Click or drag wheel, sliders, or stencil pads","🟠 Ready":"🟠 Ready","🟢 RF Touch":"🟢 RF Touch","🟠 Virtual Click":"🟠 Virtual Click","🟢 Paired Overlay":"🟢 Paired Overlay","⇄ Bare":"⇄ Bare","📱 Phone QR & Live 3D":"📱 Phone QR & Live 3D","🌙 Fullscreen + Glow":"🌙 Fullscreen + Glow","📡 Bare Factory Hardware":"📡 Bare Factory Hardware","🩹 Peel Back Stencil":"🩹 Peel Back Stencil","Peel back custom stencil to see original remote underneath":"Peel back custom stencil to see original remote underneath","Click corner to peel back stencil":"Click corner to peel back stencil","Click corner to peel back custom stencil":"Click corner to peel back custom stencil","🎯 1. Button Mapper":"🎯 1. Button Mapper","🔗 2. Hardware Link & Calibrate":"🔗 2. Hardware Link & Calibrate","🖨️ 3. Stencil & 1:1 Print / POD":"🖨️ 3. Stencil & 1:1 Print / POD","📄 4. YAML":"📄 4. YAML","Click any pad, zone, or wheel slice on the center faceplate to select it.":"Click any pad, zone, or wheel slice on the center faceplate to select it.","Step A — Choose Gesture & Click ▶ Test to Simulate Live":"Step A — Choose Gesture & Click ▶ Test to Simulate Live","👆 Single Tap (1x)":"👆 Single Tap (1x)","👆 Single Tap (1×)":"👆 Single Tap (1×)","Instant press":"Instant press","✌️ Double Tap (2x)":"✌️ Double Tap (2x)","✌️ Double Tap (2×)":"✌️ Double Tap (2×)","Quick 2-press":"Quick 2-press","🤟 Triple Tap (3x)":"🤟 Triple Tap (3x)","🤟 Triple Tap (3×)":"🤟 Triple Tap (3×)","3-press scene":"3-press scene","⏱️ Long Hold":"⏱️ Long Hold","Hold ~0.7s":"Hold ~0.7s","▶ Test":"▶ Test","Step B — Target Home Assistant Device & Action":"Step B — Target Home Assistant Device & Action","💡 Lights":"💡 Lights","🌀 Fans":"🌀 Fans","❄️ Climate":"❄️ Climate","🪟 Covers":"🪟 Covers","🔌 Switches":"🔌 Switches","🎬 Scenes":"🎬 Scenes","▶ Test Device":"▶ Test Device","🔄 Toggle":"🔄 Toggle","🟢 Turn ON":"🟢 Turn ON","⚫ Turn OFF":"⚫ Turn OFF","⬆️ Open":"⬆️ Open","⬇️ Close":"⬇️ Close","Toggle":"Toggle","Turn On":"Turn On","Turn Off":"Turn Off","Open Cover":"Open Cover","Close Cover":"Close Cover","Optional automation label (auto-named if blank)":"Optional automation label (auto-named if blank)","✨ Save Mapping to HA":"✨ Save Mapping to HA","💾 Save Mapping to HA":"💾 Save Mapping to HA","🔗 Two-Way Physical Panel & Custom Stencil Pairing":"🔗 Two-Way Physical Panel & Custom Stencil Pairing","Pair a custom stencil exclusively with its matching base hardware shell so physical 2.4 GHz touches animate your custom stencil & peel-back view.":"Pair a custom stencil exclusively with its matching base hardware shell so physical 2.4 GHz touches animate your custom stencil & peel-back view.","🎯 Physical Capacitive Wheel & Slider Calibration":"🎯 Physical Capacitive Wheel & Slider Calibration","Open Custom View →":"Open Custom View →","Unlink":"Unlink","+ New Stencil":"+ New Stencil","Link & Open":"Link & Open","Reset":"Reset","12 o'clock (Top)":"12 o'clock (Top)","3 o'clock (Right)":"3 o'clock (Right)","Left / Bottom End:":"Left / Bottom End:","Right / Top End:":"Right / Top End:","Lock Left End →":"Lock Left End →","Save Right End ✓":"Save Right End ✓","Finish":"Finish","Cancel":"Cancel","🖨️ Stencil Designer & 1:1 Millimeter Print / POD":"🖨️ Stencil Designer & 1:1 Millimeter Print / POD","Design full custom stencils or export calibrated 1:1 vector decals.":"Design full custom stencils or export calibrated 1:1 vector decals.","🎨 Launch Fullscreen Stencil Studio":"🎨 Launch Fullscreen Stencil Studio","🎨 Edit Stencil":"🎨 Edit Stencil","Overlay & Accessibility Theme":"Overlay & Accessibility Theme","Standard Overlay":"Standard Overlay","High-Contrast Labels":"High-Contrast Labels","Large-Print / Accessibility":"Large-Print / Accessibility","Print / Sticker Material":"Print / Sticker Material","Peelable / Repositionable Matte Vinyl":"Peelable / Repositionable Matte Vinyl","Permanent Matte Vinyl":"Permanent Matte Vinyl","Laminated PET Decal":"Laminated PET Decal","Die-Cut Stencil":"Die-Cut Stencil","Quick Badge Target":"Quick Badge Target","Quick Badge Icon & Text":"Quick Badge Icon & Text","None":"None","Set":"Set","⬇ Download 1:1 SVG":"⬇ Download 1:1 SVG","⬇ Download 1:1 Stencil Cut SVG":"⬇ Download 1:1 Stencil Cut SVG","🖨️ Print Sheet (10mm Ruler)":"🖨️ Print Sheet (10mm Ruler)","📦 Download POD JSON":"📦 Download POD JSON","📋 Copy POD JSON":"📋 Copy POD JSON","10 mm × 10 mm Scale Check Box (Measure with ruler before cutting)":"10 mm × 10 mm Scale Check Box (Measure with ruler before cutting)","Optional Home Assistant Automation YAML (updates live from Tab 1):":"Optional Home Assistant Automation YAML (updates live from Tab 1):","📋 Copy YAML":"📋 Copy YAML","📡 Fire Virtual Event":"📡 Fire Virtual Event","🧩 Sample Remotes & Custom Stencil Lab":"🧩 Sample Remotes & Custom Stencil Lab","Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.":"Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.","✕ Close":"✕ Close","Close":"Close","Sliders":"Sliders","Zones":"Zones","starter":"starter","Factory Base Hardware":"Factory Base Hardware","1 Starter Layout":"1 Starter Layout","✏️ Design Preview":"✏️ Design Preview","🧪 Test Sample Interactive":"🧪 Test Sample Interactive","🎨 Customise & Save for POD":"🎨 Customise & Save for POD","Selected on Stage":"Selected on Stage","🧪 Test on Stage":"🧪 Test on Stage","🧪 Test":"🧪 Test","✏️ Customise & Save":"✏️ Customise & Save","⚖️ Side-by-Side Compare":"⚖️ Side-by-Side Compare","🎨 Stencil Overlay":"🎨 Stencil Overlay","+ 1:1 Stencil":"+ 1:1 Stencil","Sample stencil template":"Sample stencil template","Default pad and zone layout ready for custom 1:1 mm stencil design":"Default pad and zone layout ready for custom 1:1 mm stencil design","Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.":"Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.","1. Design Stencil":"1. Design Stencil","2. Interactive Test":"2. Interactive Test","✨ Glow All":"✨ Glow All","🎛️ Gestures & Segments":"🎛️ Gestures & Segments","Custom Remote Name:":"Custom Remote Name:","Custom Remote Name":"Custom Remote Name","🧩 Sample":"🧩 Sample","🛠️ Work in Progress":"🛠️ Work in Progress","✅ In Production / Configured":"✅ In Production / Configured","Map/Relay to Already Configured Remote:":"Map/Relay to Already Configured Remote:","Direct (No Relay)":"Direct (No Relay)","🧼 Bare Panel":"🧼 Bare Panel","Templates:":"Templates:","Expand All":"Expand All","Collapse":"Collapse","1. Segment Wheels & Bars (Buttons or Sliders)":"1. Segment Wheels & Bars (Buttons or Sliders)","2. Surface Theme & Print Palette":"2. Surface Theme & Print Palette","Theme Preset":"Theme Preset","Glass":"Glass","Keycap Fill":"Keycap Fill","Cut/Border":"Cut/Border","Icon/Text Ink":"Icon/Text Ink","Default Pad Style":"Default Pad Style","Filled Keycap":"Filled Keycap","Crisp Dark Badge (Best on Graphics)":"Crisp Dark Badge (Best on Graphics)","Crisp Dark Badge (High Contrast)":"Crisp Dark Badge (High Contrast)","Solid White Badge (High Contrast)":"Solid White Badge (High Contrast)","Crisp Stencil Outline":"Crisp Stencil Outline","Crisp Outline":"Crisp Outline","Frameless Icon + Label":"Frameless Icon + Label","Icon + Label Only":"Icon + Label Only","Mask / Blank Unused Slot":"Mask / Blank Unused Slot","Background Colour":"Background Colour","Boundary Line Colour":"Boundary Line Colour","🖼️ Custom Background Graphic":"🖼️ Custom Background Graphic","🎨 Or pick a Built-In Accessible / Showcase Artwork…":"🎨 Or pick a Built-In Accessible / Showcase Artwork…","Fit Mode":"Fit Mode","Cover (Fill Glass)":"Cover (Fill Glass)","Contain (Whole Image)":"Contain (Whole Image)","Stretch 1:1":"Stretch 1:1","Panel Header Title":"Panel Header Title","Default Stencil Font":"Default Stencil Font","Luminous Glow Ink":"Luminous Glow Ink","✨ Glow Everything":"✨ Glow Everything","✕ Clear Glow":"✕ Clear Glow","🌙 Test in Dark":"🌙 Test in Dark","Outer Boundary":"Outer Boundary","Header / Title":"Header / Title","All Buttons, Wheel & Sliders":"All Buttons, Wheel & Sliders","Pure Monochrome / B&W Ink":"Pure Monochrome / B&W Ink","Show Unused / Unconfigured Buttons":"Show Unused / Unconfigured Buttons","Show Status LED Pinhole":"Show Status LED Pinhole","📱 Mobile Fullscreen Test QR":"📱 Mobile Fullscreen Test QR","Continuous Touch Surface Selected":"Continuous Touch Surface Selected","⚡ Split as Variable Sliders":"⚡ Split as Variable Sliders","Split as Tap/Hold Buttons":"Split as Tap/Hold Buttons","Slot Function & Touch Behaviour":"Slot Function & Touch Behaviour","🔘 Tap":"🔘 Tap","🔀 Toggle":"🔀 Toggle","🔢 Step Cycle":"🔢 Step Cycle","🎚️ X–Y% Slider":"🎚️ X–Y% Slider","Main Label (Line 1)":"Main Label (Line 1)","Sub-Label (Line 2)":"Sub-Label (Line 2)","Label & Icon Colour":"Label & Icon Colour","Icon Placement":"Icon Placement","⬅️ Left of Text":"⬅️ Left of Text","➡️ Right of Text":"➡️ Right of Text","⬆️ Above Text":"⬆️ Above Text","⬇️ Below Text":"⬇️ Below Text","🔤 Text Only (No Icon)":"🔤 Text Only (No Icon)","Slot Font":"Slot Font","Panel Default":"Panel Default","Size %":"Size %","Right / Far-End Secondary Icon (Dual Mode)":"Right / Far-End Secondary Icon (Dual Mode)","Slot Visibility / Style":"Slot Visibility / Style","Button Icon Library":"Button Icon Library","Print 1:1 Stencil Sheet":"Print 1:1 Stencil Sheet","Download POD Spec JSON":"Download POD Spec JSON","Save as New Copy":"Save as New Copy","📝 Save WIP Draft":"📝 Save WIP Draft","🚀 Publish & QR Code":"🚀 Publish & QR Code","✅ Save":"✅ Save","🧭 Guided Smart Remote Selector & Auto-Builder":"🧭 Guided Smart Remote Selector & Auto-Builder","Tell us what the remote controls and where it lives — we size the sliders/buttons, pick the best template & generate a live QR or wall stencil!":"Tell us what the remote controls and where it lives — we size the sliders/buttons, pick the best template & generate a live QR or wall stencil!","Step 1 — What is this remote for?":"Step 1 — What is this remote for?","🏠 Specific Room":"🏠 Specific Room","⚡ Functional Group":"⚡ Functional Group","🎛️ Custom Mix":"🎛️ Custom Mix","Step 2 — How will this remote be placed & used?":"Step 2 — How will this remote be placed & used?","🖼️ Wall Panel":"🖼️ Wall Panel","Entryway glass + POD stencil":"Entryway glass + POD stencil","🛋️ Sofa / Bedside":"🛋️ Sofa / Bedside","Handheld or rotary puck":"Handheld or rotary puck","📱 Phone QR Kiosk":"📱 Phone QR Kiosk","Zero-hardware Wi-Fi remote":"Zero-hardware Wi-Fi remote","Pick a preset above or tick controls on the left to build your tailored remote!":"Pick a preset above or tick controls on the left to build your tailored remote!","Clear":"Clear","Wall Mounting":"Wall Mounting","Sofa / Bedside Ergonomics":"Sofa / Bedside Ergonomics","Fullscreen Phone QR":"Fullscreen Phone QR","📱 Publish & Scan QR":"📱 Publish & Scan QR","📂 My Work-In-Progress & Published Remotes":"📂 My Work-In-Progress & Published Remotes","Pick up any saved stencil draft to finish and perfect it, or publish & open its QR code for phones and tablets.":"Pick up any saved stencil draft to finish and perfect it, or publish & open its QR code for phones and tablets.","Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.":"Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.","✅ Ready for Phone / Tablet / Browser Fullscreen":"✅ Ready for Phone / Tablet / Browser Fullscreen","Direct Web Remote Link:":"Direct Web Remote Link:","📋 Copy":"📋 Copy","📱 Launch Fullscreen Web Remote Now":"📱 Launch Fullscreen Web Remote Now","✏️ Continue Editing":"✏️ Continue Editing","🚀 Publish":"🚀 Publish","📱 Open Remote":"📱 Open Remote","🔗 QR Code":"🔗 QR Code","Delete":"Delete","🎯 2. 3D Sandbox Mapper":"🎯 2. 3D Sandbox Mapper","⚡ 3. Real-World Mapper":"⚡ 3. Real-World Mapper","🏠 4. 3D Smart Home":"🏠 4. 3D Smart Home","⚙️ 5. Connection Settings":"⚙️ 5. Connection Settings","🔄 Sync Hub Remotes":"🔄 Sync Hub Remotes","↔ Standard Width":"↔ Standard Width","↔ Wide Width":"↔ Wide Width","1. Registered Remotes":"1. Registered Remotes","Loading configured remotes...":"Loading configured remotes...","Listening to Dual-Radio Hub...":"Listening to Dual-Radio Hub...","Remote Faceplate":"Remote Faceplate","Select a remote on the left":"Select a remote on the left","READY":"READY","Click any button, slice, or press physical remote...":"Click any button, slice, or press physical remote...","🔗 1. Link & Zone Route":"🔗 1. Link & Zone Route","🎛️ 2. Gestures & Segments":"🎛️ 2. Gestures & Segments","🖨️ 3. Stencil & 1:1 POD":"🖨️ 3. Stencil & 1:1 POD","← Back to Plugin Settings":"← Back to Plugin Settings","MiBoxer 3D Smart Home Showcase":"MiBoxer 3D Smart Home Showcase","Live RF + Virtual Sandbox":"Live RF + Virtual Sandbox","🧭 Guided Remote Builder":"🧭 Guided Remote Builder","🧩 Sample Catalog":"🧩 Sample Catalog","🔇 Voice Guide: OFF":"🔇 Voice Guide: OFF","🔊 Voice Guide: ON":"🔊 Voice Guide: ON","🌙 Dark":"🌙 Dark","☀️ Light":"☀️ Light","🏡 Overview":"🏡 Overview","🛋️ Rooms":"🛋️ Rooms","🚗 Garage & Mini":"🚗 Garage & Mini","🌿 Garden & Gate":"🌿 Garden & Gate","☀ Day":"☀ Day","🌅 Sunset":"🌅 Sunset","🌙 Night":"🌙 Night","🎵 Beat Chase":"🎵 Beat Chase","Use This Tab Instead":"Use This Tab Instead","3D Smart Home Is Already Open":"3D Smart Home Is Already Open","Close Duplicate Tab":"Close Duplicate Tab","🎛️ Try Remote":"🎛️ Try Remote","🧭 + Build":"🧭 + Build","📱 Phone QR":"📱 Phone QR","Ready — Drag any curved slider or tap any button!":"Ready — Drag any curved slider or tap any button!","▶ Demo It":"▶ Demo It","← Prev":"← Prev","Next Tip →":"Next Tip →","10 Stateful Smart Home Targets":"10 Stateful Smart Home Targets","↺ Reset House":"↺ Reset House","Drag to Orbit • Scroll to Zoom • Click any 3D Device or Remote Button!":"Drag to Orbit • Scroll to Zoom • Click any 3D Device or Remote Button!","💡 L · LIGHTING STUDIO":"💡 L · LIGHTING STUDIO","🟣 SH · HOMEBRIDGE STUDIO":"🟣 SH · HOMEBRIDGE STUDIO","🩵 SH · HOME ASSISTANT STUDIO":"🩵 SH · HOME ASSISTANT STUDIO","🟣 HB Studio ↗":"🟣 HB Studio ↗","🩵 HA Studio ↗":"🩵 HA Studio ↗","↗ 🟣 HB Studio":"↗ 🟣 HB Studio","↗ 🩵 HA Studio":"↗ 🩵 HA Studio","↗ Promote to SH Remote":"↗ Promote to SH Remote","↗ Promote to 🟣 HB":"↗ Promote to 🟣 HB","↗ Promote to 🩵 HA":"↗ Promote to 🩵 HA","🟣 Promoted to HB Smart Home":"🟣 Promoted to HB Smart Home","🩵 Promoted to HA Smart Home":"🩵 Promoted to HA Smart Home","🏠 Promoted to Smart Home":"🏠 Promoted to Smart Home","↩ Reclaim to L Studio":"↩ Reclaim to L Studio","🧭 L-Studio Guided Path":"🧭 L-Studio Guided Path","🧭 Guided Path ▾":"🧭 Guided Path ▾","1. Pair / Virtual Remote":"1. Pair / Virtual Remote","2. Pick L-Stencil or Blank":"2. Pick L-Stencil or Blank","3. Map Zones & Light Groups":"3. Map Zones & Light Groups","4. Test on Virtual House & Activate":"4. Test on Virtual House & Activate","Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)":"Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)","Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads":"Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads","Minimalist B&W Room Lighting (4-Zone Ring)":"Minimalist B&W Room Lighting (4-Zone Ring)","High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight":"High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight","8-Room Residence + 6-Kelvin & Dimmer Scenes":"8-Room Residence + 6-Kelvin & Dimmer Scenes","Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars":"Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars","Circadian Kelvin & Dimmer Lighting Dial":"Circadian Kelvin & Dimmer Lighting Dial","Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons":"Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons","Dual Straight Sliders: Dimmer (5–100%) + Kelvin CCT":"Dual Straight Sliders: Dimmer (5–100%) + Kelvin CCT","Splits the top touch bar into Brightness (5–100%) and Warm-to-Daylight CCT sliders above 4 room light switches":"Splits the top touch bar into Brightness (5–100%) and Warm-to-Daylight CCT sliders above 4 room light switches","4-Scene Lighting Bar + Room Switches":"4-Scene Lighting Bar + Room Switches","Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches":"Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches","💎 Smart Home Device & Control Link":"💎 Smart Home Device & Control Link","🟣 VIRTUAL REMOTE ONLY":"🟣 VIRTUAL REMOTE ONLY","🟢 2.4 GHz Physical Ready":"🟢 2.4 GHz Physical Ready","💎 Pick Smart Device & Control…":"💎 Pick Smart Device & Control…","💎 Change Smart Device / Control…":"💎 Change Smart Device / Control…","Remove Smart Device binding from this slot":"Remove Smart Device binding from this slot","Assign Smart Device & Action":"Assign Smart Device & Action","🟣 Virtual-Only Remote Mode (Multi-Tap / Hold)":"🟣 Virtual-Only Remote Mode (Multi-Tap / Hold)","🟢 Physical 2.4 GHz + Virtual Compatible":"🟢 Physical 2.4 GHz + Virtual Compatible","Choose any reachable device tile on the left, then pick its exact control interface and single-tap / slider behaviour on the right.":"Choose any reachable device tile on the left, then pick its exact control interface and single-tap / slider behaviour on the right.","➕ Fold ASH / GSH Devices":"➕ Fold ASH / GSH Devices","🌐 Fold External ASH / GSH Device into HA:":"🌐 Fold External ASH / GSH Device into HA:","Alexa Smart Home (ASH)":"Alexa Smart Home (ASH)","Google Smart Home (GSH)":"Google Smart Home (GSH)","6-Speed Fan":"6-Speed Fan","Split AC / Thermostat":"Split AC / Thermostat","Blinds / Garage Cover":"Blinds / Garage Cover","Dimmable / RGB Light":"Dimmable / RGB Light","Humidifier":"Humidifier","Smart Plug / Switch":"Smart Plug / Switch","Smart Lock":"Smart Lock","Device Name (e.g. Patio Fan)":"Device Name (e.g. Patio Fan)","Room (e.g. Patio)":"Room (e.g. Patio)","+ Create in HA":"+ Create in HA","🔄 Sync ASH/GSH Bridges":"🔄 Sync ASH/GSH Bridges","Sync controllable ASH (:8589) & GSH (:8590) devices into HA":"Sync controllable ASH (:8589) & GSH (:8590) devices into HA","🔍 Search devices, rooms, ASH, GSH, fan, AC, blinds…":"🔍 Search devices, rooms, ASH, GSH, fan, AC, blinds…","All Categories":"All Categories","💡🪟 Lights & Shades":"💡🪟 Lights & Shades","❄️🌀 Climate & Air":"❄️🌀 Climate & Air","🔒🚗 Locks & Doors":"🔒🚗 Locks & Doors","All Sources":"All Sources","🏠 Native HA / Matter":"🏠 Native HA / Matter","🏠 Native HB / HAP":"🏠 Native HB / HAP","🔵 Alexa SH":"🔵 Alexa SH","🟢 Google SH":"🟢 Google SH","Discovering reachable Smart Home devices…":"Discovering reachable Smart Home devices…","1. Click Any Smart Device Crystal Tile":"1. Click Any Smart Device Crystal Tile","Select a light, 6-speed fan, split AC, motorized blind, lock, speaker, or folded ASH/GSH appliance on the left to configure its exact control interface.":"Select a light, 6-speed fan, split AC, motorized blind, lock, speaker, or folded ASH/GSH appliance on the left to configure its exact control interface.","1. Trigger Gesture (Hardware Compatibility Gate)":"1. Trigger Gesture (Hardware Compatibility Gate)","👆 Single Tap":"👆 Single Tap","Physical RF + Web":"Physical RF + Web","✌️ Double (2×)":"✌️ Double (2×)","🤟 Triple (3×)":"🤟 Triple (3×)","Web Virtual Only":"Web Virtual Only","Scrubbing sweeps smoothly across your configured X → Y range (invertible).":"Scrubbing sweeps smoothly across your configured X → Y range (invertible).","(Requires Touch Bar / Ring)":"(Requires Touch Bar / Ring)","Each single press steps upward by one increment and loops cleanly back around.":"Each single press steps upward by one increment and loops cleanly back around.","Jumps immediately to one exact target level/temperature (with optional 2nd-tap OFF toggle).":"Jumps immediately to one exact target level/temperature (with optional 2nd-tap OFF toggle).","Steps (2–10)":"Steps (2–10)","3. Button Action":"3. Button Action","🔄 Smart Toggle (On ⇄ Off)":"🔄 Smart Toggle (On ⇄ Off)","Select a Smart Home Crystal Tile on the left to continue.":"Select a Smart Home Crystal Tile on the left to continue.","Hardware Guardrail: Discrete push-buttons cannot sweep an analog slider. Choose Step-Cycle or Preset Jump.":"Hardware Guardrail: Discrete push-buttons cannot sweep an analog slider. Choose Step-Cycle or Preset Jump.","Fitness Tip: \"Include OFF step in loop\" is unchecked — make sure another button on this remote can turn this device OFF!":"Fitness Tip: \"Include OFF step in loop\" is unchecked — make sure another button on this remote can turn this device OFF!","✅ Fit-for-Purpose Hardware Ready: Works reliably with a single press on physical 2.4 GHz MiBoxer hardware AND Web Virtual remotes.":"✅ Fit-for-Purpose Hardware Ready: Works reliably with a single press on physical 2.4 GHz MiBoxer hardware AND Web Virtual remotes.","▶ Test Action Live":"▶ Test Action Live","Sending…":"Sending…","Triggered!":"Triggered!","🟣 Apply Virtual-Only Mapping":"🟣 Apply Virtual-Only Mapping","✅ Apply Smart Device Mapping":"✅ Apply Smart Device Mapping","💎 Open Crystal-Tile Device & Control Picker":"💎 Open Crystal-Tile Device & Control Picker","💎 Crystal-Tile Device & Control Picker":"💎 Crystal-Tile Device & Control Picker","Step B — Target Smart Home Device & Guided Control":"Step B — Target Smart Home Device & Guided Control","Power On / Off":"Power On / Off","Target Temperature":"Target Temperature","HVAC Mode Cycle":"HVAC Mode Cycle","HVAC Mode Cycle (Cool/Heat/Auto)":"HVAC Mode Cycle (Cool/Heat/Auto)","Open Position":"Open Position","Open / Close Toggle":"Open / Close Toggle","Open / Close Door":"Open / Close Door","Lock / Unlock":"Lock / Unlock","Lock / Unlock Toggle":"Lock / Unlock Toggle","Target Humidity":"Target Humidity","Speaker / TV Volume":"Speaker / TV Volume","Play / Pause":"Play / Pause","Input Source Cycle":"Input Source Cycle","Brightness Level":"Brightness Level","White Warmth (Kelvin)":"White Warmth (Kelvin)","White Warmth (CCT)":"White Warmth (CCT)","RGB Color Hue":"RGB Color Hue","Oscillation Toggle":"Oscillation Toggle","Oscillation / Swing":"Oscillation / Swing","Airflow Speed":"Airflow Speed","Activate / Toggle":"Activate / Toggle","No matching devices in this filter.":"No matching devices in this filter.","Syncing…":"Syncing…","🏠 Smart Home Studio":"🏠 Smart Home Studio","💡 1. Hub & Overview":"💡 1. Hub & Overview","🎛️ 2. Remote Workbench":"🎛️ 2. Remote Workbench","🎛️ 1. Remote Workbench":"🎛️ 1. Remote Workbench","🧭 4-Step Flow:":"🧭 4-Step Flow:","2. Pick Stencil or Virtual Layer":"2. Pick Stencil or Virtual Layer","3. Map Smart Device Controls":"3. Map Smart Device Controls","4. Pre-Flight Validate & Activate ✓":"4. Pre-Flight Validate & Activate ✓","+ Smart Sample Stencils (B8 · B4 · B0 · K6)":"+ Smart Sample Stencils (B8 · B4 · B0 · K6)","+ New Virtual Smart Remote":"+ New Virtual Smart Remote","🎨 + Add Smart Stencil":"🎨 + Add Smart Stencil","1. Hardware & Shell":"1. Hardware & Shell","Base Panel & Pairing":"Base Panel & Pairing","2. Button & Slider Actions":"2. Button & Slider Actions","Crystal-Tile Mapper":"Crystal-Tile Mapper","Requires Stencil Layer":"Requires Stencil Layer","3. Stencil Design":"3. Stencil Design","Labels, Icons & Splits":"Labels, Icons & Splits","Map ≥1 Control First":"Map ≥1 Control First","4. Validate, QR & Print":"4. Validate, QR & Print","Pre-Flight & 1:1 POD":"Pre-Flight & 1:1 POD","🔒 Active In-Use Remote (Read-Only Protection)":"🔒 Active In-Use Remote (Read-Only Protection)","Test controls live or scan QR safely in Step 4. Unlock to change device mappings or stencil design.":"Test controls live or scan QR safely in Step 4. Unlock to change device mappings or stencil design.","🔓 Unlock to Edit":"🔓 Unlock to Edit","🔒 Lock & Activate Remote":"🔒 Lock & Activate Remote","★ Core 2.4 GHz Base Hardware (Protected Lighting Master)":"★ Core 2.4 GHz Base Hardware (Protected Lighting Master)","This physical 2.4 GHz remote is locked to authentic factory bulb control so you never disrupt paired house lights. Click '+ Add Smart Stencil Layer' below to create a linked Smart Home overlay!":"This physical 2.4 GHz remote is locked to authentic factory bulb control so you never disrupt paired house lights. Click '+ Add Smart Stencil Layer' below to create a linked Smart Home overlay!","🎨 + Create Smart Stencil Layer on This Hardware":"🎨 + Create Smart Stencil Layer on This Hardware","📱 + Create Web-Only Virtual Smart Remote (Supports 2×/3×/Hold)":"📱 + Create Web-Only Virtual Smart Remote (Supports 2×/3×/Hold)","Click any button, wheel slice, or slider on the left remote — or click 'Map Control' on any slot below:":"Click any button, wheel slice, or slider on the left remote — or click 'Map Control' on any slot below:","Assign Action":"Assign Action","✏️ Edit":"✏️ Edit","Unmapped (Default Lighting / Idle)":"Unmapped (Default Lighting / Idle)","Go to 2. Button & Slider Actions →":"Go to 2. Button & Slider Actions →","Next Step: 3. Stencil Design →":"Next Step: 3. Stencil Design →","Next Step: 4. Pre-Flight Validate & Print →":"Next Step: 4. Pre-Flight Validate & Print →","🎨 Launch Stencil & Icon Designer":"🎨 Launch Stencil & Icon Designer","1:1 Physical Decal Print Locked (Virtual-Only Remote)":"1:1 Physical Decal Print Locked (Virtual-Only Remote)","This remote uses Multi-Tap or Long-Hold gestures, which physical 2.4 GHz glass hardware does not transmit. Share it instantly via Phone/Tablet QR below, or switch its rules to Single-Tap to unlock 1:1 physical decal printing!":"This remote uses Multi-Tap or Long-Hold gestures, which physical 2.4 GHz glass hardware does not transmit. Share it instantly via Phone/Tablet QR below, or switch its rules to Single-Tap to unlock 1:1 physical decal printing!","📱 Open Phone / Tablet QR Remote":"📱 Open Phone / Tablet QR Remote","🖨️ Print 1:1 Cut Sheet (10mm Ruler)":"🖨️ Print 1:1 Cut Sheet (10mm Ruler)","⬇️ Download 1:1 Vector SVG":"⬇️ Download 1:1 Vector SVG","📦 Download POD Order JSON":"📦 Download POD Order JSON","Base RF":"Base RF","Smart RF (1×)":"Smart RF (1×)","Virtual Only (2×/Hold)":"Virtual Only (2×/Hold)","Click any button, wheel slice, or bar slot — or press your physical remote":"Click any button, wheel slice, or bar slot — or press your physical remote","COLOR KEY:":"COLOR KEY:","Show Key":"Show Key","Hide Key":"Hide Key","★ Zone Master → Real Lights":"★ Zone Master → Real Lights","RF Relay → Master":"RF Relay → Master","Hybrid (Lights + Smart Home)":"Hybrid (Lights + Smart Home)","Real Physical → Smart Home":"Real Physical → Smart Home","Stencil Overlay · Physical RF":"Stencil Overlay · Physical RF","Stencil Overlay · Virtual (2×/Hold)":"Stencil Overlay · Virtual (2×/Hold)","Pure Virtual Smart Base":"Pure Virtual Smart Base","🔒 Master Locked":"🔒 Master Locked","🔒 Core 8-Zone Lighting Master (Strictly Read-Only in Smart Home Studio)":"🔒 Core 8-Zone Lighting Master (Strictly Read-Only in Smart Home Studio)","Direct editing is disabled on paired bulb masters so your physical house light zones cannot be disrupted. To build a Smart Home stencil for this remote shape, create a separate Stencil Overlay or Virtual Remote copy below:":"Direct editing is disabled on paired bulb masters so your physical house light zones cannot be disrupted. To build a Smart Home stencil for this remote shape, create a separate Stencil Overlay or Virtual Remote copy below:","Base Hardware Pairing / Relay Identity:":"Base Hardware Pairing / Relay Identity:","Locked Factory Master":"Locked Factory Master"},"patterns":[],"fragments":[]},"zh-CN":{"meta":{"language":"简体中文 (Simplified Chinese)","code":"zh-CN","direction":"ltr","note":"Mainland Mandarin localization using standard Shenzhen smart-home & MiBOXER hardware terminology."},"exact":{"MiBoxer Visual Remote & Panel Studio":"MiBoxer / MiBOXER 可视化遥控与面板定制工坊","1:1 finger-aligned reticles & peelable capacitive stencils (":"1:1 触控精准对齐标线与可粘贴电容面板贴膜（","🟢 Physical RF":"🟢 实体 2.4G 射频","🟠 Virtual UI":"🟠 虚拟界面操控","Live Dispatch":"实时指令下发","🧩 Sample Remotes & Stencils":"🧩 遥控器与贴膜样板库","🪄 Recommend Remote":"🪄 智能选型向导","🩺 Remote Doctor":"🩺 遥控器诊断","REMOTE DOCTOR":"遥控器诊断","🎨 Stencil Studio":"🎨 面板贴膜设计器","🔄 Sync Remotes":"🔄 同步遥控器","⏳ Syncing Hub…":"⏳ 正在同步网关…","Hub #/remotes ↗":"射频网关后台 ↗","🏠 3D Twin ↗":"🏠 3D 数字孪生 ↗","Loading registered remotes...":"正在加载已注册的遥控器...","🧭 What would you like to do today?":"🧭 今天您想体验哪项功能？","👋 What would you like to do today?":"👋 今天您想体验哪项功能？","(Bare Build Walkthrough, Templates, Device Mapping, POD Export)":"（空白面板定制、样板库、设备映射、1:1 印刷导出）","Pick a guided workflow below to jump straight in:":"选择下方任一向导工作流快速开始：","Show 6 Workflows ▾":"展开 6 项工作流 ▾","Hide Options ▴":"收起选项 ▴","Browse Sample Remotes & Stencils":"浏览原厂遥控器与定制贴膜样板","Recommend Remote for My Devices":"根据房间设备智能推荐遥控器","Build Remote from Bare Glass":"从空白玻璃面板从零设计","Map Buttons & Sliders to Devices":"将按键与滑块映射至智能设备","Guided Studio Showcase":"交互式功能导览演示","1:1 Print Sheet & Luminous POD":"1:1 打印校准页与夜光按需印刷 (POD)","Live 2.4 GHz RF vs Virtual Screen Reticles":"2.4 GHz 实体射频与虚拟触控实时对比","Physical MiBoxer wall-panel touches glow Green (RF) while screen clicks/drags glow Amber (UI) with 1:1 finger tracking.":"触摸实体 MiBOXER 面板显示绿色光标 (RF)，屏幕点击/滑动显示橙色光标 (UI)，1:1 还原手指轨迹。","Real-World Peel-Back Custom Stencils":"1:1 定制贴膜掀角透视对比","Visual Button & Gesture Mapper (Zero YAML Required)":"可视化按键与多击手势映射（零 YAML 代码）","Physical Finger Position Calibration":"实体电容色环与滑块手指位置校准","1:1 Millimeter SVG, 10 mm Ruler Print & POD JSON":"1:1 毫米级矢量 SVG、10mm 标尺打印与 POD 导出","Fullscreen Capacitive Stencil Studio":"全屏电容面板贴膜设计工坊","Design custom multi-zone room icons, mask unused buttons, and configure Step-Cycle (1 to 6) + Long-Hold pads.":"自定义多分区房间图标、隐藏闲置按键，并配置 1–6 档循环与长按功能。","Open Stencil Studio":"打开贴膜设计器","◀ Prev":"◀ 上一步","Next ▶":"下一步 ▶","Pulse Live Demo":"演示实时触控","✕ Hide":"✕ 隐藏导览","Test 2x Double Tap":"测试 2x 双击","Highlight Calibration":"高亮校准面板","Download 1:1 SVG":"下载 1:1 SVG","1. Remotes & Stencils":"1. 遥控器与定制面板","🧩 All Samples":"🧩 全部样板","All":"全部","My Hub":"我的网关","✨ Samples":"✨ 精选样板","Capacitive Panel":"电容触控面板","Handheld RF":"手持射频遥控","Idle — press remote or drag faceplate":"待机中 — 请按实体遥控器或点击面板","Hardware Faceplate":"硬件面板交互舞台","Click or drag wheel, sliders, or stencil pads":"点击或拖动色环、滑块或定制按键","🟠 Ready":"🟠 就绪","🟢 RF Touch":"🟢 实体射频触控","🟠 Virtual Click":"🟠 虚拟屏幕点击","🟢 Paired Overlay":"🟢 已绑定贴膜","⇄ Bare":"⇄ 原厂面板","📱 Phone QR & Live 3D":"📱 手机二维码与 3D","🌙 Fullscreen + Glow":"🌙 全屏与夜光预览","📡 Bare Factory Hardware":"📡 查看原厂硬件","🩹 Peel Back Stencil":"🩹 掀开贴膜对比","Peel back custom stencil to see original remote underneath":"掀开定制贴膜一角，透视底部原厂遥控器","Click corner to peel back stencil":"点击边角掀开贴膜","Click corner to peel back custom stencil":"点击边角掀开定制贴膜","🎯 1. Button Mapper":"🎯 1. 按键与滑块映射","🔗 2. Hardware Link & Calibrate":"🔗 2. 实体配对与校准","🖨️ 3. Stencil & 1:1 Print / POD":"🖨️ 3. 面板设计与 1:1 打印","📄 4. YAML":"📄 4. YAML 配置","Click any pad, zone, or wheel slice on the center faceplate to select it.":"请点击中间面板上的任意按键、分区或色环分段进行选择。","Step A — Choose Gesture & Click ▶ Test to Simulate Live":"步骤 A — 选择触控手势并点击 ▶ 测试实时模拟","👆 Single Tap (1x)":"👆 单击 (1x)","👆 Single Tap (1×)":"👆 单击 (1×)","Instant press":"单次轻触立即触发","✌️ Double Tap (2x)":"✌️ 双击 (2x)","✌️ Double Tap (2×)":"✌️ 双击 (2×)","Quick 2-press":"快速连按两次","🤟 Triple Tap (3x)":"🤟 三连击 (3x)","🤟 Triple Tap (3×)":"🤟 三连击 (3×)","3-press scene":"连按三次触发场景","⏱️ Long Hold":"⏱️ 长按保持","Hold ~0.7s":"按住约 0.7 秒","▶ Test":"▶ 测试","Step B — Target Home Assistant Device & Action":"步骤 B — 选择目标 Home Assistant 设备与动作","💡 Lights":"💡 灯光","🌀 Fans":"🌀 风扇","❄️ Climate":"❄️ 空调/温控","🪟 Covers":"🪟 窗帘/车库门","🔌 Switches":"🔌 开关/插座","🎬 Scenes":"🎬 场景","▶ Test Device":"▶ 测试设备","🔄 Toggle":"🔄 切换开关","🟢 Turn ON":"🟢 开启","⚫ Turn OFF":"⚫ 关闭","⬆️ Open":"⬆️ 打开/升起","⬇️ Close":"⬇️ 关闭/降下","Toggle":"切换开关","Turn On":"开启","Turn Off":"关闭","Open Cover":"打开窗帘/门","Close Cover":"关闭窗帘/门","Optional automation label (auto-named if blank)":"可选自动化名称（留空则自动命名）","✨ Save Mapping to HA":"✨ 保存映射至 HA","💾 Save Mapping to HA":"💾 保存映射至 HA","🔗 Two-Way Physical Panel & Custom Stencil Pairing":"🔗 实体触控面板与定制贴膜双向绑定","Pair a custom stencil exclusively with its matching base hardware shell so physical 2.4 GHz touches animate your custom stencil & peel-back view.":"将定制贴膜与对应的原厂实体面板专属绑定，使 2.4 GHz 实体触摸同步驱动定制贴膜与掀角视图。","🎯 Physical Capacitive Wheel & Slider Calibration":"🎯 实体电容色环与滑块校准","Open Custom View →":"打开定制视图 →","Unlink":"解除绑定","+ New Stencil":"+ 新建贴膜","Link & Open":"绑定并打开","Reset":"重置","12 o'clock (Top)":"12 点钟方向（顶部）","3 o'clock (Right)":"3 点钟方向（右侧）","Left / Bottom End:":"左端 / 底端：","Right / Top End:":"右端 / 顶端：","Lock Left End →":"锁定左端 →","Save Right End ✓":"保存右端 ✓","Finish":"完成","Cancel":"取消","🖨️ Stencil Designer & 1:1 Millimeter Print / POD":"🖨️ 面板贴膜设计器与 1:1 毫米级按需印刷 (POD)","Design full custom stencils or export calibrated 1:1 vector decals.":"自由设计全定制面板贴膜，或导出精准校准的 1:1 毫米级矢量贴纸文件。","🎨 Launch Fullscreen Stencil Studio":"🎨 启动全屏面板贴膜设计器","🎨 Edit Stencil":"🎨 编辑贴膜","Overlay & Accessibility Theme":"面板贴膜与无障碍大字主题","Standard Overlay":"标准面板贴膜","High-Contrast Labels":"高对比度标识","Large-Print / Accessibility":"大字号 / 适老化无障碍模式","Print / Sticker Material":"贴膜 / 贴纸印刷材质","Peelable / Repositionable Matte Vinyl":"可反复揭贴哑光背胶膜","Permanent Matte Vinyl":"永久型哑光背胶膜","Laminated PET Decal":"覆膜耐磨 PET 面板贴","Die-Cut Stencil":"模切镂空面板贴膜","Quick Badge Target":"快捷角标目标键位","Quick Badge Icon & Text":"快捷图标与文字","None":"无","Set":"应用","⬇ Download 1:1 SVG":"⬇ 下载 1:1 SVG","⬇ Download 1:1 Stencil Cut SVG":"⬇ 下载 1:1 模切刀线 SVG","🖨️ Print Sheet (10mm Ruler)":"🖨️ 打印校准页（含 10mm 标尺）","📦 Download POD JSON":"📦 下载 POD 订单 JSON","📋 Copy POD JSON":"📋 复制 POD JSON","10 mm × 10 mm Scale Check Box (Measure with ruler before cutting)":"10 mm × 10 mm 比例校验方框（裁切前请用直尺核对）","Optional Home Assistant Automation YAML (updates live from Tab 1):":"可选 Home Assistant 自动化 YAML（随标签页 1 实时更新）：","📋 Copy YAML":"📋 复制 YAML","📡 Fire Virtual Event":"📡 发送虚拟触发事件","🧩 Sample Remotes & Custom Stencil Lab":"🧩 原厂遥控器与 1:1 定制贴膜样板实验室","Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.":"在左侧选择任意 MiBOXER 原厂基础遥控器，直观对比原厂硬件外观与配套 1:1 毫米级定制面板贴膜。","✕ Close":"✕ 关闭","Close":"关闭","Sliders":"带滑块/旋钮","Zones":"多分区","starter":"基础模板","Factory Base Hardware":"原厂基础硬件","1 Starter Layout":"1 款基础布局模板","✏️ Design Preview":"✏️ 设计预览模式","🧪 Test Sample Interactive":"🧪 交互式样板测试","🎨 Customise & Save for POD":"🎨 深度定制并保存 (POD)","Selected on Stage":"当前舞台展示中","🧪 Test on Stage":"🧪 在舞台测试交互","🧪 Test":"🧪 测试","✏️ Customise & Save":"✏️ 定制并保存","⚖️ Side-by-Side Compare":"⚖️ 原厂与定制并排对比","🎨 Stencil Overlay":"🎨 仅看定制贴膜","+ 1:1 Stencil":"+ 1:1 定制贴膜","Sample stencil template":"定制面板贴膜样板","Default pad and zone layout ready for custom 1:1 mm stencil design":"默认触控键位与分区布局，可直接用于 1:1 毫米级面板定制","Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.":"点击按键、滑动触控条，或在右侧切换“原厂硬件 / 定制贴膜”对比视图。","1. Design Stencil":"1. 面板贴膜设计","2. Interactive Test":"2. 实时交互测试","✨ Glow All":"✨ 全部夜光","🎛️ Gestures & Segments":"🎛️ 手势与分段","Custom Remote Name:":"定制遥控器名称：","Custom Remote Name":"定制遥控器名称","🧩 Sample":"🧩 样板","🛠️ Work in Progress":"🛠️ 设计草稿","✅ In Production / Configured":"✅ 已投用 / 已配置","Map/Relay to Already Configured Remote:":"映射/转发至已配置的实体遥控器：","Direct (No Relay)":"直连（不转发）","🧼 Bare Panel":"🧼 清空为空白面板","Templates:":"快速模板：","Expand All":"全部展开","Collapse":"全部折叠","1. Segment Wheels & Bars (Buttons or Sliders)":"1. 触控环与滑块分段设置（按键或滑块）","2. Surface Theme & Print Palette":"2. 面板材质主题与印刷配色","Theme Preset":"面板配色预设","Glass":"玻璃底色","Keycap Fill":"按键填充","Cut/Border":"刀线/边框","Icon/Text Ink":"图标/文字油墨","Default Pad Style":"默认按键样式","Filled Keycap":"实心按键块","Crisp Dark Badge (Best on Graphics)":"深色高清徽章（适合图案背景）","Crisp Dark Badge (High Contrast)":"深色高清徽章（高对比度）","Solid White Badge (High Contrast)":"纯白高对比度徽章","Crisp Stencil Outline":"精细线框轮廓","Crisp Outline":"精细线框","Frameless Icon + Label":"无边框图标 + 文字","Icon + Label Only":"仅图标 + 文字","Mask / Blank Unused Slot":"遮蔽 / 留白未用按键","Background Colour":"背景颜色","Boundary Line Colour":"边框线颜色","🖼️ Custom Background Graphic":"🖼️ 自定义背景图案","🎨 Or pick a Built-In Accessible / Showcase Artwork…":"🎨 或选择内置精选 / 无障碍艺术底图…","Fit Mode":"底图适配方式","Cover (Fill Glass)":"铺满整块玻璃 (Cover)","Contain (Whole Image)":"完整显示图片 (Contain)","Stretch 1:1":"1:1 拉伸","Panel Header Title":"面板顶部标题","Default Stencil Font":"默认面板字体","Luminous Glow Ink":"锶铝酸盐夜光油墨 (Glow)","✨ Glow Everything":"✨ 全面板开启夜光","✕ Clear Glow":"✕ 清除夜光","🌙 Test in Dark":"🌙 暗室夜光预览","Outer Boundary":"外框轮廓线","Header / Title":"顶部标题","All Buttons, Wheel & Sliders":"所有按键、色环与滑块","Pure Monochrome / B&W Ink":"纯黑白单色印刷模式","Show Unused / Unconfigured Buttons":"显示未配置的闲置按键","Show Status LED Pinhole":"保留状态指示灯透光孔","📱 Mobile Fullscreen Test QR":"📱 手机全屏测试二维码","Continuous Touch Surface Selected":"已选中连续触控区域","⚡ Split as Variable Sliders":"⚡ 拆分为多段无级滑块","Split as Tap/Hold Buttons":"拆分为独立点按/长按按键","Slot Function & Touch Behaviour":"键位功能与触控行为","🔘 Tap":"🔘 点按","🔀 Toggle":"🔀 开关切换","🔢 Step Cycle":"🔢 多档循环","🎚️ X–Y% Slider":"🎚️ X–Y% 区间滑块","Main Label (Line 1)":"主标签（第 1 行）","Sub-Label (Line 2)":"副标签（第 2 行）","Label & Icon Colour":"文字与图标颜色","Icon Placement":"图标排版位置","⬅️ Left of Text":"⬅️ 文字左侧","➡️ Right of Text":"➡️ 文字右侧","⬆️ Above Text":"⬆️ 文字上方","⬇️ Below Text":"⬇️ 文字下方","🔤 Text Only (No Icon)":"🔤 仅文字（无图标）","Slot Font":"键位字体","Panel Default":"跟随面板默认","Size %":"字号缩放 %","Right / Far-End Secondary Icon (Dual Mode)":"右端 / 远端副图标（双图标模式）","Slot Visibility / Style":"键位显示样式","Button Icon Library":"智能家居图标库","Print 1:1 Stencil Sheet":"打印 1:1 面板校准页","Download POD Spec JSON":"下载 POD 生产规格 JSON","Save as New Copy":"另存为新副本","📝 Save WIP Draft":"📝 保存草稿","🚀 Publish & QR Code":"🚀 发布并生成二维码","✅ Save":"✅ 保存","🧭 Guided Smart Remote Selector & Auto-Builder":"🧭 智能遥控器选型与自动生成向导","Tell us what the remote controls and where it lives — we size the sliders/buttons, pick the best template & generate a live QR or wall stencil!":"选择受控设备与安装场景 — 系统将自动匹配最佳 MiBOXER 原厂型号并生成专属贴膜与手机二维码！","Step 1 — What is this remote for?":"第 1 步 — 此遥控器用于控制什么？","🏠 Specific Room":"🏠 单个房间","⚡ Functional Group":"⚡ 功能设备组","🎛️ Custom Mix":"🎛️ 自由组合","Step 2 — How will this remote be placed & used?":"第 2 步 — 遥控器如何安装与使用？","🖼️ Wall Panel":"🖼️ 墙面触控面板","Entryway glass + POD stencil":"入户钢化玻璃 + 1:1 定制贴膜","🛋️ Sofa / Bedside":"🛋️ 沙发 / 床头随手控","Handheld or rotary puck":"手持遥控器或智能旋钮","📱 Phone QR Kiosk":"📱 手机扫码全屏控","Zero-hardware Wi-Fi remote":"零硬件局域网网页遥控","Pick a preset above or tick controls on the left to build your tailored remote!":"请在上方选择场景预设或在左侧勾选受控设备，立即生成定制遥控方案！","Clear":"清空","Wall Mounting":"墙面暗盒/磁吸安装","Sofa / Bedside Ergonomics":"客厅沙发 / 床头手持","Fullscreen Phone QR":"手机扫码全屏遥控","📱 Publish & Scan QR":"📱 发布并扫码使用","📂 My Work-In-Progress & Published Remotes":"📂 我的草稿箱与已发布网页遥控器","Pick up any saved stencil draft to finish and perfect it, or publish & open its QR code for phones and tablets.":"继续编辑已保存的面板设计草稿，或一键生成局域网手机/平板全屏控制二维码！","Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.":"使用局域网内的手机、平板或墙面中控屏扫描二维码，即可全屏打开此定制遥控器（100% 本地运行）。","✅ Ready for Phone / Tablet / Browser Fullscreen":"✅ 已就绪：支持手机 / 平板 / 浏览器全屏遥控","Direct Web Remote Link:":"局域网直连网址：","📋 Copy":"📋 复制","📱 Launch Fullscreen Web Remote Now":"📱 立即全屏打开网页遥控器","✏️ Continue Editing":"✏️ 继续编辑","🚀 Publish":"🚀 发布","📱 Open Remote":"📱 打开遥控","🔗 QR Code":"🔗 二维码","Delete":"删除","🎯 2. 3D Sandbox Mapper":"🎯 2. 3D 沙盒映射器","⚡ 3. Real-World Mapper":"⚡ 3. 实体设备映射","🏠 4. 3D Smart Home":"🏠 4. 3D 智慧家庭","⚙️ 5. Connection Settings":"⚙️ 5. 连接与网关设置","🔄 Sync Hub Remotes":"🔄 同步网关遥控器","↔ Standard Width":"↔ 标准宽度","↔ Wide Width":"↔ 宽屏模式","1. Registered Remotes":"1. 已注册遥控器","Loading configured remotes...":"正在加载已配置的遥控器...","Listening to Dual-Radio Hub...":"正在监听双射频网关实时信号...","Remote Faceplate":"遥控器面板","Select a remote on the left":"请在左侧选择一个遥控器","READY":"就绪","Click any button, slice, or press physical remote...":"点击任意按键、分段，或按下实体遥控器...","🔗 1. Link & Zone Route":"🔗 1. 绑定与分区路由","🎛️ 2. Gestures & Segments":"🎛️ 2. 手势与分段","🖨️ 3. Stencil & 1:1 POD":"🖨️ 3. 贴膜与 1:1 印刷","← Back to Plugin Settings":"← 返回插件设置","MiBoxer 3D Smart Home Showcase":"MiBOXER 3D 全屋智能数字孪生演示厅","Live RF + Virtual Sandbox":"2.4G 实时射频 + 虚拟交互沙盒","🧭 Guided Remote Builder":"🧭 智能遥控选型向导","🧩 Sample Catalog":"🧩 样板目录","🔇 Voice Guide: OFF":"🔇 语音导览：关","🔊 Voice Guide: ON":"🔊 语音导览：开","🌙 Dark":"🌙 深色","☀️ Light":"☀️ 浅色","🏡 Overview":"🏡 全屋总览","🛋️ Rooms":"🛋️ 室内房间","🚗 Garage & Mini":"🚗 车库与爱车","🌿 Garden & Gate":"🌿 庭院与大门","☀ Day":"☀ 日间模式","🌅 Sunset":"🌅 日落氛围","🌙 Night":"🌙 夜间模式","🎵 Beat Chase":"🎵 音乐律动","Use This Tab Instead":"在此标签页接管显示","3D Smart Home Is Already Open":"3D 智慧家庭已在其他标签页打开","Close Duplicate Tab":"关闭重复标签页","🎛️ Try Remote":"🎛️ 试用遥控","🧭 + Build":"🧭 + 定制","📱 Phone QR":"📱 手机扫码","Ready — Drag any curved slider or tap any button!":"就绪 — 请拖动任意弧形滑块或点击按键！","▶ Demo It":"▶ 自动演示","← Prev":"← 上一条","Next Tip →":"下一条 →","10 Stateful Smart Home Targets":"10 个实时状态同步的全屋智能设备","↺ Reset House":"↺ 重置全屋状态","Drag to Orbit • Scroll to Zoom • Click any 3D Device or Remote Button!":"拖动旋转视角 • 滚轮缩放 • 可直接点击 3D 设备或遥控器按键！","💡 L · LIGHTING STUDIO":"💡 L · 纯灯光工坊","🟣 SH · HOMEBRIDGE STUDIO":"🟣 SH · Homebridge 智能家居工坊","🩵 SH · HOME ASSISTANT STUDIO":"🩵 SH · Home Assistant 智能家居工坊","🟣 HB Studio ↗":"🟣 HB 工坊 ↗","🩵 HA Studio ↗":"🩵 HA 工坊 ↗","↗ 🟣 HB Studio":"↗ 🟣 HB 工坊","↗ 🩵 HA Studio":"↗ 🩵 HA 工坊","↗ Promote to SH Remote":"↗ 移交至智能家居工坊","↗ Promote to 🟣 HB":"↗ 移交至 🟣 HB 工坊","↗ Promote to 🩵 HA":"↗ 移交至 🩵 HA 工坊","🟣 Promoted to HB Smart Home":"🟣 已移交 HB 智能家居工坊","🩵 Promoted to HA Smart Home":"🩵 已移交 HA 智能家居工坊","🏠 Promoted to Smart Home":"🏠 已移交智能家居工坊","↩ Reclaim to L Studio":"↩ 收回至灯光工坊","🧭 L-Studio Guided Path":"🧭 灯光工坊向导路径","🧭 Guided Path ▾":"🧭 向导路径 ▾","1. Pair / Virtual Remote":"1. 配对 / 虚拟遥控","2. Pick L-Stencil or Blank":"2. 选用灯光样板或空白贴膜","3. Map Zones & Light Groups":"3. 映射分区与多灯编组","4. Test on Virtual House & Activate":"4. 虚拟全屋测试并启用","Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)":"昼夜节律与氛围灯光套房面板（6段色温环+场景）","Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads":"将单区 B0 打造为纯灯光套房面板：2700K–6500K 六段色温环、三档调光场景及床头阅读/夜灯按键","Minimalist B&W Room Lighting (4-Zone Ring)":"极简高对比黑白房间纯灯光贴膜（四段灯环）","High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight":"高对比单色纯灯光贴膜，涵盖主灯、床头灯、灯带与 1% 起夜微光","8-Room Residence + 6-Kelvin & Dimmer Scenes":"八分区全屋灯光 + 六段色温与调光场景总控","Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars":"1–8 区对应全屋房间灯组，搭配 6 段色温预设环及亮度/色温双滑条","Circadian Kelvin & Dimmer Lighting Dial":"昼夜节律色温与调光纯灯光旋钮贴膜","Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons":"纯灯光四段外弧（5–100% 调光、冷暖色温、灯带氛围、1% 夜灯）及 7 键灯光场景直达","Dual Straight Sliders: Dimmer (5–100%) + Kelvin CCT":"顶部双滑条：无级调光 (5–100%) + 冷暖色温","Splits the top touch bar into Brightness (5–100%) and Warm-to-Daylight CCT sliders above 4 room light switches":"将顶部触控条拆分为 5–100% 亮度与 2700K–6500K 冷暖色温双滑条，下方配 4 路房间灯开关","4-Scene Lighting Bar + Room Switches":"四场景灯光触控条 + 房间灯组开关","Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches":"顶部触控条一键切换明亮、休闲、阅读与夜灯预设，下方控制 4 路标准房间灯组","Select 0x3DB8 (3D Estate B8) and peel back the custom vinyl decal to inspect the bare factory B8 glass panel paired underneath.":"选择 0x3DB8（3D 居家 B8）并掀起定制贴膜，透视查看下方配对的 B8 原厂裸玻璃面板。","Click any pad or wheel slice on the remote, test 1x / 2x / 3x / Hold gestures with the ▶ Test buttons, and save directly to HA Automations.":"点击遥控器上的任意键位或色环分段，使用 ▶ 测试 按钮测试单击 / 双击 / 三连击 / 长按手势，并直接保存至 HA 自动化。","Use Calibrate Wheel + Sliders under any physical remote so raw MiBoxer capacitive angles align 1:1 with screen clock degrees.":"在任意实体遥控器下使用“校准色环与滑条”，使 MiBoxer 原始电容角度与屏幕时钟角度 1:1 对齐。","Export true-scale 1:1 vector stencils (extension-safe download) or print sheets with a 10 mm verification box.":"导出 1:1 真实比例矢量贴膜（安全扩展名下载），或打印带 10 mm 校验方框的校准页。","长按 (Hold)":"长按 (久按)","▶ 测试":"▶ 测试","测试 2x 双击":"测试 2x 双击","高亮校准面板":"高亮校准靯板","Finish ✓":"完成 ✓","Click any pad or wheel slice on the remote, test 1x / 2x / 3x / Hold gestures with the ▶︎ Test buttons, and save directly to HA Automations.":"点击遥控器上的任意键位或色环分段，使用 ▶ 测试 按钮测试单击 / 双击 / 三连击 / 长按手势，并直接保存至 HA 自动化。","Finish ✔":"完成 ✓","⏱ 长按 (Hold)":"⏱ 长按 (久按)","⏱️ 长按 (Hold)":"⏱️ 长按 (久按)","[示范] B8 Petal Zone-1 3D Home":"[示范] B8 花瓣 1 分区 3D 居家","[Showcase] B8 Petal Zone-1 3D Home":"[示范] B8 花瓣 1 分区 3D 居家","[示范] B8 Petal Zone-1 3D Estate":"[示范] B8 花瓣 1 分区 3D 居家","[Showcase] B8 Petal Zone-1 3D Estate":"[示范] B8 花瓣 1 分区 3D 居家","[示范] 3D Suite 1-分区 B0":"[示范] 3D 套房 1 分区 B0","[示范] 3D Suite 1-Zone B0":"[示范] 3D 套房 1 分区 B0","[Showcase] 3D Suite 1-Zone B0":"[示范] 3D 套房 1 分区 B0","[示范] 3D Hybrid Matte B4-B":"[示范] 3D 混合磨砂 B4-B","[Showcase] 3D Hybrid Matte B4-B":"[示范] 3D 混合磨砂 B4-B","💎 Smart Home Device & Control Link":"💎 智能家居设备与控制绑定","🟣 VIRTUAL REMOTE ONLY":"🟣 仅限虚拟遥控器","🟢 2.4 GHz Physical Ready":"🟢 支持 2.4 GHz 实体面板","💎 Pick Smart Device & Control…":"💎 选择智能设备与控制项…","💎 Change Smart Device / Control…":"💎 更改智能设备 / 控制项…","Remove Smart Device binding from this slot":"移除此按键槽位的智能设备绑定","Assign Smart Device & Action":"💎 绑定智能设备与控制接口","🟣 Virtual-Only Remote Mode (Multi-Tap / Hold)":"🟣 仅限网页虚拟遥控模式（多击 / 长按）","🟢 Physical 2.4 GHz + Virtual Compatible":"🟢 兼容 2.4 GHz 实体硬件与虚拟遥控","Choose any reachable device tile on the left, then pick its exact control interface and single-tap / slider behaviour on the right.":"在左侧选择任意可控智能设备磁贴，然后在右侧配置其控制接口及单击 / 滑条行为。","➕ Fold ASH / GSH Devices":"➕ 导入 Alexa / Google 设备","🌐 Fold External ASH / GSH Device into HA:":"🌐 将外部 Alexa / Google 智能设备导入 HA：","Alexa Smart Home (ASH)":"Alexa 智能家居 (ASH)","Google Smart Home (GSH)":"Google 智能家居 (GSH)","6-Speed Fan":"六档变速风扇","Split AC / Thermostat":"分体空调 / 温控器","Blinds / Garage Cover":"电动窗帘 / 车库门","Dimmable / RGB Light":"调光 / 彩光灯具","Humidifier":"加湿器","Smart Plug / Switch":"智能插座 / 开关","Smart Lock":"智能门锁","Device Name (e.g. Patio Fan)":"设备名称（如：露台风扇）","Room (e.g. Patio)":"房间（如：露台）","+ Create in HA":"+ 在 HA 中创建","🔄 Sync ASH/GSH Bridges":"🔄 同步 ASH/GSH 桥接设备","Sync controllable ASH (:8589) & GSH (:8590) devices into HA":"将可控的 ASH (:8589) 与 GSH (:8590) 设备同步至 HA","🔍 Search devices, rooms, ASH, GSH, fan, AC, blinds…":"🔍 搜索设备、房间、ASH、GSH、风扇、空调、窗帘…","All Categories":"全部分类","💡🪟 Lights & Shades":"💡🪟 灯光与窗帘","❄️🌀 Climate & Air":"❄️🌀 空调与新风","🔒🚗 Locks & Doors":"🔒🚗 门锁与车库","All Sources":"全部来源","🏠 Native HA / Matter":"🏠 原生 HA / Matter","🏠 Native HB / HAP":"🏠 原生 HB / HomeKit","🔵 Alexa SH":"🔵 Alexa 智能家居","🟢 Google SH":"🟢 Google 智能家居","Discovering reachable Smart Home devices…":"正在发现可用的智能家居设备…","1. Click Any Smart Device Crystal Tile":"1. 点击左侧任意智能设备水晶磁贴","Select a light, 6-speed fan, split AC, motorized blind, lock, speaker, or folded ASH/GSH appliance on the left to configure its exact control interface.":"在左侧选择灯光、六档风扇、空调、电动窗帘、门锁、音箱或导入的 ASH/GSH 设备，以配置精准的控制方式。","1. Trigger Gesture (Hardware Compatibility Gate)":"1. 触发手势（实体硬件兼容性门控）","👆 Single Tap":"👆 单击触发","Physical RF + Web":"实体射频 + 网页通用","✌️ Double (2×)":"✌️ 双击 (2×)","🤟 Triple (3×)":"🤟 三击 (3×)","Web Virtual Only":"仅限网页虚拟遥控","Scrubbing sweeps smoothly across your configured X → Y range (invertible).":"滑动可在您设定的 X → Y 区间内平滑调节（支持反向）。","(Requires Touch Bar / Ring)":"（需触控滑条或色环槽位）","Each single press steps upward by one increment and loops cleanly back around.":"每次单击按步进档位递增，到达上限后自动循环。","Jumps immediately to one exact target level/temperature (with optional 2nd-tap OFF toggle).":"单击直接跳转至预设档位/温度（可选再次单击关闭）。","Steps (2–10)":"步进档数 (2–10)","3. Button Action":"3. 按键动作","🔄 Smart Toggle (On ⇄ Off)":"🔄 智能切换 (开 ⇄ 关)","Select a Smart Home Crystal Tile on the left to continue.":"请先在左侧选择一个智能家居水晶磁贴以继续。","Hardware Guardrail: Discrete push-buttons cannot sweep an analog slider. Choose Step-Cycle or Preset Jump.":"硬件防呆保护：独立按键不支持连续模拟滑动，请选择“步进循环”或“预设直达”。","Fitness Tip: \"Include OFF step in loop\" is unchecked — make sure another button on this remote can turn this device OFF!":"可用性提示：未勾选“循环中包含关闭档”，请确保遥控器上有其他按键可关闭该设备！","✅ Fit-for-Purpose Hardware Ready: Works reliably with a single press on physical 2.4 GHz MiBoxer hardware AND Web Virtual remotes.":"✅ 硬件适配验证通过：完美支持 2.4 GHz 实体面板单击控制与网页虚拟遥控器。","▶ Test Action Live":"▶ 实时测试动作","Sending…":"发送中…","Triggered!":"已触发！","🟣 Apply Virtual-Only Mapping":"🟣 应用仅限虚拟遥控绑定","✅ Apply Smart Device Mapping":"✅ 应用智能设备绑定","💎 Open Crystal-Tile Device & Control Picker":"💎 打开水晶磁贴设备与控制选择器","💎 Crystal-Tile Device & Control Picker":"💎 水晶磁贴设备与控制选择器","Step B — Target Smart Home Device & Guided Control":"步骤 B — 目标智能家居设备与引导式控制","Power On / Off":"电源 开 / 关","Target Temperature":"目标温度","HVAC Mode Cycle":"空调模式循环","HVAC Mode Cycle (Cool/Heat/Auto)":"空调模式循环（制冷/制热/自动）","Open Position":"开合位置","Open / Close Toggle":"打开 / 关闭切换","Open / Close Door":"开门 / 关门切换","Lock / Unlock":"上锁 / 解锁","Lock / Unlock Toggle":"上锁 / 解锁切换","Target Humidity":"目标湿度","Speaker / TV Volume":"音箱 / 电视音量","Play / Pause":"播放 / 暂停","Input Source Cycle":"输入源循环切换","Brightness Level":"亮度等级","White Warmth (Kelvin)":"色温冷暖 (Kelvin)","White Warmth (CCT)":"色温冷暖 (CCT)","RGB Color Hue":"RGB 彩色色相","Oscillation Toggle":"摆风 / 摇头切换","Oscillation / Swing":"摆风 / 摇头切换","Airflow Speed":"风速档位","Activate / Toggle":"触发 / 切换","No matching devices in this filter.":"当前筛选条件下没有匹配的设备。","Syncing…":"同步中…","🏠 Smart Home Studio":"🏠 智能家居工坊","💡 1. Hub & Overview":"💡 1. 网关与总览","🎛️ 2. Remote Workbench":"🎛️ 2. 遥控工作台","🎛️ 1. Remote Workbench":"🎛️ 1. 遥控工作台","🧭 4-Step Flow:":"🧭 四步引导流程：","2. Pick Stencil or Virtual Layer":"2. 添加贴膜或虚拟层","3. Map Smart Device Controls":"3. 绑定智能设备控制","4. Pre-Flight Validate & Activate ✓":"4. 上线校验与激活 ✓","+ Smart Sample Stencils (B8 · B4 · B0 · K6)":"+ 智能样板贴膜库 (B8 · B4 · B0 · K6)","+ New Virtual Smart Remote":"+ 新建虚拟智能遥控","🎨 + Add Smart Stencil":"🎨 + 添加智能贴膜层","1. Hardware & Shell":"1. 硬件与底座","Base Panel & Pairing":"实体面板与配对","2. Button & Slider Actions":"2. 智能设备控制","Crystal-Tile Mapper":"水晶磁贴绑定","Requires Stencil Layer":"需先添加贴膜层","3. Stencil Design":"3. 贴膜外观设计","Labels, Icons & Splits":"标签、图标与分区","Map ≥1 Control First":"需先绑定至少 1 个控制","4. Validate, QR & Print":"4. 校验、扫码与打印","Pre-Flight & 1:1 POD":"可用性检查与 1:1 打印","🔒 Active In-Use Remote (Read-Only Protection)":"🔒 当前使用中遥控器（只读防误触保护）","Test controls live or scan QR safely in Step 4. Unlock to change device mappings or stencil design.":"可安全实时测试按键或在第 4 步扫码。点击解锁可修改设备绑定或贴膜设计。","🔓 Unlock to Edit":"🔓 解锁编辑","🔒 Lock & Activate Remote":"🔒 锁定并激活遥控器","★ Core 2.4 GHz Base Hardware (Protected Lighting Master)":"★ 核心 2.4 GHz 实体遥控（受保护的灯光主控）","This physical 2.4 GHz remote is locked to authentic factory bulb control so you never disrupt paired house lights. Click '+ Add Smart Stencil Layer' below to create a linked Smart Home overlay!":"此 2.4 GHz 实体遥控已锁定为原厂灯具直控模式，防止破坏已配对的家庭灯光。点击下方“+ 创建智能家居贴膜层”即可生成关联的智能控制面板！","🎨 + Create Smart Stencil Layer on This Hardware":"🎨 + 在此硬件上创建智能家居贴膜层","📱 + Create Web-Only Virtual Smart Remote (Supports 2×/3×/Hold)":"📱 + 创建纯网页虚拟智能遥控（支持双击/三击/长按）","Click any button, wheel slice, or slider on the left remote — or click 'Map Control' on any slot below:":"点击左侧遥控面板上的任意按键/滑条，或点击下方槽位的“绑定控制”：","Assign Action":"💎 绑定控制","✏️ Edit":"✏️ 修改","Unmapped (Default Lighting / Idle)":"未绑定（默认灯光 / 空闲）","Go to 2. Button & Slider Actions →":"前往第 2 步：智能控制 →","Next Step: 3. Stencil Design →":"下一步：3. 贴膜外观设计 →","Next Step: 4. Pre-Flight Validate & Print →":"下一步：4. 上线校验与打印 →","🎨 Launch Stencil & Icon Designer":"🎨 打开全屏矢量贴膜画布","1:1 Physical Decal Print Locked (Virtual-Only Remote)":"1:1 实体贴膜打印已锁定（仅限虚拟遥控）","This remote uses Multi-Tap or Long-Hold gestures, which physical 2.4 GHz glass hardware does not transmit. Share it instantly via Phone/Tablet QR below, or switch its rules to Single-Tap to unlock 1:1 physical decal printing!":"此遥控器使用了双击/三击或长按手势，2.4 GHz 实体玻璃面板不发送此类信号。请使用下方手机/平板二维码即刻使用，或将手势改为“单击”以解锁 1:1 实体贴膜打印！","📱 Open Phone / Tablet QR Remote":"📱 打开手机 / 平板扫码遥控","🖨️ Print 1:1 Cut Sheet (10mm Ruler)":"🖨️ 打印 1:1 裁切图纸（含 10mm 标尺）","⬇️ Download 1:1 Vector SVG":"⬇️ 下载 1:1 矢量 SVG","📦 Download POD Order JSON":"📦 下载 POD 印刷订单 JSON","Base RF":"原厂射频","Smart RF (1×)":"智能实体 (1×)","Virtual Only (2×/Hold)":"仅限虚拟 (多击/长按)","Click any button, wheel slice, or bar slot — or press your physical remote":"点击面板任意按键、色环或滑条 — 或按下实体遥控器","COLOR KEY:":"颜色图例：","Show Key":"显示图例","Hide Key":"隐藏图例","★ Zone Master → Real Lights":"★ 主控遥控 → 实体灯具","RF Relay → Master":"射频转发 → 主控","Hybrid (Lights + Smart Home)":"混合双控 (灯具 + 智能家居)","Real Physical → Smart Home":"实体遥控 → 智能家居","Stencil Overlay · Physical RF":"定制贴膜 · 实体射频 (1×)","Stencil Overlay · Virtual (2×/Hold)":"定制贴膜 · 仅限虚拟 (多击/长按)","Pure Virtual Smart Base":"纯虚拟智能遥控","🔒 Master Locked":"🔒 主控已锁定","🔒 Core 8-Zone Lighting Master (Strictly Read-Only in Smart Home Studio)":"🔒 核心 8 分区灯光主控（在智能家居工坊中严格只读保护）","Direct editing is disabled on paired bulb masters so your physical house light zones cannot be disrupted. To build a Smart Home stencil for this remote shape, create a separate Stencil Overlay or Virtual Remote copy below:":"为保护已配对的家庭灯具分区，主控实体遥控禁止直接修改。如需基于此型号制作智能家居面板，请在下方新建独立的贴膜副本或虚拟遥控：","Base Hardware Pairing / Relay Identity:":"底层实体面板配对 / 转发关联：","Locked Factory Master":"受保护灯具主控"},"patterns":[["^Finish\\s*[✓✔]?$","完成 ✓"],["^\\[(?:Template|Showcase|样板|示范)\\]\\s*K6 Whole-.*$","[样板] K6 全屋旋钮面板"],["^(?:\\uD83E\\uDDED\\s*)?GUIDED PATH\\s+(\\d+)\\s+OF\\s+(\\d+)$","🧭 功能导览 第 $1 / $2 步"],["^Synced\\s+(\\d+)\\s+remote\\(s\\)\\s+via\\s+([^\\u2014-]+)[\\u2014-]\\s*drag faceplate or click\\s*(.*)$","已通过 $2 同步 $1 个遥控器 — 可直接操作面板或点击“🎯 实体手指位置校准”！"],["^\\u21B3\\s*Linked Overlay\\s*(?:\\u2192|->)\\s*(.+)$","↳ 已绑定定制贴膜 → $1"],["^\\u21B3\\s*Stencil for\\s+(.+)$","↳ 适配 $1 的贴膜"],["^(?:\\uD83D\\uDCE1\\s*)?Base Hardware\\s*\\((\\d+)\\s+Linked Stencils?\\)$","📡 原厂硬件（已关联 $1 款贴膜）"],["^Trigger event:\\s*(.+)$","触发事件：$1"],["^Peel Back\\s+(.+)\\s+\\((\\d+%)\\)$","掀开 $1 贴膜 ($2)"],["^Peel Back Stencil\\s*\\((\\d+%)\\)$","掀开贴膜 ($1)"],["^Tip\\s+(\\d+)\\s+of\\s+(\\d+)$","演示提示 $1 / $2"],["^1\\. Factory Base Remotes \\((\\d+)\\)$","1. MiBOXER 原厂基础遥控器 ($1)"],["^1\\. Base Remotes \\((\\d+)\\)$","1. 原厂基础遥控器 ($1)"],["^(\\d+) stencils?$","$1 款贴膜"],["^(\\d+) Linked Stencil Samples?$","已关联 $1 款定制贴膜样板"],["^2\\. Custom Stencil Samples Linked to ([A-Za-z0-9_-]+) \\((\\d+)\\)$","2. 适配 $1 的 1:1 定制面板贴膜样板 ($2)"],["^Click a sample card to compare it side-by-side against the factory\\s*([A-Za-z0-9_-]+)\\s*below$","点击任意样板卡片，在下方舞台与原厂 $1 硬件进行 1:1 并排对比"],["^Fits Base: (.+)$","适配原厂型号：$1"],["^🏭 Factory Base \\((.+)\\)$","🏭 仅看原厂硬件 ($1)"],["^Factory Base: (.+)$","原厂硬件：$1"],["^Interactive Stencil: (.+)$","交互式定制贴膜：$1"],["^Unskinned Factory Hardware — (.+)$","未贴膜原厂硬件 — $1"],["^3\\. Interactive Sample Stage \\((Interactive Test Active|Template Preview)\\) — (.+)$","3. 交互式样板测试舞台（$1）— $2"],["^Capacitive Panel Facia & Stencil Studio — (.+)$","电容触控面板与 1:1 贴膜设计工坊 — $1"],["^(\\d+) × (\\d+) mm Glass Stencil • Segment sliders into multi-function device pads & standardised room icons$","$1 × $2 mm 钢化玻璃面板贴膜 • 支持将滑块/色环分段为多设备按键与标准房间图标"],["^3\\. Selected Slot:$","3. 当前选中触控位："],["^📝 Work-In-Progress Drafts \\((\\d+)\\)$","📝 设计草稿箱 ($1)"],["^🚀 Published Live Web Remotes \\((\\d+)\\)$","🚀 已发布的局域网网页遥控器 ($1)"],["^🚀 Published Live Web Remote — (.+)$","🚀 已发布网页遥控器 — $1"],["^Step 3 — Controls Included \\((\\d+)\\)$","第 3 步 — 已包含的受控功能 ($1)"],["^Step 4 — Tailored Remote Recommendations for \"(.+)\"$","第 4 步 — “$1” 专属遥控器推荐方案"],["^✅ Synced \\((\\d+)\\)!$","✅ 已同步 ($1)！"],["^💡 Interactive Tour \\((\\d+)\\)$","💡 交互式导览 ($1)"],["^Pop Out Fullscreen 3D \\(:(\\d+)\\) ↗$","弹出全屏 3D 数字孪生 (:$1) ↗"],["^(?:\\uD83C\\uDF9B\\uFE0F?\\s*)?1\\. Remotes \\((.*)\\)$","🎛️ 1. 遥控器 ($1)"],["^Switched to (.+)$","已切换至 $1"],["^Selected \"(.+)\" for (.+)$","已为 $2 选择“$1”"],["^Testing \"(.+)\" — tap buttons, cycle steps, or scrub sliders\\.$","正在测试“$1” — 可点击按键、循环档位或拖动滑块。"],["^Inspected slot \"(.+)\" on (.+) — click \"Customise & Save for POD\" to edit & save\\.$","已查看 $2 的“$1”键位 — 点击“深度定制并保存 (POD)”可编辑保存。"],["^Slot:\\s*(.+)$","槽位：$1"],["^All Rooms \\((\\d+)\\)$","全部房间 ($1)"],["^2\\. Control Interface on \"(.+)\"$","2. “$1” 的控制接口"],["^3\\. How Should \"(.+)\" Drive (.+)\\?$","3. “$1” 如何控制 $2？"],["^🎚️ Continuous Range Slider \\((.+)\\)$","🎚️ 连续区间滑条 ($1)"],["^🔢 Step-Cycle Increment \\(e\\.g\\. 6-Speed Fan: (.+)\\)$","🔢 步进循环递增（例如六档风扇：$1）"],["^🎯 Go-To Pre-Configured Level / Value \\((.+)\\)$","🎯 直达预设档位 / 数值 ($1)"],["^Start / Min Value \\((.*)\\)$","起始 / 最小值 ($1)"],["^End / Max Value \\((.*)\\)$","结束 / 最大值 ($1)"],["^Low \\((.*)\\)$","下限 ($1)"],["^High \\((.*)\\)$","上限 ($1)"],["^Target Preset Value \\((.+)\\)$","目标预设值 ($1)"],["^Fan Speed \\((\\d+)-Speed / %\\)$","风扇转速（$1 档 / %）"],["^Added (.+)!$","已添加 $1！"],["^Synced (\\d+) ASH/GSH devices!$","已同步 $1 台 ASH/GSH 设备！"],["^🟣 Virtual-Only Gesture Selected \\((.+)\\): Saving this mapping automatically color-codes and restricts this custom remote to Web / Phone QR Virtual Remote use \\(physical 2\\.4 GHz panels only transmit Single-Tap\\)\\.$","🟣 已选仅限虚拟遥控手势 ($1)：保存此绑定将自动以洋红色标记该自定义遥控器并限制为网页/手机扫码虚拟遥控使用（2.4 GHz 实体面板仅发送单击信号）。"],["^Fitness Tip: \"2nd Tap toggles OFF\" is unchecked — this button will only jump to (.+)\\.$","可用性提示：未勾选“再次单击关闭”——此按键将仅跳转至 $1。"],["^SMART HOME REMOTES & PANELS \\((\\d+)\\)$","智能家居遥控器与面板 ($1)"],["^STEP 1 \\u00B7 HARDWARE IDENTITY & SHELL PAIRING$","第 1 步 · 硬件身份与实体面板配对"],["^STEP 2 \\u00B7 SMART DEVICE & CONTROL MAPPINGS \\(ZONE (\\d+)\\)$","第 2 步 · 智能设备与控制绑定（分区 $1）"],["^STEP 3 \\u00B7 STENCIL ARTWORK, LABELS & TOUCH SPLITS$","第 3 步 · 贴膜标签、图标与触控分区"],["^STEP 4 \\u00B7 PRE-FLIGHT FITNESS, QR & 1:1 PRINT / POD$","第 4 步 · 上线可用性校验、二维码与 1:1 打印"],["^(\\d+) Smart Controls Mapped$","已绑定 $1 项智能控制"],["^\\u2605 Zone Master \\((\\d+) Real Zones\\)$","★ 主控遥控 ($1 个实体分区)"],["^Hybrid \\u2192 ([0-9A-Fx]+) \\+ Smart Home$","混合双控 → $1 + 智能家居"],["^RF Relay \\u2192 ([0-9A-Fx]+)$","射频转发 → $1"]],"fragments":[["Calibrate Physical Finger Position!","校准实体手指触控位置！"],["Interactive Test Active","实时交互测试中"],["Template Preview","模板静态预览"],["Sliders & Segments","滑块与分段触控"],["Zone Keys","分区按键"],["Tap / Toggle / Step","点按 / 开关 / 多档循环"],["Capabilities:","硬件触控能力："],["All custom stencils below fit 1:1 over the physical","下方所有定制贴膜均 1:1 精准贴合实体"],["hardware shown on the left.","左侧所示的原厂硬件。"],["Main 8-Zone Remote","主控 8 分区遥控器"],["8-Zone RGB+CCT Handheld","8 分区 RGB+CCT 手持遥控"],["Wall Panel","墙面触控面板"],["Smart Panel (White)","智能触控面板（白色）"],["Smart Panel (Black)","智能触控面板（黑色）"],["Panel (White)","触控面板（白色）"],["Panel (Black)","触控面板（黑色）"],["4-Bar Panel","四联条形面板"],["US Panel (RGB+CCT)","美规面板 (RGB+CCT)"],["US Panel (CCT)","美规面板 (色温)"],["US Panel (Dimmer)","美规面板 (调光)"],["Italian Panel","意规三模块面板"],["(White/Lime)","（白/青柠色）"],["(White)","（白色）"],["(Black)","（黑色）"],["Matte Black","哑光黑"],["RGB+CCT LED Knob","RGB+CCT 智能旋钮面板"],["6-Zone+Scenes","6分区+场景遥控器"],["1:1 Scale","1:1 真实比例"],["[Showcase]","[示范]"],["[Sample]","[样板]"],["[Virtual]","[虚拟]"],["Whole-Home Smart Dial","全屋智能旋钮"],["Accessible Care & Easy-Living Dial","适老化无障碍大图标旋钮"],["Dual-Petal Sunflower Whole-Home Ring","向日葵双层花瓣全屋控制环"],["Z1 Living Curtains","Z1 客厅电动窗帘"],["Z2 Study Blinds & Window","Z2 书房百叶帘与窗户"],["Z3 Bedroom Split AC","Z3 卧室分体空调"],["Z4 Lounge Ceiling Fan","Z4 客厅吊扇"],["Z5 Hall Hydronic Radiator","Z5 门厅暖气片"],["Z6 Garage Sectional Door","Z6 车库卷帘门"],["Z7 Front Sliding Gate","Z7 庭院平移大门"],["Z8 Garden Lawn Sprinklers","Z8 花园草坪喷灌"],["Driveway Bollard Lights","车道庭院柱灯"],["Zone ","分区 "],["Include OFF step in cycle","循环中包含关闭 (OFF) 档"],["Smart Toggle OFF if pressed when already at","若已处于该预设值则再次单击关闭："],["Virtual-Only Remote Gesture Selected:","已选择仅限虚拟遥控手势："],["Physical 2.4 GHz MiBoxer panels only support","2.4 GHz 实体面板仅支持"],["Saving Double/Triple/Long-Hold automatically color-codes and restricts this custom remote to","保存双击/三击/长按将自动以洋红色标识该遥控器并限制为"],["Saved Virtual-Only Rule:","已保存虚拟专属规则："],["Saved Smart Home Rule:","已保存智能家居规则："],["Step Cycle","步进循环"],["2nd Tap = Off","再按关闭"],["Cycle Modes","循环模式"]]}});
// [MLRS_NLS_I18N_END]

  // [MLRS_3STUDIO_TIER_THEME_V1]
  ;(function installMlrsTierTheme() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('mlrs-3studio-tier-css')) return;
    const st = document.createElement('style');
    st.id = 'mlrs-3studio-tier-css';
    st.textContent = `
      :root[data-mlrs-tier="lighting"] {
        --mlrs-primary: #0d9488 !important;
        --mlrs-primary-hover: #0f766e !important;
        --mlrs-accent: #f59e0b !important;
      }
      :root[data-mlrs-tier="hb"] {
        --mlrs-primary: #1e3a8a !important;
        --mlrs-primary-hover: #172554 !important;
        --mlrs-accent: #1e40af !important;
      }
      :root[data-mlrs-tier="ha"] {
        --mlrs-primary: #0369a1 !important;
        --mlrs-primary-hover: #0369a1 !important;
        --mlrs-accent: #06b6d4 !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  })();


  // --- Live RF Press Glow, 3-Stage Lifecycle & Map/Relay to Already Configured Remote ---
  const MLRS_LIFECYCLE_KEY = 'mlrs_remote_lifecycle_v1';
  const MLRS_RELAY_MAP_KEY = 'mlrs_remote_relay_map_v1';
  let mlrsActiveLifecycleTab = 'production';
  let mlrsLastLivePress = null;

  if (!document.getElementById('mlrs-rf-pulse-style')) {
    const st = document.createElement('style');
    st.id = 'mlrs-rf-pulse-style';
    st.textContent = `
      @keyframes mlrsRfPulseAnim {
        0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.85); filter: brightness(1.22); }
        70% { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); filter: brightness(1.1); }
        100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); filter: none; }
      }
      .mlrs-rf-pulse {
        animation: mlrsRfPulseAnim 1.1s ease-out 2;
        outline: 2px solid #10b981 !important;
      }
      #mlrsFullscreenWebRemote, #mlrsFullscreenWebRemote *, .mbx-hit, .mbx-hit *, svg [data-act], svg [data-pad-key] {
        -webkit-tap-highlight-color: rgba(0,0,0,0) !important;
        -webkit-touch-callout: none !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        outline: none !important;
      }
      #mlrsWebRemoteStage, #mlrsWebRemoteStage svg {
        touch-action: none !important;
      }
      .mlrs-lifecycle-bar { display:inline-flex; gap:4px; align-items:center; flex-wrap:wrap; }

      /* [MLRS_RESPONSIVE_MOBILE_TABLET_V1] */
      @media (max-width: 1080px) {
        .mlrs-modal { width: 98vw !important; height: 96vh !important; max-height: 96vh !important; border-radius: 12px !important; }
        .mlrs-body { display: flex !important; flex-direction: column !important; overflow-y: auto !important; gap: 10px !important; padding: 10px !important; }
        .mlrs-body > .mlrs-col { width: 100% !important; max-width: 100% !important; max-height: none !important; overflow: visible !important; border: 1px solid var(--mlrs-border) !important; border-radius: 10px !important; order: 2; }
        .mlrs-body > div:nth-child(2) { order: 1; min-height: 320px !important; width: 100% !important; }
        #mlrsCanvasStage svg { max-height: 44vh !important; width: auto !important; margin: 0 auto !important; }
        .mlrs-hdr, .mlrs-subhdr, .mlrs-ftr { flex-wrap: wrap !important; gap: 6px !important; padding: 8px 10px !important; }
      }
      @media (max-width: 640px) {
        .mlrs-modal { width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important; border-radius: 0 !important; margin: 0 !important; }
        #mlrsCanvasStage svg { max-height: 38vh !important; }
        .mlrs-btn { min-height: 32px; }
      }

      .mlrs-relay-box { display:inline-flex; align-items:center; gap:6px; padding:3px 8px; border-radius:6px; background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.35); font-size:11.5px; }
    `;
    document.head.appendChild(st);
  }

  function mlrsGetLifecycleMap() {
    try { return JSON.parse(localStorage.getItem(MLRS_LIFECYCLE_KEY) || '{}'); } catch (_) { return {}; }
  }
  function mlrsSetRemoteLifecycle(hexId, stage) {
    const map = mlrsGetLifecycleMap();
    if (hexId) { map[String(hexId).toUpperCase()] = stage; }
    try { localStorage.setItem(MLRS_LIFECYCLE_KEY, JSON.stringify(map)); } catch (_) {}
  }
  function mlrsGetEffectiveStage(remoteObj) {
    const hex = String((remoteObj && (remoteObj.hex || remoteObj.id)) || '').toUpperCase();
    const map = mlrsGetLifecycleMap();
    if (map[hex]) return map[hex];
    if (hex === '0X125C' || remoteObj.configured || remoteObj.inProduction) return 'production';
    if (remoteObj.isSample || remoteObj.sample) return 'sample';
    return 'wip';
  }
  function mlrsGetRelayMap() {
    try {
      const m = JSON.parse(localStorage.getItem(MLRS_RELAY_MAP_KEY) || '{}');
      if (m && m['0X4542'] === '0X125C') {
        delete m['0X4542'];
        localStorage.setItem(MLRS_RELAY_MAP_KEY, JSON.stringify(m));
      }
      return m || {};
    } catch (_) { return {}; }
  }
  function mlrsSetRelayTarget(sourceHex, targetHex) {
    const m = mlrsGetRelayMap();
    const sKey = String(sourceHex || '').toUpperCase();
    if (!sKey) return;
    if (targetHex) m[sKey] = String(targetHex).toUpperCase();
    else delete m[sKey];
    try { localStorage.setItem(MLRS_RELAY_MAP_KEY, JSON.stringify(m)); } catch (_) {}
  }
  function mlrsBuildMobileQrSvg(urlStr) {
    const s = String(urlStr || '');
    const n = 21;
    let hash = 2166136261;
    for (let i = 0; i < s.length; i++) { hash ^= s.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    const cell = 5, pad = 6, total = n * cell + pad * 2;
    let rects = `<rect x="0" y="0" width="${total}" height="${total}" fill="#ffffff" rx="4"/>`;
    const finder = (ox, oy) => `<rect x="${ox}" y="${oy}" width="${7*cell}" height="${7*cell}" fill="#0f172a"/><rect x="${ox+cell}" y="${oy+cell}" width="${5*cell}" height="${5*cell}" fill="#ffffff"/><rect x="${ox+2*cell}" y="${oy+2*cell}" width="${3*cell}" height="${3*cell}" fill="#0f172a"/>`;
    rects += finder(pad, pad) + finder(pad + (n-7)*cell, pad) + finder(pad, pad + (n-7)*cell);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const inFinder = (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8);
        if (inFinder) continue;
        const bit = ((hash >>> ((r * n + c) % 24)) ^ (r * 31 + c * 17 + s.charCodeAt((r + c) % Math.max(1, s.length)))) & 1;
        if (bit) rects += `<rect x="${pad + c*cell}" y="${pad + r*cell}" width="${cell}" height="${cell}" fill="#0f172a"/>`;
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" width="96" height="96" aria-label="Mobile Fullscreen Remote QR">${rects}</svg>`;
  }
  function _collectAllRoots(extraRoot) {
    const roots = [document];
    if (extraRoot && !roots.includes(extraRoot)) roots.push(extraRoot);
    document.querySelectorAll('*').forEach(el => {
      if (el.shadowRoot && !roots.includes(el.shadowRoot)) roots.push(el.shadowRoot);
    });
    return roots;
  }

  window.mlrsPulsePhysicalPress = function(payload) {
    if (!payload) return;
    mlrsLastLivePress = Object.assign({ ts: Date.now() }, payload);
    const hex = String(payload.hex || payload.sourceHex || '').toUpperCase();
    const zone = payload.zone;
    const rawAct = String(payload.action || payload.last || '').toLowerCase();
    const actAliases = rawAct === 'on' ? ['on', 'zone_on'] : rawAct === 'off' ? ['off', 'zone_off'] : [rawAct];
    const roots = _collectAllRoots(payload.rootEl);
    const targets = new Set();

    roots.forEach(rt => {
      if (hex) {
        rt.querySelectorAll(`[data-remote-hex="${hex}"], [data-hex="${hex}"], [data-hex-up="${hex}"]`).forEach(el => targets.add(el));
      }
      const stages = [
        ...rt.querySelectorAll('#mlrsCanvasStage, #mlrsModalStage, .mlrs-preview-svg, .modal-svg-stage, [data-live-remote-stage]')
      ];
      if (hex) {
        rt.querySelectorAll(`[data-hex-up="${hex}"] svg, [data-remote-hex="${hex}"] svg`).forEach(s => stages.push(s));
      }
      stages.forEach(st => {
        let hit = null;
        for (const a of actAliases) {
          if (!a) continue;
          if (zone !== undefined && zone !== null) {
            hit = st.querySelector(`.mbx-hit[data-zone="${zone}"][data-act="${a}"], [data-pad-key="zone_${zone}"]`);
            if (hit) break;
          }
          hit = st.querySelector(`.mbx-hit[data-act="${a}"], [data-pad-key="btn_${a}"]`);
          if (hit) break;
        }
        if (!hit && zone !== undefined && zone !== null) {
          hit = st.querySelector(`.mbx-hit[data-zone="${zone}"], [data-pad-key="zone_${zone}"]`);
        }
        if (hit) targets.add(hit);
      });
      const banner = rt.getElementById ? rt.getElementById('mlrsTestBanner') : rt.querySelector('#mlrsTestBanner');
      if (banner && hex) {
        banner.textContent = `RF Live Press: ${hex}${zone !== undefined ? ' Z' + zone : ''}${rawAct ? ' (' + rawAct + ')' : ''}`;
      }
    });

    if (window.__mlrsMountedStages) {
      window.__mlrsMountedStages.forEach(stApi => {
        if (!stApi || !stApi.svgEl || !stApi.svgEl.isConnected) return;
        const isModalEditor = stApi.svgEl.closest && Boolean(stApi.svgEl.closest('.mlrs-modal'));
        const matchHex = !stApi.hexId || stApi.hexId === '0X0000' || stApi.hexId === hex
          || (payload.linkedHex && stApi.hexId === payload.linkedHex)
          || (stApi.linkedHexId && stApi.linkedHexId === hex)
          || (isModalEditor && payload.baseModelId && stApi.modelId === payload.baseModelId);
        if (matchHex && typeof stApi.pulseAction === 'function') {
          let pAct = rawAct, pVal = payload.value;
          if (stApi.touchZones && window.MiLightRemoteStudio && window.MiLightRemoteStudio.resolvePhysicalToCustomAction) {
            const conv = window.MiLightRemoteStudio.resolvePhysicalToCustomAction(rawAct, payload.value, zone, stApi.touchZones, stApi.calibration);
            if (conv && conv.converted) {
              pAct = conv.action;
              pVal = conv.value;
              const fPads = (stApi.facia && stApi.facia.pads) || {};
              const padCfg = fPads[pAct] || {};
              if (padCfg.segmentMode === 'slider' && pAct.startsWith('hue_seg_') && payload.value !== undefined) {
                const n = Math.max(2, Number(stApi.touchZones.hue_ring.segments || 6));
                const span = 360 / n;
                const deg = ((248 - Number(payload.value)) % 360 + 360) % 360;
                const segIdx = Math.max(0, Number(pAct.split('_').pop()) - 1);
                const sDeg = Number(stApi.touchZones.hue_ring.offset_deg || 0) + segIdx * span;
                const frac = Math.max(0, Math.min(1, (((deg - sDeg) % 360 + 360) % 360) / span));
                const sMin = Number(padCfg.sliderMin ?? 0), sMax = Number(padCfg.sliderMax ?? 100);
                pVal = Math.round(sMin + frac * (sMax - sMin));
              }
            }
          }
          try { stApi.pulseAction(pAct, zone, payload.source !== 'ui', pVal); } catch (_) {}
        }
      });
    }
    targets.forEach(t => {
      t.classList.remove('mlrs-rf-pulse');
      try { void t.getBoundingClientRect(); } catch (_) {}
      t.classList.add('mlrs-rf-pulse');
      clearTimeout(t._mlrsPulseT);
      t._mlrsPulseT = setTimeout(() => t.classList.remove('mlrs-rf-pulse'), 1800);
    });
  };
  
  // --- Live RF Sniff Poll & Relay Persistence Bridge ---
  if (!window.__mlrsRfSniffPollerStarted) {
    window.__mlrsRfSniffPollerStarted = true;
    let lastRxCount = -1;
    let lastSniffedSeen = '';
    (function mlrsSafeSingleFlightAbout() {
      let busy = false;
      async function tick() {
        if (busy || document.hidden || window.__mlrsWeb2PollerActive || (location.port && location.port !== '80')) {
          setTimeout(tick, 4000);
          return;
        }
        busy = true;
        const ctl = new AbortController();
        const tid = setTimeout(() => ctl.abort(), 1800);
        try {
          
      if (location.port === '8123') return; // HA uses real-time WebSocket milight_remote_event
      try {
        if (location.port && location.port !== '80') return; // 3D Twin receives live RF events via MQTT/SSE without cross-origin /about CORS
        const res = await fetch('/about', { cache: 'no-store', signal: ctl.signal });
        if (!res.ok) return;
        const data = await res.json();
        const r2 = (data && data.radio2) || {};
        const sniffed = r2.last_sniffed;
        const rxCount = Number(r2.rx_packets_decoded ?? -1);
        if (lastRxCount === -1) { lastRxCount = rxCount; lastSniffedSeen = sniffed || ''; return; }
        if (sniffed && sniffed !== 'none' && (rxCount !== lastRxCount || sniffed !== lastSniffedSeen)) {
          lastRxCount = rxCount;
          lastSniffedSeen = sniffed;
          const m = String(sniffed).match(/(0x[0-9A-Fa-f]{4})/i);
          const gm = String(sniffed).match(/grp=(\d+)/i);
          if (typeof window.mlrsPulsePhysicalPress === 'function') {
            window.mlrsPulsePhysicalPress({
              hex: m ? m[1].toUpperCase() : '',
              zone: gm ? Number(gm[1]) : undefined,
              action: String(r2.last_client_cmd || sniffed).includes('"OFF"') ? 'off' : 'on'
            });
          }
        }
      } catch (_) {}
    
        } finally {
          clearTimeout(tid);
          busy = false;
          setTimeout(tick, 4500);
        }
      }
      setTimeout(tick, 2500);
    })();
  }

  window.mlrsLifecycleHelpers = {
    mlrsSetRemoteLifecycle, mlrsGetEffectiveStage, mlrsGetRelayMap, mlrsSetRelayTarget, mlrsBuildMobileQrSvg,
    getActiveTab: () => mlrsActiveLifecycleTab, setActiveTab: (t) => { mlrsActiveLifecycleTab = t; }
  };

(function(root) {
  'use strict';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ACT_TO_SVG = {
    on: ['on', 'zone_on'], off: ['off', 'zone_off'],
    set_white: ['set_white', 'on'], night_mode: ['night_mode', 'off'],
    brightness: ['brightness'], level: ['brightness'],
    kelvin: ['kelvin'], color_temp: ['kelvin'], temperature: ['kelvin'],
    saturation: ['saturation'], hue: ['hue'],
    mode: ['mode'], next_mode: ['mode', 'mode_speed_up'], previous_mode: ['mode', 'mode_speed_down'],
    mode_speed_up: ['mode_speed_up'], mode_speed_down: ['mode_speed_down']
  };

  function polarPt(cx, cy, r, deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function ringWedge(cx, cy, rIn, rOut, sDeg, eDeg) {
    const p1 = polarPt(cx, cy, rOut, eDeg), p2 = polarPt(cx, cy, rOut, sDeg);
    const p3 = polarPt(cx, cy, rIn, sDeg), p4 = polarPt(cx, cy, rIn, eDeg);
    const lg = eDeg - sDeg <= 180 ? '0' : '1';
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${rOut.toFixed(1)} ${rOut.toFixed(1)} 0 ${lg} 0 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)} A ${rIn.toFixed(1)} ${rIn.toFixed(1)} 0 ${lg} 1 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)} Z`;
  }

  function normalizeTouchZones(tz) {
    const def = (segs) => ({ enabled: false, segments: segs, offset_deg: 0, zone_mask: 65535, labels: Array(segs).fill('') });
    const src = tz || {};
    const normOne = (s, dSegs) => {
      if (!s) return def(dSegs);
      const n = Number(s.segments || dSegs);
      const arr = Array.isArray(s.labels) ? s.labels.slice(0, 12) : [];
      while (arr.length < n) arr.push('');
      return {
        enabled: Boolean(s.enabled),
        segments: n,
        offset_deg: Number(s.offset_deg ?? s.offsetDeg ?? 0),
        zone_mask: Number(s.zone_mask ?? s.zoneMask ?? 65535),
        labels: arr
      };
    };
    return {
      hue_ring: normOne(src.hue_ring, 6),
      cct_bar: normOne(src.cct_bar, 4),
      sat_bar: normOne(src.sat_bar, 3),
      bri_bar: normOne(src.bri_bar, 4)
    };
  }

  function defaultCalibration() {
    return { hue_offset: 0, hue_invert: false, bri_min: 0, bri_max: 100, bri_invert: false, cct_min: 0, cct_max: 100, cct_invert: false, sat_min: 0, sat_max: 100, sat_invert: false };
  }

  function isHostDark() {
    if (document.documentElement.classList.contains('dark') || document.body.classList.contains('dark')) return true;
    const parseLum = (str) => {
      if (!str || str === 'transparent') return null;
      const m = String(str).match(/[\d.]+/g);
      if (!m || m.length < 3) return null;
      if (m.length >= 4 && Number(m[3]) < 0.15) return null; // Ignore transparent rgba(0,0,0,0)!
      return (0.299 * Number(m[0]) + 0.587 * Number(m[1]) + 0.114 * Number(m[2])) / 255;
    };
    // Check Home Assistant CSS variables first if hosted inside HA
    const haEl = document.querySelector('home-assistant') || document.documentElement;
    const haBg = getComputedStyle(haEl).getPropertyValue('--primary-background-color').trim() ||
                 getComputedStyle(haEl).getPropertyValue('--card-background-color').trim();
    if (haBg && haBg.startsWith('#')) {
      const hex = haBg.slice(1);
      const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
      if (full.length === 6) {
        const r = parseInt(full.slice(0, 2), 16), g = parseInt(full.slice(2, 4), 16), b = parseInt(full.slice(4, 6), 16);
        return ((0.299 * r + 0.587 * g + 0.114 * b) / 255) < 0.45;
      }
    }
    const candidates = [haBg, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).backgroundColor];
    for (const c of candidates) {
      const lum = parseLum(c);
      if (lum !== null) return lum < 0.45;
    }
    return false; // Default to clean Light Mode stylesheet
  }

  function injectStudioStyles(contextEl) {
    const cssText = `
      .mbx-hit, .mbx-seg-hit { transition: filter 0.12s ease, stroke-width 0.12s ease; touch-action: none; }
      .mbx-hit.zone-active { stroke: #ea580c !important; stroke-width: 2.2px !important; }
      .mbx-hit.fire-rf, .mbx-seg-hit.fire-rf { stroke: #16a34a !important; stroke-width: 2.8px !important; filter: drop-shadow(0 0 6px rgba(22,163,74,0.75)); }
      .mbx-hit.fire-ui, .mbx-seg-hit.fire-ui { stroke: #ea580c !important; stroke-width: 2.8px !important; filter: drop-shadow(0 0 6px rgba(234,88,12,0.75)); }

      .mlrs-modal-backdrop {
        --mlrs-bg: #ffffff; --mlrs-fg: #0f172a; --mlrs-muted: #f8fafc; --mlrs-muted-fg: #64748b;
        --mlrs-border: #e2e8f0; --mlrs-input-bg: #ffffff; --mlrs-primary: #0f172a; --mlrs-primary-fg: #ffffff;
        --mlrs-hover: #f1f5f9; --mlrs-ring: #0369a1;
        position: fixed; inset: 0; z-index: 9999; background: rgba(15, 23, 42, 0.48); backdrop-filter: blur(2px);
        display: flex; align-items: center; justify-content: center; padding: 14px;
        font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, var(--mdc-typography-font-family, Roboto, Noto, system-ui, -apple-system, sans-serif))); color: var(--mlrs-fg);
      }
      .mlrs-modal-backdrop.mlrs-dark {
        --mlrs-bg: #09090b; --mlrs-fg: #f8fafc; --mlrs-muted: #18181b; --mlrs-muted-fg: #a1a1aa;
        --mlrs-border: #27272a; --mlrs-input-bg: #09090b; --mlrs-primary: #f8fafc; --mlrs-primary-fg: #09090b;
        --mlrs-hover: #27272a; --mlrs-ring: #38bdf8; background: rgba(0, 0, 0, 0.72);
      }
      .mlrs-modal {
        background: var(--mlrs-bg); color: var(--mlrs-fg); border: 1px solid var(--mlrs-border); border-radius: 12px;
        width: 96vw; max-width: 1840px; height: 94vh; display: flex; flex-direction: column; overflow: hidden;
        box-shadow: 0 20px 45px -10px rgba(15, 23, 42, 0.25);
      }
      .mlrs-topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; background: var(--mlrs-bg); border-bottom: 1px solid var(--mlrs-border); }
      .mlrs-preset-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 9px 20px; background: var(--mlrs-muted); border-bottom: 1px solid var(--mlrs-border); font-size: 12px; }
      .mlrs-body { display: grid; grid-template-columns: minmax(290px, 355px) minmax(0, 1fr) minmax(315px, 405px); flex: 1; min-height: 0; overflow: hidden; }
      .mlrs-modal *, .mlrs-modal *::before, .mlrs-modal *::after { box-sizing: border-box; }
      @media (max-width: 1040px) { .mlrs-body { grid-template-columns: 1fr; overflow-y: auto; } }
      .mlrs-acc-hdr { cursor:pointer; user-select:none; display:flex; align-items:center; justify-content:space-between; gap:6px; padding:6px 8px; margin:-4px -4px 6px -4px; border-radius:7px; background:var(--mlrs-muted); border:1px solid var(--mlrs-border); font-weight:700; font-size:12px; color:var(--mlrs-fg); transition:background .15s; }
      .mlrs-acc-hdr:hover { border-color:var(--mlrs-ring); }
      .mlrs-acc-chev { font-size:11px; color:var(--mlrs-muted-fg); font-weight:800; flex-shrink:0; }
      .mlrs-acc-collapsed > .mlrs-acc-hdr { margin-bottom:-2px; }
      .mlrs-acc-collapsed > .mlrs-acc-body { display:none !important; }
      .mlrs-col { padding: 14px 16px; overflow-y: auto; overflow-x: hidden; min-width: 0; border-right: 1px solid var(--mlrs-border); background: var(--mlrs-bg); }
      .mlrs-col:last-child { border-right: none; border-left: 1px solid var(--mlrs-border); }
      .mlrs-stage-wrap { display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--mlrs-muted); padding: 16px; overflow: auto; }
      
      @keyframes mlrsSpotPulse {
        0%, 100% { box-shadow: 0 0 0 2px #f59e0b, 0 0 14px rgba(245, 158, 11, 0.45); }
        50%      { box-shadow: 0 0 0 3.5px #0ea5e9, 0 0 22px rgba(14, 165, 233, 0.55); }
      }
      .mlrs-tour-focus {
        border-radius: 8px !important;
        animation: mlrsSpotPulse 1.8s ease-in-out infinite !important;
        position: relative;
        z-index: 5;
      }
      .mlrs-tour-done-badge {
        display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px;
        border-radius: 999px; font-size: 11px; font-weight: 700;
        background: #dcfce7; color: #166534; border: 1px solid #86efac;
      }
      .mlrs-tour-pending-badge {
        display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px;
        border-radius: 999px; font-size: 11px; font-weight: 700;
        background: #fef3c7; color: #92400e; border: 1px solid #fcd34d;
      }
      .mlrs-stage-wrap.mlrs-night-room {
        background: radial-gradient(circle at 50% 42%, #0f172a 0%, #030712 78%) !important;
      }
      .mlrs-stage-wrap.mlrs-night-room .mlrs-stage-card {
        background: #060a13 !important;
        border-color: rgba(110, 231, 183, 0.35) !important;
        box-shadow: 0 0 38px rgba(16, 185, 129, 0.18), inset 0 0 18px rgba(16, 185, 129, 0.06) !important;
      }
      .mlrs-launcher-card {
        background: #ffffff !important; border: 1px solid #cbd5e1 !important;
        border-radius: 10px !important; padding: 9px 12px !important; margin: 0 0 10px 0 !important;
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.05) !important; color: #0f172a !important;
      }
      .mlrs-launcher-grid {
        display: grid !important; grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 7px !important; margin-top: 7px !important;
      }
      @media (max-width: 960px) { .mlrs-launcher-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } }
      button.mlrs-wf-item, .mlrs-wf-item {
        display: flex !important; align-items: center !important; gap: 9px !important; text-align: left !important;
        background: #f8fafc !important; color: #0f172a !important; border: 1px solid #cbd5e1 !important;
        border-radius: 8px !important; padding: 7px 10px !important; cursor: pointer !important;
        font-weight: 500 !important; box-shadow: none !important; width: 100% !important;
        transition: transform 0.1s ease, border-color 0.15s ease, background 0.15s ease !important;
      }
      button.mlrs-wf-item:hover, .mlrs-wf-item:hover {
        border-color: #0369a1 !important; background: #f0f9ff !important; filter: none !important;
        box-shadow: 0 2px 6px rgba(2, 132, 199, 0.12) !important; transform: translateY(-1px) !important;
      }
      .mlrs-wf-ico {
        font-size: 15px !important; line-height: 1 !important; width: 28px !important; height: 28px !important; border-radius: 7px !important;
        background: #e0f2fe !important; border: 1px solid #bae6fd !important; display: flex !important; align-items: center !important; justify-content: center !important; flex-shrink: 0 !important;
      }
      .mlrs-lum-swatch {
        display: inline-block; width: 11px; height: 11px; border-radius: 50%;
        background: #6ee7b7; box-shadow: 0 0 8px #34d399, 0 0 14px #10b981;
      }
      .mlrs-stage-card { background: var(--mlrs-bg); border: 1px solid var(--mlrs-border); border-radius: 12px; padding: 16px 22px; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; max-width: 100%; flex: 1 1 auto; min-height: 0; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
.mlrs-stage-card svg { width: auto; height: auto; max-width: 100%; max-height: min(58vh, 540px); }
      .mlrs-footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 20px; background: var(--mlrs-bg); border-top: 1px solid var(--mlrs-border); }
      .mlrs-btn { background: var(--mlrs-bg); color: var(--mlrs-fg); border: 1px solid var(--mlrs-border); border-radius: 6px; padding: 6px 12px; font-size: 12.5px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
      .mlrs-btn:hover { background: var(--mlrs-hover); }
      .mlrs-btn.primary, .mlrs-btn.active-tab { background: var(--mlrs-primary); border-color: var(--mlrs-primary); color: var(--mlrs-primary-fg); font-weight: 600; }
      .mlrs-btn.danger-outline { color: #dc2626; border-color: #fecaca; }
      .mlrs-sec-title { font-size: 12.5px; font-weight: 700; color: var(--mlrs-fg); margin-bottom: 10px; }
      .mlrs-field { margin-bottom: 10px; }
      .mlrs-field label { display: block; font-size: 11.5px; font-weight: 600; color: var(--mlrs-fg); margin-bottom: 4px; }
      .mlrs-input, .mlrs-select { width: 100%; max-width: 100%; box-sizing: border-box; background: var(--mlrs-input-bg); border: 1px solid var(--mlrs-border); color: var(--mlrs-fg); border-radius: 6px; padding: 6px 9px; font-size: 12.5px; }
      .mlrs-swatch { height: 32px; padding: 2px 4px; cursor: pointer; }
      .mlrs-icon-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; }
      .mlrs-icon-cell { aspect-ratio: 1; border: 1px solid var(--mlrs-border); border-radius: 6px; background: var(--mlrs-input-bg); color: var(--mlrs-fg); display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; padding: 3px; }
      .mlrs-icon-cell:hover { background: var(--mlrs-hover); }
      .mlrs-icon-cell.sel { border: 2px solid var(--mlrs-ring); background: var(--mlrs-hover); }
      .mlrs-pill-group { display: inline-flex; background: var(--mlrs-muted); padding: 3px; border-radius: 8px; border: 1px solid var(--mlrs-border); gap: 3px; }
      .mlrs-pill-group .mlrs-btn { border: none; padding: 5px 11px; font-size: 12px; border-radius: 6px; background: transparent; }
      .mlrs-pill-group .mlrs-btn.active-tab { background: var(--mlrs-primary); color: var(--mlrs-primary-fg); }

      
      .mlrs-modal-backdrop.mlrs-backdrop-fs, .mlrs-modal-backdrop:fullscreen { padding: 0 !important; width: 100vw !important; height: 100vh !important; }
      .mlrs-modal-backdrop:fullscreen .mlrs-modal { width: 100vw !important; max-width: 100vw !important; height: 100vh !important; border-radius: 0 !important; border: none !important; }
      .mlrs-modal.mlrs-fullscreen .mlrs-body, .mlrs-modal-backdrop:fullscreen .mlrs-body { grid-template-columns: 340px 1fr 390px !important; }

      .mlrs-modal.mlrs-fullscreen { width: 100vw !important; max-width: 100vw !important; height: 100vh !important; border-radius: 0 !important; border: none !important; }
      .mlrs-peel-wrap { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%; flex: 1; min-height: 0; user-select: none; }
      .mlrs-peel-bar { display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; padding: 6px 10px; border-radius: 9px; border: 1px solid rgba(2,132,199,0.32); background: rgba(2,132,199,0.07); font-size: 11.5px; width: 100%; box-sizing: border-box; }
      .mlrs-peel-btn { padding: 4px 10px; border-radius: 6px; border: 1px solid #0369a1; background: #0369a1; color: #fff; font-weight: 700; font-size: 11.5px; cursor: pointer; }
      .mlrs-peel-btn.peeled { background: #0f172a; border-color: #334155; }
      .mlrs-peel-stack { position: relative; display: inline-grid; place-items: center; padding: 6px; flex: 1; min-height: 0; }
      .mlrs-peel-under, .mlrs-peel-over { grid-area: 1 / 1; display: flex; align-items: center; justify-content: center; }
      .mlrs-peel-over { position: relative; z-index: 2; transition: clip-path 0.24s cubic-bezier(.22,.9,.3,1), filter 0.2s ease; filter: drop-shadow(-3px 5px 8px rgba(15,23,42,0.28)); }
      .mlrs-peel-stack.scrubbing .mlrs-peel-over, .mlrs-peel-stack.scrubbing .mlrs-peel-flap { transition: none !important; }
      .mlrs-peel-corner-hit { position: absolute; top: 2px; right: 2px; width: 42px; height: 42px; z-index: 5; cursor: pointer; border-radius: 0 10px 0 28px; background: linear-gradient(225deg, rgba(148,163,184,0.38) 0%, rgba(255,255,255,0.88) 48%, rgba(15,23,42,0.16) 52%, transparent 56%); box-shadow: -2px 2px 5px rgba(15,23,42,0.18); }
      .mlrs-peel-flap { position: absolute; inset: 6px; z-index: 4; pointer-events: none; background: linear-gradient(225deg, rgba(241,245,249,0.97) 0%, rgba(203,213,225,0.94) 55%, rgba(148,163,184,0.88) 100%); filter: drop-shadow(-6px 7px 10px rgba(15,23,42,0.34)); transition: clip-path 0.24s cubic-bezier(.22,.9,.3,1), opacity 0.2s ease; }


      .mlrs-tour-bar {
        display: flex !important; align-items: center !important; justify-content: space-between !important; gap: 14px !important;
        flex-wrap: wrap !important; padding: 10px 14px !important; border-radius: 11px !important;
        border: 1px solid rgba(2,132,199,0.35) !important;
        background: linear-gradient(135deg, rgba(2,132,199,0.09) 0%, rgba(15,23,42,0.03) 100%) !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 6px rgba(15,23,42,0.05) !important;
        margin: 0 0 10px 0 !important; font-size: 12.5px !important; line-height: 1.4 !important; box-sizing: border-box !important;
      }
      .mlrs-tour-left { display: flex !important; align-items: center !important; gap: 11px !important; flex: 1 !important; min-width: 240px !important; }
      .mlrs-tour-icon { width: 34px !important; height: 34px !important; border-radius: 9px !important; background: #0369a1 !important; color: #fff !important; display: flex !important; align-items: center !important; justify-content: center !important; font-size: 16px !important; flex-shrink: 0 !important; }
      .mlrs-tour-step-badge { display: inline-flex !important; align-items: center !important; padding: 2px 8px !important; border-radius: 999px !important; background: rgba(2,132,199,0.16) !important; color: #0369a1 !important; font-weight: 800 !important; font-size: 10.5px !important; text-transform: uppercase !important; letter-spacing: 0.04em !important; margin-right: 7px !important; }
      .mlrs-tour-dots { display: inline-flex !important; gap: 4px !important; align-items: center !important; margin-left: 8px !important; vertical-align: middle !important; }
      .mlrs-tour-dot { width: 6px !important; height: 6px !important; border-radius: 999px !important; background: rgba(100,116,139,0.35) !important; }
      .mlrs-tour-dot.on { width: 16px !important; background: #0369a1 !important; }
      .mlrs-tour-nav { display: flex !important; align-items: center !important; gap: 6px !important; flex-wrap: wrap !important; }
      button.mlrs-tour-btn { padding: 5px 11px !important; border-radius: 7px !important; border: 1px solid rgba(100,116,139,0.38) !important; background: #ffffff !important; color: #0f172a !important; font-weight: 700 !important; font-size: 11.5px !important; cursor: pointer !important; }
      button.mlrs-tour-btn.demo { background: #0369a1 !important; border-color: #0369a1 !important; color: #ffffff !important; }
      button.mlrs-tour-reopen { display: inline-flex !important; align-items: center !important; gap: 6px !important; padding: 5px 12px !important; border-radius: 999px !important; border: 1px solid rgba(2,132,199,0.45) !important; background: rgba(2,132,199,0.10) !important; color: #0369a1 !important; font-weight: 700 !important; font-size: 11.5px !important; cursor: pointer !important; }

      .mlrs-box-sub { padding: 9px 10px; border-radius: 8px; background: var(--mlrs-muted); border: 1px solid var(--mlrs-border); margin-bottom: 10px; }
    `;
    if (document.head && !document.getElementById('mlrs-shared-styles')) {
      const st = document.createElement('style');
      st.id = 'mlrs-shared-styles';
      st.textContent = cssText;
      document.head.appendChild(st);
    }
    const rootNode = contextEl && typeof contextEl.getRootNode === 'function' ? contextEl.getRootNode() : null;
    if (rootNode && rootNode !== document && typeof rootNode.querySelector === 'function' && !rootNode.querySelector('#mlrs-shared-styles')) {
      const stShadow = document.createElement('style');
      stShadow.id = 'mlrs-shared-styles';
      stShadow.textContent = cssText;
      rootNode.appendChild(stShadow);
    }
  }

  // ============================================================================
  // 1. INTERACTIVE STAGE CONTROLLER (Finger Pucks, Segmented Pads & Step/Hold)
  // ============================================================================
  // Exact MiBoxer Glass Color Ring <-> Standard HSV Hue (0=Red, 120=Green, 240=Blue) piecewise converter!
  // Matches colorRing() stops in miboxer_catalog.js (0°=12h Royal Blue, 68°=Cyan, 135°=Green, 182°=Yellow, 232°=Red, 305°=Purple)!
  const MBX_RING_DEG_TO_HSV = [
    [0,   240], // 12:00 Royal Blue
    [35,  202], // 1:10  Cerulean
    [68,  185], // 2:15  Cyan
    [105, 152], // 3:30  Emerald
    [135, 125], // 4:30  Green
    [162,  84], // 5:25  Lime
    [182,  54], // 6:00  Pure Yellow
    [206,  25], // 6:50  Orange
    [232,   0], // 7:45  Vivid Red
    [265, 332], // 8:50  Magenta / Rose
    [305, 280], // 10:10 Purple
    [335, 255], // 11:10 Indigo
    [360, 240]  // 12:00 Royal Blue wrap
  ];
  function mbxRingClockDegToHsv(clockDeg) {
    const d = ((Number(clockDeg) % 360) + 360) % 360;
    for (let i = 0; i < MBX_RING_DEG_TO_HSV.length - 1; i++) {
      const [d0, h0] = MBX_RING_DEG_TO_HSV[i];
      const [d1, h1] = MBX_RING_DEG_TO_HSV[i + 1];
      if (d >= d0 && d <= d1) {
        const t = (d - d0) / Math.max(0.001, d1 - d0);
        const effH0 = (d0 === 232 && h1 > 180) ? 360 : h0;
        const effH1 = (d1 === 232 && h0 < 180) ? 0   : h1;
        return Math.round(((effH0 + (effH1 - effH0) * t) % 360 + 360) % 360) % 360;
      }
    }
    return 240;
  }
  function mbxHsvToRingClockDeg(hsvDeg) {
    const h = ((Number(hsvDeg) % 360) + 360) % 360;
    const segs = [
      [240, 202,   0,  35],
      [202, 185,  35,  68],
      [185, 152,  68, 105],
      [152, 125, 105, 135],
      [125,  84, 135, 162],
      [ 84,  54, 162, 182],
      [ 54,  25, 182, 206],
      [ 25,   0, 206, 232],
      [360, 332, 232, 265],
      [332, 280, 265, 305],
      [280, 255, 305, 335],
      [255, 240, 335, 360]
    ];
    for (let i = 0; i < segs.length; i++) {
      const [hStart, hEnd, dStart, dEnd] = segs[i];
      if (h <= hStart && h >= hEnd) {
        const t = (hStart - h) / Math.max(0.001, hStart - hEnd);
        return ((dStart + (dEnd - dStart) * t) % 360 + 360) % 360;
      }
    }
    return 232;
  }

  function mountInteractiveStage(stageEl, opts) {
    injectStudioStyles(stageEl);
    const Cat = root.MiBoxerCatalog;
    if (!stageEl || !Cat) return null;

    const model = typeof opts.model === 'string' ? (Cat.MODELS.find(m => m.id === opts.model) || Cat.MODELS[0]) : (opts.model || Cat.MODELS[0]);
    const cal = Object.assign(defaultCalibration(), opts.calibration || {});
    const tz = normalizeTouchZones(opts.touchZones);
    let activeZone = opts.activeZone !== undefined ? Number(opts.activeZone) : 1;
    const editMode = Boolean(opts.editMode);
    const facia = opts.facia || null;
    const stepCounters = opts.stepState || {};

    stageEl.innerHTML = Cat.renderModelSvg(model, {
      size: opts.size || 'large',
      uid: opts.uid || 'studio_stage',
      facia: facia,
      touchZones: tz,
      activeZone: activeZone,
      editorMode: editMode,
      selectedPadKey: opts.selectedPadKey || null,
      luminousPreview: Boolean(opts.luminousPreview)
    });

    const svgEl = stageEl.querySelector('svg');
    if (!svgEl) return null;
    const vb = (svgEl.getAttribute('viewBox') || '0 0 220 310').trim().split(/[\s,]+/).map(Number);
    const vbRatio = (vb[2] > 0 && vb[3] > 0) ? (vb[2] / vb[3]) : 0.71;
    svgEl.removeAttribute('width');
    svgEl.removeAttribute('height');
    const targetH = (vbRatio > 0.88)
      ? (opts.squareHeight || 'clamp(350px, 66vh, 500px)')
      : (opts.maxHeight || 'clamp(390px, 68vh, 640px)');
    svgEl.style.height = targetH;
    svgEl.style.minHeight = (vbRatio > 0.88) ? '260px' : '280px';
    svgEl.style.maxHeight = 'none';
    svgEl.style.width = 'auto';
    svgEl.style.maxWidth = '100%';
    svgEl.style.aspectRatio = `${vb[2] || 220} / ${vb[3] || 310}`;
    svgEl.style.display = 'block';
    svgEl.style.userSelect = 'none';

    function updateZoneHighlight() {
      svgEl.querySelectorAll('.zone-active').forEach(el => el.classList.remove('zone-active'));
      const frames = svgEl.querySelectorAll(`[data-zone-frame="${activeZone}"]`);
      if (frames.length > 0) {
        frames.forEach(f => f.classList.add('zone-active'));
        return;
      }
      svgEl.querySelectorAll(`.mbx-hit[data-zone="${activeZone}"]`).forEach(el => {
        const a = el.getAttribute('data-act') || '';
        if (a !== 'zone_off' && a !== 'off') el.classList.add('zone-active');
      });
    }
    updateZoneHighlight();

    // Dual-Mode Shared Slider State (FUT089, FUT089S, B8, B8-B, C8, FUT100, FUT088):
    // Physical remotes switch this bar between CCT/Kelvin (White Mode, via W) and Color Saturation (Color Mode, via Color Ring)!
    let workingMode = opts.workingMode === 'color' ? 'color' : 'white';
    let lastRingHue = 330;
    const rememberedSliderByZone = {}; // { [z]: { cct: 50, sat: 100 } }
    const hasDualSliderEl = Boolean(svgEl.querySelector('[data-dual-slider="1"]'));
    function updateDualSliderHueTint(hueDeg) {
      if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg)) lastRingHue = ((hueDeg % 360) + 360) % 360;
      const vivid = `hsl(${Math.round(lastRingHue)}, 92%, 52%)`;
      const mid   = `hsl(${Math.round(lastRingHue)}, 88%, 74%)`;
      svgEl.querySelectorAll('[data-sat-vivid="1"]').forEach(st => st.setAttribute('stop-color', vivid));
      svgEl.querySelectorAll('[data-sat-mid="1"]').forEach(st => st.setAttribute('stop-color', mid));
    }
    function applyDualSliderWorkingMode(nextMode, silent) {
      if (nextMode !== 'white' && nextMode !== 'color') return;
      const changed = (workingMode !== nextMode);
      workingMode = nextMode;
      svgEl.querySelectorAll('[data-dual-slider="1"]').forEach(dsEl => {
        const targetAct = workingMode === 'color' ? 'saturation' : 'kelvin';
        dsEl.setAttribute('data-act', targetAct);
        dsEl.querySelectorAll('[data-dual-vis="white"]').forEach(wEl => {
          wEl.style.display = workingMode === 'white' ? '' : 'none';
        });
        dsEl.querySelectorAll('[data-dual-vis="color"]').forEach(cEl => {
          cEl.style.display = workingMode === 'color' ? '' : 'none';
        });
        dsEl.querySelectorAll('[data-dual-border="1"]').forEach(bEl => {
          bEl.setAttribute('stroke', workingMode === 'color' ? '#ec4899' : '#f59e0b');
        });
      });
      if (changed) {
        const zMem = rememberedSliderByZone[activeZone];
        const memVal = zMem ? (workingMode === 'color' ? zMem.sat : zMem.cct) : undefined;
        if (typeof memVal === 'number' && typeof lookupHitPoint === 'function') {
          const pt = lookupHitPoint(workingMode === 'color' ? 'saturation' : 'kelvin', memVal, activeZone);
          if (pt && typeof showFingerPuck === 'function') {
            showFingerPuck(pt.x, pt.y, `${Math.round(memVal)}%`, false, 'ui_analog');
          }
        }
      }
      if (!silent && changed && typeof opts.onWorkingModeChange === 'function') {
        opts.onWorkingModeChange(workingMode);
      }
    }
    function notifyActionWithModeSync(actName, valNum, zNum, lblStr, metaObj) {
      if (hasDualSliderEl) {
        const _a = String(actName || '');
        const _ringSeg = Boolean(opts.touchZones && opts.touchZones.hue_ring && opts.touchZones.hue_ring.enabled);
        if (_a === 'hue' && !_ringSeg) {
          updateDualSliderHueTint(Number(valNum));
          applyDualSliderWorkingMode('color', false);
        } else if (_a === 'set_white' || _a === 'white') {
          applyDualSliderWorkingMode('white', false);
        } else if (_a === 'kelvin' || _a === 'color_temp') {
          if (!rememberedSliderByZone[zNum]) rememberedSliderByZone[zNum] = {};
          rememberedSliderByZone[zNum].cct = Number(valNum);
        } else if (_a === 'saturation') {
          if (!rememberedSliderByZone[zNum]) rememberedSliderByZone[zNum] = {};
          rememberedSliderByZone[zNum].sat = Number(valNum);
        }
      }
      if (typeof opts.onAction === 'function') {
        opts.onAction(actName, valNum, zNum, lblStr, metaObj);
      }
    }
    updateDualSliderHueTint(lastRingHue);
    applyDualSliderWorkingMode(workingMode, true);

    // Coordinated Finger-Press Reticle Layer
    const puckLayer = document.createElementNS(SVG_NS, 'g');
    puckLayer.setAttribute('pointer-events', 'none');
    svgEl.appendChild(puckLayer);
    const puckTimers = {};
    let lastLocalScrubMs = 0;

    function showFingerPuck(svgX, svgY, labelText, isRf, keyName, customOpts) {
      const cOpts = customOpts || {};
      const id = keyName || (isRf ? 'rf' : 'ui');
      // When pinned for screenshots, clear other UI pucks so only the latest touch stays cleanly visible
      if (opts.pinTouchPuck && !isRf) {
        puckLayer.querySelectorAll('[data-puck-id]').forEach(el => el.remove());
      } else {
        const old = puckLayer.querySelector(`[data-puck-id="${id}"]`);
        if (old) old.remove();
      }
      if (puckTimers[id]) { clearTimeout(puckTimers[id]); delete puckTimers[id]; }

      const isHold = Boolean(cOpts.isHold || /HOLD/i.test(String(labelText || '')));
      const col = cOpts.color || (isRf ? '#16a34a' : (isHold ? '#1e3a8a' : '#ea580c'));
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('data-puck-id', id);

      const halo = document.createElementNS(SVG_NS, 'circle');
      halo.setAttribute('cx', svgX.toFixed(1)); halo.setAttribute('cy', svgY.toFixed(1));
      halo.setAttribute('r', '9.5'); halo.setAttribute('fill', isRf ? 'rgba(22,163,74,0.24)' : 'rgba(234,88,12,0.26)');
      halo.setAttribute('stroke', col); halo.setAttribute('stroke-width', '1.5');
      g.appendChild(halo);

      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', svgX.toFixed(1)); dot.setAttribute('cy', svgY.toFixed(1));
      dot.setAttribute('r', '4'); dot.setAttribute('fill', col);
      dot.setAttribute('stroke', '#ffffff'); dot.setAttribute('stroke-width', '1.2');
      g.appendChild(dot);

      if (labelText) {
        const pillW = Math.max(26, labelText.length * 4.5 + 9);
        const py = Math.max(12, svgY - 15);
        const rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', (svgX - pillW / 2).toFixed(1)); rect.setAttribute('y', (py - 8).toFixed(1));
        rect.setAttribute('width', pillW.toFixed(1)); rect.setAttribute('height', '11');
        rect.setAttribute('rx', '4'); rect.setAttribute('fill', '#0f172a');
        rect.setAttribute('stroke', col); rect.setAttribute('stroke-width', '0.9');
        g.appendChild(rect);

        const txt = document.createElementNS(SVG_NS, 'text');
        txt.setAttribute('x', svgX.toFixed(1)); txt.setAttribute('y', py.toFixed(1));
        txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('font-size', '6.2');
        txt.setAttribute('font-weight', '700'); txt.setAttribute('fill', '#ffffff');
        txt.textContent = labelText;
        g.appendChild(txt);
      }

      if (isHold) {
        halo.setAttribute('r', '12.5');
        halo.setAttribute('stroke-width', '2.2');
        halo.setAttribute('fill', 'rgba(30, 64, 175, 0.28)');
      }
      puckLayer.appendChild(g);
      const dur = cOpts.persist || opts.pinTouchPuck ? 0 : (cOpts.durationMs || 4500);
      if (dur > 0) {
        puckTimers[id] = setTimeout(() => { g.remove(); }, dur);
      }
    }

    function clientToSvgPoint(clientX, clientY) {
      const rect = svgEl.getBoundingClientRect();
      const vbRaw = (svgEl.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      if (rect.width > 0 && rect.height > 0 && vbRaw.length === 4 && vbRaw[2] > 0 && vbRaw[3] > 0) {
        const vx = vbRaw[0], vy = vbRaw[1], vw = vbRaw[2], vh = vbRaw[3];
        const sc = Math.min(rect.width / vw, rect.height / vh);
        const rw = vw * sc, rh = vh * sc;
        const ox = rect.left + (rect.width - rw) / 2;
        const oy = rect.top + (rect.height - rh) / 2;
        return { x: vx + (clientX - ox) / sc, y: vy + (clientY - oy) / sc };
      }
      const pt = svgEl.createSVGPoint();
      pt.x = clientX; pt.y = clientY;
      const ctm = svgEl.getScreenCTM();
      return ctm ? pt.matrixTransform(ctm.inverse()) : { x: 0, y: 0 };
    }

    function unionBBox(els) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      els.forEach(el => {
        if (!el.getBBox) return;
        try {
          const b = el.getBBox();
          if (b.width <= 0 && b.height <= 0) return;
          if (b.x < minX) minX = b.x;
          if (b.y < minY) minY = b.y;
          if (b.x + b.width > maxX) maxX = b.x + b.width;
          if (b.y + b.height > maxY) maxY = b.y + b.height;
        } catch (_) {}
      });
      if (!Number.isFinite(minX)) return null;
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }

    function analogPointForValue(act, rawVal, isRf) {
      const aLow = String(act || '').toLowerCase();
      const normAct = (aLow === 'color_temp' || aLow === 'temperature') ? 'kelvin' : (aLow === 'level' ? 'brightness' : aLow);
      let candidates = Array.from(svgEl.querySelectorAll(`.mbx-hit[data-act="${normAct}"]`));
      // For hue, exclude discrete R/G/B rectangular buttons (which have width < 40 and rx/rect tag) when a wheel or strip exists
      if (normAct === 'hue' && candidates.length > 1) {
        const nonRectBtn = candidates.filter(el => el.tagName.toLowerCase() === 'circle' || el.tagName.toLowerCase() === 'path' || !el.hasAttribute('data-val') || (el.getBBox && el.getBBox().width < 20));
        if (nonRectBtn.length) candidates = nonRectBtn;
      }
      if (!candidates.length && normAct === 'kelvin') {
        candidates = Array.from(svgEl.querySelectorAll('.mbx-hit[data-act="saturation"]'));
      }
      if (!candidates.length) return null;
      const bb = unionBBox(candidates);
      if (!bb || !bb.width || !bb.height) return null;

      const numVal = Number(rawVal);
      if (Number.isNaN(numVal)) return null;

      // Wheel vs Bar check: if width & height are roughly square (>35x35), it's a Colour Ring!
      if (normAct === 'hue' && bb.height > 32 && bb.width > 32 && Math.abs(bb.width - bb.height) < 20) {
        const c0 = candidates[0];
        const isCirc0 = c0 && c0.tagName && c0.tagName.toLowerCase() === 'circle' && c0.hasAttribute('r');
        const cx = isCirc0 ? parseFloat(c0.getAttribute('cx')) : (bb.x + bb.width / 2);
        const cy = isCirc0 ? parseFloat(c0.getAttribute('cy')) : (bb.y + bb.height / 2);
        const r = isCirc0 ? parseFloat(c0.getAttribute('r')) : (Math.max(bb.width, bb.height) * 0.42);
        let adjHsv = ((numVal % 360) + 360) % 360;
        if (cal && cal.hue_invert) adjHsv = (360 - adjHsv) % 360;
        adjHsv = (adjHsv - Number((cal && cal.hue_offset) || 0) + 360) % 360;
        const deg = mbxHsvToRingClockDeg(adjHsv);
        const pt = polarPt(cx, cy, r, deg);
        return { x: pt.x, y: pt.y, text: `${Math.round(deg) % 360}°` };
      }

      const vert = bb.height > bb.width * 1.2;
      // VERTICAL_KELVIN_COOL_TOP: vcct gradient has Cool Blue (100%) at TOP and Warm Yellow (0%) at BOTTOM!
      if (normAct === 'kelvin' && vert) {
        const coolPct = numVal > 100 ? Math.max(0, Math.min(100, ((370 - numVal) / (370 - 153)) * 100)) : Math.max(0, Math.min(100, numVal));
        const fracFromTop = 1 - (coolPct / 100);
        return {
          x: bb.x + bb.width / 2,
          y: bb.y + 4 + fracFromTop * Math.max(4, bb.height - 8),
          text: `${Math.round(coolPct)}%`
        };
      }
      if (normAct === 'saturation' && vert) {
        // Vertical saturation slider: 0% (White) at BOTTOM, 100% (Vivid Color) at TOP!
        const rawPct = Math.max(0, Math.min(100, numVal > 100 ? (numVal / 255) * 100 : numVal));
        const fracFromTop = 1 - (rawPct / 100);
        return {
          x: bb.x + bb.width / 2,
          y: bb.y + 4 + fracFromTop * Math.max(4, bb.height - 8),
          text: `${Math.round(rawPct)}%`
        };
      }

      const pct = isRf ? normalizeSliderPct(numVal, normAct) : Math.max(0, Math.min(100, numVal > 100 ? (numVal / 255) * 100 : numVal));
      const frac = Math.max(0, Math.min(1, pct / 100));
      return {
        x: vert ? (bb.x + bb.width / 2) : (bb.x + 4 + frac * Math.max(4, bb.width - 8)),
        y: vert ? (bb.y + 4 + (1 - frac) * Math.max(4, bb.height - 8)) : (bb.y + bb.height / 2),
        text: `${Math.round(pct)}%`
      };
    }

    function pulseAction(action, zone, isRf, value) {
      if (!isRf && (Date.now() - lastLocalScrubMs < 400)) {
        if (zone !== undefined && zone !== null && !isNaN(Number(zone))) {
          activeZone = Number(zone);
          updateZoneHighlight();
        }
        return;
      }
      if (zone !== undefined && zone !== null && !isNaN(Number(zone))) {
        activeZone = Number(zone);
        updateZoneHighlight();
      }
      const cls = isRf ? 'fire-rf' : 'fire-ui';

      // 1. Segmented Ring / Slider Pads (Show friendly configured label + exact arc/bar slider reticle!)
      const segEls = svgEl.querySelectorAll(`.mbx-seg-hit[data-seg-act="${action}"]`);
      if (segEls.length > 0) {
        const padCfg = (facia && facia.pads && facia.pads[action]) || {};
        const niceLbl = (padCfg.label || '').trim() || action.replace(/_seg_/, ' #');
        segEls.forEach(el => {
          el.classList.add(cls);
          let px = 0, py = 0, badgeTxt = niceLbl;
          if (el.getBBox) {
            const bb = el.getBBox();
            px = bb.x + bb.width / 2;
            py = bb.y + bb.height / 2;
          }
          const sDegAttr = el.getAttribute('data-sdeg'), eDegAttr = el.getAttribute('data-edeg');
          if (sDegAttr !== null && eDegAttr !== null) {
            const cxR = Number(el.getAttribute('data-cx') || 95), cyR = Number(el.getAttribute('data-cy') || 85);
            const rInR = Number(el.getAttribute('data-rin') || 30), rOutR = Number(el.getAttribute('data-rout') || 42);
            const sD = Number(sDegAttr), eD = Number(eDegAttr);
            let targetDeg = (sD + eD) / 2;
            if (padCfg.segmentMode === 'slider' && value !== undefined && value !== null && !Number.isNaN(Number(value))) {
              const sMin = Number(padCfg.sliderMin ?? 0), sMax = Number(padCfg.sliderMax ?? 100);
              const vNum = Number(value);
              const frac = Math.abs(sMax - sMin) > 0.1 ? Math.max(0, Math.min(1, (vNum - sMin) / (sMax - sMin))) : 0.5;
              targetDeg = sD + frac * (eD - sD);
              badgeTxt = `${niceLbl} ${Math.round(vNum)}%`;
            } else if (padCfg.multifunc && padCfg.multifunc.enabled && value !== undefined && Number(value) > 6) {
              badgeTxt = `${niceLbl} (${Math.round(Number(value))}%)`;
            }
            const pt = polarPt(cxR, cyR, (rInR + rOutR) / 2, targetDeg);
            px = pt.x; py = pt.y;
          } else if (padCfg.segmentMode === 'slider' && value !== undefined && !Number.isNaN(Number(value))) {
            badgeTxt = `${niceLbl} ${Math.round(Number(value))}%`;
          }
          showFingerPuck(px, py, badgeTxt, isRf, isRf ? 'rf' : 'ui');
          setTimeout(() => el.classList.remove(cls), 850);
        });
        return;
      }

      // 2. Zone-only selection pulse
      if (action === 'zone' || action === 'zone_on' || action === 'zone_off') {
        const zTarget = svgEl.querySelector(`.mbx-hit[data-zone="${zone}"][data-act="${action}"]`) || svgEl.querySelector(`.mbx-hit[data-zone="${zone}"]`);
        if (zTarget && zTarget.getBBox) {
          zTarget.classList.add(cls);
          const bb = zTarget.getBBox();
          showFingerPuck(bb.x + bb.width / 2, bb.y + bb.height / 2, `Z${zone}`, isRf, isRf ? 'rf_btn' : 'ui_btn');
          setTimeout(() => zTarget.classList.remove(cls), 720);
          return;
        }
      }

      // 3. Analog Wheel & Sliders (Factory AND Custom Panels): Show exact finger position puck WITHOUT flashing whole track!
      const isAnalogAct = /^(hue|brightness|level|kelvin|color_temp|temperature|saturation)$/i.test(String(action || ''));
      if (isAnalogAct && value !== undefined && value !== null && value !== '' && !Number.isNaN(Number(value)) && Number(value) >= 0) {
        const pt = analogPointForValue(action, value, isRf);
        if (pt) {
          showFingerPuck(pt.x, pt.y, `${isRf ? 'RF' : 'UI'} ${pt.text}`, isRf, isRf ? `rf_${action}` : `ui_${action}`);
          return;
        }
      }

      // 4. Standard Discrete Buttons (ON, OFF, W, M, S+, S-, 60S)
      const acts = ACT_TO_SVG[action] || [action];
      let shownBtnPuck = false;
      acts.forEach(a => {
        svgEl.querySelectorAll(`.mbx-hit[data-act="${a}"]`).forEach(el => {
          if (el.hasAttribute('data-zone') && Number(el.getAttribute('data-zone')) !== Number(zone)) return;
          el.classList.add(cls);
          if (!shownBtnPuck && el.getBBox) {
            const bb = el.getBBox();
            showFingerPuck(bb.x + bb.width / 2, bb.y + bb.height / 2, String(action).toUpperCase(), isRf, isRf ? 'rf_btn' : 'ui_btn');
            shownBtnPuck = true;
          }
          setTimeout(() => el.classList.remove(cls), 720);
        });
      });
    }

    // DESIGN MODE: Click any stencil slot / segment / rocker to customize it!
    if (editMode) {
      svgEl.querySelectorAll('.mbx-seg-hit, .mbx-hit').forEach(el => {
        el.style.cursor = 'pointer';
        el.onclick = (ev) => {
          ev.stopPropagation();
          const pKey = el.getAttribute('data-pad-key') || el.getAttribute('data-seg-act') || el.getAttribute('data-act') || 'btn_on';
          const act = el.getAttribute('data-seg-act') || el.getAttribute('data-act') || 'on';
          const z = el.getAttribute('data-zone');
          if (typeof opts.onSelectPad === 'function') opts.onSelectPad(pKey, act, z);
        };
      });
          const stageApi = {
      svgEl,
      stageUid: String(opts.uid || ''),
      hexId: String(opts.hexId || (model && model.hex) || '').toUpperCase(),
      modelId: String((model && (model.baseModel || model.base || model.id)) || '').toUpperCase(),
      facia,
      linkedHexId: String(opts.linkedHexId || '').toUpperCase(),
      touchZones: tz,
      calibration: cal,
      pulseAction,
      setActiveZone: (z) => { activeZone = Number(z); updateZoneHighlight(); }
    };
    if (!window.__mlrsMountedStages) window.__mlrsMountedStages = new Set();
    window.__mlrsMountedStages.forEach(s => { if (!s.svgEl || !s.svgEl.isConnected) window.__mlrsMountedStages.delete(s); });
    window.__mlrsMountedStages.add(stageApi);
    return stageApi;
    }

    // Helper for All Segmented Sliders, Step-Cycle Pads & Long-Hold Buttons
    function computeSegmentSliderValue(el, padCfg, clientX, clientY) {
      const sp = clientToSvgPoint(clientX, clientY);
      const bb = el.getBBox ? el.getBBox() : null;
      let px = (sp && Number.isFinite(sp.x)) ? sp.x : (bb ? bb.x + bb.width / 2 : 0);
      let py = (sp && Number.isFinite(sp.y)) ? sp.y : (bb ? bb.y + bb.height / 2 : 0);
      let frac = 0.5;
      const sDegAttr = el.getAttribute('data-sdeg');
      const eDegAttr = el.getAttribute('data-edeg');
      if (sDegAttr !== null && eDegAttr !== null) {
        const cxRing = Number(el.getAttribute('data-cx') || 0);
        const cyRing = Number(el.getAttribute('data-cy') || 0);
        const sDeg = Number(sDegAttr), eDeg = Number(eDegAttr);
        const midD = (sDeg + eDeg) / 2;
        let ang = Math.atan2(px - cxRing, -(py - cyRing)) * 180 / Math.PI;
        while (ang - midD > 180) ang -= 360;
        while (midD - ang > 180) ang += 360;
        frac = Math.max(0, Math.min(1, (ang - sDeg) / Math.max(1, eDeg - sDeg)));
        const clampedDeg = sDeg + frac * (eDeg - sDeg);
        const rInA = Number(el.getAttribute('data-rin') || 0);
        const rOutA = Number(el.getAttribute('data-rout') || 0);
        if (rOutA > rInA && rInA > 0) {
          const curDist = Math.hypot(px - cxRing, py - cyRing);
          const clampR = Math.max(rInA + 1.5, Math.min(rOutA - 1.5, curDist || ((rInA + rOutA) / 2)));
          const snapPt = polarPt(cxRing, cyRing, clampR, clampedDeg);
          px = snapPt.x; py = snapPt.y;
        }
      } else if (bb && bb.height > bb.width * 1.35) {
        frac = Math.max(0, Math.min(1, 1 - (py - bb.y) / Math.max(1, bb.height)));
      } else {
        frac = Math.max(0, Math.min(1, (px - (bb ? bb.x : 0)) / Math.max(1, bb ? bb.width : 1)));
      }
      const snappedFrac = frac <= 0.10 ? 0 : (frac >= 0.90 ? 1 : ((frac - 0.10) / 0.80));
      const sMin = Number(padCfg.sliderMin ?? 0);
      const sMax = Number(padCfg.sliderMax ?? 100);
      const mappedVal = Math.round(sMin + snappedFrac * (sMax - sMin));
      return { px, py, mappedVal, sMin, sMax };
    }

    function attachPadInteraction(el, pKey, baseAct, fixedZone, fixedVal) {
      const padCfg = (facia && facia.pads && facia.pads[pKey]) || {};
      const mf = padCfg.multifunc && padCfg.multifunc.enabled ? padCfg.multifunc : null;
      let holdTimer = null, heldFired = false, sliderDragging = false, lastSlideTx = 0, pressActive = false, lastTapMs = 0;

      if (padCfg.segmentMode === 'slider' && !/^(btn_|center_|zone_|stk_)/i.test(String(pKey || ''))) {
        const runSegScrub = (ev, forceTx) => {
          if (el.getAttribute('data-blanked') === '1') return;
          const zNext = fixedZone !== null ? fixedZone : activeZone;
          const r = computeSegmentSliderValue(el, padCfg, ev.clientX, ev.clientY);
          const badge = `${padCfg.label || pKey}: ${r.mappedVal}% (${r.sMin}%\u2192${r.sMax}%)`;
          showFingerPuck(r.px, r.py, `${r.mappedVal}%`, false, 'ui_btn');
          const now = Date.now();
          if (forceTx || now - lastSlideTx >= 120) {
            lastSlideTx = now;
            if (typeof opts.onAction === 'function') {
              if (window.MiBoxerKineticTiles && r && Number.isFinite(r.ptX)) window.MiBoxerKineticTiles.renderSliderPlasma(svgEl, r.ptX, r.ptY, Math.round(r.mappedVal) + '%', '#0ea5e9');
            opts.onAction(baseAct, r.mappedVal, zNext, badge, { gesture: 'slider', padKey: pKey });
            }
          }
        };
        const onWinMove = (ev) => { if (sliderDragging) runSegScrub(ev, false); };
        const onWinUp = (ev) => {
          if (!sliderDragging) return;
          sliderDragging = false;
          window.removeEventListener('pointermove', onWinMove, true);
          window.removeEventListener('pointerup', onWinUp, true);
          window.removeEventListener('pointercancel', onWinUp, true);
          runSegScrub(ev, true);
        };
        el.style.touchAction = 'none';
        el.style.webkitTapHighlightColor = 'transparent';
        const onTouchMove = (tev) => {
          if (!sliderDragging) return;
          if (tev.cancelable) tev.preventDefault();
          const t = (tev.touches && tev.touches[0]) || (tev.changedTouches && tev.changedTouches[0]);
          if (t) runSegScrub({ clientX: t.clientX, clientY: t.clientY }, false);
        };
        const onTouchEnd = (tev) => {
          if (!sliderDragging) return;
          sliderDragging = false;
          window.removeEventListener('touchmove', onTouchMove, { capture: true });
          window.removeEventListener('touchend', onTouchEnd, true);
          window.removeEventListener('touchcancel', onTouchEnd, true);
          const t = (tev.changedTouches && tev.changedTouches[0]);
          if (t) runSegScrub({ clientX: t.clientX, clientY: t.clientY }, true);
        };
        el.addEventListener('touchstart', (tev) => {
          if (el.getAttribute('data-blanked') === '1') return;
          if (tev.cancelable) tev.preventDefault();
          tev.stopPropagation();
          sliderDragging = true;
          window.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
          window.addEventListener('touchend', onTouchEnd, true);
          window.addEventListener('touchcancel', onTouchEnd, true);
          const t = tev.touches && tev.touches[0];
          if (t) runSegScrub({ clientX: t.clientX, clientY: t.clientY }, true);
        }, { passive: false });
        el.addEventListener('pointerdown', (ev) => {
          if (ev.pointerType === 'touch') return; // Handled cleanly by non-passive touchstart/touchmove!
          if (el.getAttribute('data-blanked') === '1') return;
          ev.preventDefault(); ev.stopPropagation();
          try { el.setPointerCapture(ev.pointerId); } catch (_) {}
          sliderDragging = true;
          window.addEventListener('pointermove', onWinMove, true);
          window.addEventListener('pointerup', onWinUp, true);
          window.addEventListener('pointercancel', onWinUp, true);
          runSegScrub(ev, true);
        });
        el.addEventListener('click', (ev) => { ev.stopPropagation(); });
        return;
      }

      el.addEventListener('pointerdown', (ev) => {
        if (el.getAttribute('data-blanked') === '1') return;
        if (ev.button !== undefined && ev.button !== 0) return;
        ev.stopPropagation();
        try { el.setPointerCapture(ev.pointerId); } catch (_) {}
        pressActive = true;
        heldFired = false;

        const sp = clientToSvgPoint(ev.clientX, ev.clientY);
        const bb = el.getBBox ? el.getBBox() : null;
        const px = (sp && !Number.isNaN(sp.x) && sp.x !== 0) ? sp.x : (bb ? bb.x + bb.width / 2 : 0);
        const py = (sp && !Number.isNaN(sp.y) && sp.y !== 0) ? sp.y : (bb ? bb.y + bb.height / 2 : 0);

        if (window.MiBoxerKineticTiles) { window.MiBoxerKineticTiles.attachCapacitiveSliderFx(svgEl); window.MiBoxerKineticTiles.startHoldCharge(svgEl, px, py, 550); }
        showFingerPuck(px, py, 'HOLD\u2026', false, 'ui_btn', { persist: true, color: '#0369a1' });

        holdTimer = setTimeout(() => {
          heldFired = true;
          let zNext = activeZone;
          if (fixedZone !== null) {
            zNext = fixedZone;
            activeZone = zNext;
            updateZoneHighlight();
            if (typeof opts.onZoneChange === 'function') opts.onZoneChange(zNext);
          }
          el.classList.add('fire-ui');
          if (window.MiBoxerKineticTiles) window.MiBoxerKineticTiles.fireGestureBurst(svgEl, px, py, 'long_hold');
          setTimeout(() => el.classList.remove('fire-ui'), 950);

          const longRfAct = (baseAct === 'off' || baseAct === 'zone_off') ? 'night_mode'
            : (baseAct === 'on' || baseAct === 'zone_on' || baseAct === 'zone') ? 'set_white'
            : baseAct;

          if (mf) {
            const st = stepCounters[pKey] || { step: 1, on: true };
            st.on = !st.on;
            stepCounters[pKey] = st;
            const msg = `${padCfg.label || pKey}: ${st.on ? 'ON' : 'OFF'} (Long Hold Toggle)`;
            showFingerPuck(px, py, `HOLD: ${st.on ? 'ON' : 'OFF'}`, false, 'ui_btn', { isHold: true, durationMs: 5500 });
            if (typeof opts.onAction === 'function') {
              opts.onAction(baseAct, st.on ? 100 : 0, zNext, msg, { gesture: 'long_hold', padKey: pKey, rfAction: longRfAct, holdToggleOn: st.on });
            }
          } else {
            const niceName = padCfg.label || (baseAct === 'zone' ? (zNext === 0 ? 'All' : `Z${zNext}`) : pKey);
            const holdSub = (padCfg.sublabel && /hold/i.test(padCfg.sublabel)) ? padCfg.sublabel : 'Long Hold';
            const msg = `${niceName}: ${holdSub} (~0.6s)`;
            showFingerPuck(px, py, `HOLD: ${niceName}`, false, 'ui_btn', { isHold: true, durationMs: 5500 });
            if (typeof opts.onAction === 'function') {
              opts.onAction(baseAct, 0, zNext, msg, { gesture: 'long_hold', padKey: pKey, rfAction: longRfAct });
            }
          }
        }, 550);
      });

      let tapStreak = 0, tapResetT = null;
      const fireShortTap = (ev) => {
        if (el.getAttribute('data-blanked') === '1') return;
        const now = Date.now();
        if (now - lastTapMs < 55) return;
        tapStreak = (now - lastTapMs < 360) ? Math.min(3, tapStreak + 1) : 1;
        lastTapMs = now;
        clearTimeout(tapResetT);
        tapResetT = setTimeout(() => { tapStreak = 0; }, 400);
        const gestKey = tapStreak === 3 ? 'triple_tap' : (tapStreak === 2 ? 'double_tap' : 'single_tap');
        const gestBadge = tapStreak === 3 ? 'Triple Tap (3x)' : (tapStreak === 2 ? 'Double Tap (2x)' : 'Single Tap (1x)');
        let zNext = activeZone;
        if (fixedZone !== null) {
          zNext = fixedZone;
          activeZone = zNext;
          updateZoneHighlight();
          if (typeof opts.onZoneChange === 'function') opts.onZoneChange(zNext);
        }
        const sp = clientToSvgPoint(ev.clientX, ev.clientY);
        const bb = el.getBBox ? el.getBBox() : null;
        const px = (sp && Number.isFinite(sp.x) && sp.x !== 0) ? sp.x : (bb ? bb.x + bb.width / 2 : 0);
        const py = (sp && Number.isFinite(sp.y) && sp.y !== 0) ? sp.y : (bb ? bb.y + bb.height / 2 : 0);
        el.classList.add('fire-ui');
        if (window.MiBoxerKineticTiles) { window.MiBoxerKineticTiles.attachCapacitiveSliderFx(svgEl); window.MiBoxerKineticTiles.fireGestureBurst(svgEl, px, py, gestKey); }
        setTimeout(() => el.classList.remove('fire-ui'), 420);
        if (mf) {
          const maxS = Math.max(2, Number(mf.steps || 4));
          const st = stepCounters[pKey] || { step: 0, on: true };
          st.on = true;
          st.step = (st.step % maxS) + 1;
          stepCounters[pKey] = st;
          const badge = `${padCfg.label || pKey}: ${mf.unit || 'Step'} ${st.step}/${maxS} (Tap)`;
          showFingerPuck(px, py, `${st.step}/${maxS}`, false, 'ui_btn');
          if (typeof opts.onAction === 'function') {
            opts.onAction(baseAct, Math.round((st.step / maxS) * 100), zNext, badge, { gesture: 'single_tap', padKey: pKey });
          }
          return;
        }
        const shortLbl = padCfg.label || (baseAct === 'zone' ? (zNext === 0 ? 'All' : `Z${zNext}`) : baseAct.toUpperCase());
        showFingerPuck(px, py, shortLbl, false, 'ui_btn');
        if (typeof opts.onAction === 'function') {
          opts.onAction(baseAct, fixedVal !== null ? fixedVal : 100, zNext, `${shortLbl}: ${gestBadge}`, { gesture: gestKey, tapCount: tapStreak, padKey: pKey, zoneSelectOnly: baseAct === 'zone' });
        }
      };

      const clr = (ev) => {
        if (window.MiBoxerKineticTiles) window.MiBoxerKineticTiles.stopHoldCharge(svgEl);
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        if (ev && ev.pointerId !== undefined) {
          try { if (el.hasPointerCapture && el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId); } catch (_) {}
        }
      };
      el.addEventListener('pointerup', (ev) => {
        const wasPress = pressActive;
        pressActive = false;
        clr(ev);
        if (wasPress && !heldFired) {
          ev.stopPropagation();
          fireShortTap(ev);
        }
      });
      el.addEventListener('pointercancel', (ev) => { pressActive = false; clr(ev); });
      el.addEventListener('pointerleave', (ev) => {
        if (!(el.hasPointerCapture && ev && ev.pointerId !== undefined && el.hasPointerCapture(ev.pointerId))) { pressActive = false; clr(ev); }
      });

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (el.getAttribute('data-blanked') === '1') return;
        if (heldFired) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          heldFired = false;
          return;
        }
        fireShortTap(ev);
        return;
        let zNext = activeZone;
        if (fixedZone !== null) {
          zNext = fixedZone;
          activeZone = zNext;
          updateZoneHighlight();
          if (typeof opts.onZoneChange === 'function') opts.onZoneChange(zNext);
        }
        const sp = clientToSvgPoint(ev.clientX, ev.clientY);
        const bb = el.getBBox ? el.getBBox() : null;
        const px = (sp && !Number.isNaN(sp.x) && sp.x !== 0) ? sp.x : (bb ? bb.x + bb.width / 2 : 0);
        const py = (sp && !Number.isNaN(sp.y) && sp.y !== 0) ? sp.y : (bb ? bb.y + bb.height / 2 : 0);
        if (mf) {
          const maxS = Math.max(2, Number(mf.steps || 4));
          const st = stepCounters[pKey] || { step: 0, on: true };
          st.on = true;
          st.step = (st.step % maxS) + 1;
          stepCounters[pKey] = st;
          const badge = `${padCfg.label || pKey}: ${mf.unit || 'Step'} ${st.step}/${maxS} (Tap)`;
          showFingerPuck(px, py, `${st.step}/${maxS}`, false, 'ui_btn');
          if (typeof opts.onAction === 'function') {
            opts.onAction(baseAct, Math.round((st.step / maxS) * 100), zNext, badge, { gesture: 'single_tap', padKey: pKey });
          }
          return;
        }
        const shortLbl = padCfg.label || (baseAct === 'zone' ? (zNext === 0 ? 'All' : `Z${zNext}`) : baseAct.toUpperCase());
        showFingerPuck(px, py, shortLbl, false, 'ui_btn');
        if (typeof opts.onAction === 'function') {
          opts.onAction(baseAct, fixedVal !== null ? fixedVal : 100, zNext, `${shortLbl}: Single Tap (1x)`, { gesture: 'single_tap', padKey: pKey, zoneSelectOnly: baseAct === 'zone' });
        }
      });
    }

    // Bind Segmented Ring/Bar Cells
    svgEl.querySelectorAll('.mbx-seg-hit').forEach(el => {
      const segAct = el.getAttribute('data-seg-act') || '';
      const pKey = el.getAttribute('data-pad-key') || segAct;
      attachPadInteraction(el, pKey, segAct, null, 1);
    });

    // Bind Continuous Sliders/Wheels + Discrete Buttons
    svgEl.querySelectorAll('.mbx-hit').forEach(el => {
      const act = el.getAttribute('data-act') || 'on';
      const pKey = el.getAttribute('data-pad-key') || act;
      const zAttr = el.getAttribute('data-zone');
      const fixedZ = (zAttr !== null && zAttr !== '') ? Number(zAttr) : null;
      const fixedVal = el.hasAttribute('data-val') ? Number(el.getAttribute('data-val')) : null;
      const tag = el.tagName.toLowerCase();
      const isDiscreteRgbBtn = (act === 'hue' && (fixedVal === 0 || fixedVal === 120 || fixedVal === 240) && tag === 'rect');
      const isDiscretePushBtn = isDiscreteRgbBtn
        || /^(btn_|center_|zone_|stk_)/i.test(String(pKey || ''))
        || tag === 'text' || tag === 'polygon'
        || Boolean(el.querySelector && el.querySelector('polygon'))
        || (tag === 'circle' && el.getAttribute('fill') !== 'none' && parseFloat(el.getAttribute('r') || '0') < 25);
      const hasCustomPadSlider = Boolean(facia && facia.pads && facia.pads[pKey] && facia.pads[pKey].segmentMode === 'slider');
      const isContinuous = (act === 'hue' || act === 'brightness' || act === 'kelvin' || act === 'saturation') && !isDiscretePushBtn && !hasCustomPadSlider;

      if (isContinuous) {
        let dragging = false, lastTxMs = 0;
        const scrub = (ev, forceTx) => {
          if (el.getAttribute('data-blanked') === '1') return;
          const liveAct = el.getAttribute('data-dual-slider') === '1' ? (workingMode === 'color' ? 'saturation' : 'kelvin') : (el.getAttribute('data-act') || act);
          const bb = el.getBBox();
          const sp = clientToSvgPoint(ev.clientX, ev.clientY);
          let outVal = 0, px = sp.x, py = sp.y, lbl = '';
          if (liveAct === 'hue' && (tag === 'circle' || bb.height > bb.width * 0.75)) {
            const hasCirc = tag === 'circle' && el.hasAttribute('r');
            const cx = hasCirc ? parseFloat(el.getAttribute('cx')) : (bb.x + bb.width / 2);
            const cy = hasCirc ? parseFloat(el.getAttribute('cy')) : (bb.y + bb.height / 2);
            const rMid = hasCirc ? parseFloat(el.getAttribute('r')) : (Math.max(bb.width, bb.height) * 0.42);
            const sw = hasCirc ? parseFloat(el.getAttribute('stroke-width') || '14') : 14;
            const rIn = el.hasAttribute('data-rin') ? parseFloat(el.getAttribute('data-rin')) : (rMid - sw / 2);
            const rOut = el.hasAttribute('data-rout') ? parseFloat(el.getAttribute('data-rout')) : (rMid + sw / 2);
            let deg = ((Math.atan2(sp.y - cy, sp.x - cx) * 180) / Math.PI + 90 + 360) % 360;
            const rawDist = Math.hypot(sp.x - cx, sp.y - cy);
            const clampedR = Math.max(rIn + 1.5, Math.min(rOut - 1.5, rawDist || rMid));
            const snap = polarPt(cx, cy, clampedR, deg);
            px = snap.x; py = snap.y;
            const baseHsv = mbxRingClockDegToHsv(deg);
            let calDeg = (baseHsv + Number(cal.hue_offset || 0) + 360) % 360;
            if (cal.hue_invert) calDeg = (360 - calDeg) % 360;
            outVal = Math.round(calDeg) % 360; const clockDisp = Math.round(deg) % 360; lbl = `${clockDisp}°`;
          } else {
            const vert = bb.height > bb.width * 1.3;
            let frac = Math.max(0, Math.min(1, vert ? (1 - (sp.y - bb.y) / bb.height) : ((sp.x - bb.x) / bb.width)));
            px = vert ? (bb.x + bb.width / 2) : (bb.x + frac * bb.width);
            py = vert ? (bb.y + (1 - frac) * bb.height) : (bb.y + bb.height / 2);
            const inv = liveAct === 'brightness' ? cal.bri_invert : liveAct === 'kelvin' ? cal.cct_invert : cal.sat_invert;
            if (inv) frac = 1 - frac;
            outVal = Math.round(frac * 100); lbl = `${outVal}%`;
          }
          lastLocalScrubMs = Date.now();
          showFingerPuck(px, py, lbl, false, 'ui');
          if (typeof opts.onScrubPreview === 'function') opts.onScrubPreview(liveAct, outVal);
          const now = Date.now();
          if (forceTx || now - lastTxMs >= 135) {
            lastTxMs = now;
            if (typeof opts.onAction === 'function') opts.onAction(liveAct, outVal, fixedZ !== null ? fixedZ : activeZone);
          }
        };
        const onContMove = (ev) => { if (dragging) scrub(ev, false); };
        const onContUp = (ev) => {
          if (!dragging) return;
          dragging = false;
          window.removeEventListener('pointermove', onContMove, true);
          window.removeEventListener('pointerup', onContUp, true);
          window.removeEventListener('pointercancel', onContUp, true);
          scrub(ev, true);
        };
        el.style.touchAction = 'none';
        el.addEventListener('pointerdown', (ev) => {
          ev.preventDefault(); ev.stopPropagation();
          dragging = true;
          window.addEventListener('pointermove', onContMove, true);
          window.addEventListener('pointerup', onContUp, true);
          window.addEventListener('pointercancel', onContUp, true);
          scrub(ev, true);
        });
        return;
      }

      attachPadInteraction(el, pKey, act, fixedZ, fixedVal);
    });

        const stageApi = {
      svgEl,
      stageUid: String(opts.uid || ''),
      hexId: String(opts.hexId || (model && model.hex) || '').toUpperCase(),
      modelId: String((model && (model.baseModel || model.base || model.id)) || '').toUpperCase(),
      facia,
      linkedHexId: String(opts.linkedHexId || '').toUpperCase(),
      touchZones: tz,
      calibration: cal,
      pulseAction,
      setActiveZone: (z) => { activeZone = Number(z); updateZoneHighlight(); }
    };
    if (!window.__mlrsMountedStages) window.__mlrsMountedStages = new Set();
    window.__mlrsMountedStages.forEach(s => { if (!s.svgEl || !s.svgEl.isConnected) window.__mlrsMountedStages.delete(s); });
    window.__mlrsMountedStages.add(stageApi);
    return stageApi;
  }

  // ============================================================================
  // 2. 1:1 PRINT / CUT STENCIL SHEET BUILDER
  // ============================================================================
  function buildPodOrderPayload(remoteName, hexId, model, facia, touchZones, activeZone) {
    const Cat = root.MiBoxerCatalog;
    const dims = Cat.getPhysicalDims(model);
    const f = facia || {};
    const preset = (Cat.FACIA_THEMES && Cat.FACIA_THEMES[f.theme]) || {};
    const pads = f.pads || {};
    const lum = Object.assign({ enabled: false, border: false, header: false, slots: false }, f.luminous || {});
    const luminousSlots = Object.entries(pads)
      .filter(([, cfg]) => Boolean(cfg && cfg.luminous))
      .map(([slotKey]) => slotKey);
    const sliderSegments = Object.entries(pads)
      .filter(([, cfg]) => Boolean(cfg && cfg.segmentMode === 'slider'))
      .map(([slotKey, cfg]) => ({
        slot: slotKey,
        label: cfg.label || slotKey,
        min_pct: Number(cfg.sliderMin ?? 0),
        max_pct: Number(cfg.sliderMax ?? 100),
        track_pitch_mm: Number(cfg.sliderPitch ?? f.sliderPitch ?? 2.2),
        track_arrows: cfg.sliderArrows || f.sliderArrows || 'chevron',
        track_color: cfg.sliderTrackColor || f.sliderTrackColor || null,
        slider_graphic: cfg.sliderGraphic || 'none'
      }));

    return {
      schema: 'milight_remote_studio.pod_order.v1',
      created_at: new Date().toISOString(),
      remote_name: remoteName || model.name || model.id,
      device_id: hexId || '',
      hardware_model: model.id,
      fit_mode: Cat.getStencilFitMode ? Cat.getStencilFitMode(model) : 'single_sheet',
      dimensions_mm: {
        width_mm: dims.width_mm,
        height_mm: dims.height_mm,
        corner_radius_mm: dims.corner_radius_mm || 0
      },
      appearance: {
        theme: f.theme || 'pure_white',
        material: f.material || 'matte_vinyl_peelable',
        monochrome: Boolean(f.monochrome),
        background_color: f.bgColor || (f.colors && f.colors.bg) || preset.bg || '#ffffff',
        boundary_line_color: f.boundaryColor || (f.colors && f.colors.padStroke) || preset.padStroke || '#0f172a',
        default_font: f.fontFamily || 'sans',
        default_font_scale_pct: Number(f.fontScale || 100),
        panel_title: f.panelTitle || '',
        show_led_pinhole: f.showLedPinhole !== false,
        background_image: (f.bgImage && f.bgImage.dataUrl) ? { fit: f.bgImage.fit || 'cover', scale_pct: Number(f.bgImage.scale ?? 100), offset_x_pct: Number(f.bgImage.x ?? 0), offset_y_pct: Number(f.bgImage.y ?? 0), opacity_pct: Number(f.bgImage.opacity ?? 88), pad_alpha_pct: Number(f.bgImage.padAlpha ?? 72), name: f.bgImage.name || 'custom_artwork', data_url: f.bgImage.dataUrl } : null
      },
      luminous_glow: {
        enabled: Boolean(lum.enabled || luminousSlots.length > 0),
        pigment: 'strontium_aluminate',
        outer_boundary: Boolean(lum.enabled && lum.border),
        header_title: Boolean(lum.enabled && lum.header),
        all_slots: Boolean(lum.enabled && lum.slots),
        individual_slots: luminousSlots
      },
      slider_segments: sliderSegments,
      facia: f,
      touch_zones: touchZones || null
    };
  }

  function buildOneToOnePrintSvg(model, facia, touchZones, activeZone) {
    const Cat = root.MiBoxerCatalog;
    if (facia && facia.bgImage && facia.bgImage.presetId && Cat.buildDynamicFaciaArtwork) { facia.bgImage.dataUrl = Cat.buildDynamicFaciaArtwork(model, touchZones, facia.bgImage.presetId); }
    const dims = Cat.getPhysicalDims(model);
    const podMeta = buildPodOrderPayload(model.name || model.id, '', model, facia, touchZones, activeZone);
    const rendered = Cat.renderCapacitiveStencilSvg(model, {
      size: 'large', uid: 'print_1to1',
      facia: Object.assign({}, facia || {}, { enabled: true }),
      touchZones, activeZone: activeZone || 1, stencilMode: true
    });
    const vbMatch = rendered.match(/viewBox="([^"]+)"/);
    const vb = vbMatch ? vbMatch[1] : '0 0 210 210';
    const inner = rendered.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const safeJson = JSON.stringify(podMeta).replace(/]]>/g, ']]&gt;');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${dims.width_mm}mm" height="${dims.height_mm}mm" viewBox="${vb}" data-model="${model.id}" data-bg-color="${podMeta.appearance.background_color}" data-boundary-color="${podMeta.appearance.boundary_line_color}" data-luminous="${podMeta.luminous_glow.enabled ? '1' : '0'}">\n<metadata><pod_order><![CDATA[${safeJson}]]></pod_order></metadata>\n${inner}\n</svg>`;
  }

  function openPrintSheetWindow(remoteName, hexId, model, facia, touchZones, activeZone) {
    const Cat = root.MiBoxerCatalog;
    const dims = Cat.getPhysicalDims(model);
    const svg1to1 = buildOneToOnePrintSvg(model, facia, touchZones, activeZone);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>1:1 Capacitive Stencil — ${remoteName} (${model.id})</title>
      <style>
        @page { size: A4 portrait; margin: 12mm; }
        body { font-family:var(--mlrs-font-sans); color: #0f172a; margin: 0; padding: 16px; background: #f8fafc; }
        .no-print { background: #0f172a; color: #fff; padding: 12px 18px; border-radius: 10px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
        .no-print button { background: #0369a1; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
        .sheet { background: #fff; border: 1px dashed #94a3b8; padding: 16mm; display: flex; flex-direction: column; align-items: center; gap: 10mm; }
        .crop-wrap { padding: 3mm; border: 0.25mm dashed #64748b; display: inline-block; }
        .ruler-row { display: flex; align-items: center; gap: 14px; border-top: 1px solid #cbd5e1; padding-top: 8mm; width: 100%; justify-content: center; font-size: 11px; }
        .box-10mm { width: 10mm; height: 10mm; border: 0.4mm solid #000; display: inline-block; flex-shrink: 0; }
        @media print { body { background: #fff; padding: 0; } .no-print { display: none; } .sheet { border: none; padding: 4mm; } }
      </style></head><body>
      <div class="no-print">
        <div><strong>1:1 Capacitive Glass Overlay Sheet</strong> — Set Printer Scale to <b>100% / Actual Size</b></div>
        <button onclick="window.print()">Print / Save 1:1 PDF</button>
      </div>
      <div class="sheet">
        <div style="text-align:center">
          <div style="font-size:15px;font-weight:800">${remoteName} • ${model.name || model.id} (${hexId})</div>
          <div style="font-size:11px;color:#475569;margin-top:3px">Exact Outer Cut: <b>${dims.width_mm} mm × ${dims.height_mm} mm</b> • Inner Glass: ${dims.glass_w_mm} × ${dims.glass_h_mm} mm</div>
        </div>
        <div class="crop-wrap">${svg1to1}</div>
        <div class="ruler-row">
          <span class="box-10mm"></span>
          <div><b>10 mm × 10 mm Scale Verification Square</b> — Confirm 10.0 mm with a ruler before applying to capacitive panel.</div>
        </div>
      </div></body></html>`;
    const w = window.open('', '_blank');
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  }

  // ============================================================================
  // 3. WYSIWYG CAPACITIVE PANEL STENCIL DESIGNER (Presets + Segments + Rooms)
  // ============================================================================
  function slugifyCustomId(baseId, nameStr) {
    const clean = String(nameStr || 'Custom').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 14);
    const sfx = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `CUST_${baseId.replace(/[^A-Z0-9]/gi, '').toUpperCase()}_${clean || 'PANEL'}_${sfx}`;
  }

  const WIP_STORAGE_KEY = 'mlrs_wip_drafts_v1';

  function loadWipDrafts() {
    try {
      const raw = localStorage.getItem(WIP_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveWipDraftRecord(entry) {
    const list = loadWipDrafts().filter(d => d && d.id !== entry.id);
    list.unshift(entry);
    while (list.length > 24) list.pop();
    try {
      localStorage.setItem(WIP_STORAGE_KEY, JSON.stringify(list));
      return { ok: true, count: list.length };
    } catch (e) {
      // Quota fallback: keep latest 4 drafts
      try {
        localStorage.setItem(WIP_STORAGE_KEY, JSON.stringify(list.slice(0, 4)));
        return { ok: true, count: Math.min(4, list.length) };
      } catch (err2) {
        return { ok: false, error: String(err2) };
      }
    }
  }

  function deleteWipDraftRecord(draftId) {
    const list = loadWipDrafts().filter(d => d && d.id !== draftId);
    try { localStorage.setItem(WIP_STORAGE_KEY, JSON.stringify(list)); } catch (_) {}
    return list;
  }

  function compressImageFileToDataUrl(file, maxDim) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('File read error'));
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (/^data:image\/svg/i.test(rawUrl) && rawUrl.length < 350000) {
          return resolve(rawUrl);
        }
        const img = new Image();
        img.onerror = () => resolve(rawUrl);
        img.onload = () => {
          const cap = maxDim || 880;
          let w = img.naturalWidth || img.width || 600;
          let h = img.naturalHeight || img.height || 800;
          if (w > cap || h > cap) {
            const sc = cap / Math.max(w, h);
            w = Math.max(1, Math.round(w * sc));
            h = Math.max(1, Math.round(h * sc));
          }
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          // Preserve alpha if PNG/WebP, otherwise compact high-quality JPEG
          const outMime = /png|webp/i.test(file.type) ? 'image/webp' : 'image/jpeg';
          let outUrl = cv.toDataURL(outMime, 0.84);
          if (outUrl.length > 480000) outUrl = cv.toDataURL('image/jpeg', 0.74);
          resolve(outUrl);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  
    function applyCollapsibleSidebarCards(backdrop, collapsedSet) {
      const sides = backdrop.querySelectorAll('.mlrs-body > .mlrs-col');
      sides.forEach((sideEl, sIdx) => {
        // Group sequential elements starting at `.mlrs-sec-title` OR bordered card `div`s with a bold title!
        const kids = Array.from(sideEl.children);
        if (!kids.length || sideEl.getAttribute('data-acc-ready') === '1') return;
        sideEl.setAttribute('data-acc-ready', '1');

        // Add subtle Expand/Collapse All bar at very top of each sidebar column
        const ctrlBar = document.createElement('div');
        ctrlBar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;padding:0 2px;font-size:10.5px;color:#64748b;font-weight:700';
        ctrlBar.innerHTML = `<span>${sIdx === 0 ? 'Panel & Artwork Sections' : 'Selected Slot Inspector'}</span><div style="display:flex;gap:6px"><a href="#" data-act="exp" style="color:#0369a1;text-decoration:none">Expand All</a><span>·</span><a href="#" data-act="col" style="color:#64748b;text-decoration:none">Collapse</a></div>`;

        const groups = [];
        let curGrp = null;
        kids.forEach((el, kIdx) => {
          const isSecTitle = el.classList && el.classList.contains('mlrs-sec-title');
          // Also treat standalone bordered feature boxes on Left (Custom Background Graphic, Luminous Glow Ink) as their own collapsible cards!
          const txt = (el.textContent || '').trim();
          const isFeatureCard = !isSecTitle && el.tagName === 'DIV' && (
            /Custom Background Graphic|Luminous Glow Ink|Panel Header Title|Slot Function & Touch|Button Icon Library/i.test(txt.slice(0, 65))
          );

          if (isSecTitle) {
            curGrp = { id: `s${sIdx}_${el.textContent.trim().slice(0, 22).replace(/\W+/g, '_')}`, titleHtml: el.innerHTML, nodes: [] };
            groups.push(curGrp);
            el.remove();
          } else if (isFeatureCard) {
            const shortT = txt.split('\n')[0].trim().slice(0, 34);
            const fGrp = { id: `s${sIdx}_fc_${shortT.replace(/\W+/g, '_')}`, titleHtml: shortT, nodes: [el] };
            groups.push(fGrp);
            curGrp = null;
          } else if (curGrp) {
            curGrp.nodes.push(el);
          } else {
            curGrp = { id: `s${sIdx}_g${kIdx}`, titleHtml: sIdx === 1 ? '3. Selected Slot' : ' Configuration', nodes: [el] };
            groups.push(curGrp);
          }
        });

        sideEl.innerHTML = '';
        sideEl.appendChild(ctrlBar);

        const secWraps = [];
        groups.forEach((g) => {
          if (!g.nodes.length) return;
          const wrap = document.createElement('div');
          const isCol = collapsedSet.has(g.id);
          wrap.className = 'mlrs-acc-sec' + (isCol ? ' mlrs-acc-collapsed' : '');
          wrap.style.cssText = 'margin-bottom:10px;padding:6px;border:1px solid #e2e8f0;border-radius:9px;background:#ffffff;';

          const hdr = document.createElement('div');
          hdr.className = 'mlrs-acc-hdr';
          hdr.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${g.titleHtml}</span><span class="mlrs-acc-chev">${isCol ? '▸ Show' : '▾ Hide'}</span>`;

          const body = document.createElement('div');
          body.className = 'mlrs-acc-body';
          body.style.cssText = 'padding-top:4px;';
          g.nodes.forEach(n => body.appendChild(n));

          hdr.onclick = (ev) => {
            ev.preventDefault();
            const nowCol = !wrap.classList.contains('mlrs-acc-collapsed');
            wrap.classList.toggle('mlrs-acc-collapsed', nowCol);
            if (nowCol) collapsedSet.add(g.id); else collapsedSet.delete(g.id);
            const ch = hdr.querySelector('.mlrs-acc-chev');
            if (ch) ch.textContent = nowCol ? '▸ Show' : '▾ Hide';
          };

          wrap.appendChild(hdr);
          wrap.appendChild(body);
          sideEl.appendChild(wrap);
          secWraps.push({ wrap, hdr, id: g.id });
        });

        ctrlBar.querySelectorAll('a[data-act]').forEach(a => {
          a.onclick = (ev) => {
            ev.preventDefault();
            const doCol = a.getAttribute('data-act') === 'col';
            secWraps.forEach(({ wrap, hdr, id }) => {
              wrap.classList.toggle('mlrs-acc-collapsed', doCol);
              if (doCol) collapsedSet.add(id); else collapsedSet.delete(id);
              const ch = hdr.querySelector('.mlrs-acc-chev');
              if (ch) ch.textContent = doCol ? '▸ Show' : '▾ Hide';
            });
          };
        });
      });
    }


  function isSlotLinkedToDevice(optsObj, padKey, actName, zoneNum) {
    if (!optsObj) return false;
    if (typeof optsObj.isSlotLinked === 'function') {
      return Boolean(optsObj.isSlotLinked(padKey, actName, zoneNum));
    }
    if (optsObj.hasBoundDevice === true) return true;
    const binds = optsObj.linkedBindings || optsObj.bindings || optsObj.entityBindings || null;
    if (!binds) return false;
    if (Array.isArray(binds)) {
      return binds.some(b => {
        if (!b || !(b.entity_id || b.targetId || b.device_id || b.device || b.target)) return false;
        const slotMatch = !b.slot && !b.padKey && !b.control && !b.action
          ? true
          : (b.slot === padKey || b.padKey === padKey || b.control === actName || b.action === actName);
        const zoneMatch = (b.zone === undefined || b.zone === null || b.zone === '*' || Number(b.zone) === Number(zoneNum));
        return slotMatch && zoneMatch;
      });
    }
    if (typeof binds === 'object') {
      const entry = binds[padKey] || binds[actName];
      return Boolean(entry && (typeof entry === 'string' ? entry.trim() : (entry.entity_id || entry.targetId || entry.device || entry.enabled)));
    }
    return false;
  }

  function showUnlinkedSliderNotice(backdropEl, msgText) {
    if (!backdropEl) return;
    let pop = backdropEl.querySelector('#mlrsUnlinkedPopup');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'mlrsUnlinkedPopup';
      pop.style.cssText = [
        'position:fixed', 'right:22px', 'bottom:68px', 'z-index:10020',
        'max-width:380px', 'padding:11px 14px', 'border-radius:10px',
        'background:#fffbeb', 'color:#78350f', 'border:1.5px solid #f59e0b',
        'box-shadow:0 12px 28px rgba(15,23,42,0.22)',
        'font-size:12px', 'line-height:1.42', 'display:flex',
        'align-items:flex-start', 'gap:9px'
      ].join(';');
      backdropEl.appendChild(pop);
    }
    pop.innerHTML = `<span style="font-size:16px;line-height:1.1">⚠️</span><div style="flex:1"><div style="font-weight:800;margin-bottom:2px">Slider Not Linked to a Device</div><div>${msgText}</div></div><button type="button" aria-label="Dismiss" style="background:none;border:none;color:#92400e;font-weight:800;cursor:pointer;padding:0 2px;font-size:13px">✕</button>`;
    pop.style.display = 'flex';
    const closeBtn = pop.querySelector('button');
    if (closeBtn) closeBtn.onclick = () => { pop.style.display = 'none'; };
    clearTimeout(pop._hideTimer);
    pop._hideTimer = setTimeout(() => { if (pop.isConnected) pop.style.display = 'none'; }, 4200);
  }


  function isZoneSelectorSlot(baseModelObj, padKey, actName) {
    const mid = String((baseModelObj && baseModelObj.id) || '').toUpperCase();
    const isBSeries = /^B[0-9]/.test(mid);
    if (!isBSeries) return false;
    const k = String(padKey || '').toLowerCase();
    const a = String(actName || '').toLowerCase();
    return /^zone_[1-8]$/.test(k) || a.includes('zone_select') || a.includes('select_zone');
  }


  function describeModelCapabilities(Cat, m) {
    const bp = (Cat && Cat.getPanelBlueprint) ? Cat.getPanelBlueprint(m) : { slots: [] };
    const slots = Array.isArray(bp.slots) ? bp.slots : [];
    const hasRingOrBar = slots.some(s => Boolean(s && s.surf));
    const hasZones = Number(m.zones || 1) > 1 || slots.some(s => s && s.key && /^zone_/.test(s.key));
    const caps = [];
    if (hasRingOrBar) caps.push('Sliders & Segments');
    if (hasZones) caps.push(`${m.zones || 4} Zone Keys`);
    caps.push('Tap / Toggle / Step');
    return caps;
  }

  function openSampleRemotesBrowser(opts) {
    let savedListScrollTop = null;
    let didInitialScroll = false;
    let sampleKeyHandler = null;
    injectStudioStyles();
    const o = opts || {};
    const Cat = root.MiBoxerCatalog;
    if (!Cat || !Array.isArray(Cat.MODELS)) return null;

    const baseModels = Cat.MODELS.filter(m => m && !m.isCustom && Cat.isCapacitiveFlatPanel && Cat.isCapacitiveFlatPanel(m));
    const list = baseModels.length ? baseModels : Cat.MODELS.filter(m => m && !m.isCustom);

    const reqId = o.modelId || (o.model && o.model.id) || '';
    let selectedModel = (reqId && list.find(m => m.id === reqId)) || list.find(m => m.id === 'K6') || list.find(m => m.id === 'B8') || list[0];
    let selectedTplIdx = 0;
    let capFilter = 'all';
    let testModeActive = true;
    let stageCompareMode = 'compare'; // 'compare' | 'stencil' | 'factory'
    let testStatus = 'Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.';

    const renderFactorySvg = (mod, uid, sizeMode, maxH, maxW) => {
      try {
        const raw = Cat.baseRenderModelSvg
          ? Cat.baseRenderModelSvg(mod, { size: sizeMode || 'large', activeZone: 1, uid })
          : Cat.renderModelSvg(mod, { size: sizeMode || 'large', activeZone: 1, uid, facia: null, touchZones: null });
        return String(raw || '').replace(/<svg /, `<svg style="max-height:${maxH};max-width:${maxW || '100%'};width:auto;height:auto;display:block" `);
      } catch (_e) {
        return '';
      }
    };

    const backdrop = document.createElement('div');
    backdrop.className = 'mlrs-modal-backdrop' + (isHostDark() ? ' mlrs-dark' : '');

    function renderBrowser() {
      const dark = isHostDark();
      const prevList = backdrop.querySelector('#mlrsSampleBaseList');
      if (prevList) savedListScrollTop = prevList.scrollTop;

      const dims = Cat.getPhysicalDims ? Cat.getPhysicalDims(selectedModel) : { width_mm: 86, height_mm: 86 };
      const caps = describeModelCapabilities(Cat, selectedModel);
      const rawTemplates = Cat.getSamplePresetsForModel ? (Cat.getSamplePresetsForModel(selectedModel) || []) : [];
      const fallbackTpl = {
        id: 'default_starter',
        name: `${selectedModel.id} Starter Layout`,
        desc: 'Default pad and zone layout ready for custom 1:1 mm stencil design',
        touch_zones: normalizeTouchZones(null),
        facia: { enabled: true, theme: selectedModel.finish === 'black' ? 'matte_black' : 'pure_white', pads: {} }
      };
      const displayTemplates = rawTemplates.length ? rawTemplates : [fallbackTpl];
      const safeTplIdx = Math.min(selectedTplIdx, Math.max(0, displayTemplates.length - 1));
      const activeTpl = displayTemplates[safeTplIdx] || fallbackTpl;

      const filteredModels = list.filter(m => {
        if (capFilter === 'all') return true;
        const mCaps = describeModelCapabilities(Cat, m).join(' ').toLowerCase();
        return mCaps.includes(capFilter);
      });

      const heroFactorySvg = renderFactorySvg(selectedModel, `sample_hero_base_${selectedModel.id}`, 'large', '112px', '112px');
      const stageFactorySvg = renderFactorySvg(selectedModel, `sample_stage_base_${selectedModel.id}`, 'large', '265px', '240px');
      const selItemBg = dark ? 'rgba(2,132,199,0.22)' : '#f0f9ff';

      backdrop.innerHTML = `
        <div class="mlrs-modal" style="max-width:1440px;height:90vh" onclick="event.stopPropagation()">
          <div class="mlrs-topbar">
            <div>
              <div style="font-size:16px;font-weight:800">🧩 Sample Remotes &amp; Custom Stencil Lab</div>
              <div style="font-size:12px;color:var(--mlrs-muted-fg);margin-top:2px">Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <button type="button" class="mlrs-btn" id="mlrsCarouselOpenWipBtn" style="font-weight:700;border-color:#0369a1;color:#0369a1">\u{1F4C2} Saved Drafts (${loadWipDrafts().length})</button>
              <button type="button" class="mlrs-btn" id="mlrsSampleCloseBtn">\u2715 Close</button>
            </div>
          </div>

          <div class="mlrs-sample-split" style="display:grid;grid-template-columns:minmax(290px, 360px) minmax(0, 1fr);flex:1;min-height:0;overflow:hidden">
            <div class="mlrs-col" style="display:flex;flex-direction:column;gap:8px">
              <div class="mlrs-sec-title" style="margin:0">1. Factory Base Remotes (${filteredModels.length})</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap">
                <button type="button" class="mlrs-btn ${capFilter === 'all' ? 'active-tab' : ''}" data-cap-f="all" style="padding:3px 8px;font-size:11px">All</button>
                <button type="button" class="mlrs-btn ${capFilter === 'sliders' ? 'active-tab' : ''}" data-cap-f="sliders" style="padding:3px 8px;font-size:11px">Sliders</button>
                <button type="button" class="mlrs-btn ${capFilter === 'zone' ? 'active-tab' : ''}" data-cap-f="zone" style="padding:3px 8px;font-size:11px">Zones</button>
              </div>
              <div id="mlrsSampleBaseList" tabindex="0" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:6px;outline:none;padding-right:2px">
                ${filteredModels.map(m => {
                  const isSel = m.id === selectedModel.id;
                  const d = Cat.getPhysicalDims ? Cat.getPhysicalDims(m) : { width_mm: 86, height_mm: 86 };
                  const mCaps = describeModelCapabilities(Cat, m);
                  const mTpls = Cat.getSamplePresetsForModel ? (Cat.getSamplePresetsForModel(m) || []) : [];
                  const tplCount = mTpls.length;
                  const miniSvg = renderFactorySvg(m, `sample_nav_${m.id}`, 'thumb', '38px', '38px');
                  return `<button type="button" class="mlrs-wf-item" data-pick-base="${m.id}" style="display:flex;align-items:center;gap:10px;text-align:left;${isSel ? `border-color:#0369a1 !important;background:${selItemBg} !important;box-shadow:0 0 0 1px #0369a1` : ''}">
                    <span style="width:44px;height:44px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-radius:8px;overflow:hidden;padding:2px">
                      ${miniSvg}
                    </span>
                    <span style="min-width:0;flex:1">
                      <span style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                        <span style="font-size:12.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m.id} — ${m.name || m.id}</span>
                        <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;flex-shrink:0;background:${tplCount ? 'rgba(2,132,199,0.14)' : 'var(--mlrs-muted)'};color:${tplCount ? '#0369a1' : 'var(--mlrs-muted-fg)'}">${tplCount ? `${tplCount} stencil${tplCount > 1 ? 's' : ''}` : 'starter'}</span>
                      </span>
                      <span style="display:block;font-size:10.5px;color:var(--mlrs-muted-fg);margin-top:2px">${d.width_mm}×${d.height_mm} mm • ${mCaps.join(' • ')}</span>
                    </span>
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div class="mlrs-sample-right" style="padding:14px 18px;overflow-y:auto;min-width:0;background:var(--mlrs-muted);display:flex;flex-direction:column;gap:14px">
              <div class="mlrs-box-sub mlrs-sample-hero" style="background:var(--mlrs-bg);margin:0;display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;border-left:4px solid #0369a1">
                <div class="mlrs-sample-hero-info" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:14px;min-width:0;flex:1 1 260px">
                  <div style="width:124px;height:124px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-radius:10px;padding:6px;overflow:hidden" title="Factory MiBOXER ${selectedModel.id} Hardware">
                    ${heroFactorySvg}
                  </div>
                  <div class="mlrs-sample-hero-text" style="min-width:0;flex:1 1 180px">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                      <span style="font-size:10px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:rgba(2,132,199,0.14);color:#0369a1">Factory Base Hardware</span>
                      <span style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--mlrs-muted);color:var(--mlrs-fg)">${rawTemplates.length ? `${rawTemplates.length} Linked Stencil Sample${rawTemplates.length > 1 ? 's' : ''}` : '1 Starter Layout'}</span>
                    </div>
                    <div style="font-size:16px;font-weight:800">${selectedModel.id} — ${selectedModel.name || selectedModel.id} <span style="font-weight:600;font-size:13px;color:var(--mlrs-muted-fg)">(${dims.width_mm}×${dims.height_mm} mm)</span></div>
                    <div style="font-size:11.5px;color:var(--mlrs-muted-fg);margin-top:4px">Capabilities: <b>${caps.join('</b>, <b>')}</b>. All custom stencils below fit 1:1 over the physical <b>${selectedModel.id}</b> hardware shown on the left.</div>
                  </div>
                </div>
                <div class="mlrs-sample-hero-actions" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                  <button type="button" class="mlrs-btn" id="mlrsSampleStartBareBtn" style="padding:7px 13px;font-weight:700" title="Start from blank ${selectedModel.id} factory glass">\u{1F9FC} Start Blank ${selectedModel.id} Stencil &rarr;</button>
                </div>
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:-4px">
                <div class="mlrs-sec-title" style="margin:0">2. Custom Stencil Samples Linked to ${selectedModel.id} (${displayTemplates.length})</div>
                <div style="font-size:11px;color:var(--mlrs-muted-fg)">Click a sample card to compare it side-by-side against the factory <b>${selectedModel.id}</b> below</div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));gap:12px">
                ${displayTemplates.map((tpl, idx) => {
                  const isActCard = idx === safeTplIdx;
                  const svgStr = Cat.renderCapacitiveStencilSvg(selectedModel, {
                    size: 'large',
                    uid: `sample_tpl_${selectedModel.id}_${idx}`,
                    facia: tpl.facia,
                    touchZones: tpl.touch_zones,
                    activeZone: 1
                  });
                  return `<div data-card-tpl="${idx}" style="cursor:pointer;background:var(--mlrs-bg);border:${isActCard ? '2px solid #0369a1' : '1px solid var(--mlrs-border)'};border-radius:10px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;box-shadow:${isActCard ? '0 4px 12px rgba(2,132,199,0.12)' : 'none'}">
                    <div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px">
                        <span style="font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--mlrs-muted);color:var(--mlrs-muted-fg)">Fits Base: ${selectedModel.id}</span>
                        ${isActCard ? `<span style="font-size:10px;font-weight:800;padding:1px 7px;border-radius:999px;background:#0369a1;color:#fff">Selected on Stage</span>` : ''}
                      </div>
                      <div style="font-size:13px;font-weight:800">${tpl.name}</div>
                      <div style="font-size:11px;color:var(--mlrs-muted-fg);margin:2px 0 8px">${tpl.desc || 'Sample stencil template'}</div>
                      <div style="display:flex;align-items:center;justify-content:center;background:var(--mlrs-muted);border-radius:8px;padding:8px;height:220px;overflow:hidden">
                        ${svgStr.replace(/<svg /, '<svg style="max-height:200px;width:auto;max-width:100%" ')}
                      </div>
                    </div>
                    <div style="display:flex;gap:6px">
                      <button type="button" class="mlrs-btn primary" data-edit-tpl="${idx}" style="flex:1;justify-content:center;padding:6px 10px;font-size:12px;font-weight:800">\u270F\uFE0F Edit This Stencil &rarr;</button>
                    </div>
                  </div>`;
                }).join('')}
              </div>

              <div class="mlrs-box-sub" style="background:var(--mlrs-bg);margin:0">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
                  <div id="mlrsSampleStageTitle" style="font-size:11.5px;font-weight:700">3. Interactive Sample Stage (${testModeActive ? 'Interactive Test Active' : 'Template Preview'}) — ${testStatus}</div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    <button type="button" class="mlrs-btn ${stageCompareMode === 'compare' ? 'active-tab' : ''}" data-stage-view="compare" style="padding:3px 9px;font-size:11px">⚖️ Side-by-Side Compare</button>
                    <button type="button" class="mlrs-btn ${stageCompareMode === 'stencil' ? 'active-tab' : ''}" data-stage-view="stencil" style="padding:3px 9px;font-size:11px">🎨 Stencil Overlay</button>
                    <button type="button" class="mlrs-btn ${stageCompareMode === 'factory' ? 'active-tab' : ''}" data-stage-view="factory" style="padding:3px 9px;font-size:11px">🏭 Factory Base (${selectedModel.id})</button>
                  </div>
                </div>

                ${stageCompareMode === 'compare' ? `
                  <div class="mlrs-sample-compare-grid" style="display:grid;grid-template-columns:minmax(200px, 1fr) auto minmax(220px, 1.25fr);align-items:center;gap:14px;background:var(--mlrs-muted);border-radius:10px;padding:14px">
                    <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                      <span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;padding:2px 9px;border-radius:999px;background:var(--mlrs-bg);border:1px solid var(--mlrs-border)">Factory Base: ${selectedModel.id}</span>
                      <div style="display:flex;align-items:center;justify-content:center;min-height:280px;width:100%">
                        ${stageFactorySvg}
                      </div>
                    </div>
                    <div style="display:flex;flex-direction:column;align-items:center;gap:4px;color:#0369a1;font-weight:800;font-size:12px;text-align:center">
                      <span style="font-size:22px;line-height:1">➔</span>
                      <span>+ 1:1 Stencil</span>
                    </div>
                    <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                      <span style="font-size:10.5px;font-weight:800;padding:2px 10px;border-radius:999px;background:#0369a1;color:#fff">Interactive Stencil: ${activeTpl.name}</span>
                      <div id="mlrsSampleStage" style="display:flex;align-items:center;justify-content:center;min-height:280px;width:100%"></div>
                    </div>
                  </div>
                ` : stageCompareMode === 'factory' ? `
                  <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:290px;background:var(--mlrs-muted);border-radius:10px;padding:14px;gap:8px">
                    <span style="font-size:11px;font-weight:800;padding:2px 10px;border-radius:999px;background:var(--mlrs-bg);border:1px solid var(--mlrs-border)">Unskinned Factory Hardware — ${selectedModel.id} (${dims.width_mm}×${dims.height_mm} mm)</span>
                    ${renderFactorySvg(selectedModel, `sample_only_base_${selectedModel.id}`, 'large', '285px', '285px')}
                  </div>
                ` : `
                  <div id="mlrsSampleStage" style="display:flex;align-items:center;justify-content:center;min-height:290px;background:var(--mlrs-muted);border-radius:10px;padding:12px"></div>
                `}
              </div>
            </div>
          </div>
        </div>
      `;

      const listBoxAfter = backdrop.querySelector('#mlrsSampleBaseList');
      if (listBoxAfter) {
        if (!didInitialScroll) {
          didInitialScroll = true;
          const activeBtn = listBoxAfter.querySelector(`[data-pick-base="${selectedModel.id}"]`);
          if (activeBtn) {
            const btnTop = activeBtn.offsetTop - listBoxAfter.offsetTop;
            listBoxAfter.scrollTop = Math.max(0, btnTop - Math.floor(listBoxAfter.clientHeight / 2) + 24);
          }
        } else if (savedListScrollTop !== null) {
          listBoxAfter.scrollTop = savedListScrollTop;
        }
      }

      const stageEl = backdrop.querySelector('#mlrsSampleStage');
      if (stageEl) {
        mountInteractiveStage(stageEl, {
          model: selectedModel,
          uid: 'sample_browser_stage',
          maxHeight: stageCompareMode === 'compare' ? '275px' : '320px',
          squareHeight: stageCompareMode === 'compare' ? '265px' : '300px',
          facia: activeTpl.facia,
          touchZones: activeTpl.touch_zones,
          editMode: !testModeActive,
          onSelectPad: (pk) => {
            testStatus = `Inspected slot "${pk}" on ${selectedModel.id} — click "Customise & Save for POD" to edit & save.`;
            const stEl = backdrop.querySelector('#mlrsSampleStageTitle');
            if (stEl) stEl.textContent = `3. Interactive Sample Stage (${testModeActive ? 'Interactive Test Active' : 'Template Preview'}) — ${testStatus}`;
          },
          onAction: (act, val, z, msg) => {
            testStatus = msg ? `${msg} (Z${z}, ${act}=${val})` : `Z${z} • ${act}=${val}`;
            const stEl = backdrop.querySelector('#mlrsSampleStageTitle');
            if (stEl) stEl.textContent = `3. Interactive Sample Stage (${testModeActive ? 'Interactive Test Active' : 'Template Preview'}) — ${testStatus}`;
          }
        });
      }

      const closeModal = () => {
        if (sampleKeyHandler) {
          window.removeEventListener('keydown', sampleKeyHandler, true);
          document.removeEventListener('keydown', sampleKeyHandler, true);
          sampleKeyHandler = null;
        }
        backdrop.remove();
      };
      const wipFromCarBtn = backdrop.querySelector('#mlrsCarouselOpenWipBtn');
      if (wipFromCarBtn) wipFromCarBtn.onclick = () => { cleanCloseSample(); openWipDraftsManager(o); };
      const bareFromCarBtn = backdrop.querySelector('#mlrsSampleStartBareBtn');
      if (bareFromCarBtn) {
        bareFromCarBtn.onclick = () => {
          cleanCloseSample();
          openFaciaDesigner(Object.assign({}, o, {
            model: selectedModel,
            remoteName: `${selectedModel.id} Custom Stencil`,
            bindRemoteByDefault: Boolean(o.hexId),
            initialWorkflow: 'bare_walkthrough'
          }));
        };
      }
      backdrop.querySelector('#mlrsSampleCloseBtn').onclick = closeModal;
      if (!sampleKeyHandler) {
        sampleKeyHandler = (ev) => {
          if (!document.body.contains(backdrop) && !backdrop.isConnected) {
            window.removeEventListener('keydown', sampleKeyHandler, true);
            document.removeEventListener('keydown', sampleKeyHandler, true);
            sampleKeyHandler = null;
            return;
          }
          if (ev.key === 'Escape') {
            ev.preventDefault();
            ev.stopPropagation();
            closeModal();
            return;
          }
          if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
            const tag = (ev.target && ev.target.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
            const btns = Array.from(backdrop.querySelectorAll('[data-pick-base]'));
            if (!btns.length) return;
            const curIdx = btns.findIndex(b => b.getAttribute('data-pick-base') === selectedModel.id);
            const nextIdx = ev.key === 'ArrowDown'
              ? Math.min(btns.length - 1, (curIdx < 0 ? 0 : curIdx + 1))
              : Math.max(0, (curIdx < 0 ? 0 : curIdx - 1));
            const targetBtn = btns[nextIdx];
            const found = list.find(x => x.id === targetBtn.getAttribute('data-pick-base'));
            if (found) {
              const listBox = backdrop.querySelector('#mlrsSampleBaseList');
              if (listBox) savedListScrollTop = listBox.scrollTop;
              selectedModel = found;
              selectedTplIdx = 0;
              testStatus = `Switched to ${found.id}`;
              renderBrowser();
              const updatedListBox = backdrop.querySelector('#mlrsSampleBaseList');
              const updatedBtn = backdrop.querySelector(`[data-pick-base="${found.id}"]`);
              if (updatedListBox && updatedBtn) {
                const btnTop = updatedBtn.offsetTop - updatedListBox.offsetTop;
                const btnBot = btnTop + updatedBtn.offsetHeight;
                if (btnBot > updatedListBox.scrollTop + updatedListBox.clientHeight) {
                  updatedListBox.scrollTop = btnBot - updatedListBox.clientHeight + 8;
                } else if (btnTop < updatedListBox.scrollTop) {
                  updatedListBox.scrollTop = Math.max(0, btnTop - 8);
                }
              }
            }
          }
        };
        window.addEventListener('keydown', sampleKeyHandler, true);
      }

      backdrop.querySelectorAll('[data-cap-f]').forEach(b => {
        b.onclick = () => { capFilter = b.getAttribute('data-cap-f'); renderBrowser(); };
      });
      backdrop.querySelectorAll('[data-pick-base]').forEach(b => {
        b.onclick = () => {
          const found = list.find(x => x.id === b.getAttribute('data-pick-base'));
          if (found) { selectedModel = found; selectedTplIdx = 0; testStatus = `Switched to ${found.id}`; renderBrowser(); }
        };
      });
      backdrop.querySelectorAll('[data-stage-view]').forEach(b => {
        b.onclick = () => {
          stageCompareMode = b.getAttribute('data-stage-view') || 'compare';
          renderBrowser();
        };
      });
      const tBtn = backdrop.querySelector('#mlrsSampleToggleTestBtn');
      if (tBtn) tBtn.onclick = () => {
        testModeActive = !testModeActive;
        if (stageCompareMode === 'factory') stageCompareMode = 'compare';
        renderBrowser();
      };

      const launchDesignerWithTpl = (tplObj) => {
        closeModal();
        openFaciaDesigner({
          model: selectedModel,
          hexId: o.hexId || '0x0000',
          remoteName: `${selectedModel.id} ${tplObj.name.split(' (')[0]}`,
          facia: tplObj.facia,
          touchZones: tplObj.touch_zones,
          hubUrl: o.hubUrl || '',
          bindRemoteByDefault: Boolean(o.hexId),
          onSaveCustomModel: o.onSaveCustomModel
        });
      };

      const cBtn = backdrop.querySelector('#mlrsSampleCustomizeBtn');
      if (cBtn) cBtn.onclick = () => launchDesignerWithTpl(activeTpl);

      backdrop.querySelectorAll('[data-card-tpl]').forEach(card => {
        card.onclick = (ev) => {
          if (ev.target && ev.target.closest('button')) return;
          selectedTplIdx = Number(card.getAttribute('data-card-tpl')) || 0;
          const tpl = displayTemplates[selectedTplIdx] || activeTpl;
          testStatus = `Selected "${tpl.name}" for ${selectedModel.id}`;
          renderBrowser();
        };
      });
      backdrop.querySelectorAll('[data-edit-tpl]').forEach(b => {
        b.onclick = (ev) => {
          ev.stopPropagation();
          const tpl = displayTemplates[Number(b.getAttribute('data-edit-tpl'))] || activeTpl;
          launchDesignerWithTpl(tpl);
        };
      });
      backdrop.querySelectorAll('[data-test-tpl]').forEach(b => {
        b.onclick = (ev) => {
          ev.stopPropagation();
          selectedTplIdx = Number(b.getAttribute('data-test-tpl')) || 0;
          const tpl = displayTemplates[selectedTplIdx] || activeTpl;
          testModeActive = true;
          if (stageCompareMode === 'factory') stageCompareMode = 'compare';
          testStatus = `Testing "${tpl.name}" — tap buttons, cycle steps, or scrub sliders.`;
          renderBrowser();
          const stg = backdrop.querySelector('#mlrsSampleStage');
          if (stg && stg.scrollIntoView) stg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };
      });
    }

    document.body.appendChild(backdrop);
    renderBrowser();
    return backdrop;
  }

  // [PATCH_LIVE_PHONE_QR_3D_V1]
  function mlrsResolveBuiltInSampleEntry(pubId) {
    const Cat = root.MiBoxerCatalog;
    if (!Cat || !Cat.getSamplePresetsForModel) return null;
    const map = {
      'SAMPLE_VR6_SUNFLOWER': { base: 'VR6', idx: 2, name: 'VR6 Virtual Sunflower Dial (Virtual Only)' },
      'SAMPLE_K6_WHOLEHOME': { base: 'K6', idx: 0, name: 'K6 Whole-Home Smart Dial' },
      'SAMPLE_K6_CARE':      { base: 'K6', idx: 1, name: 'K6 Accessible Care Dial' },
      'SAMPLE_B8_HYBRID':    { base: 'B8', idx: 0, name: 'B8 Hybrid Sliders Whole-House' },
      'SAMPLE_B8_ROOMS':     { base: 'B8', idx: 1, name: 'B8 8-Room Residence Master' },
      'SAMPLE_B0_SUITE':     { base: 'B0', idx: 0, name: 'B0 Master Suite Controller' },
      'SAMPLE_B4_APARTMENT': { base: 'B4', idx: 1, name: 'B4 Apartment Suite Panel' },
      'SAMPLE_B3_SLIDERS':   { base: 'B3', idx: 0, name: 'B3 Dual Linear Sliders' },
      '0XSK61':              { base: 'K6', idx: 0, name: 'K6 Whole-Home Smart Dial' },
      '0XSK62':              { base: 'VR6', idx: 2, name: 'VR6 Virtual Sunflower Dial (Virtual Only)' },
      '0XSK63':              { base: 'K6', idx: 1, name: 'K6 Accessible Care Dial' },
      '0XSB81':              { base: 'B8', idx: 0, name: 'B8 Hybrid Sliders Whole-House' },
      '0XSB82':              { base: 'B8', idx: 1, name: 'B8 8-Room Residence Master' },
      '0XSB01':              { base: 'B0', idx: 0, name: 'B0 Master Suite Controller' },
      '0XSB41':              { base: 'B4', idx: 1, name: 'B4 Apartment Suite Panel' },
      '0XSB31':              { base: 'B3', idx: 0, name: 'B3 Dual Linear Sliders' },
      '0X3DB0':              { base: 'B0', idx: 0, name: '3D Suite 1-Zone B0' },
      '0X3DB4':              { base: 'B4-B', idx: 1, name: '3D Hybrid Matte B4-B' },
      '0X3DB8':              { base: 'B8', idx: 0, name: '3D Estate 8-Room B8' },
      '0X8A10':              { base: 'K6', idx: 0, name: 'K6 Smart Rotary Dial' },
      '0X8A12':              { base: 'VR6', idx: 2, name: 'VR6 Virtual Sunflower Dial' }
    };
    const key = String(pubId || '').toUpperCase();
    let spec = map[key];
    if (!spec) {
      if (key.includes('K6')) spec = map['0XSK62'];
      else if (key.includes('B8')) spec = map['0XSB81'];
      else if (key.includes('B0')) spec = map['0XSB01'];
      else if (key.includes('B4')) spec = map['0XSB41'];
      else if (key.includes('B3')) spec = map['0XSB31'];
    }
    if (!spec) return null;
    const presets = Cat.getSamplePresetsForModel(spec.base) || [];
    const pr = presets[spec.idx] || presets[0];
    if (!pr) return null;
    const fCopy = JSON.parse(JSON.stringify(pr.facia || {}));
    if (fCopy.bgImage && fCopy.bgImage.presetId && Cat.buildDynamicFaciaArtwork) {
      fCopy.bgImage.dataUrl = Cat.buildDynamicFaciaArtwork(spec.base, pr.touch_zones, fCopy.bgImage.presetId);
    }
    return {
      id: key || '0XSK62',
      name: spec.name,
      baseModelId: spec.base,
      hexId: key || '0x8A12',
      facia: fCopy,
      touchZones: JSON.parse(JSON.stringify(pr.touch_zones || {}))
    };
  }

  async function mlrsDispatchTo3dTwin(entry, baseMod, act, val, z, meta) {
    const padKey = (meta && meta.padKey) || act;
    const fPads = (entry && entry.facia && entry.facia.pads) || {};
    const pCfg = fPads[padKey] || {};
    const hint = `${padKey} ${pCfg.label || ''} ${pCfg.icon || ''} ${act}`.toLowerCase();
    const binds = entry.suggested_bindings || (entry.facia && entry.facia.suggested_bindings) || [];
    const bMatch = Array.isArray(binds) ? binds.find(b => b && b.slot === padKey) : null;

    let targetId = bMatch && bMatch.twinId ? bMatch.twinId : null;
    let tzNum = bMatch && bMatch.twinZone !== undefined ? Number(bMatch.twinZone) : null;

    if (!targetId) {
      if (/garage/.test(hint)) { targetId = 'z6_garage'; tzNum = 6; }
      else if (/gate/.test(hint)) { targetId = 'z7_gate'; tzNum = 7; }
      else if (/sprinkler|lawn|irrig|garden/.test(hint)) { targetId = 'z8_sprinklers'; tzNum = 8; }
      else if (/\bfan\b|breeze/.test(hint)) { targetId = 'z4_fan'; tzNum = 4; }
      else if (/\bac\b|climate|split|cool/.test(hint)) { targetId = 'z3_ac'; tzNum = 3; }
      else if (/radiator|heat/.test(hint)) { targetId = 'z5_radiator'; tzNum = 5; }
      else if (/blind|shade|blockout/.test(hint)) { targetId = 'z2_blinds'; tzNum = 2; }
      else if (/curtain|drape|sheer|kettle|morning/.test(hint)) { targetId = 'z1_curtains'; tzNum = 1; }
      else if (/party|cinema|movie|scene|sonos|speaker|tv/.test(hint)) { targetId = 'scene_mode'; tzNum = 9; }
      else if (/lockdown|alarm|away|bedtime|master|home_all|power|btn_on|btn_off/.test(hint)) { targetId = 'master_all'; tzNum = 0; }
      else if (/driveway|light|bulb|dimmer|lamp|sun|daylight/.test(hint)) { targetId = 'z0_driveway'; tzNum = 0; }
      else { tzNum = Number(z ?? 1); }
    }

    const isSlider = Boolean(meta && meta.gesture === 'slider');
    const isHold = Boolean(meta && meta.gesture === 'long_hold');
    let sendAct = act;
    if (isSlider) sendAct = 'slider';
    else if (/lockdown|alarm|away|bedtime/.test(hint)) sendAct = 'night_mode';
    else if (padKey === 'btn_off' || act === 'off' || act === 'zone_off') sendAct = 'off';
    else if (padKey === 'btn_on' && targetId === 'master_all') sendAct = isHold ? 'night_mode' : 'toggle';
    else if (isHold) sendAct = (meta && meta.holdToggleOn === false) ? 'off' : (targetId === 'master_all' ? 'night_mode' : 'off');
    else if (pCfg.multifunc && pCfg.multifunc.enabled) sendAct = 'step';
    else if (!/^(hue|brightness|kelvin|color_temp|saturation|mode|mode_speed_up|mode_speed_down|zone_on|zone_off)$/.test(act)) sendAct = 'toggle';

    const twinOrigin = (typeof window !== 'undefined' && window.location && window.location.port === '8588')
      ? window.location.origin
      : `http://${(typeof window !== 'undefined' && window.location && window.location.hostname && !/localhost|127\.0\.0\.1/.test(window.location.hostname)) ? window.location.hostname : '192.168.6.196'}:8588`;

    try {
      const pct = Math.max(0, Math.min(100, Math.round(Number(val ?? 100))));
      const stRes = await fetch(`${twinOrigin}/api/state`, { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      const devMap = new Map(((stRes && stRes.devices) || []).map(d => [d.id, d]));
      const postCmd = (id, patch) => fetch(`${twinOrigin}/api/command`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ id }, patch))
      });
      const tId = targetId || ({0:'master_all',1:'z1_curtains',2:'z2_blinds',3:'z3_ac',4:'z4_fan',5:'z5_radiator',6:'z6_garage',7:'z7_gate',8:'z8_sprinklers',9:'scene_mode'})[tzNum ?? Number(z ?? 1)] || 'z1_curtains';
      const curSt = devMap.get(tId) || {};
      if (tId === 'scene_mode') {
        const scs = ['party', 'sunset', 'night', 'day'];
        window._qrScStep = ((window._qrScStep || 0) + 1) % scs.length;
        await postCmd('scene_mode', { scene: isHold ? 'day' : scs[window._qrScStep], on: !isHold });
      } else if (tId === 'master_all') {
        const isNight = /lockdown|alarm|away|bedtime/.test(hint) || isHold || padKey === 'btn_off' || act === 'off';
        const turnOn = isNight ? false : !(devMap.get('z1_curtains')?.open);
        await Promise.all([
          postCmd('z0_driveway', isNight ? { on: true, bri: 15 } : { on: turnOn, bri: 95 }),
          postCmd('z1_curtains', { position: turnOn ? 100 : 0, open: turnOn }),
          postCmd('z2_blinds',   { position: turnOn ? 100 : 0, open: turnOn }),
          postCmd('z4_fan',      { active: turnOn, speed: turnOn ? 65 : 0 }),
          postCmd('z6_garage',   { position: 0, open: false }),
          postCmd('z7_gate',     { position: 0, open: false }),
          postCmd('z8_sprinklers',{ active: false, flowPct: 0 })
        ]);
        if (isNight) await postCmd('scene_mode', { scene: 'night', on: true });
      } else if (tId === 'z0_driveway') {
        if (isSlider || act === 'brightness') await postCmd(tId, { on: pct > 3, bri: pct });
        else if (act === 'hue') await postCmd(tId, { on: true, colorMode: 'hs', hue: Math.round(Number(val || 0)) % 360, sat: 90 });
        else await postCmd(tId, { on: isHold ? false : !curSt.on, bri: !curSt.on ? 95 : (curSt.bri || 90) });
      } else if (tId === 'z1_curtains' || tId === 'z2_blinds' || tId === 'z6_garage' || tId === 'z7_gate') {
        const isBtnPad = /^(btn_|center_|zone_|stk_)/i.test(String(padKey || ''));
        if (isSlider || (act === 'brightness' && !isBtnPad)) await postCmd(tId, { position: pct, open: pct > 3 });
        else {
          const openNow = Boolean(curSt.open || Number(curSt.position || 0) > 10);
          const nextOpen = isHold ? false : !openNow;
          await postCmd(tId, { position: nextOpen ? 100 : 0, open: nextOpen });
        }
      } else if (tId === 'z4_fan') {
        if (isHold && meta && meta.holdToggleOn === false) await postCmd(tId, { active: false, speed: 0 });
        else if (isSlider || (pCfg.multifunc && pCfg.multifunc.enabled) || act === 'brightness') await postCmd(tId, { active: pct > 3, speed: pct > 3 ? pct : 0 });
        else {
          window._qrFanStep = ((window._qrFanStep || 0) + 1) % 6;
          await postCmd(tId, window._qrFanStep === 0 ? { active: false, speed: 0 } : { active: true, speed: window._qrFanStep * 20 });
        }
      } else if (tId === 'z3_ac') {
        if (isHold && meta && meta.holdToggleOn === false) await postCmd(tId, { active: false, hvacMode: 'off' });
        else if (isSlider || (pCfg.multifunc && pCfg.multifunc.enabled) || act === 'kelvin' || act === 'color_temp') {
          const temp = Math.round(17 + (pct / 100) * 10);
          await postCmd(tId, { active: true, hvacMode: temp >= 24 ? 'heat' : 'cool', targetTemp: temp });
        } else {
          const acSteps = [{ hvacMode:'cool', targetTemp:18, fanPct:90 }, { hvacMode:'cool', targetTemp:21, fanPct:55 }, { hvacMode:'cool', targetTemp:23, fanPct:40 }, { hvacMode:'heat', targetTemp:25, fanPct:65 }, { hvacMode:'off', active:false }];
          window._qrAcStep = ((window._qrAcStep || 0) + 1) % acSteps.length;
          await postCmd(tId, Object.assign({ active: acSteps[window._qrAcStep].hvacMode !== 'off' }, acSteps[window._qrAcStep]));
        }
      } else if (tId === 'z5_radiator') {
        if (isSlider || act === 'brightness') await postCmd(tId, { active: pct > 3, hvacMode: pct > 3 ? 'heat' : 'off', valvePct: pct });
        else await postCmd(tId, { active: !curSt.active, hvacMode: !curSt.active ? 'heat' : 'off', valvePct: !curSt.active ? 85 : 0 });
      } else if (tId === 'z8_sprinklers') {
        if (isSlider || act === 'brightness') await postCmd(tId, { active: pct > 3, flowPct: pct > 3 ? pct : 0 });
        else await postCmd(tId, { active: !curSt.active, flowPct: !curSt.active ? 85 : 0 });
      }
      const cleanName = String(tId).replace(/^z[0-9]_/, '').toUpperCase();
      return `3D House → ${cleanName} (${isSlider ? pct + '%' : sendAct.toUpperCase()})`;
    } catch (_) {
      return null;
    }
  }
  // [/PATCH_LIVE_PHONE_QR_3D_V1]

  const PUB_STORAGE_KEY = 'mlrs_published_remotes_v1';

  function loadPublishedRemotes() {
    try {
      const raw = localStorage.getItem(PUB_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function savePublishedRemoteRecord(entry) {
    const list = loadPublishedRemotes().filter(d => d && d.id !== entry.id);
    list.unshift(entry);
    while (list.length > 24) list.pop();
    try {
      localStorage.setItem(PUB_STORAGE_KEY, JSON.stringify(list));
      return { ok: true, entry };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }

  function buildWebRemoteShareUrl(pubId, customBaseUrl) {
    let base = String(customBaseUrl || '').trim();
    if (!base && typeof window !== 'undefined' && window.location) {
      base = `${window.location.origin}${window.location.pathname}`;
    }
    if (!base) base = 'http://192.168.6.196:8123/';
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}mlrs_web_remote=${encodeURIComponent(pubId)}`;
  }

  function buildQrCodeImgUrl(targetUrl, pxSize) {
    const sz = pxSize || 220;
    return `https://api.qrserver.com/v1/create-qr-code/?size=${sz}x${sz}&margin=8&data=${encodeURIComponent(targetUrl)}`;
  }

  function openPublishQrModal(pubEntry, opts) {
    injectStudioStyles();
    const o = opts || {};
    const Cat = root.MiBoxerCatalog;
    const baseMod = Cat && Cat.MODELS
      ? (Cat.MODELS.find(m => m.id === pubEntry.baseModelId && !m.isCustom) || Cat.MODELS[0])
      : { id: pubEntry.baseModelId || 'B0', name: pubEntry.name };

    let lanHost = (typeof window !== 'undefined' && window.location && window.location.hostname && !/localhost|127\.0\.0\.1/.test(window.location.hostname))
      ? window.location.hostname
      : '192.168.6.196';
    // Default QR target to :8588 (3D Smart Home Twin) so any phone on Wi-Fi opens fullscreen with ZERO HA login wall and drives the 3D House live!
    let basePageUrl = `http://${lanHost}:8588/`;
    // Also push published remote JSON to :8588 server memory so the phone can fetch custom designs across devices!
    try {
      fetch(`http://${lanHost}:8588/api/published_remote`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pubEntry)
      }).catch(() => {});
    } catch (_) {}

    const backdrop = document.createElement('div');
    backdrop.className = 'mlrs-modal-backdrop' + (isHostDark() ? ' mlrs-dark' : '');

    function renderQrModal() {
      const shareUrl = buildWebRemoteShareUrl(pubEntry.id, basePageUrl);
      const qrImgSrc = buildQrCodeImgUrl(shareUrl, 230);
      const previewSvg = (Cat && Cat.renderCapacitiveStencilSvg)
        ? Cat.renderCapacitiveStencilSvg(baseMod, {
            size: 'large',
            uid: `pub_qr_${pubEntry.id}`,
            facia: pubEntry.facia,
            touchZones: pubEntry.touchZones,
            activeZone: 1
          })
        : '';

      backdrop.innerHTML = `
        <div class="mlrs-modal" style="max-width:860px;height:auto;max-height:92vh" onclick="event.stopPropagation()">
          <div class="mlrs-topbar">
            <div>
              <div style="font-size:16px;font-weight:800">🚀 Published Live Web Remote — ${pubEntry.name}</div>
              <div style="font-size:12px;color:var(--mlrs-muted-fg);margin-top:2px">Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.</div>
            </div>
            <button type="button" class="mlrs-btn" id="mlrsQrCloseBtn">✕ Close</button>
          </div>

          <div style="padding:18px 22px;display:grid;grid-template-columns:1fr 1.15fr;gap:20px;align-items:center;overflow-y:auto">
            <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-radius:12px;padding:16px">
              <div style="font-size:11.5px;font-weight:700;margin-bottom:8px;color:var(--mlrs-muted-fg)">Live Stencil Preview (${baseMod.id})</div>
              <div style="height:260px;display:flex;align-items:center;justify-content:center">
                ${previewSvg.replace(/<svg /, '<svg style="max-height:245px;width:auto;max-width:100%" ')}
              </div>
            </div>

            <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px">
              <div style="background:#ffffff;padding:12px;border-radius:14px;border:2px solid #0369a1;box-shadow:0 8px 24px rgba(2,132,199,0.16)">
                <img src="${qrImgSrc}" alt="QR Code for ${pubEntry.name}" width="210" height="210" style="display:block;border-radius:6px"/>
              </div>
              <div style="font-size:12px;font-weight:700;color:#059669">✅ Ready for Phone / Tablet / Browser Fullscreen</div>
              <div style="width:100%;text-align:left">
                <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px">LAN Host URL (editable for HA :8123 or Homebridge :8581):</label>
                <div style="display:flex;gap:6px">
                  <input type="text" class="mlrs-input" id="mlrsQrBaseInp" value="${basePageUrl.replace(/"/g, '&quot;')}" style="font-size:11.5px"/>
                  <button type="button" class="mlrs-btn" id="mlrsQrUpdateBtn">Update QR</button>
                </div>
              </div>
              <div style="width:100%;text-align:left">
                <label style="display:block;font-size:11px;font-weight:700;margin-bottom:4px">Direct Web Remote Link:</label>
                <div style="display:flex;gap:6px">
                  <input type="text" class="mlrs-input" id="mlrsQrFullUrl" readonly value="${shareUrl.replace(/"/g, '&quot;')}" style="font-size:11px;font-family:monospace"/>
                  <button type="button" class="mlrs-btn primary" id="mlrsQrCopyBtn">📋 Copy</button>
                </div>
              </div>
              <div style="display:flex;gap:8px;width:100%;margin-top:4px">
                <button type="button" class="mlrs-btn primary" id="mlrsQrLaunchNowBtn" style="flex:1;justify-content:center;padding:8px 12px">📱 Launch Fullscreen Web Remote Now</button>
              </div>
            </div>
          </div>
        </div>
      `;

      backdrop.querySelector('#mlrsQrCloseBtn').onclick = () => backdrop.remove();
      backdrop.querySelector('#mlrsQrUpdateBtn').onclick = () => {
        const v = (backdrop.querySelector('#mlrsQrBaseInp').value || '').trim();
        if (v) { basePageUrl = v; renderQrModal(); }
      };
      backdrop.querySelector('#mlrsQrCopyBtn').onclick = async () => {
        const u = backdrop.querySelector('#mlrsQrFullUrl').value;
        try { await navigator.clipboard.writeText(u); } catch (_) {}
        const b = backdrop.querySelector('#mlrsQrCopyBtn');
        b.textContent = '✅ Copied!';
        setTimeout(() => { if (b.isConnected) b.textContent = '📋 Copy'; }, 2000);
      };
      backdrop.querySelector('#mlrsQrLaunchNowBtn').onclick = () => {
        backdrop.remove();
        mountPublishedWebRemoteView(pubEntry.id, o);
      };
    }

    document.body.appendChild(backdrop);
    renderQrModal();
    return backdrop;
  }

  function mountPublishedWebRemoteView(pubId, opts) {
    injectStudioStyles();
    const o = opts || {};
    const Cat = root.MiBoxerCatalog;
    const allPub = loadPublishedRemotes();
    let entry = allPub.find(p => p && String(p.id).toUpperCase() === String(pubId || '').toUpperCase())
      || mlrsResolveBuiltInSampleEntry(pubId)
      || (o && o.directEntry)
      || allPub[0];

    const overlay = document.createElement('div');
    overlay.id = 'mlrsFullscreenWebRemote';
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:10050',
      'background:radial-gradient(circle at 50% 25%, #1e293b 0%, #09090b 85%)',
      'color:#f8fafc', 'display:flex', 'flex-direction:column',
      'align-items:center', 'justify-content:space-between',
      'padding:14px 16px', 'height:100dvh', 'width:100vw',
      'box-sizing:border-box', 'user-select:none', 'touch-action:none', 'overscroll-behavior:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');

    if (!entry && pubId && !(o && o._triedRemoteFetch)) {
      overlay.innerHTML = `<div style="margin:auto;text-align:center;padding:24px"><div style="font-size:26px;margin-bottom:8px">📡</div><div style="font-size:15px;font-weight:800">Syncing Live Remote from 3D Hub…</div></div>`;
      document.body.appendChild(overlay);
      fetch(`/api/published_remote?id=${encodeURIComponent(pubId)}`, { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(remObj => {
          overlay.remove();
          const resolved = (remObj && remObj.id) ? remObj : mlrsResolveBuiltInSampleEntry('0XSK62');
          if (resolved) savePublishedRemoteRecord(resolved);
          mountPublishedWebRemoteView((resolved && resolved.id) || '0XSK62', Object.assign({}, o, { directEntry: resolved, _triedRemoteFetch: true }));
        })
        .catch(() => {
          overlay.remove();
          const fb = mlrsResolveBuiltInSampleEntry('0XSK62');
          mountPublishedWebRemoteView('0XSK62', Object.assign({}, o, { directEntry: fb, _triedRemoteFetch: true }));
        });
      return overlay;
    }
    if (!entry) {
      overlay.innerHTML = `
        <div style="margin:auto;text-align:center;max-width:360px;padding:24px;background:#18181b;border:1px solid #27272a;border-radius:14px">
          <div style="font-size:28px;margin-bottom:8px">📱</div>
          <div style="font-size:16px;font-weight:800;margin-bottom:6px">Published Remote Not Found Locally</div>
          <div style="font-size:12.5px;color:#a1a1aa;margin-bottom:14px">Open Stencil Studio on this browser or sync your published remotes first.</div>
          <button type="button" class="mlrs-btn primary" id="mlrsWebRemExit">Return to Studio</button>
        </div>`;
      document.body.appendChild(overlay);
      overlay.querySelector('#mlrsWebRemExit').onclick = () => overlay.remove();
      return overlay;
    }

    const baseMod = Cat && Cat.MODELS
      ? (Cat.MODELS.find(m => m.id === entry.baseModelId && !m.isCustom) || Cat.MODELS[0])
      : { id: entry.baseModelId || 'B0', name: entry.name };

    let nightGlow = false;

    function renderWebRemote() {
      overlay.innerHTML = `
        <div style="width:100%;max-width:520px;display:flex;align-items:center;justify-content:space-between;gap:8px">
          <div>
            <div style="font-size:15px;font-weight:800;letter-spacing:0.2px">${entry.name}</div>
            <div style="font-size:11px;color:#94a3b8">${baseMod.id} • ${entry.hexId || 'Virtual / Linked'} • Live Touch Controller</div>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="mlrs-btn" id="mlrsWebNightBtn" style="background:#18181b;color:#f8fafc;border-color:#334155;padding:5px 9px;font-size:11.5px">${nightGlow ? '☀️ Day' : '🌙 Glow'}</button>
            <button type="button" class="mlrs-btn" id="mlrsWebQrBtn" style="background:#18181b;color:#f8fafc;border-color:#334155;padding:5px 9px;font-size:11.5px">📱 QR</button>
            <button type="button" class="mlrs-btn" id="mlrsWebCloseBtn" style="background:#18181b;color:#f8fafc;border-color:#334155;padding:5px 9px;font-size:11.5px">✕</button>
          </div>
        </div>

        <div id="mlrsWebRemoteStage" style="flex:1;width:100%;display:flex;align-items:center;justify-content:center;min-height:0;padding:8px 0"></div>

        <div id="mlrsWebRemoteReadout" style="width:100%;max-width:520px;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;padding:8px 12px;border-radius:10px;background:rgba(24,24,27,0.9);border:1px solid #27272a;color:#e2e8f0">
          Ready — Tap, Step-Cycle, Hold, or Scrub any control
        </div>
      `;

      const stage = overlay.querySelector('#mlrsWebRemoteStage');
      const readout = overlay.querySelector('#mlrsWebRemoteReadout');
      overlay.style.background = nightGlow
        ? 'radial-gradient(circle at 50% 35%, #06131f 0%, #020409 82%)'
        : 'radial-gradient(circle at 50% 25%, #1e293b 0%, #09090b 85%)';
      const effWebFacia = nightGlow
        ? Object.assign({}, entry.facia || {}, {
            enabled: true,
            luminous: { enabled: true, border: true, header: true, slots: true }
          })
        : entry.facia;
      if (!overlay._stepState) overlay._stepState = {};
      mountInteractiveStage(stage, {
        model: baseMod,
        uid: `web_remote_live_${entry.id}`,
        maxHeight: 'min(76dvh, 680px)',
        squareHeight: 'min(72dvh, 540px)',
        facia: effWebFacia,
        touchZones: entry.touchZones,
        stepState: overlay._stepState,
        pinTouchPuck: true,
        luminousPreview: nightGlow,
        hasBoundDevice: true,
        editMode: false,
        onAction: async (act, val, z, customMsg, meta) => {
          const twinRes = await mlrsDispatchTo3dTwin(entry, baseMod, act, val, z, meta);
          const statusTxt = twinRes
            ? `🟢 ${customMsg || (act + '=' + val)}  →  ${twinRes}`
            : (customMsg ? `🟢 ${customMsg} (Z${z})` : `🟠 Zone ${z} • ${act} → ${val}`);
          if (readout) readout.textContent = statusTxt;
          if (typeof o.onAction === 'function') {
            o.onAction(act, val, z, entry, meta);
          } else if (entry.hubBase && entry.hexId && !String(entry.hexId).startsWith('0xV') && !String(entry.hexId).startsWith('0xS')) {
            try {
              await fetch(`${String(entry.hubBase).replace(/\/+$/, '')}/gateways/${entry.hexId}/${baseMod.id}/${z}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [act]: val })
              });
            } catch (_) {}
          }
        }
      });

      overlay.querySelector('#mlrsWebNightBtn').onclick = () => { nightGlow = !nightGlow; renderWebRemote(); };
      overlay.querySelector('#mlrsWebQrBtn').onclick = () => openPublishQrModal(entry, o);
      const isStandaloneQr = Boolean(o.standaloneQr || (typeof window !== 'undefined' && window.location && window.location.search.includes('mlrs_web_remote=')));
      if (isStandaloneQr) {
        const qb = overlay.querySelector('#mlrsWebQrBtn');
        if (qb) qb.style.display = 'none';
      }
      overlay.querySelector('#mlrsWebCloseBtn').onclick = () => {
        if (isStandaloneQr) {
          try { window.close(); } catch (_) {}
          // Mobile Safari/Chrome block window.close() on QR-scanned tabs: show clean dark closed screen instead of Studio UI!
          setTimeout(() => {
            overlay.innerHTML = `
              <div style="margin:auto;text-align:center;padding:32px 24px;max-width:340px">
                <div style="font-size:36px;margin-bottom:12px">📴</div>
                <div style="font-size:17px;font-weight:800;color:#f8fafc;margin-bottom:6px">${entry.name} Closed</div>
                <div style="font-size:12.5px;color:#94a3b8;margin-bottom:18px">You can swipe away this browser tab or tap below to reopen the remote.</div>
                <button type="button" class="mlrs-btn primary" id="mlrsWebReopenBtn" style="padding:9px 18px;font-size:13px">🔄 Reopen Remote</button>
              </div>`;
            const rb = overlay.querySelector('#mlrsWebReopenBtn');
            if (rb) rb.onclick = () => renderWebRemote();
          }, 80);
          return;
        }
        overlay.remove();
      };
    }

    document.body.appendChild(overlay);
    renderWebRemote();
    return overlay;
  }

  /* [MLRS_STENCIL_WORKBENCH_V2] */
  function countConfiguredStencilSlots(bMod, facia, tz, Cat) {
    let total = 0;
    const keys = [];
    const bp = (Cat && Cat.getPanelBlueprint && bMod) ? Cat.getPanelBlueprint(bMod) : { slots: [] };
    const surfMap = { hue_ring: 'hue_seg_', cct_bar: 'cct_seg_', sat_bar: 'sat_seg_', bri_bar: 'bri_seg_' };
    Object.entries(surfMap).forEach(([sk, pref]) => {
      if (tz && tz[sk] && tz[sk].enabled) {
        const n = Number(tz[sk].segments || 2);
        for (let i = 1; i <= n; i++) {
          const pk = pref + i;
          const p = (facia && facia.pads && facia.pads[pk]) || {};
          if (p.style !== 'blank') { total++; keys.push(pk); }
        }
      }
    });
    (bp.slots || []).forEach(sl => {
      if (sl.surf && tz && tz[sl.surf] && tz[sl.surf].enabled) return;
      const p = (facia && facia.pads && facia.pads[sl.key]) || {};
      if (p.style === 'blank') return;
      total++;
      keys.push(sl.key);
    });
    return { total, keys };
  }

  function openWipDraftsManager(opts) {
    injectStudioStyles();
    const o = opts || {};
    const Cat = root.MiBoxerCatalog;
    const capModels = (Cat && Array.isArray(Cat.MODELS))
      ? Cat.MODELS.filter(m => !m.isCustom && (!Cat.isCapacitiveFlatPanel || Cat.isCapacitiveFlatPanel(m)))
      : [{ id: 'B8', name: 'FUT089 / B8 8-Zone Panel' }, { id: 'B0', name: 'B0 Panel' }, { id: 'B4', name: 'B4 Panel' }];

    let newBaseId = (capModels.find(m => m.id === 'B8') || capModels[0] || { id: 'B8' }).id;
    let newStencilTitle = '';

    const backdrop = document.createElement('div');
    backdrop.className = 'mlrs-modal-backdrop' + (isHostDark() ? ' mlrs-dark' : '');

    function renderGallery() {
      const drafts = loadWipDrafts();
      const published = loadPublishedRemotes();
      const selBaseObj = capModels.find(m => m.id === newBaseId) || capModels[0];
      const selDims = (Cat && Cat.getPhysicalDims && selBaseObj) ? Cat.getPhysicalDims(selBaseObj) : { width_mm: 86, height_mm: 86 };
      const selPresets = (Cat && Cat.getSamplePresetsForModel && selBaseObj) ? Cat.getSamplePresetsForModel(selBaseObj) : [];

      backdrop.innerHTML = `
        <div class="mlrs-modal" style="max-width:1380px;height:90vh" onclick="event.stopPropagation()">
          <div class="mlrs-topbar">
            <div>
              <div style="font-size:16px;font-weight:800">\u{1F3A8} Stencil Studio Workbench \u2014 New Stencils, WIP Drafts &amp; Test Bench</div>
              <div style="font-size:12px;color:var(--mlrs-muted-fg);margin-top:2px">Start a new capacitive stencil on any panel, auto-save work in progress safely, and live-test every button &amp; slider before publishing.</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <input type="file" id="mlrsImportWipFile" accept=".json,application/json" style="display:none"/>
              <button type="button" class="mlrs-btn" id="mlrsImportWipBtn" style="font-weight:700" title="Import a saved .stencil.json draft file">\u2B06\uFE0F Import Stencil JSON</button>
              
              <button type="button" class="mlrs-btn" id="mlrsWipMgrClose">\u2715 Close</button>
            </div>
          </div>

          <div style="padding:16px 20px;overflow-y:auto;background:var(--mlrs-muted);flex:1;display:flex;flex-direction:column;gap:18px">
            <div style="background:var(--mlrs-bg);border:1.5px solid #0369a1;border-radius:12px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:var(--mlrs-fg)">\u{1F9E9} Starting a new stencil?</div>
                <div style="font-size:11.5px;color:var(--mlrs-muted-fg)">Pick your base remote visually and choose a sample template or blank panel in the Remote Carousel.</div>
              </div>
              <button type="button" class="mlrs-btn primary" id="mlrsWipGoCarouselBtn" style="padding:7px 14px;font-weight:800">&larr; Choose Base Remote &amp; Templates</button>
            </div>

            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                <div class="mlrs-sec-title" style="font-size:13.5px;margin:0">\u{1F4DD} Work-In-Progress Stencil Drafts (${drafts.length})</div>
                <span style="font-size:11px;color:var(--mlrs-muted-fg)">\u{1F7E2} Auto-saved locally while you design \u2022 Safe to test &amp; clone without affecting paired Hub remotes</span>
              </div>
              ${drafts.length === 0 ? `
                <div class="mlrs-box-sub" style="background:var(--mlrs-bg);padding:22px;text-align:center">
                  No WIP drafts yet \u2014 pick any panel in <b>\u2728 Build a New Stencil</b> above (or import a <code>.stencil.json</code> file) to start designing!
                </div>
              ` : `
                <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(290px, 1fr));gap:12px">
                  ${drafts.map(d => {
                    const bMod = (Cat && Cat.MODELS)
                      ? (Cat.MODELS.find(m => m.id === d.baseModelId && !m.isCustom) || Cat.MODELS[0])
                      : { id: d.baseModelId || 'B8', name: d.name };
                    const slotStats = countConfiguredStencilSlots(bMod, d.facia, d.touchZones, Cat);
                    const hasGlow = Boolean(d.facia && d.facia.luminous && d.facia.luminous.enabled);
                    const thumbSvg = (Cat && Cat.renderCapacitiveStencilSvg)
                      ? Cat.renderCapacitiveStencilSvg(bMod, {
                          size: 'large',
                          uid: `wip_card_${d.id}`,
                          facia: d.facia,
                          touchZones: d.touchZones,
                          activeZone: 1
                        })
                      : '';
                    return `
                      <div style="background:var(--mlrs-bg);border:1px solid var(--mlrs-border);border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;box-shadow:0 2px 8px rgba(15,23,42,0.05)">
                        <div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                            <span style="font-size:13px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${(d.name || '').replace(/"/g, '&quot;')}">${d.name}</span>
                            <span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;background:#fef3c7;color:#92400e;flex-shrink:0">WIP \u2022 ${bMod.id}</span>
                          </div>
                          <div style="font-size:11px;color:var(--mlrs-muted-fg);margin:3px 0 7px;display:flex;justify-content:space-between;gap:6px">
                            <span>${slotStats.total} active slots${hasGlow ? ' \u2022 \u{1F319} Glow' : ''}</span>
                            <span>Saved ${d.savedAtShort || 'recently'}</span>
                          </div>
                          <div data-wip-cont="${d.id}" title="Click to open in Stencil Designer" style="cursor:pointer;height:210px;display:flex;align-items:center;justify-content:center;background:var(--mlrs-muted);border-radius:8px;padding:8px;overflow:hidden">
                            ${thumbSvg.replace(/<svg /, '<svg style="max-height:194px;width:auto;max-width:100%" ')}
                          </div>
                        </div>
                        <div style="display:flex;gap:5px;flex-wrap:wrap">
                          <button type="button" class="mlrs-btn primary" data-wip-cont="${d.id}" style="flex:1.2;justify-content:center;font-size:11.5px;padding:5px 8px">\u270F\uFE0F Edit</button>
                          <button type="button" class="mlrs-btn" data-wip-test="${d.id}" style="flex:1;justify-content:center;font-size:11.5px;padding:5px 8px;border-color:#1e3a8a;color:#1e3a8a;font-weight:700" title="Open directly in Single-Stencil Interactive Test Bench">\u{1F9EA} Test</button>
                          <button type="button" class="mlrs-btn" data-wip-dup="${d.id}" style="padding:5px 7px;font-size:11px" title="Duplicate / Fork WIP Draft">\u{1F4CB}</button>
                          <button type="button" class="mlrs-btn" data-wip-exp="${d.id}" style="padding:5px 7px;font-size:11px" title="Download portable .stencil.json">\u2B07\uFE0F</button>
                          <button type="button" class="mlrs-btn" data-wip-pub="${d.id}" style="padding:5px 7px;font-size:11px;border-color:#059669;color:#059669;font-weight:700" title="Publish Web Remote &amp; QR Code">\u{1F680}</button>
                          <button type="button" class="mlrs-btn danger-outline" data-wip-del="${d.id}" style="padding:5px 7px;font-size:11px" title="Delete draft">\u{1F5D1}\uFE0F</button>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              `}
            </div>

            <div>
              <div class="mlrs-sec-title" style="font-size:13.5px">\u{1F680} Published Live Web Remotes (${published.length})</div>
              ${published.length === 0 ? `
                <div class="mlrs-box-sub" style="background:var(--mlrs-bg);padding:16px;text-align:center;font-size:12px;color:var(--mlrs-muted-fg)">
                  No published web remotes yet. Finish &amp; test a stencil, then click <b>\u{1F680} Publish &amp; QR Code</b> to share it to phones &amp; tablets!
                </div>
              ` : `
                <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(275px, 1fr));gap:12px">
                  ${published.map(p => {
                    const bMod = (Cat && Cat.MODELS)
                      ? (Cat.MODELS.find(m => m.id === p.baseModelId && !m.isCustom) || Cat.MODELS[0])
                      : { id: p.baseModelId || 'B0', name: p.name };
                    const thumbSvg = (Cat && Cat.renderCapacitiveStencilSvg)
                      ? Cat.renderCapacitiveStencilSvg(bMod, {
                          size: 'large',
                          uid: `pub_card_${p.id}`,
                          facia: p.facia,
                          touchZones: p.touchZones,
                          activeZone: 1
                        })
                      : '';
                    return `
                      <div style="background:var(--mlrs-bg);border:1.5px solid #0369a1;border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px">
                        <div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                            <span style="font-size:13px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.name}</span>
                            <span style="padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;background:#dcfce7;color:#166534">LIVE</span>
                          </div>
                          <div style="font-size:11px;color:var(--mlrs-muted-fg);margin:2px 0 8px">Base: <b>${bMod.id}</b> \u2022 Published ${p.publishedAtShort || 'live'}</div>
                          <div style="height:200px;display:flex;align-items:center;justify-content:center;background:var(--mlrs-muted);border-radius:8px;padding:8px;overflow:hidden">
                            ${thumbSvg.replace(/<svg /, '<svg style="max-height:185px;width:auto;max-width:100%" ')}
                          </div>
                        </div>
                        <div style="display:flex;gap:6px">
                          <button type="button" class="mlrs-btn primary" data-pub-open="${p.id}" style="flex:1;justify-content:center;font-size:11.5px">\u{1F4F1} Open Remote</button>
                          <button type="button" class="mlrs-btn" data-pub-edit="${p.id}" style="justify-content:center;font-size:11.5px" title="Fork into Stencil Designer">\u270F\uFE0F Fork</button>
                          <button type="button" class="mlrs-btn" data-pub-qr="${p.id}" style="justify-content:center;font-size:11.5px">\u{1F517} QR</button>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              `}
            </div>
          </div>
        </div>
      `;

      backdrop.querySelector('#mlrsWipMgrClose').onclick = () => backdrop.remove();
      const sampBtn = backdrop.querySelector('#mlrsWipOpenSamplesBtn');
      if (sampBtn) sampBtn.onclick = () => { backdrop.remove(); openSampleRemotesBrowser(o); };

      const goCarBtn = backdrop.querySelector('#mlrsWipGoCarouselBtn');
      if (goCarBtn) goCarBtn.onclick = () => { backdrop.remove(); openSampleRemotesBrowser(o); };
      const impBtn = backdrop.querySelector('#mlrsImportWipBtn');
      const impInp = backdrop.querySelector('#mlrsImportWipFile');
      if (impBtn && impInp) {
        impBtn.onclick = () => impInp.click();
        impInp.onchange = (ev) => {
          const f = ev.target.files && ev.target.files[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const j = JSON.parse(String(reader.result || '{}'));
              const baseId = j.baseModelId || j.base_model || (j.model && j.model.id) || 'B8';
              const now = new Date();
              const rec = {
                id: `WIP_${baseId}_${Date.now().toString(36).toUpperCase()}`,
                name: j.name || j.remote_name || f.name.replace(/\.(stencil\.)?json$/i, ''),
                baseModelId: baseId,
                hexId: j.hexId || '0x0000',
                facia: j.facia || (j.pod && j.pod.facia) || { v: 2, enabled: true, pads: {} },
                touchZones: normalizeTouchZones(j.touchZones || j.touch_zones),
                savedAt: now.toISOString(),
                savedAtShort: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              };
              saveWipDraftRecord(rec);
              renderGallery();
            } catch (err) {
              alert('Invalid stencil JSON file: ' + err);
            }
          };
          reader.readAsText(f);
        };
      }

      backdrop.querySelectorAll('[data-wip-cont]').forEach(btn => {
        btn.onclick = () => {
          const d = loadWipDrafts().find(x => x.id === btn.getAttribute('data-wip-cont'));
          if (!d) return;
          backdrop.remove();
          openFaciaDesigner(Object.assign({}, o, {
            model: d.baseModelId || 'B0',
            hexId: d.hexId || o.hexId || '0x0000',
            remoteName: d.name,
            draftId: d.id,
            initialWorkflow: 'resume_draft',
            initialMode: 'edit'
          }));
        };
      });
      backdrop.querySelectorAll('[data-wip-test]').forEach(btn => {
        btn.onclick = () => {
          const d = loadWipDrafts().find(x => x.id === btn.getAttribute('data-wip-test'));
          if (!d) return;
          backdrop.remove();
          openFaciaDesigner(Object.assign({}, o, {
            model: d.baseModelId || 'B0',
            hexId: d.hexId || o.hexId || '0x0000',
            remoteName: d.name,
            draftId: d.id,
            initialWorkflow: 'resume_draft',
            initialMode: 'test'
          }));
        };
      });
      backdrop.querySelectorAll('[data-wip-dup]').forEach(btn => {
        btn.onclick = () => {
          const d = loadWipDrafts().find(x => x.id === btn.getAttribute('data-wip-dup'));
          if (!d) return;
          const now = new Date();
          saveWipDraftRecord(Object.assign({}, JSON.parse(JSON.stringify(d)), {
            id: `WIP_${(d.baseModelId || 'B0')}_${Date.now().toString(36).toUpperCase()}`,
            name: `${d.name} (Copy)`,
            savedAt: now.toISOString(),
            savedAtShort: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }));
          renderGallery();
        };
      });
      backdrop.querySelectorAll('[data-wip-exp]').forEach(btn => {
        btn.onclick = () => {
          const d = loadWipDrafts().find(x => x.id === btn.getAttribute('data-wip-exp'));
          if (!d) return;
          const safe = String(d.name || d.baseModelId || 'stencil').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
          const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `${safe}.stencil.json`;
          document.body.appendChild(a); a.click(); a.remove();
        };
      });
      backdrop.querySelectorAll('[data-wip-pub]').forEach(btn => {
        btn.onclick = () => {
          const d = loadWipDrafts().find(x => x.id === btn.getAttribute('data-wip-pub'));
          if (!d) return;
          const now = new Date();
          const pubId = `PUB_${(d.baseModelId || 'B0').toUpperCase()}_${Date.now().toString(36).toUpperCase()}`;
          const rec = {
            id: pubId, name: d.name, baseModelId: d.baseModelId || 'B0', hexId: d.hexId || '',
            hubBase: o.hubUrl || '', facia: d.facia, touchZones: d.touchZones,
            publishedAt: now.toISOString(),
            publishedAtShort: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
          savePublishedRemoteRecord(rec);
          backdrop.remove();
          openPublishQrModal(rec, o);
        };
      });
      backdrop.querySelectorAll('[data-wip-del]').forEach(btn => {
        btn.onclick = () => {
          deleteWipDraftRecord(btn.getAttribute('data-wip-del'));
          renderGallery();
        };
      });
      backdrop.querySelectorAll('[data-pub-open]').forEach(btn => {
        btn.onclick = () => {
          const pid = btn.getAttribute('data-pub-open');
          backdrop.remove();
          mountPublishedWebRemoteView(pid, o);
        };
      });
      backdrop.querySelectorAll('[data-pub-edit]').forEach(btn => {
        btn.onclick = () => {
          const p = loadPublishedRemotes().find(x => x.id === btn.getAttribute('data-pub-edit'));
          if (!p) return;
          backdrop.remove();
          openFaciaDesigner(Object.assign({}, o, {
            model: p.baseModelId || 'B0',
            hexId: p.hexId || o.hexId || '0x0000',
            remoteName: `${p.name} (Fork)`,
            facia: p.facia,
            touchZones: p.touchZones,
            bindRemoteByDefault: false
          }));
        };
      });
      backdrop.querySelectorAll('[data-pub-qr]').forEach(btn => {
        btn.onclick = () => {
          const p = loadPublishedRemotes().find(x => x.id === btn.getAttribute('data-pub-qr'));
          if (p) { backdrop.remove(); openPublishQrModal(p, o); }
        };
      });
    }

    document.body.appendChild(backdrop);
    renderGallery();
    return backdrop;
  }

  function openFaciaDesigner(opts) {
    injectStudioStyles();
    const Cat = root.MiBoxerCatalog;
    const rawModel = typeof opts.model === 'string' ? (Cat.MODELS.find(m => m.id === opts.model) || Cat.MODELS[0]) : opts.model;
    if (!Cat.isCapacitiveFlatPanel(rawModel)) {
      alert(`${rawModel.id} uses mechanical buttons/sliders. Full-surface stencil stickers are currently for flat capacitive glass panels (handheld slider decals coming in v2).`);
      return;
    }

    const isEditingExistingCustom = Boolean(rawModel.isCustom && !opts.forceClone);
    const baseModel = Cat.resolveBaseModel ? Cat.resolveBaseModel(rawModel) : rawModel;
    const bp = Cat.getPanelBlueprint(baseModel);
    const dims = Cat.getPhysicalDims(baseModel);
    const presets = Cat.getSamplePresetsForModel(baseModel);
    const hexId = opts.hexId || '0x0000';
    const remoteName = opts.remoteName || rawModel.name || baseModel.id;
    const hubBase = (opts.hubUrl || '').replace(/\/$/, '');

    let customModelName = isEditingExistingCustom ? (rawModel.name || `${baseModel.id} Custom`) : `${baseModel.id} ${remoteName.replace(baseModel.id, '').trim() || 'Smart Room'}`.trim();
    let bindCurrentRemote = opts.bindRemoteByDefault !== false;

    const seedTz = (isEditingExistingCustom && rawModel.touchZones) ? rawModel.touchZones : opts.touchZones;
    const seedFacia = (isEditingExistingCustom && rawModel.facia) ? rawModel.facia : opts.facia;

    let tz = normalizeTouchZones(seedTz);
    let cal = Object.assign(defaultCalibration(), opts.calibration || {});
    const draft = Object.assign({
      v: 2, enabled: true,
      theme: baseModel.finish === 'black' ? 'matte_black' : 'pure_white',
      monochrome: false, bgPattern: 'clean', sliderStyle: 'factory',
      defaultPadStyle: 'keycap', hideLogo: true, showLedPinhole: true,
      panelTitle: '', material: 'matte_vinyl_peelable', colors: {}, pads: {}
    }, JSON.parse(JSON.stringify(seedFacia || {})), { enabled: true });
    const model = baseModel;

    // Available touch surfaces on this specific panel model
    const panelSurfaces = bp.slots.filter(s => Boolean(s.surf));
    let mode = opts.initialMode === 'test' ? 'test' : 'edit';
    const testedSlotsMap = new Map();
    const testLogEntries = [];
    let testLiveTxEnabled = false;
    let wipAutoSaveTimer = null;
    let lastAutoSaveShort = '';
    let wipHasEdits = false;
    let leftPanelTab = 'theme';      // 'theme' | 'artwork'
    let rightSlotTab = 'label';      // 'label' | 'behaviour' | 'plumb'
    let showAdvRelayBar = false;
    let showExportDrawer = false;
    const collapsedSecs = new Set();
    let iconTab = model.zones > 1 ? 'room' : 'device';
    let extIconPack = 'mdi,lucide,tabler,ph';
    let extIconQuery = '';
    let extIconResults = [];
    let extIconLoading = false;
    let extIconApplyToEnd = false;
    let activeZone = 1;
    let selectedPadKey = tz.hue_ring.enabled ? 'hue_seg_1' : (bp.slots.find(s => s.key === 'zone_1') ? 'zone_1' : 'btn_on');
    let luminousPreview = false;
    let pinTouchPuck = true; // Keep last touch/slider reticle visible in Test Mode for easy screenshots!
    let step1Confirmed = false;
    let currentDraftId = opts.draftId || null;
    let refreshTourState = null;
    let lastTestReadout = 'Load a Showcase Template above or click any stencil slot on the panel to customise.';
      const curHex = String(opts.hexId || rawModel.id || '0x4542').toUpperCase();
      let mappedTargetHex = (window.mlrsLifecycleHelpers && window.mlrsLifecycleHelpers.mlrsGetRelayMap()[curHex]) || '';

    if (opts.initialWorkflow === 'bare_walkthrough') {
      tz = normalizeTouchZones(null);
      draft.pads = {};
      draft.panelTitle = '';
      localStorage.setItem('mlrs_tour_stencil_build_path_v5_hide', '0');
      localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '0');
      lastTestReadout = `Guided Bare-Panel Build started on ${baseModel.id} \u2014 start with Step 1 highlighted above!`;
    } else if (opts.initialWorkflow === 'template_edit' && presets && presets[0]) {
      tz = normalizeTouchZones(JSON.parse(JSON.stringify(presets[0].touch_zones)));
      Object.assign(draft, JSON.parse(JSON.stringify(presets[0].facia)));
      selectedPadKey = Object.keys(draft.pads || {})[0] || selectedPadKey;
      step1Confirmed = true;
      localStorage.setItem('mlrs_tour_stencil_build_path_v5_hide', '0');
      localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '2');
      lastTestReadout = `Loaded "${presets[0].name}" \u2014 click any slot to customise its behaviour, text, icons & glow!`;
    } else if (opts.initialWorkflow === 'export_pod') {
      if ((!draft.pads || !Object.keys(draft.pads).length) && presets && presets[0]) {
        tz = normalizeTouchZones(JSON.parse(JSON.stringify(presets[0].touch_zones)));
        Object.assign(draft, JSON.parse(JSON.stringify(presets[0].facia)));
      }
      lastTestReadout = `Ready for Export \u2014 use Print 1:1 Stencil Sheet, Download 1:1 SVG, or Download POD Spec JSON at the bottom-right!`;
        } else if (opts.initialWorkflow === 'resume_draft') {
      const savedList = loadWipDrafts();
      const pick = (opts.draftId && savedList.find(d => d.id === opts.draftId)) || savedList.find(d => d.baseModelId === baseModel.id) || savedList[0];
      if (pick) {
        currentDraftId = pick.id;
        customModelName = pick.name || customModelName;
        tz = normalizeTouchZones(pick.touchZones);
        Object.keys(draft).forEach(k => delete draft[k]);
        Object.assign(draft, JSON.parse(JSON.stringify(pick.facia || { enabled: true, pads: {} })));
        selectedPadKey = pick.selectedPadKey || selectedPadKey;
        step1Confirmed = true;
      }
      lastTestReadout = currentDraftId ? `Resumed WIP Draft "${customModelName}" \u2014 continue editing or click Create Custom Remote when ready!` : 'No saved WIP drafts yet \u2014 click Save WIP Draft at the bottom anytime!';
    }
    const stepState = {};
    let isFullscreen = false;
    const onFsChange = () => {
      const nativeFs = Boolean(document.fullscreenElement === backdrop);
      if (!nativeFs && isFullscreen && document.fullscreenEnabled) { isFullscreen = false; }
      backdrop.classList.toggle('mlrs-backdrop-fs', isFullscreen || nativeFs);
      const m = backdrop.querySelector('.mlrs-modal');
      if (m) m.classList.toggle('mlrs-fullscreen', isFullscreen || nativeFs);
      const fb = backdrop.querySelector('#mlrsFullBtn');
      if (fb) fb.textContent = (isFullscreen || nativeFs) ? '❐ Exit Fullscreen' : '⤢ Fullscreen';
    };
    document.addEventListener('fullscreenchange', onFsChange);

    const backdrop = document.createElement('div');
    backdrop.className = 'mlrs-modal-backdrop' + (isHostDark() ? ' mlrs-dark' : '');

    function syncLabelToTouchZone(padKey, lbl) {
      const m = padKey.match(/^(hue|cct|sat|bri)_seg_(\d+)$/);
      if (!m) return;
      const map = { hue: 'hue_ring', cct: 'cct_bar', sat: 'sat_bar', bri: 'bri_bar' };
      const sk = map[m[1]], idx = Number(m[2]) - 1;
      if (tz[sk] && idx >= 0 && idx < 12) {
        while (tz[sk].labels.length <= idx) tz[sk].labels.push('');
        tz[sk].labels[idx] = lbl;
      }
    }

    function commitWipSnapshotNow(forceCreate) {
      if (!forceCreate && !wipHasEdits && !currentDraftId) return null;
      const cleanName = (customModelName || '').trim() || `${baseModel.id} Draft`;
      const dId = currentDraftId || `WIP_${baseModel.id}_${Date.now().toString(36).toUpperCase()}`;
      currentDraftId = dId;
      const now = new Date();
      const savedAtShort = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const res = saveWipDraftRecord({
        id: dId,
        name: cleanName,
        baseModelId: baseModel.id,
        hexId,
        facia: JSON.parse(JSON.stringify(draft)),
        touchZones: JSON.parse(JSON.stringify(tz)),
        selectedPadKey,
        savedAt: now.toISOString(),
        savedAtShort
      });
      if (res && res.ok) {
        lastAutoSaveShort = savedAtShort;
        wipHasEdits = false;
        const badge = backdrop.querySelector('#mlrsAutoSaveBadge');
        if (badge) {
          badge.textContent = `\u{1F7E2} WIP Auto-saved ${savedAtShort}`;
          badge.style.background = '#dcfce7';
          badge.style.color = '#166534';
        }
      }
      return res;
    }
    function scheduleWipAutoSave() {
      wipHasEdits = true;
      const badge = backdrop.querySelector('#mlrsAutoSaveBadge');
      if (badge) {
        badge.textContent = '\u{1F7E1} Saving WIP\u2026';
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
      }
      if (wipAutoSaveTimer) clearTimeout(wipAutoSaveTimer);
      wipAutoSaveTimer = setTimeout(() => commitWipSnapshotNow(true), 1100);
    }

    function renderModal() {
      if (/^(hue|sat|bri|cct)_seg_/.test(selectedPadKey)) {
        const pref = selectedPadKey.split('_')[0];
        const surfKey = pref === 'hue' ? 'hue_ring' : (pref + '_bar');
        if (!tz[surfKey] || !tz[surfKey].enabled) {
          selectedPadKey = (bp.slots && bp.slots[0] && bp.slots[0].key) || 'zone_1';
        }
      }
      const presetTheme = Cat.FACIA_THEMES[draft.theme] || Cat.FACIA_THEMES.pure_white;
      const effColors = Object.assign({}, presetTheme, draft.colors || {});
      const curPad = draft.pads[selectedPadKey] || {};
      const curMf = curPad.multifunc || { enabled: false, steps: 4, unit: 'Spd' };

      const iconEntries = Object.entries(Cat.FACIA_ICONS).filter(([k, ic]) => k === 'none' || ic.group === iconTab);

      backdrop.innerHTML = `
        <div class="mlrs-modal ${isFullscreen ? 'mlrs-fullscreen' : ''}" onclick="event.stopPropagation()">
          <div class="mlrs-topbar">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <div class="mlrs-pill-group" id="mlrsTourStepModeBar" style="background:var(--mlrs-muted);padding:3px;border-radius:10px;border:1px solid var(--mlrs-border)">
                <button type="button" class="mlrs-btn" id="mlrsOpenSampleLabBtn" style="font-size:12px;font-weight:700" title="Go back to choose a different base remote or sample template">1. \u{1F9E9} Choose Remote (${baseModel.id})</button>
                <button type="button" class="mlrs-btn ${mode === 'edit' ? 'active-tab' : ''}" id="mlrsModeEdit" style="font-size:12px;font-weight:800">2. \u270F\uFE0F Edit Stencil</button>
                <button type="button" class="mlrs-btn ${mode === 'test' ? 'active-tab' : ''}" id="mlrsModeTest" style="font-size:12px;font-weight:800;${mode === 'test' ? 'background:#1e3a8a;border-color:#1e3a8a;color:#fff;' : ''}">3. \u{1F9EA} Test Stencil</button>
              </div>
              <span style="font-size:12px;color:var(--mlrs-muted-fg);font-weight:600">${dims.width_mm} &times; ${dims.height_mm} mm Glass Overlay</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <span id="mlrsAutoSaveBadge" style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background:${lastAutoSaveShort ? '#dcfce7' : 'rgba(2,132,199,0.1)'};color:${lastAutoSaveShort ? '#166534' : '#0369a1'}">
                ${lastAutoSaveShort ? `\u{1F7E2} Draft Auto-Saved ${lastAutoSaveShort}` : '\u{1F7E2} Draft Auto-Save On'}
              </span>
              <button type="button" class="mlrs-btn ${isFullscreen ? 'active-tab' : ''}" id="mlrsFullBtn">${isFullscreen ? '\u2750 Exit Fullscreen' : '\u2922 Fullscreen'}</button>
              <button type="button" class="mlrs-btn" id="mlrsCloseBtn" title="Close editor (your WIP draft is auto-saved)">\u2715 Close</button>
            </div>
          </div>

          <div class="mlrs-preset-bar" id="mlrsTourStepIdentity" style="justify-content:space-between;gap:10px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <label for="mlrsCustomModelName" style="font-weight:700;margin:0;font-size:12px">Stencil Name:</label>
              <input type="text" class="mlrs-input" id="mlrsCustomModelName" style="width:240px;padding:5px 10px;font-weight:700" value="${customModelName.replace(/"/g, '&quot;')}" placeholder="e.g. Lounge &amp; Blinds ${baseModel.id}"/>
              ${(() => {
                const allWips = loadWipDrafts();
                if (!allWips.length) return '';
                return `<select class="mlrs-select" id="mlrsResumeWipSel" style="width:auto;max-width:210px;padding:4px 8px;font-size:11.5px;font-weight:600" title="Switch to another saved WIP draft">
                  <option value="">\u{1F4C2} Switch Saved Draft (${allWips.length})\u2026</option>
                  ${allWips.map(d => `<option value="${d.id}" ${currentDraftId === d.id ? 'selected' : ''}>[${d.baseModelId || 'B0'}] ${d.name}</option>`).join('')}
                </select>`;
              })()}
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <select class="mlrs-select" id="mlrsStarterTemplateSel" style="width:auto;padding:4px 8px;font-size:11.5px;font-weight:600">
                <option value="">\u2728 Load Starter Layout\u2026</option>
                <option value="__bare__">\u{1F9FC} Reset to Blank ${baseModel.id} Panel</option>
                ${presets.map((pr, idx) => `<option value="${idx}">\u2728 ${pr.name}</option>`).join('')}
              </select>
              <button type="button" class="mlrs-btn ${showAdvRelayBar ? 'active-tab' : ''}" id="mlrsToggleAdvBarBtn" style="padding:4px 10px;font-size:11.5px" title="Configure remote pairing assignment &amp; relay options">\u2699\uFE0F Pairing Options</button>
            </div>
            ${showAdvRelayBar ? `
              <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:6px;margin-top:4px;border-top:1px dashed var(--mlrs-border)">
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                  ${opts.hexId ? `<label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-weight:600;font-size:11.5px"><input type="checkbox" id="mlrsBindNowChk" ${bindCurrentRemote ? 'checked' : ''}/> Assign directly to ${hexId} when saved</label>` : ''}
                  <span class="mlrs-lifecycle-bar" id="mlrsLifecycleTabs">
                    <button type="button" class="mlrs-btn ${mlrsActiveLifecycleTab === 'sample' ? 'active-tab' : ''}" data-mlrs-stage="sample" style="padding:2px 8px;font-size:11px">Sample</button>
                    <button type="button" class="mlrs-btn ${mlrsActiveLifecycleTab === 'wip' ? 'active-tab' : ''}" data-mlrs-stage="wip" style="padding:2px 8px;font-size:11px">WIP</button>
                    <button type="button" class="mlrs-btn ${mlrsActiveLifecycleTab === 'production' ? 'active-tab' : ''}" data-mlrs-stage="production" style="padding:2px 8px;font-size:11px">Production</button>
                  </span>
                </div>
                <span class="mlrs-relay-box" style="font-size:11.5px">
                  <label for="mlrsMapRelaySel" style="font-weight:700;color:#065f46;margin:0">Relay Through Existing Remote:</label>
                  <select id="mlrsMapRelaySel" class="mlrs-select" style="width:auto;padding:2px 6px;font-size:11.5px;font-weight:600">
                    <option value="">Direct (No Relay)</option>
                    <option value="0X125C" ${String(mappedTargetHex).toUpperCase() === '0X125C' ? 'selected' : ''}>0x125C \u2014 Main 8-Zone Remote (FUT089)</option>
                  </select>
                </span>
              </div>
            ` : ''}
          </div>
          <div id="mlrsStudioTourMount" style="padding:8px 20px 0;background:var(--mlrs-bg)"></div>
          <div class="mlrs-stencil-flowbar" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 16px;background:var(--mlrs-sub-bg,#f1f5f9);border-bottom:1px solid var(--mlrs-border,#cbd5e1);font-size:11.5px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <strong style="color:#0369a1">🧭 4-Step Flow:</strong>
              <span style="padding:2px 9px;border-radius:999px;background:#dcfce7;color:#15803d;font-weight:700;border:1px solid #86efac">✓ 1. Shell (${baseModel.id})</span>
              <span style="color:#94a3b8">→</span>
              <button type="button" class="mlrs-btn ${rightSlotTab === 'plumb' ? 'active-tab' : ''}" onclick="const b=this.closest('.mlrs-modal')?.querySelector('[data-rtab=plumb]');if(b)b.click();" style="padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800">💎 2. Button & Slider Actions</button>
              <span style="color:#94a3b8">→</span>
              <button type="button" class="mlrs-btn ${rightSlotTab === 'label' && mode === 'edit' ? 'active-tab' : ''}" onclick="const b=this.closest('.mlrs-modal')?.querySelector('[data-rtab=label]');if(b)b.click();" style="padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800">🎨 3. Stencil Design</button>
              <span style="color:#94a3b8">→</span>
              <button type="button" class="mlrs-btn ${mode === 'test' ? 'active-tab' : ''}" onclick="const b=this.closest('.mlrs-modal')?.querySelector('#mlrsFooterNextTestBtn, #mlrsModeTestBtn');if(b)b.click();" style="padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800">✅ 4. Test, QR &amp; Print</button>
            </div>
            <div>${(draft && draft.virtual_only) ? '<span style="padding:2px 10px;border-radius:999px;background:#fae8ff;color:#1e3a8a;border:1px solid #2563eb;font-weight:800">🟣 VIRTUAL REMOTE ONLY</span>' : '<span style="padding:2px 10px;border-radius:999px;background:#e0f2fe;color:#0369a1;border:1px solid #7dd3fc;font-weight:800">🟢 2.4 GHz Physical Ready</span>'}</div>
          </div>
          <div class="mlrs-body">
            <!-- LEFT: Whole-Panel Style (2 Focused Tabs: Theme vs Artwork & Night Glow) -->
            <div class="mlrs-col">
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--mlrs-muted-fg);margin-bottom:6px">Panel Appearance</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;background:var(--mlrs-muted);padding:4px;border-radius:9px;margin-bottom:10px;border:1px solid var(--mlrs-border)">
                <button type="button" class="mlrs-btn ${leftPanelTab === 'theme' ? 'active-tab' : ''}" data-left-tab="theme" style="justify-content:center;padding:6px 6px;font-size:11.5px;font-weight:700">\u{1F3A8} Theme &amp; Text</button>
                <button type="button" class="mlrs-btn ${leftPanelTab === 'artwork' ? 'active-tab' : ''}" data-left-tab="artwork" style="justify-content:center;padding:6px 6px;font-size:11.5px;font-weight:700">\u{1F319} Artwork &amp; Glow</button>
              </div>
              <div id="mlrsTourStepSplit" style="display:none">${panelSurfaces.length ? `
                <div class="mlrs-sec-title">1. Segment Wheels &amp; Bars (Buttons or Sliders)</div>
                <div style="background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border:1px solid var(--mlrs-primary);border-radius:6px;padding:7px 9px;margin-bottom:9px;font-size:11px;line-height:1.42;color:var(--mlrs-fg)">
                  <b>💡 Segmented Slider Pro-Tips:</b> Any slice on a <b>360° Ring</b> or <b>Straight Bar</b> can act independently as a <b>Tap/Hold Button</b> <i>or</i> a <b>Variable Slider</b> with custom <b>X% → Y%</b> endpoints (e.g. <code>15–80%</code> night-safe dimmer, <code>100–0%</code> inverted blind drop, or two half-bars for Sheer &amp; Blockout).
                </div>
                <div class="mlrs-box-sub">
                  ${panelSurfaces.map(ps => {
                    const sc = tz[ps.surf];
                    const maxS = ps.surf === 'hue_ring' ? 8 : 5;
                    const minS = ps.surf === 'hue_ring' ? 3 : 2;
                    const friendly = ps.surf === 'hue_ring' ? (ps.type === 'ring' ? 'Colour Ring' : 'Top Colour Strip') : ps.surf === 'cct_bar' ? 'CCT Strip' : ps.surf === 'sat_bar' ? 'Left Touch Bar' : 'Dimmer Bar';
                    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;font-size:12px">
                      <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;font-weight:600">
                        <input type="checkbox" data-seg-toggle="${ps.surf}" ${sc.enabled ? 'checked' : ''}/> ${friendly}
                      </label>
                      <select class="mlrs-select" style="width:108px;padding:3px 6px;font-size:11.5px" data-seg-count="${ps.surf}" ${!sc.enabled ? 'disabled' : ''}>
                        ${Array.from({ length: maxS - minS + 1 }, (_, k) => minS + k).map(n => `<option value="${n}" ${sc.segments === n ? 'selected' : ''}>${n} Buttons</option>`).join('')}
                      </select>
                    </div>
`;
                  }).join('')}
                  <div style="font-size:11px;color:var(--mlrs-muted-fg);margin-top:4px">Enabled bars split into individual icon buttons on both the stencil &amp; ESP32 Hub!</div>
                </div>
              ` : ''}</div>

              <div data-left-pane="theme" style="${leftPanelTab === 'theme' ? '' : 'display:none'}">
              <div class="mlrs-field">
                <label>Theme Preset</label>
                <select class="mlrs-select" id="mlrsThemeSel">
                  ${Object.entries(Cat.FACIA_THEMES).map(([k, v]) => `<option value="${k}" ${draft.theme === k ? 'selected' : ''}>${v.name}</option>`).join('')}
                </select>
              </div>
              <div class="mlrs-field" style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
                <div><label>Glass</label><input type="color" class="mlrs-input mlrs-swatch" id="mlrsColGlass" value="${effColors.glass}"/></div>
                <div><label>Keycap Fill</label><input type="color" class="mlrs-input mlrs-swatch" id="mlrsColPad" value="${effColors.padFill}"/></div>
                <div><label>Cut/Border</label><input type="color" class="mlrs-input mlrs-swatch" id="mlrsColStroke" value="${effColors.padStroke}"/></div>
                <div><label>Icon/Text Ink</label><input type="color" class="mlrs-input mlrs-swatch" id="mlrsColInk" value="${effColors.ink}"/></div>
              </div>
              <div class="mlrs-field">
                <label>Default Pad Style</label>
                <select class="mlrs-select" id="mlrsDefPadStyle">
                  <option value="keycap" ${draft.defaultPadStyle === 'keycap' ? 'selected' : ''}>Filled Keycap</option>
                  <option value="dark_pill" ${draft.defaultPadStyle === 'dark_pill' ? 'selected' : ''}>Crisp Dark Badge (Best on Graphics)</option>
                  <option value="light_pill" ${draft.defaultPadStyle === 'light_pill' ? 'selected' : ''}>Solid White Badge (High Contrast)</option>
                  <option value="outline" ${draft.defaultPadStyle === 'outline' ? 'selected' : ''}>Crisp Stencil Outline</option>
                  <option value="minimal" ${draft.defaultPadStyle === 'minimal' ? 'selected' : ''}>Frameless Icon + Label</option>
                </select>
              </div>
              <div class="mlrs-field" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div>
                  <label>Background Colour</label>
                  <input type="color" class="mlrs-input" id="mlrsBgColor" style="height:32px;padding:2px" value="${draft.bgColor || '#111827'}"/>
                </div>
                <div>
                  <label>Boundary Line Colour</label>
                  <input type="color" class="mlrs-input" id="mlrsBoundaryColor" style="height:32px;padding:2px" value="${draft.boundaryColor || '#94a3b8'}"/>
                </div>
              </div>
              </div><div data-left-pane="artwork" style="${leftPanelTab === 'artwork' ? '' : 'display:none'}"><div class="mlrs-box-sub" style="margin-bottom:10px;border-left:3px solid #0369a1">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
                  <label style="font-size:12px;font-weight:700;margin:0">🖼️ Custom Background Graphic</label>
                  <div style="display:flex;gap:4px">
                    <input type="file" id="mlrsBgImgFile" accept="image/*" style="display:none"/>
                    <button type="button" class="mlrs-btn" id="mlrsBgImgPickBtn" style="padding:2px 8px;font-size:11px;font-weight:600">${(draft.bgImage && draft.bgImage.dataUrl) ? '🔄 Upload File' : '+ Upload File'}</button>
                    ${(draft.bgImage && draft.bgImage.dataUrl) ? `<button type="button" class="mlrs-btn danger-outline" id="mlrsBgImgClearBtn" style="padding:2px 6px;font-size:11px" title="Remove background graphic">✕</button>` : ''}
                  </div>
                </div>
                <div style="margin-bottom:6px">
                  <select class="mlrs-select" id="mlrsBgGallerySel" style="padding:4px 7px;font-size:11px;font-weight:600">
                    <option value="">🎨 Or pick a Built-In Accessible / Showcase Artwork…</option>
                    ${(Cat.FACIA_BG_GALLERY || []).map(g => `<option value="${g.id}" ${(draft.bgImage && draft.bgImage.presetId === g.id) ? 'selected' : ''}>${g.name}</option>`).join('')}
                  </select>
                </div>
                ${(draft.bgImage && draft.bgImage.dataUrl) ? `
                  <div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-bottom:6px">Artwork: <b>${(draft.bgImage.name || 'Custom Graphic').replace(/[<>&"]/g, '')}</b> — align button overlays onto your graphic:</div>
                  <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:6px;margin-bottom:6px">
                    <div>
                      <label style="font-size:10.5px;font-weight:600">Fit Mode</label>
                      <select class="mlrs-select" id="mlrsBgImgFit" style="padding:3px 6px;font-size:11px">
                        <option value="cover" ${(draft.bgImage.fit || 'cover') === 'cover' ? 'selected' : ''}>Cover (Fill Glass)</option>
                        <option value="contain" ${draft.bgImage.fit === 'contain' ? 'selected' : ''}>Contain (Whole Image)</option>
                        <option value="stretch" ${draft.bgImage.fit === 'stretch' ? 'selected' : ''}>Stretch 1:1</option>
                      </select>
                    </div>
                    <div>
                      <label style="font-size:10.5px;font-weight:600">Zoom (${draft.bgImage.scale ?? 100}%)</label>
                      <input type="range" min="40" max="250" step="2" id="mlrsBgImgScale" value="${draft.bgImage.scale ?? 100}" style="width:100%;accent-color:#0369a1"/>
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">
                    <div>
                      <label style="font-size:10.5px;font-weight:600">Pan X (${draft.bgImage.x ?? 0}%)</label>
                      <input type="range" min="-60" max="60" step="1" id="mlrsBgImgX" value="${draft.bgImage.x ?? 0}" style="width:100%;accent-color:#0369a1"/>
                    </div>
                    <div>
                      <label style="font-size:10.5px;font-weight:600">Pan Y (${draft.bgImage.y ?? 0}%)</label>
                      <input type="range" min="-60" max="60" step="1" id="mlrsBgImgY" value="${draft.bgImage.y ?? 0}" style="width:100%;accent-color:#0369a1"/>
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                    <div>
                      <label style="font-size:10.5px;font-weight:600" title="Opacity of the background artwork">Image Opacity (${draft.bgImage.opacity ?? 88}%)</label>
                      <input type="range" min="10" max="100" step="2" id="mlrsBgImgOp" value="${draft.bgImage.opacity ?? 88}" style="width:100%;accent-color:#0369a1"/>
                    </div>
                    <div>
                      <label style="font-size:10.5px;font-weight:600" title="0% = transparent button outlines over photo; 100% = solid keycaps">Button Backing (${draft.bgImage.padAlpha ?? 72}%)</label>
                      <input type="range" min="0" max="100" step="4" id="mlrsBgImgPadAlpha" value="${draft.bgImage.padAlpha ?? 72}" style="width:100%;accent-color:#0369a1"/>
                    </div>
                  </div>
                ` : `<div style="font-size:10.5px;color:var(--mlrs-muted-fg);line-height:1.35">Upload any room photo, floorplan, wood/marble texture, or custom artwork and fit your translucent button overlays right onto it.</div>`}
              </div>
              </div><div data-left-pane="theme2" style="${leftPanelTab === 'theme' ? '' : 'display:none'}">
              <div class="mlrs-field">
                <label>Panel Header Title</label>
                <input type="text" class="mlrs-input" id="mlrsPanelTitle" placeholder="e.g. MASTER SUITE" value="${draft.panelTitle || ''}"/>
              </div>
              <div class="mlrs-field" style="display:grid;grid-template-columns:1.35fr 0.85fr;gap:8px">
                <div>
                  <label>Default Stencil Font</label>
                  <select class="mlrs-select" id="mlrsPanelFont">
                    ${Object.entries(Cat.FACIA_FONTS || { sans: { name: 'Clean Sans' } }).map(([fk, fv]) => `<option value="${fk}" ${(draft.fontFamily || 'sans') === fk ? 'selected' : ''}>${fv.name}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label>Font Size (%)</label>
                  <input type="number" min="65" max="145" step="5" class="mlrs-input" id="mlrsPanelFontScale" value="${draft.fontScale || 100}"/>
                </div>
              </div>
              </div><div data-left-pane="artwork2" style="${leftPanelTab === 'artwork' ? '' : 'display:none'}">
              <div class="mlrs-box-sub" id="mlrsTourStepLuminous" style="margin-bottom:8px;border-left:3px solid #10b981">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px">
                  <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;cursor:pointer;margin:0">
                    <input type="checkbox" id="mlrsLumMaster" ${(draft.luminous && draft.luminous.enabled) ? 'checked' : ''}/> <span class="mlrs-lum-swatch"></span> Luminous Glow Ink (POD)
                  </label>
                  <button type="button" class="mlrs-btn ${luminousPreview ? 'active-tab' : ''}" id="mlrsLumCardPreviewBtn" style="padding:2px 7px;font-size:10.5px">${luminousPreview ? '☀️ Day View' : '🌙 Test in Dark'}</button>
                </div>
                <div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-bottom:6px;line-height:1.35">Strontium Aluminate pigment looks subtle off-white by day and emits soft <b>aqua-green glow</b> in total darkness:</div>
                <div style="display:flex;gap:5px;margin-bottom:6px">
                  <button type="button" class="mlrs-btn" id="mlrsGlowAllBtn" style="flex:1;justify-content:center;padding:3px 6px;font-size:11px;border-color:#10b981;color:#059669;font-weight:700">✨ Glow Everything</button>
                  <button type="button" class="mlrs-btn" id="mlrsGlowNoneBtn" style="padding:3px 8px;font-size:11px">✕ Clear Glow</button>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:10px;font-size:11px">
                  <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" id="mlrsLumBorder" ${(draft.luminous && draft.luminous.border) ? 'checked' : ''}/> Outer Boundary</label>
                  <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" id="mlrsLumHeader" ${(draft.luminous && draft.luminous.header) ? 'checked' : ''}/> Header / Title</label>
                  <label style="display:flex;align-items:center;gap:4px;cursor:pointer"><input type="checkbox" id="mlrsLumSlots" ${(draft.luminous && draft.luminous.slots) ? 'checked' : ''}/> All Buttons, Wheel &amp; Sliders</label>
                </div>
              </div>
              <div class="mlrs-field" style="display:flex;flex-direction:column;gap:5px">
                <label style="display:flex;align-items:center;gap:6px;font-weight:500;cursor:pointer"><input type="checkbox" id="mlrsMonoChk" ${draft.monochrome ? 'checked' : ''}/> Pure Monochrome / B&amp;W Ink</label>
                <label style="display:flex;align-items:center;gap:6px;font-weight:500;cursor:pointer"><input type="checkbox" id="mlrsShowUnusedChk" ${draft.showUnusedSlots !== false ? 'checked' : ''}/> Show Unused / Unconfigured Buttons</label>
                <label style="display:flex;align-items:center;gap:6px;font-weight:500;cursor:pointer"><input type="checkbox" id="mlrsLedHole" ${draft.showLedPinhole ? 'checked' : ''}/> Show Status LED Pinhole</label>
              </div>
            </div>

              </div>
            <!-- CENTER: Accurate 1:1 Capacitive Stencil Canvas -->
            <div class="mlrs-stage-wrap ${luminousPreview ? 'mlrs-night-room' : ''}">
              <div style="margin-bottom:10px;font-size:12px;color:var(--mlrs-muted-fg);display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;text-align:center">
                <span>${mode === 'edit' ? '&#128070; <b>Design Mode:</b> Click any button, room rocker, or segmented wheel/bar slot to assign its icon &amp; function' : '&#129514; <b>Interactive Test:</b> Drag sliders, short-tap to step, or <b>Hold Mouse 0.6s</b> on any button for Long-Hold!'}</span>
                ${mode === 'test' ? `<label style="display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;background:var(--mlrs-bg);border:1px solid #0369a1;color:var(--mlrs-fg);font-size:11px;font-weight:700;cursor:pointer" title="Keeps the orange/purple finger-press reticle frozen on screen so you can take screenshots effortlessly!"><input type="checkbox" id="mlrsPinPuckChk" ${pinTouchPuck ? 'checked' : ''}/> &#128204; Pin Touch Reticle (Screenshot Hold)</label>` : ''}
              </div>
              ${mode === 'edit' ? (() => {
                const slotList = countConfiguredStencilSlots(baseModel, draft, tz, Cat).keys;
                const curIdx = Math.max(0, slotList.indexOf(selectedPadKey));
                const curLbl = (draft.pads && draft.pads[selectedPadKey] && draft.pads[selectedPadKey].label) || selectedPadKey;
                return `<div style="display:inline-flex;align-items:center;gap:6px;background:var(--mlrs-bg);border:1px solid var(--mlrs-border);border-radius:999px;padding:3px 8px;margin-bottom:8px;box-shadow:0 1px 4px rgba(15,23,42,0.05)">
                  <button type="button" class="mlrs-btn" id="mlrsPrevSlotBtn" style="padding:2px 9px;font-size:11px;border-radius:999px">&larr; Prev</button>
                  <span style="font-size:11.5px;font-weight:800;color:#0369a1;padding:0 6px">Slot ${curIdx + 1} of ${slotList.length || 1}: ${curLbl}</span>
                  <button type="button" class="mlrs-btn" id="mlrsNextSlotBtn" style="padding:2px 9px;font-size:11px;border-radius:999px">Next &rarr;</button>
                </div>`;
              })() : ''}
              <div class="mlrs-stage-card">
                <div id="mlrsCanvasStage" style="display:flex;align-items:center;justify-content:center;min-height:300px"></div>
                ${mode === 'test' ? (() => {
                  const rHex = encodeURIComponent(String(opts.hexId || rawModel.id || '0x125C'));
                  const mobUrl = `${window.location.origin}${window.location.pathname}?remote=${rHex}&fullscreen=1`;
                  return `<div style="margin-top:10px;display:inline-flex;align-items:center;gap:10px;padding:8px 12px;border-radius:8px;border:1px solid var(--mlrs-border);background:var(--mlrs-bg);font-size:11.5px;text-align:left">
                    ${mlrsBuildMobileQrSvg(mobUrl)}
                    <div>
                      <div style="font-weight:700;color:var(--mlrs-fg)">📱 Mobile Fullscreen Test QR</div>
                      <div style="color:var(--mlrs-muted-fg);margin-top:2px">Scan to test <b>${rawModel.id}</b> in fullscreen on phone while scrubbing on PC.</div>
                      <code style="display:block;margin-top:4px;font-size:10.5px;word-break:break-all">${mobUrl}</code>
                    </div>
                  </div>`;
                })() : ''}
                <div id="mlrsTestBanner" style="margin-top:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--mlrs-fg);background:var(--mlrs-muted);padding:6px 12px;border-radius:6px;border:1px solid var(--mlrs-border);text-align:center">
                  ${lastTestReadout}
                </div>
              </div>
            </div>

            <!-- RIGHT: Focused 3-Tab Selected Slot Inspector -->
            <div class="mlrs-col">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px">
                <span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--mlrs-muted-fg)">Selected Button / Bar</span>
                <code style="padding:2px 7px;border-radius:5px;font-size:11.5px;font-weight:800;background:rgba(2,132,199,0.1);color:#0369a1">${selectedPadKey}</code>
              </div>
              <div style="display:grid;grid-template-columns:1.15fr 1.15fr 0.85fr;gap:4px;background:var(--mlrs-muted);padding:4px;border-radius:9px;margin-bottom:10px;border:1px solid var(--mlrs-border)">
                <button type="button" class="mlrs-btn ${rightSlotTab === 'label' ? 'active-tab' : ''}" data-right-tab="label" style="justify-content:center;padding:6px 4px;font-size:11.5px;font-weight:700">\u{1F3F7}\uFE0F Label &amp; Icon</button>
                <button type="button" class="mlrs-btn ${rightSlotTab === 'behaviour' ? 'active-tab' : ''}" data-right-tab="behaviour" style="justify-content:center;padding:6px 4px;font-size:11.5px;font-weight:700">\u{1F39A}\uFE0F Touch &amp; Split</button>
                <button type="button" class="mlrs-btn ${rightSlotTab === 'plumb' ? 'active-tab' : ''}" data-right-tab="plumb" style="justify-content:center;padding:6px 4px;font-size:11.5px;font-weight:700">\u26A1 Zones</button>
              </div>
              <div data-right-pane="split-and-behav" style="${rightSlotTab === 'behaviour' ? '' : 'display:none'}">
              ${(() => {
                const surfMap = { hue_ring: 'hue_ring', hue: 'hue_ring', sat_bar: 'sat_bar', saturation: 'sat_bar', bri_bar: 'bri_bar', brightness: 'bri_bar', cct_bar: 'cct_bar', kelvin: 'cct_bar' };
                let targetSurf = surfMap[selectedPadKey];
                if (!targetSurf) {
                  const mSeg = String(selectedPadKey || '').match(/^(hue|cct|sat|bri)_seg_(\d+)$/);
                  if (mSeg) targetSurf = mSeg[1] === 'hue' ? 'hue_ring' : `${mSeg[1]}_bar`;
                }
                if (targetSurf && tz[targetSurf]) {
                  const sc = tz[targetSurf];
                  const surfSlot = panelSurfaces.find(ps => ps.surf === targetSurf);
                  const isRing = Boolean(surfSlot && surfSlot.type === 'ring');
                  const maxSeg = isRing ? 8 : 6;
                  const segPref = targetSurf === 'hue_ring' ? 'hue_seg_' : targetSurf === 'cct_bar' ? 'cct_seg_' : targetSurf === 'sat_bar' ? 'sat_seg_' : 'bri_seg_';
                  const surfNice = isRing ? '360° Touch Ring' : targetSurf === 'sat_bar' ? 'Left Touch Bar' : targetSurf === 'bri_bar' ? 'Dimmer Bar' : 'Touch Strip';
                  const rawSlotKey = (surfSlot && surfSlot.key) || targetSurf;
                  if (!sc.enabled) {
                    return `<div class="mlrs-box-sub" style="margin-bottom:10px;border:1px solid var(--mlrs-primary);background:rgba(2,132,199,0.05)">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px">
                        <span style="font-size:11.5px;font-weight:800">🎛️ ${surfNice} — Single Continuous Slider</span>
                      </div>
                      <div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-bottom:7px">Keep as 1 full-length slider below, or split into independent sliders / buttons:</div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap">
                        <button type="button" class="mlrs-btn primary" id="mlrsQuickSplitSlider" data-surf="${targetSurf}">⚡ Split into ${isRing ? 3 : 2} Sliders</button>
                        <button type="button" class="mlrs-btn" id="mlrsQuickSplitBtn" data-surf="${targetSurf}">🔘 Split into ${isRing ? 4 : 2} Buttons</button>
                      </div>
                    </div>`;
                  }
                  const curN = Math.max(2, Math.min(maxSeg, Number(sc.segments || 2)));
                  let segTabs = '';
                  for (let si = 1; si <= curN; si++) {
                    const pk = `${segPref}${si}`;
                    const pLbl = (draft.pads && draft.pads[pk] && draft.pads[pk].label) ? draft.pads[pk].label : `#${si}`;
                    const isSel = selectedPadKey === pk;
                    segTabs += `<button type="button" class="mlrs-btn ${isSel ? 'active-tab' : ''}" data-jump-pad="${pk}" style="padding:3px 8px;font-size:11px;font-weight:700">${si}: ${pLbl}</button>`;
                  }
                  return `<div class="mlrs-box-sub" style="margin-bottom:10px;border-left:3px solid #0369a1;background:rgba(2,132,199,0.05)">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;flex-wrap:wrap">
                      <span style="font-size:11.5px;font-weight:800">🎛️ ${surfNice} — Split Surface</span>
                      <div style="display:flex;align-items:center;gap:5px">
                        <select class="mlrs-select" id="mlrsUnifiedSegCount" data-surf="${targetSurf}" style="width:auto;padding:2px 6px;font-size:11px;font-weight:700">
                          ${Array.from({ length: maxSeg - 1 }, (_, k) => k + 2).map(n => `<option value="${n}" ${curN === n ? 'selected' : ''}>${n} Zones / Slices</option>`).join('')}
                        </select>
                        <button type="button" class="mlrs-btn" id="mlrsUnsplitSurfBtn" data-surf="${targetSurf}" data-rawslot="${rawSlotKey}" style="padding:2px 7px;font-size:10.5px" title="Merge back into 1 continuous bar/ring">↺ Unsplit</button>
                      </div>
                    </div>
                    <div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-bottom:5px">Select which split section you are configuring below:</div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap">${segTabs}</div>
                  </div>`;
                }
                return '';
              })()}

              ${(() => {
                const slotDef = bp.slots.find(sl => sl.key === selectedPadKey);
                const isPushBtnSlot = Boolean(
                  /^(btn_|center_|zone_|stk_)/i.test(String(selectedPadKey || '')) ||
                  (slotDef && !slotDef.surf && (slotDef.type === 'circle' || slotDef.type === 'rect' || slotDef.type === 'rocker'))
                );
                const isSegSlot = !isPushBtnSlot && /^(hue|bri|cct|sat)_seg_\d+$/.test(selectedPadKey);
                const isUnsplitBar = !isPushBtnSlot && Boolean(slotDef && (slotDef.type === 'vbar' || slotDef.type === 'hbar') && (!slotDef.surf || !tz[slotDef.surf] || !tz[slotDef.surf].enabled));
                const supportsSlider = !isPushBtnSlot && (isSegSlot || isUnsplitBar);
                if (!supportsSlider && curPad.segmentMode === 'slider') { curPad.segmentMode = 'button'; }
                const effMode = isUnsplitBar
                  ? (curPad.segmentMode || 'slider')
                  : ((isSegSlot && curPad.segmentMode === 'slider') ? 'slider' : (curMf.enabled ? 'multistep' : (curPad.segmentMode === 'toggle' ? 'toggle' : 'button')));
                return `
                <div class="mlrs-box-sub" id="mlrsTourStepBehaviour" style="margin-bottom:10px">
                  <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:6px">Slot Function &amp; Touch Behaviour</label>
                  <div style="display:grid;grid-template-columns:${supportsSlider ? '1fr 1fr 1fr' : '1fr 1fr'};gap:5px;margin-bottom:7px">
                    <button type="button" class="mlrs-btn ${effMode === 'button' ? 'active-tab' : ''}" style="justify-content:center;padding:5px 6px;font-size:11.5px" data-slot-mode="button" title="Clean icon + label (no switch graphic)">🔘 Clean Pad</button>
                    <button type="button" class="mlrs-btn ${effMode === 'toggle' ? 'active-tab' : ''}" style="justify-content:center;padding:5px 6px;font-size:11.5px" data-slot-mode="toggle" title="Draws an ON/OFF switch pill badge below the label">🔀 Switch Icon</button>
                    <button type="button" class="mlrs-btn ${effMode === 'multistep' ? 'active-tab' : ''}" style="justify-content:center;padding:5px 6px;font-size:11.5px" data-slot-mode="multistep">🔢 Step Cycle</button>
                    ${supportsSlider ? `<button type="button" class="mlrs-btn ${effMode === 'slider' ? 'active-tab' : ''}" style="justify-content:center;padding:5px 6px;font-size:11.5px" data-slot-mode="slider">🎚️ ${isUnsplitBar ? 'Slider &amp; Arrows' : 'X–Y% Slider'}</button>` : ''}
                  </div>
                  ${effMode === 'button' ? `
                    <div style="font-size:11px;color:var(--mlrs-muted-fg);line-height:1.38">Clean button pad (icon + text only, no switch graphic). Works with Tap, Toggle, or Hub Zone Plumbing.</div>
                  ` : ''}
                  ${effMode === 'toggle' ? `
                    <div style="font-size:11px;color:var(--mlrs-muted-fg);line-height:1.38">Draws an <b>ON/OFF switch pill icon</b> underneath the button label. Click <b>🔘 Clean Pad</b> above to hide the switch graphic!</div>
                  ` : ''}
                  ${effMode === 'multistep' ? `
                    <div style="font-size:11px;color:var(--mlrs-muted-fg);margin-bottom:6px">Each single tap increments <b>Off → 1 → N → Off</b> (or <b>1 → N → 1</b>) — 100% single-tap hardware safe!</div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
                      <div><label style="font-size:11px">Cycle Steps (2–8)</label><input type="number" min="2" max="8" class="mlrs-input" id="mlrsMfSteps" value="${curMf.steps || 5}"/></div>
                      <div><label style="font-size:11px">Step Unit</label><input type="text" class="mlrs-input" id="mlrsMfUnit" placeholder="Spd / Pos / Temp" value="${curMf.unit || 'Spd'}"/></div>
                    </div>
                  ` : ''}
                  ${effMode === 'slider' ? `
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px">
                      <div>
                        <label style="font-size:11px">Left / Start End (%)</label>
                        <input type="number" min="0" max="100" class="mlrs-input" id="mlrsSegMin" value="${curPad.sliderMin ?? 0}"/>
                      </div>
                      <div>
                        <label style="font-size:11px">Right / Far End (%)</label>
                        <input type="number" min="0" max="100" class="mlrs-input" id="mlrsSegMax" value="${curPad.sliderMax ?? 100}"/>
                      </div>
                    </div>
                    <div style="display:grid;grid-template-columns:0.88fr 1.12fr;gap:8px;margin-top:7px">
                      <div>
                        <label style="font-size:11px" title="0 = Solid line, 1.2 = Fine dots, 2.2 = Standard, 3.8 = Wide dash">Dot Pitch (mm)</label>
                        <input type="number" min="0" max="8" step="0.2" class="mlrs-input" id="mlrsSegPitch" value="${curPad.sliderPitch ?? draft.sliderPitch ?? 2.2}"/>
                      </div>
                      <div>
                        <label style="font-size:11px">Track End Arrows</label>
                        <select class="mlrs-select" id="mlrsSegArrows">
                          ${(() => {
                            const ar = curPad.sliderArrows || draft.sliderArrows || 'chevron';
                            return `
                              <option value="chevron" ${ar === 'chevron' ? 'selected' : ''}>‹ ⋯⋯ › Open Chevrons</option>
                              <option value="triangle" ${ar === 'triangle' ? 'selected' : ''}>◄ ⋯⋯ ► Solid Arrows</option>
                              <option value="dots" ${ar === 'dots' ? 'selected' : ''}>• ⋯⋯ ● Min/Max Dots</option>
                              <option value="ticks" ${ar === 'ticks' ? 'selected' : ''}>| ⋯⋯ | Scale End Ticks</option>
                              <option value="none" ${ar === 'none' ? 'selected' : ''}>⋯⋯⋯ Dots Only (No Caps)</option>
                              <option value="factory" ${ar === 'factory' ? 'selected' : ''}>🎨 Factory Gradient Bar</option>
                            `;
                          })()}
                        </select>
                      </div>
                  ${(() => {
                    const segMatch = String(selectedPadKey || '').match(/_seg_(\d+)$/);
                    const segIdx0 = segMatch ? Math.max(0, Number(segMatch[1]) - 1) : 0;
                    const isRingSlot = /^hue_seg_/.test(String(selectedPadKey || '')) || Boolean(slotDef && slotDef.type === 'ring');
                    const hasGfxNow = Boolean(curPad.sliderGraphic && curPad.sliderGraphic !== 'none');
                    const isManualCol = Boolean(curPad.sliderTrackColor && curPad.sliderTrackColor !== 'auto');
                    const autoCol = (Cat && Cat.resolveSliderTrackAutoColor)
                      ? Cat.resolveSliderTrackAutoColor({ cfg: Object.assign({}, curPad, { sliderTrackColor: null }), facia: draft, pc: { st: curPad.style || draft.defaultPadStyle }, col: effColors, bgImg: (draft.bgImage && draft.bgImage.dataUrl) ? draft.bgImage : null, hasGfx: hasGfxNow, isRing: isRingSlot, isSegBar: Boolean(isSegSlot && !isRingSlot), segIdx: segIdx0 })
                      : '#ffffff';
                    const dispCol = isManualCol ? curPad.sliderTrackColor : autoCol;
                    const autoLbl = isManualCol ? '↺ Reset Auto' : `✨ Auto (${autoCol.toLowerCase() === '#ffffff' ? 'White' : 'Dark'})`;
                    return `<div style="grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px;padding-top:5px;border-top:1px dashed var(--mlrs-border)">
                      <label style="margin:0;font-size:11px;font-weight:600">Arrow &amp; Track Colour</label>
                      <div style="display:flex;align-items:center;gap:6px">
                        <input type="color" id="mlrsSegTrackCol" value="${dispCol}" style="width:32px;height:25px;padding:1px;border:1px solid var(--mlrs-border);border-radius:5px;cursor:pointer;background:var(--mlrs-input-bg)" title="Pick custom colour for slider dots &amp; end arrows (or click Auto)">
                        <button type="button" class="mlrs-btn ${!isManualCol ? 'active-tab' : ''}" id="mlrsSegTrackColAuto" style="padding:2px 8px;font-size:10.5px">${autoLbl}</button>
                      </div>
                    </div>`;
                  })()}
                  <div style="grid-column:1 / -1;margin-top:2px;padding-top:6px;border-top:1px dashed var(--mlrs-border)">
                    <label style="display:block;margin-bottom:4px;font-size:11px;font-weight:700;color:#0369a1">Slider Visual Graphic Overlay (Wordless Scale)</label>
                    <select class="mlrs-select" id="mlrsSegGraphic" style="font-weight:600">
                      ${(() => {
                        const LIGHTING_KEYS = new Set(['none', 'brightness', 'saturation', 'cct', 'hue']);
                        const isHubLighting = Boolean(opts && opts.lightingOnly);
                        return Object.entries(Cat.SLIDER_GRAPHICS || { none: { name: 'None (Clean Track & Arrows Only)' } })
                          .filter(([gk]) => !isHubLighting || LIGHTING_KEYS.has(gk) || curPad.sliderGraphic === gk)
                          .map(([gk, gv]) => `<option value="${gk}" ${(curPad.sliderGraphic || 'none') === gk ? 'selected' : ''}>${gv.name}</option>`)
                          .join('');
                      })()}
                    </select>
                  </div>
                    </div>
                    <div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-top:5px">Use <code>100 → 0</code> to invert (e.g. Blinds) or <code>15 → 85</code> to cap brightness.</div>
                  ` : ''}
                </div>`;
              })()}


                ${(() => {
                  const aliases = Array.isArray(backdrop._hubAliases) ? backdrop._hubAliases : [];
                  const hp = curPad.hubPlumb || { fn: 'default', targets: [] };
                  const curFn = hp.fn || 'default';
                  const selSet = new Set((hp.targets || []).map(t => `${t.device_id}:${t.group_id}`));
                  const isB0Family = /^B0/i.test(String(baseModel.id || ''));
                  return `
              </div>
                                    <div class="mlrs-box-sub" id="mlrsSmartCrystalBox" style="margin-bottom:10px;border-left:3px solid ${(curPad.smartBind && curPad.smartBind.virtualOnly) ? '#1e40af' : '#0369a1'};background:${(curPad.smartBind && curPad.smartBind.virtualOnly) ? 'rgba(30, 64, 175,0.07)' : 'rgba(2,132,199,0.05)'};${(!opts || !opts.lightingOnly) ? '' : 'display:none'}">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:5px">
                      <label style="font-size:11.5px;font-weight:800;margin:0;color:${(curPad.smartBind && curPad.smartBind.virtualOnly) ? '#1e40af' : '#0369a1'}">
                        💎 Smart Home Device &amp; Control Link
                      </label>
                      ${(draft && draft.virtual_only) ? `<span style="font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:999px;background:#fae8ff;color:#1e3a8a;border:1px solid #2563eb">🟣 VIRTUAL REMOTE ONLY</span>` : `<span style="font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:999px;background:#ecfdf5;color:#047857;border:1px solid #6ee7b7">🟢 2.4 GHz Physical Ready</span>`}
                    </div>
                    ${curPad.smartBind ? `
                      <div style="font-size:11px;padding:6px 8px;border-radius:7px;background:var(--mlrs-bg);border:1px solid var(--mlrs-border);margin-bottom:6px;line-height:1.4">
                        <div style="font-weight:800;color:var(--mlrs-fg)">${curPad.smartBind.deviceName || curPad.smartBind.targetKey} <span style="font-size:9.5px;padding:1px 6px;border-radius:99px;background:rgba(2,132,199,0.12);color:#0369a1">${curPad.smartBind.sourceBadge || 'Smart'}</span></div>
                        <div style="color:var(--mlrs-muted-fg);font-size:10.5px">${curPad.smartBind.summary || curPad.smartBind.controlLabel || ''} • <b style="color:${curPad.smartBind.gesture && curPad.smartBind.gesture !== 'single' ? '#1e40af' : 'inherit'}">${(curPad.smartBind.gesture || 'single').toUpperCase()}</b></div>
                      </div>
                    ` : `<div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-bottom:6px;line-height:1.35">Link <code>${selectedPadKey}</code> to any Smart Home device (HA, HB, Matter, Alexa SH, Google SH) with guided Slider, Step-Cycle, or Preset rules.</div>`}
                    <div style="display:flex;gap:6px;flex-wrap:wrap">
                      <button type="button" class="mlrs-btn primary" id="mlrsOpenCrystalPickerBtn" style="flex:1;justify-content:center;font-size:11.5px;font-weight:800;background:${(curPad.smartBind && curPad.smartBind.virtualOnly) ? '#1e40af' : '#0369a1'};border-color:${(curPad.smartBind && curPad.smartBind.virtualOnly) ? '#1e3a8a' : '#0369a1'}">
                        ${curPad.smartBind ? '💎 Change Smart Device / Control…' : '💎 Pick Smart Device & Control…'}
                      </button>
                      ${curPad.smartBind ? `<button type="button" class="mlrs-btn danger-outline" id="mlrsClearCrystalBindBtn" style="padding:4px 9px;font-size:11px" title="Remove Smart Device binding from this slot">✕</button>` : ''}
                    </div>
                  </div>
                  <div class="mlrs-box-sub" id="mlrsHubPlumbBox" style="margin-bottom:10px;border-left:3px solid #ec4899;background:rgba(236,72,153,0.04);${rightSlotTab === 'plumb' ? '' : 'display:none'}">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;flex-wrap:wrap">
                      <label style="font-size:11.5px;font-weight:800;margin:0;color:#db2777">⚡ Hub Local Zone Plumber (Zero-Broker RF)</label>
                      ${isB0Family ? `<button type="button" class="mlrs-btn" id="mlrsLoadB0ConsolePreset" style="padding:2px 7px;font-size:10px;font-weight:700;border-color:#ec4899;color:#db2777" title="One-click load: 8 Zone Toggles + Down/Up Bri + 3-Way Hue + Down/Up Sat">✨ Load 8-Zone Console Preset</button>` : ''}
                    </div>
                    <div style="margin-bottom:6px">
                      <label style="font-size:10.5px;font-weight:600;display:block;margin-bottom:3px">When <code>${selectedPadKey}</code> is touched, Hub sends:</label>
                      <select class="mlrs-select" id="mlrsHubPlumbFn" style="font-weight:700">
                        <option value="default" ${curFn === 'default' ? 'selected' : ''}>— Default Remote Behaviour (No Override) —</option>
                        <option value="toggle" ${curFn === 'toggle' ? 'selected' : ''}>🔀 Stateful Toggle ON ⇄ OFF (Selected Zones)</option>
                        <option value="on" ${curFn === 'on' ? 'selected' : ''}>💡 Turn ON</option>
                        <option value="off" ${curFn === 'off' ? 'selected' : ''}>🌙 Turn OFF</option>
                        <option value="white" ${curFn === 'white' ? 'selected' : ''}>☀️ Pure White Mode</option>
                        <option value="night" ${curFn === 'night' ? 'selected' : ''}>🌌 Nightlight Mode (1%)</option>
                        <option value="step_bri" ${curFn === 'step_bri' ? 'selected' : ''}>🔢 Step-Cycle Brightness (Off → 100%)</option>
                        <option value="brightness" ${curFn === 'brightness' ? 'selected' : ''}>🔆 Condensed Brightness Sub-Slider (X→Y%)</option>
                        <option value="hue" ${curFn === 'hue' ? 'selected' : ''}>🎨 Condensed Color Hue Sub-Arc (0→360°)</option>
                        <option value="saturation" ${curFn === 'saturation' ? 'selected' : ''}>💧 Condensed Color Saturation (0% = White)</option>
                        <option value="cct" ${curFn === 'cct' ? 'selected' : ''}>🌡️ Condensed White CCT (Warm → Cool)</option>
                      </select>
                    </div>
                    ${curFn !== 'default' ? `
                      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px">
                        <button type="button" class="mlrs-btn" data-plumb-quick="down" style="padding:1px 6px;font-size:10px">Downstairs</button>
                        <button type="button" class="mlrs-btn" data-plumb-quick="up" style="padding:1px 6px;font-size:10px">Upstairs</button>
                        <button type="button" class="mlrs-btn" data-plumb-quick="out" style="padding:1px 6px;font-size:10px">Outside</button>
                        <button type="button" class="mlrs-btn" data-plumb-quick="all" style="padding:1px 6px;font-size:10px">All</button>
                        <button type="button" class="mlrs-btn" data-plumb-quick="none" style="padding:1px 6px;font-size:10px">Clear</button>
                      </div>
                      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;max-height:132px;overflow-y:auto;padding:4px;border-radius:6px;border:1px solid var(--mlrs-border);background:var(--mlrs-bg)">
                        ${aliases.length > 0 ? aliases.map(a => {
                          const k = `${a.device_id}:${a.group_id}`;
                          const chk = selSet.has(k) ? 'checked' : '';
                          return `<label style="display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${a.alias} (Z${a.group_id})">
                            <input type="checkbox" data-plumb-target="${k}" data-dev="${a.device_id}" data-type="${a.device_type}" data-grp="${a.group_id}" data-lbl="${a.alias.replace(/"/g, '&quot;')}" ${chk}/>
                            <span style="overflow:hidden;text-overflow:ellipsis">${a.alias}</span>
                          </label>`;
                        }).join('') : `<div style="grid-column:1/-1;font-size:10.5px;color:var(--mlrs-muted-fg)">Loading Hub zones from /aliases…</div>`}
                      </div>
                    ` : `<div style="font-size:10.5px;color:var(--mlrs-muted-fg);line-height:1.35">Remap this button, split bar half, or wheel slice onto any Hub zone(s) or group!</div>`}
                  </div>`;
                })()}

              <div data-right-pane="label" style="${rightSlotTab === 'label' ? '' : 'display:none'}"><div id="mlrsTourStepTypography">
              <div class="mlrs-field" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <div>
                  <label>Main Label (Line 1)</label>
                  <input type="text" class="mlrs-input" id="mlrsPadLabel" placeholder="e.g. Blinds, Living" value="${curPad.label !== undefined ? curPad.label : ''}"/>
                </div>
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;margin-bottom:3px">
                    <label style="margin:0">Sub-Label (Line 2)</label>
                    ${(() => {
                      const isNone = Boolean(curPad.hideSublabel || /^(none|off|-)$/i.test(String(curPad.sublabel || '').trim()));
                      return `<button type="button" class="mlrs-btn ${isNone ? 'active-tab' : ''}" id="mlrsToggleHideSubBtn" style="padding:1px 6px;font-size:9.5px;font-weight:700" title="Hide or restore Line 2 sub-label (such as 0→100%)">${isNone ? '🚫 Hidden (Click for Auto)' : '🚫 None'}</button>`;
                    })()}
                  </div>
                  <input type="text" class="mlrs-input" id="mlrsPadSub" placeholder="${curPad.hideSublabel ? 'Hidden (type to override)' : 'Auto (0→100%) or custom'}" value="${(curPad.hideSublabel || curPad.sublabel === 'none') ? '' : (curPad.sublabel !== undefined ? curPad.sublabel : '')}"/>
                </div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;padding-top:5px;border-top:1px dashed var(--mlrs-border)">
                <label style="margin:0;font-size:11px;font-weight:600">Label &amp; Icon Colour</label>
                <div style="display:flex;align-items:center;gap:6px">
                  <input type="color" id="mlrsPadLabelCol" value="${(curPad.color && /^#[0-9a-fA-F]{6}$/.test(curPad.color)) ? curPad.color : '#0f172a'}" style="width:32px;height:25px;padding:1px;border:1px solid var(--mlrs-border);border-radius:5px;cursor:pointer;background:var(--mlrs-input-bg)" title="Pick custom colour for slot label &amp; icon"/>
                  <button type="button" class="mlrs-btn ${!curPad.color ? 'active-tab' : ''}" id="mlrsPadLabelColAuto" style="padding:2px 8px;font-size:10.5px">${!curPad.color ? '✨ Auto' : '↺ Auto'}</button>
                </div>
              </div>

              <div class="mlrs-field" style="display:grid;grid-template-columns:1.2fr 0.95fr 0.65fr;gap:6px">
                <div>
                  <label title="Place icon beside text (Left/Right/Both Ends) so Main + Sub text stay centered!">Icon Placement</label>
                  <select class="mlrs-select" id="mlrsPadIconPos">
                    ${(() => {
                      const isVBarSel = Boolean((bp.slots.find(sl => sl.key === selectedPadKey) || {}).type === 'vbar'); const defPos = isVBarSel ? 'both' : (/^hue_seg_/.test(selectedPadKey) ? 'left' : 'top');
                      const pos = curPad.iconPos || defPos;
                      return `
                        <option value="left" ${pos === 'left' ? 'selected' : ''}>⬅️ Left of Text</option>
                        <option value="right" ${pos === 'right' ? 'selected' : ''}>➡️ Right of Text</option>
                        <option value="both" ${pos === 'both' ? 'selected' : ''}>↔️ Dual (Left &amp; Right Ends)</option>
                        <option value="top" ${pos === 'top' ? 'selected' : ''}>⬆️ Above Text</option>
                        <option value="bottom" ${pos === 'bottom' ? 'selected' : ''}>⬇️ Below Text</option>
                        <option value="none" ${pos === 'none' ? 'selected' : ''}>🔤 Text Only (No Icon)</option>
                      `;
                    })()}
                  </select>
                </div>
                <div>
                  <label>Slot Font</label>
                  <select class="mlrs-select" id="mlrsPadFont">
                    <option value="" ${!curPad.fontFamily ? 'selected' : ''}>Panel Default</option>
                    ${Object.entries(Cat.FACIA_FONTS || {}).map(([fk, fv]) => `<option value="${fk}" ${curPad.fontFamily === fk ? 'selected' : ''}>${fv.name.split(' (')[0]}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label>Size %</label>
                  <input type="number" min="65" max="145" step="5" class="mlrs-input" id="mlrsPadFontScale" placeholder="${draft.fontScale || 100}" value="${curPad.fontScale || ''}"/>
                </div>
              </div>

              ${((curPad.iconPos || ((bp.slots.find(sl => sl.key === selectedPadKey) || {}).type === 'vbar' ? 'both' : '')) === 'both') ? `
              <div class="mlrs-field">
                <label>Right / Far-End Secondary Icon (Dual Mode)</label>
                <select class="mlrs-select" id="mlrsPadIconEnd">
                  ${Object.entries(Cat.FACIA_ICONS || {}).map(([ik, iv]) => `<option value="${ik}" ${(curPad.iconEnd || curPad.icon || 'sun') === ik ? 'selected' : ''}>${iv.name || ik}</option>`).join('')}
                </select>
              </div>` : ''}
              </div>

              <div class="mlrs-field" style="display:grid;grid-template-columns:1.15fr 1fr;gap:8px;align-items:end">
                <div>
                  <label>Slot Visibility / Style</label>
                  <select class="mlrs-select" id="mlrsPadStyle">
                    <option value="" ${!curPad.style ? 'selected' : ''}>Use Panel Default (${draft.defaultPadStyle})</option>
                    <option value="dark_pill" ${curPad.style === 'dark_pill' ? 'selected' : ''}>Crisp Dark Badge (High Contrast)</option>
                    <option value="light_pill" ${curPad.style === 'light_pill' ? 'selected' : ''}>Solid White Badge (High Contrast)</option>
                    <option value="keycap" ${curPad.style === 'keycap' ? 'selected' : ''}>Filled Keycap</option>
                    <option value="outline" ${curPad.style === 'outline' ? 'selected' : ''}>Crisp Outline</option>
                    <option value="minimal" ${curPad.style === 'minimal' ? 'selected' : ''}>Icon + Label Only</option>
                    <option value="blank" ${curPad.style === 'blank' ? 'selected' : ''}>Mask / Blank Unused Slot</option>
                  </select>
                </div>
                <label style="display:flex;align-items:center;gap:6px;font-weight:600;cursor:pointer;padding-bottom:7px">
                  <input type="checkbox" id="mlrsPadLuminous" ${(curPad.luminous || (draft.luminous && draft.luminous.enabled && draft.luminous.slots)) ? 'checked' : ''}/> Glow Slot (POD)
                </label>
              </div>

              <div class="mlrs-field">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:4px;flex-wrap:wrap">
                  <label style="margin:0">Button Icon Library</label>
                  <div class="mlrs-pill-group">
                    <button type="button" class="mlrs-btn ${iconTab === 'room' ? 'active-tab' : ''}" style="padding:3px 7px;font-size:11px" id="mlrsTabRoom">Rooms</button>
                    <button type="button" class="mlrs-btn ${iconTab === 'device' ? 'active-tab' : ''}" style="padding:3px 7px;font-size:11px" id="mlrsTabDev">Smart Home (${Object.values(Cat.FACIA_ICONS).filter(x => x.group === 'device').length})</button>
                    <button type="button" class="mlrs-btn ${iconTab === 'repo' ? 'active-tab' : ''}" style="padding:3px 8px;font-size:11px" id="mlrsTabRepo">&#127760; 200k+ Icon Repos</button>
                  </div>
                </div>

                ${iconTab === 'repo' ? `
                  <div class="mlrs-box-sub" style="margin-bottom:6px;border-left:3px solid #1e3a8a">
                    <div style="font-size:10.5px;color:var(--mlrs-muted-fg);margin-bottom:5px;line-height:1.35">
                      Search live open-source repositories (<b>Home Assistant MDI</b>, <b>Lucide</b>, <b>Tabler</b>, <b>Phosphor Bold/Fill</b>) &mdash; clicked icons embed offline into your stencil SVG!
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1.15fr auto;gap:5px;margin-bottom:6px">
                      <select class="mlrs-select" id="mlrsRepoPackSel" style="padding:4px 6px;font-size:11px">
                        <option value="mdi,lucide,tabler,ph" ${extIconPack === 'mdi,lucide,tabler,ph' ? 'selected' : ''}>All Smart Packs</option>
                        <option value="mdi" ${extIconPack === 'mdi' ? 'selected' : ''}>HA Material (mdi:)</option>
                        <option value="lucide" ${extIconPack === 'lucide' ? 'selected' : ''}>Lucide Crisp Line</option>
                        <option value="tabler" ${extIconPack === 'tabler' ? 'selected' : ''}>Tabler 2px Stroke</option>
                        <option value="ph" ${extIconPack === 'ph' ? 'selected' : ''}>Phosphor Solid/Fill</option>
                        <option value="solar" ${extIconPack === 'solar' ? 'selected' : ''}>Solar Bold/Duotone</option>
                      </select>
                      <input type="text" class="mlrs-input" id="mlrsRepoSearchInp" placeholder="e.g. garage, kettle, vacuum, dog..." value="${extIconQuery.replace(/"/g, '&quot;')}" style="padding:4px 7px;font-size:11.5px"/>
                      <button type="button" class="mlrs-btn primary" id="mlrsRepoSearchBtn" style="padding:4px 9px;font-size:11.5px">${extIconLoading ? '...' : 'Find'}</button>
                    </div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px">
                      ${['garage','gate','roller-shade','curtains','awning','fan','heat-pump','fireplace','radiator','kettle','coffee-maker','robot-vacuum','fridge','washer','sprinkler','mower','speaker','projector','chandelier','floor-lamp','lock-smart','cctv','heart-pulse','paw'].map(q =>
                        `<button type="button" class="mlrs-btn" data-repo-quick="${q}" style="padding:1px 6px;font-size:10px">${q}</button>`
                      ).join('')}
                    </div>
                    ${(curPad.iconPos === 'both') ? `
                      <label style="display:flex;align-items:center;gap:5px;font-size:10.5px;margin-bottom:5px;cursor:pointer">
                        <input type="checkbox" id="mlrsRepoToEndChk" ${extIconApplyToEnd ? 'checked' : ''}/> Apply clicked repo icon to <b>Right / Far-End Secondary Icon</b>
                      </label>
                    ` : ''}
                    ${extIconResults.length ? `
                      <div class="mlrs-icon-grid" id="mlrsRepoGrid" style="max-height:235px;overflow-y:auto;padding:2px">
                        ${extIconResults.map((ri, idx) => `
                          <button type="button" class="mlrs-icon-cell ${curPad.icon === ri.fullName ? 'sel' : ''}" data-repo-idx="${idx}" title="${ri.fullName}">
                            <svg viewBox="0 0 ${ri.vb} ${ri.vb}" width="19" height="19">${ri.body}</svg>
                          </button>
                        `).join('')}
                      </div>
                    ` : `<div style="font-size:10.5px;color:var(--mlrs-muted-fg);text-align:center;padding:8px 4px">${extIconLoading ? 'Searching Iconify open repositories&hellip;' : 'Click any quick tag above or type a device/activity name and press Enter!'}</div>`}
                  </div>
                ` : `
                  <div class="mlrs-icon-grid" id="mlrsIconGrid">
                    ${iconEntries.map(([k, ic]) => `
                      <button type="button" class="mlrs-icon-cell ${(curPad.icon || 'none') === k ? 'sel' : ''}" data-ico="${k}" title="${ic.name}">
                        ${ic.svg ? `<svg viewBox="0 0 24 24" width="18" height="18">${ic.svg}</svg>` : '<span style="font-size:10px;color:var(--mlrs-muted-fg)">None</span>'}
                      </button>
                    `).join('')}
                  </div>
                `}
              </div>
              </div>
            </div>
          </div>

          <div class="mlrs-footer ${opts.initialWorkflow === 'export_pod' ? 'mlrs-tour-focus' : ''}" style="position:relative">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <div style="position:relative">
                <button type="button" class="mlrs-btn ${(showExportDrawer || opts.initialWorkflow === 'export_pod') ? 'active-tab' : ''}" id="mlrsToggleExportDrawerBtn" style="font-weight:700">\u{1F5A8}\uFE0F Print, SVG &amp; QR Share \u25B4</button>
                <div style="${(showExportDrawer || opts.initialWorkflow === 'export_pod') ? 'display:flex' : 'display:none'};position:absolute;bottom:calc(100% + 8px);left:0;background:var(--mlrs-bg);border:1.5px solid #0369a1;border-radius:12px;padding:10px;box-shadow:0 12px 32px rgba(15,23,42,0.22);flex-direction:column;gap:6px;min-width:240px;z-index:40">
                  <button type="button" class="mlrs-btn" id="mlrsPrintBtn" style="justify-content:flex-start">\u{1F5A8}\uFE0F Print 1:1 Stencil Cut Sheet</button>
                  <button type="button" class="mlrs-btn" id="mlrsDlSvgBtn" style="justify-content:flex-start">\u2B07\uFE0F Download 1:1 Vector SVG</button>
                  <button type="button" class="mlrs-btn" id="mlrsDlPodBtn" style="justify-content:flex-start">\u{1F4E6} Download POD Order JSON</button>
                  <button type="button" class="mlrs-btn" id="mlrsPublishQrBtn" style="justify-content:flex-start;border-color:#059669;background:#ecfdf5;color:#065f46;font-weight:700">\u{1F4F1} Publish Phone/Tablet QR Remote</button>
                </div>
              </div>
              ${isEditingExistingCustom ? `<button type="button" class="mlrs-btn" id="mlrsSaveCopyBtn">Duplicate</button><button type="button" class="mlrs-btn danger-outline" id="mlrsDeleteCustomBtn">Delete</button>` : ''}
            </div>
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
              ${mode === 'edit'
                ? `<button type="button" class="mlrs-btn" id="mlrsFooterNextTestBtn" style="padding:7px 14px;font-weight:800;border-color:#1e3a8a;color:#1e3a8a">Next: \u{1F9EA} Test Stencil &rarr;</button>`
                : `<button type="button" class="mlrs-btn" id="mlrsFooterBackEditBtn" style="padding:7px 14px;font-weight:700">&larr; Back to Edit Stencil</button>`}
              <button type="button" class="mlrs-btn primary" id="mlrsDeployBtn" style="padding:8px 18px;font-weight:800;font-size:13px">${isEditingExistingCustom ? '\u2705 Save Updated Stencil' : '\u2705 Save &amp; Apply Stencil'}</button>
            </div>
          </div>
        </div>
      `;

      const stageBox = backdrop.querySelector('#mlrsCanvasStage');
      const refreshStageOnly = () => {
        mountInteractiveStage(stageBox, {
          model, hexId, uid: 'facia_editor_svg', maxHeight: mode === 'test' ? (isFullscreen ? 'min(56vh, 520px)' : 'min(48vh, 430px)') : (isFullscreen ? 'min(68vh, 640px)' : 'min(58vh, 510px)'),
          squareHeight: isFullscreen ? 'min(70vh, 720px)' : 'min(56vh, 500px)',
          facia: draft, touchZones: tz, calibration: cal, activeZone,
          editMode: mode === 'edit', selectedPadKey: mode === 'edit' ? selectedPadKey : null,
          luminousPreview, pinTouchPuck: (mode === 'test' && pinTouchPuck), stepState,
          onSelectPad: (pk) => { selectedPadKey = pk; renderModal(); },
          onZoneChange: (z) => { activeZone = z; },
          onAction: (act, val, z, customMsg, meta) => {
            const padIdEv = (meta && meta.padKey) || selectedPadKey || String(act || 'slot');
            const padCfg = (draft.pads && draft.pads[padIdEv]) || {};
            const friendlySlot = padCfg.label ? `${padCfg.label} (${padIdEv})` : padIdEv;
            const gestTag = ((meta && meta.gesture) ? String(meta.gesture) : 'tap').toUpperCase();
            const valFmt = (val !== undefined && val !== null && val !== '') ? String(val) : 'TRIG';
            testedSlotsMap.set(padIdEv, `${act}=${valFmt}`);
            const stamp = new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
            const txModeTag = testLiveTxEnabled ? '\u{1F4E1} LIVE TX' : '\u{1F512} SANDBOX';
            lastTestReadout = `${txModeTag} [${friendlySlot}] \u2022 ${gestTag} \u2192 ${customMsg || (act + '(' + valFmt + ')')} (Zone ${z})`;
            testLogEntries.unshift({ stamp, slot: friendlySlot, gest: gestTag, summary: customMsg || `${act}=${valFmt} (Z${z})`, live: testLiveTxEnabled });
            while (testLogEntries.length > 6) testLogEntries.pop();

            const b = backdrop.querySelector('#mlrsTestBanner');
            if (b) {
              b.textContent = lastTestReadout;
              b.style.borderColor = testLiveTxEnabled ? '#059669' : '#1e3a8a';
              b.style.background = testLiveTxEnabled ? '#ecfdf5' : '#eff6ff';
              b.style.color = testLiveTxEnabled ? '#065f46' : '#5b21b6';
            }
            updateSingleTestBenchDom();
            if (!testLiveTxEnabled) return;
            const pKeyTest = (meta && meta.padKey) || act;
            const livePad = (draft && draft.pads && draft.pads[pKeyTest]) || null;
            const liveHp = livePad && livePad.hubPlumb;
            if (liveHp && liveHp.fn && liveHp.fn !== 'default' && Array.isArray(liveHp.targets) && liveHp.targets.length > 0) {
              const fn = liveHp.fn;
              let bodyObj = null;
              if (fn === 'toggle') {
                liveToggleMem[pKeyTest] = !liveToggleMem[pKeyTest];
                bodyObj = { status: liveToggleMem[pKeyTest] ? 'ON' : 'OFF' };
              } else if (fn === 'on') {
                liveToggleMem[pKeyTest] = true;
                bodyObj = { status: 'ON' };
              } else if (fn === 'off') {
                liveToggleMem[pKeyTest] = false;
                bodyObj = { status: 'OFF' };
              } else if (fn === 'white') {
                bodyObj = { status: 'ON', command: 'set_white' };
              } else if (fn === 'night') {
                bodyObj = { command: 'night_mode' };
              } else if (fn === 'brightness') {
                bodyObj = { status: 'ON', level: Math.max(0, Math.min(100, Math.round(Number(val ?? 100)))) };
              } else if (fn === 'hue') {
                const hDeg = Number(val ?? 0) > 100 ? Math.round(Number(val)) % 360 : Math.round((Math.max(0, Math.min(100, Number(val ?? 0))) * 359) / 100);
                bodyObj = { status: 'ON', hue: hDeg };
              } else if (fn === 'saturation') {
                const sPct = Math.max(0, Math.min(100, Math.round(Number(val ?? 100))));
                bodyObj = sPct <= 3 ? { status: 'ON', command: 'set_white' } : { status: 'ON', saturation: sPct };
              } else if (fn === 'cct') {
                const cPct = Math.max(0, Math.min(100, Math.round(Number(val ?? 50))));
                bodyObj = { status: 'ON', temperature: cPct };
              }
              if (bodyObj) {
                liveHp.targets.forEach(t => {
                  const devId = Number(t.device_id);
                  const rType = t.remote_type || 'fut089';
                  const grpId = Number(t.group_id ?? 1);
                  if (devId > 0) {
                    fetch(`${hubBase || ''}/gateways/${devId}/${rType}/${grpId}`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(bodyObj)
                    }).catch(() => {});
                  }
                });
                const bEl = backdrop.querySelector('#mlrsTestBanner');
                if (bEl) bEl.textContent = `⚡ Live Plumbed TX [${pKeyTest} -> ${liveHp.targets.length} zone(s)]: ${JSON.stringify(bodyObj)}`;
                return;
              }
            }
            if (typeof opts.onTestAction === 'function') opts.onTestAction(act, val, z, meta);
          }
        });
        const b = backdrop.querySelector('#mlrsTestBanner');
        if (b) b.textContent = lastTestReadout;
        updateSingleTestBenchDom();
        if (typeof refreshTourState === 'function') refreshTourState();
      };

      function updateSingleTestBenchDom() {
        const hostCol = stageBox && stageBox.parentElement;
        if (!hostCol) return;
        let benchEl = backdrop.querySelector('#mlrsSingleTestBench');
        if (mode !== 'test') {
          if (benchEl) benchEl.remove();
          return;
        }
        if (!benchEl) {
          benchEl = document.createElement('div');
          benchEl.id = 'mlrsSingleTestBench';
          benchEl.style.cssText = 'margin-top:8px;width:100%;background:var(--mlrs-bg);border:1.5px solid #1e3a8a;border-radius:10px;padding:9px 11px;box-shadow:0 3px 10px rgba(30, 64, 175,0.10);font-size:11.5px;';
          hostCol.appendChild(benchEl);
        }
        const slotStats = countConfiguredStencilSlots(baseModel, draft, tz, Cat);
        const activeKeys = slotStats.keys;
        const hitCount = activeKeys.filter(k => testedSlotsMap.has(k)).length;
        const pct = activeKeys.length ? Math.round((hitCount / activeKeys.length) * 100) : 100;

        benchEl.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <div style="font-weight:800;color:#5b21b6">\u{1F9EA} Single-Stencil Test Bench \u2014 Verified <b>${hitCount} / ${activeKeys.length}</b> Slots (${pct}%)</div>
            <div style="display:flex;gap:5px;align-items:center">
              <button type="button" class="mlrs-btn" id="mlrsToggleLiveTxBtn" style="padding:2px 8px;font-size:10.5px;font-weight:800;${testLiveTxEnabled ? 'background:#059669;border-color:#059669;color:#fff;' : 'background:#eff6ff;border-color:#1e3a8a;color:#5b21b6;'}" title="Toggle between isolated dry-run testing and live RF / 3D stage command firing">
                ${testLiveTxEnabled ? '\u{1F4E1} Live Hardware / 3D TX: ON' : '\u{1F512} Sandbox Dry-Run (Safe)'}
              </button>
              <button type="button" class="mlrs-btn" id="mlrsResetTestCovBtn" style="padding:2px 7px;font-size:10.5px">\u21BA Reset</button>
              
            </div>
          </div>
          <div style="height:5px;background:var(--mlrs-muted);border-radius:999px;overflow:hidden;margin-bottom:7px">
            <div style="height:100%;width:${pct}%;background:${pct === 100 ? '#059669' : '#1e3a8a'};transition:width .18s"></div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;max-height:66px;overflow-y:auto;margin-bottom:6px">
            ${activeKeys.map(k => {
              const p = (draft.pads && draft.pads[k]) || {};
              const lbl = p.label || k;
              const hit = testedSlotsMap.get(k);
              return `<span data-jump-edit-slot="${k}" title="Click to edit ${k} (${hit || 'not tested yet'})" style="cursor:pointer;padding:2px 6px;border-radius:6px;font-size:10px;font-weight:700;border:1px solid ${hit ? '#10b981' : 'var(--mlrs-border)'};background:${hit ? '#ecfdf5' : 'var(--mlrs-muted)'};color:${hit ? '#065f46' : 'var(--mlrs-muted-fg)'}">
                ${hit ? '\u2705' : '\u26AA'} ${lbl}
              </span>`;
            }).join('')}
          </div>
          <div style="background:#0f172a;color:#e2e8f0;border-radius:7px;padding:6px 8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;max-height:74px;overflow-y:auto">
            ${testLogEntries.length === 0
              ? '<div style="color:#94a3b8">\u{1F446} Tap buttons, hold 0.6s, or scrub any segmented ring/bar slider above to verify your new stencil!</div>'
              : testLogEntries.map(e => `<div><span style="color:#64748b">${e.stamp}</span> <span style="color:${e.live ? '#34d399' : '#c084fc'};font-weight:700">[${e.gest}]</span> <b style="color:#f8fafc">${e.slot}</b> &rarr; <span style="color:#38bdf8">${e.summary}</span></div>`).join('')}
          </div>
        `;

        const txBtn = benchEl.querySelector('#mlrsToggleLiveTxBtn');
        if (txBtn) txBtn.onclick = () => { testLiveTxEnabled = !testLiveTxEnabled; updateSingleTestBenchDom(); };
        const rstBtn = benchEl.querySelector('#mlrsResetTestCovBtn');
        if (rstBtn) rstBtn.onclick = () => { testedSlotsMap.clear(); testLogEntries.length = 0; updateSingleTestBenchDom(); };
        const backBtn = benchEl.querySelector('#mlrsBackToDesignBtn');
        if (backBtn) backBtn.onclick = () => { mode = 'edit'; renderModal(); };
        benchEl.querySelectorAll('[data-jump-edit-slot]').forEach(sp => {
          sp.onclick = () => {
            selectedPadKey = sp.getAttribute('data-jump-edit-slot');
            mode = 'edit';
            renderModal();
          };
        });
      }
      refreshStageOnly();

      // Mode & Close buttons
      const pinChk = backdrop.querySelector('#mlrsPinPuckChk');
      if (pinChk) pinChk.onchange = (e) => { pinTouchPuck = e.target.checked; refreshStageOnly(); };
      backdrop.querySelector('#mlrsModeEdit').onclick = () => { mode = 'edit'; renderModal(); };
      backdrop.querySelector('#mlrsModeTest').onclick = () => { mode = 'test'; lastTestReadout = 'Tap any multi-function device button to cycle steps (1→6), or Hold 0.6s to toggle ON/OFF!'; renderModal(); };
      backdrop.querySelector('#mlrsCloseBtn').onclick = () => backdrop.remove();
      if (!Array.isArray(backdrop._hubAliases) && !backdrop._hubAliasesLoading) {
        backdrop._hubAliasesLoading = true;
        fetch(`${hubBase || ''}/aliases`)
          .then(r => r.ok ? r.json() : null)
          .then(data => {
            const rawList = Array.isArray(data) ? data : (Array.isArray(data && data.aliases) ? data.aliases : []);
            backdrop._hubAliases = rawList
              .filter(a => a && a.alias && a.device_id)
              .map(a => ({
                id: a.id,
                alias: String(a.alias),
                device_id: Number(a.device_id),
                device_type: String(a.device_type || 'fut089'),
                group_id: Number(a.group_id ?? 1)
              }));
            renderModal();
          })
          .catch(() => {});
      }
      const cleanClose = () => {
        if (wipAutoSaveTimer) { clearTimeout(wipAutoSaveTimer); wipAutoSaveTimer = null; }
        if (wipHasEdits) { commitWipSnapshotNow(true); }
        document.removeEventListener('fullscreenchange', onFsChange);
        if (document.fullscreenElement === backdrop && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        backdrop.remove();
      };

      if (!backdrop._autoSaveDelegated) {
        backdrop._autoSaveDelegated = true;
        const onAnyEdit = (ev) => {
          const t = ev.target;
          if (!t || t.id === 'mlrsSwitchBaseHwSel' || t.id === 'mlrsResumeWipSel' || t.id === 'mlrsRepoSearchInp') return;
          if (mode === 'edit') scheduleWipAutoSave();
        };
        backdrop.addEventListener('input', onAnyEdit);
        backdrop.addEventListener('change', onAnyEdit);
      }

      backdrop.querySelectorAll('[data-left-tab]').forEach(tb => {
        tb.onclick = () => { leftPanelTab = tb.getAttribute('data-left-tab'); renderModal(); };
      });
      backdrop.querySelectorAll('[data-right-tab]').forEach(tb => {
        tb.onclick = () => { rightSlotTab = tb.getAttribute('data-right-tab'); renderModal(); };
      });
      const advToggleBtn = backdrop.querySelector('#mlrsToggleAdvBarBtn');
      if (advToggleBtn) advToggleBtn.onclick = () => { showAdvRelayBar = !showAdvRelayBar; renderModal(); };
      const expToggleBtn = backdrop.querySelector('#mlrsToggleExportDrawerBtn');
      if (expToggleBtn) expToggleBtn.onclick = () => { showExportDrawer = !showExportDrawer; renderModal(); };

      const ftrNextTest = backdrop.querySelector('#mlrsFooterNextTestBtn');
      if (ftrNextTest) ftrNextTest.onclick = () => { mode = 'test'; lastTestReadout = 'Tap buttons, hold 0.6s, or scrub sliders to test your stencil!'; renderModal(); };
      const ftrBackEdit = backdrop.querySelector('#mlrsFooterBackEditBtn');
      if (ftrBackEdit) ftrBackEdit.onclick = () => { mode = 'edit'; renderModal(); };

      const tplSel = backdrop.querySelector('#mlrsStarterTemplateSel');
      if (tplSel) {
        tplSel.onchange = (e) => {
          const v = e.target.value;
          if (!v) return;
          if (v === '__bare__') {
            tz = normalizeTouchZones(null);
            Object.keys(draft).forEach(k => { delete draft[k]; });
            Object.assign(draft, {
              v: 2, enabled: true,
              theme: baseModel.finish === 'black' ? 'matte_black' : 'pure_white',
              monochrome: false, bgPattern: 'clean', sliderStyle: 'factory',
              defaultPadStyle: 'keycap', hideLogo: false, showLedPinhole: true,
              panelTitle: '', material: 'matte_vinyl_peelable', colors: {}, pads: {},
              luminous: { enabled: false, border: false, header: false, slots: false }
            });
            luminousPreview = false;
            selectedPadKey = (bp.slots && bp.slots[0] && bp.slots[0].key) || 'zone_1';
            scheduleWipAutoSave();
            renderModal();
            return;
          }
          const pr = presets[Number(v)];
          if (!pr) return;
          tz = normalizeTouchZones(JSON.parse(JSON.stringify(pr.touch_zones)));
          const nextF = JSON.parse(JSON.stringify(pr.facia || {}));
          Object.keys(draft).forEach(k => { delete draft[k]; });
          Object.assign(draft, {
            v: 2, enabled: true,
            theme: baseModel.finish === 'black' ? 'matte_black' : 'pure_white',
            monochrome: false, bgPattern: 'clean', sliderStyle: 'factory',
            defaultPadStyle: 'keycap', hideLogo: true, showLedPinhole: true,
            panelTitle: '', material: 'matte_vinyl_peelable', colors: {}, pads: {}
          }, nextF, { enabled: true });
          if (draft.bgImage && draft.bgImage.presetId && Cat.buildDynamicFaciaArtwork) {
            applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          }
          selectedPadKey = Object.keys(draft.pads || {})[0] || selectedPadKey;
          scheduleWipAutoSave();
          renderModal();
        };
      }

      const prevSlotBtn = backdrop.querySelector('#mlrsPrevSlotBtn');
      const nextSlotBtn = backdrop.querySelector('#mlrsNextSlotBtn');
      if (prevSlotBtn || nextSlotBtn) {
        const stepSlot = (dir) => {
          const slotList = countConfiguredStencilSlots(baseModel, draft, tz, Cat).keys;
          if (!slotList.length) return;
          const curIdx = Math.max(0, slotList.indexOf(selectedPadKey));
          selectedPadKey = slotList[(curIdx + dir + slotList.length) % slotList.length];
          renderModal();
        };
        if (prevSlotBtn) prevSlotBtn.onclick = () => stepSlot(-1);
        if (nextSlotBtn) nextSlotBtn.onclick = () => stepSlot(1);
      }

      // Auto-create initial WIP draft record on open if user edited or started a new stencil
      const topWipHubBtn = backdrop.querySelector('#mlrsOpenWipGalleryTopBtn');
      if (topWipHubBtn) {
        topWipHubBtn.onclick = () => {
          cleanClose();
          openWipDraftsManager(opts);
        };
      }

      const hwSwitchSel = backdrop.querySelector('#mlrsSwitchBaseHwSel');
      if (hwSwitchSel) {
        hwSwitchSel.onchange = (e) => {
          const nextHw = e.target.value;
          if (!nextHw || nextHw === baseModel.id) return;
          cleanClose();
          openFaciaDesigner(Object.assign({}, opts, {
            model: nextHw,
            remoteName: `${nextHw} ${customModelName.replace(new RegExp('^' + baseModel.id + '\\s*', 'i'), '').trim() || 'Stencil'}`.trim(),
            draftId: null,
            facia: { v: 2, enabled: true, theme: draft.theme, panelTitle: draft.panelTitle, luminous: draft.luminous, pads: {} },
            touchZones: null
          }));
        };
      }
      backdrop.querySelector('#mlrsCloseBtn').onclick = cleanClose;
      { const cb = backdrop.querySelector('#mlrsCancelBtn'); if (cb) cb.onclick = cleanClose; }

      const fb = backdrop.querySelector('#mlrsFullBtn');
      if (fb) {
        fb.onclick = async () => {
          const currentlyFs = isFullscreen || (document.fullscreenElement === backdrop);
          if (!currentlyFs) {
            isFullscreen = true;
            backdrop.classList.add('mlrs-backdrop-fs');
            if (backdrop.requestFullscreen) {
              try { await backdrop.requestFullscreen(); } catch (_) {}
            }
          } else {
            isFullscreen = false;
            backdrop.classList.remove('mlrs-backdrop-fs');
            if (document.fullscreenElement && document.exitFullscreen) {
              try { await document.exitFullscreen(); } catch (_) {}
            }
          }
          renderModal();
        };
      }
      const gb = backdrop.querySelector('#mlrsOpenGestBtn');
      if (gb && typeof opts.onOpenGestures === 'function') {
        gb.onclick = () => { backdrop.remove(); opts.onOpenGestures(); };
      }
      const tourBox = backdrop.querySelector('#mlrsStudioTourMount');
      if (tourBox) {
        const hasSegSurfaces = panelSurfaces.length > 0;
        const hasBothRingAndBar = panelSurfaces.some(p => p.type === 'ring') && panelSurfaces.some(p => p.type !== 'ring');
        const surfFriendlyList = panelSurfaces.map(ps =>
          ps.surf === 'hue_ring' ? (ps.type === 'ring' ? 'Colour Ring' : 'Top Colour Strip')
          : ps.surf === 'cct_bar' ? 'CCT Strip'
          : ps.surf === 'sat_bar' ? 'Left Touch Bar' : 'Dimmer Bar'
        );
        const primarySurfLabel = surfFriendlyList[0] || 'Button Pad';

        const tourCtrl = mountShowcaseTour(tourBox, {
          tourId: 'stencil_build_path_v5',
          scopeEl: backdrop,
          steps: [
            {
              title: `Step 1 (${baseModel.id}) \u2014 Name Your Custom Stencil & Pick Starting Point`,
              hintShort: 'Edit Custom Remote Name above or click Start Bare & Next',
              targetSelector: '#mlrsTourStepIdentity',
              isComplete: () => step1Confirmed,
              body: `You are editing <b>${baseModel.id}</b> (${surfFriendlyList.length ? 'supports splitting: <b>' + surfFriendlyList.join(' + ') + '</b>' : 'discrete button pads'}). ` +
                    (!hasBothRingAndBar ? `<i>Tip: Want to test <b>both</b> a 360\u00b0 Arc Slider and a Straight Bar Slider together? Close &amp; pick <b>B8</b> or <b>B0</b>, or <a href="#" id="mlrsSwitchToB8Link" style="color:var(--mlrs-primary);font-weight:700;text-decoration:underline">click here to switch this session to B8 Showcase</a>!</i> ` : '') +
                    `Otherwise type a <b>Custom Remote Name</b> above (keep <b>Assign to ${hexId}</b> ticked) or click <b>\u2705 Start Bare &amp; Next \u25B6</b>.`,
              actionLabel: '\u2705 Start Bare & Go to Step 2 \u25B6',
              onAction: () => {
                step1Confirmed = true;
                tz = normalizeTouchZones(null);
                draft.pads = {};
                selectedPadKey = (bp.slots && bp.slots[0] && bp.slots[0].key) || 'zone_1';
                localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '1');
                renderModal();
              }
            },
            {
              title: hasSegSurfaces ? `Step 2 \u2014 Split ${baseModel.id}'s ${primarySurfLabel} Into Segments` : `Step 2 \u2014 Select a Button Pad on ${baseModel.id}`,
              hintShort: hasSegSurfaces ? `Tick ${primarySurfLabel} in Section 1 (left)` : 'Click a button on the center remote',
              targetSelector: '#mlrsCanvasStage',
              onEnter: () => { if (hasSegSurfaces && rightSlotTab !== 'behaviour') { rightSlotTab = 'behaviour'; renderModal(); } },
              isComplete: () => !hasSegSurfaces || Object.values(tz || {}).some(s => Boolean(s && s.enabled)),
              body: hasSegSurfaces
                ? `In the highlighted <b>1. Segment Wheels &amp; Bars</b> box on the left, tick <b>${surfFriendlyList.join('</b> or <b>')}</b> and choose how many segments (2\u20138) to create.`
                : `<b>${baseModel.id}</b> uses dedicated buttons rather than continuous sliders \u2014 click any button pad on the center faceplate to configure it.`,
              actionLabel: hasSegSurfaces ? `\u26A1 Split ${primarySurfLabel} & Next \u25B6` : 'Select Pad #1 & Next \u25B6',
              onAction: () => {
                if (hasSegSurfaces) {
                  const sk = panelSurfaces[0].surf;
                  tz[sk].enabled = true;
                  tz[sk].segments = sk === 'hue_ring' ? 4 : 2;
                  selectedPadKey = sk === 'hue_ring' ? 'hue_seg_1' : (sk.split('_')[0] + '_seg_1');
                }
                localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '2');
                mode = 'edit';
                renderModal();
              }
            },
            {
              title: 'Step 3 \u2014 Choose Tap/Toggle, Step-Cycle, or X\u2013Y% Variable Slider',
              hintShort: 'Pick a mode pill + Dot Pitch / Arrows on the right',
              targetSelector: '#mlrsTourStepBehaviour',
              onEnter: () => {
                if (rightSlotTab !== 'behaviour') { rightSlotTab = 'behaviour'; renderModal(); }
                const activeSurf = panelSurfaces.find(ps => tz[ps.surf] && tz[ps.surf].enabled);
                if (activeSurf && !/^(hue|sat|bri|cct)_seg_/.test(selectedPadKey)) {
                  const sk = activeSurf.surf;
                  selectedPadKey = sk === 'hue_ring' ? 'hue_seg_1' : (sk.split('_')[0] + '_seg_1');
                  renderModal();
                }
              },
              isComplete: () => Object.values(draft.pads || {}).some(p => Boolean(p && (p.segmentMode === 'slider' || (p.multifunc && p.multifunc.enabled)))),
              body: hasSegSurfaces
                ? 'In the highlighted <b>Slot Function</b> card (right), click <b>\uD83C\uDF9A\uFE0F X\u2013Y% Slider</b> to set custom <b>Start/End %</b> (e.g. <code>100 \u2192 0</code>), <b>Dot Pitch (mm)</b>, and <b>Track End Arrows</b> \u2014 or pick <b>\uD83D\uDD22 Step Cycle</b>!'
                : 'In the highlighted <b>Slot Function</b> card (right), click <b>\uD83D\uDD22 Step Cycle</b> (tap steps 1\u2192N, hold = OFF) or <b>\uD83D\uDD18 Tap / Toggle</b>.',
              actionLabel: hasSegSurfaces ? '\uD83C\uDF9A\uFE0F Set 100\u21920% Slider & Next \u25B6' : '\uD83D\uDD22 Set 5-Step Cycle & Next \u25B6',
              onAction: () => {
                if (hasSegSurfaces) {
                  if (!Object.values(tz).some(s => s && s.enabled)) {
                    const sk = panelSurfaces[0].surf;
                    tz[sk].enabled = true; tz[sk].segments = sk === 'hue_ring' ? 4 : 2;
                    selectedPadKey = sk === 'hue_ring' ? 'hue_seg_1' : (sk.split('_')[0] + '_seg_1');
                  }
                  const p = ensurePad();
                  p.segmentMode = 'slider'; p.sliderMin = 100; p.sliderMax = 0; p.sliderPitch = 2.2; p.sliderArrows = 'chevron';
                } else {
                  const p = ensurePad();
                  p.multifunc = { enabled: true, steps: 5, unit: 'Spd' };
                }
                localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '3');
                renderModal();
              }
            },
            {
              title: 'Step 4 \u2014 Set Main/Sub Text & Left / Right / Dual Icons',
              hintShort: 'Type Main Label + pick Left, Right, or Dual Icons',
              targetSelector: '#mlrsTourStepTypography',
              onEnter: () => { if (rightSlotTab !== 'label') { rightSlotTab = 'label'; renderModal(); } },
              isComplete: () => {
                const p = draft.pads && draft.pads[selectedPadKey];
                return Boolean(p && p.label && p.icon && p.icon !== 'none');
              },
              body: 'In the highlighted <b>Labels &amp; Icon Placement</b> section (right), enter <b>Main + Sub Labels</b> and place icons to the <b>Left</b>, <b>Right</b>, or <b>Dual (Left &amp; Right Ends)</b> so text stays centered.',
              actionLabel: '\u2194\uFE0F Demo Dual Icons & Next \u25B6',
              onAction: () => {
                const p = ensurePad();
                p.label = p.label || 'Blinds'; p.sublabel = p.sublabel || '100\u21920% Slide';
                p.iconPos = 'both'; p.icon = 'blinds'; p.iconEnd = 'sun';
                localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '4');
                renderModal();
              }
            },
            {
              title: 'Step 5 \u2014 Preview Nighttime Luminous Ink & Scrub Live',
              hintShort: 'Click Test in Dark or 2. Interactive Test',
              targetSelector: '#mlrsTourStepLuminous',
              onEnter: () => { if (leftPanelTab !== 'artwork') { leftPanelTab = 'artwork'; renderModal(); } },
              isComplete: () => Boolean(luminousPreview || mode === 'test' || (draft.luminous && draft.luminous.enabled)),
              body: 'Tick <b>Luminous Glow Ink</b> in the highlighted box and click <b>\uD83C\uDF19 Test in Dark</b> to see how Strontium Aluminate glows at night \u2014 and try <b>2. Interactive Test</b> at the top to scrub your slider live!',
              actionLabel: '\uD83C\uDF19 Preview Night Glow & Next \u25B6',
              onAction: () => {
                luminousPreview = true;
                draft.luminous = Object.assign({ enabled: true, border: true, header: true, slots: false }, draft.luminous || {}, { enabled: true, border: true });
                localStorage.setItem('mlrs_tour_stencil_build_path_v5_idx', '5');
                renderModal();
              }
            },
            {
              title: 'Step 6 \u2014 Save Stencil & Map Real HA / Homebridge Devices',
              hintShort: 'Click Create / Update Custom Remote at bottom-right',
              targetSelector: '#mlrsDeployBtn',
              isComplete: () => false,
              body: `Click the highlighted <b>${isEditingExistingCustom ? 'Update Custom Remote' : '+ Create Custom Remote'}</b> button at the bottom-right! That attaches this stencil to <b>${hexId}</b> and returns you to the Visual Mapper to bind lights, blinds, fans, or scenes.`,
              actionLabel: '\uD83D\uDCBE Save & Return to Mapper',
              onAction: () => backdrop.querySelector('#mlrsDeployBtn')?.click()
            }
          ]
        });
        const switchB8Link = backdrop.querySelector('#mlrsSwitchToB8Link');
        if (switchB8Link) {
          switchB8Link.onclick = (ev) => {
            ev.preventDefault();
            backdrop.remove();
            const b8Mod = Cat.MODELS.find(m => m.id === 'CUST_B8_SLIDER_SHOWCASE') || Cat.MODELS.find(m => m.id === 'B8');
            if (b8Mod) openFaciaDesigner(Object.assign({}, opts, { model: b8Mod, remoteName: 'B8 Hybrid Slider Showcase', bindRemoteByDefault: false }));
          };
        }
        refreshTourState = tourCtrl ? tourCtrl.refresh : null;
      }
      { const cb = backdrop.querySelector('#mlrsCancelBtn'); if (cb) cb.onclick = cleanClose; }

      const openCrysBtn = backdrop.querySelector('#mlrsOpenCrystalPickerBtn');
      if (openCrysBtn) {
        openCrysBtn.onclick = () => {
          const slDef = bp.slots.find(sl => sl.key === selectedPadKey);
          const isPush = Boolean(/^(btn_|center_|zone_|stk_)/i.test(String(selectedPadKey || '')) || (slDef && !slDef.surf && ['circle','rect','rocker'].includes(slDef.type)));
          const isSeg = !isPush && /^(hue|bri|cct|sat)_seg_\d+$/.test(selectedPadKey);
          const isBar = !isPush && Boolean(slDef && ['vbar','hbar','ring'].includes(slDef.type));
          const slotSupportsSlider = !isPush && (isSeg || isBar);
          if (window.MiLightRemoteStudio && window.MiLightRemoteStudio.openSmartDeviceCrystalPicker) {
            window.MiLightRemoteStudio.openSmartDeviceCrystalPicker({
              platform: (opts && opts.platform) || (window.__MLRS_PLATFORM || 'ha'),
              slotKey: selectedPadKey,
              slotLabel: curPad.label || selectedPadKey,
              supportsSlider: slotSupportsSlider,
              currentBind: curPad.smartBind || null,
              fetchTargets: opts && opts.fetchSmartTargets,
              foldExternalDevices: opts && opts.foldExternalDevices,
              onTestRule: opts && opts.onTestSmartRule,
              onApply: async (selection) => {
                const pObj = ensurePad(selectedPadKey);
                pObj.smartBind = selection;
                if (selection.autoLabel && !pObj.label) pObj.label = selection.autoLabel;
                if (selection.autoSublabel) { pObj.sublabel = selection.autoSublabel; pObj.hideSublabel = false; }
                if (selection.autoIcon && (!pObj.icon || pObj.icon === 'none')) pObj.icon = selection.autoIcon;
                if (selection.behaviorMode === 'slider_range' && slotSupportsSlider) {
                  pObj.segmentMode = 'slider';
                  pObj.sliderMin = selection.minVal;
                  pObj.sliderMax = selection.maxVal;
                } else if (selection.behaviorMode === 'step_cycle') {
                  pObj.multifunction = { enabled: true, steps: selection.steps || 6, unit: selection.unit || '%' };
                  if (pObj.segmentMode === 'slider') pObj.segmentMode = 'button';
                }
                const anyMulti = Object.values(draft.pads || {}).some(pd => pd && pd.smartBind && pd.smartBind.gesture && pd.smartBind.gesture !== 'single');
                draft.virtual_only = anyMulti;
                draft.managed_by = 'smarthome';
                if (anyMulti) {
                  draft.virtual_only_reason = 'Uses Double-Tap, Triple-Tap, or Long-Hold gestures (Web/QR Virtual Remote Only)';
                } else {
                  delete draft.virtual_only_reason;
                }
                if (opts && typeof opts.onSaveSmartRule === 'function') {
                  await opts.onSaveSmartRule(selection, { hexId, activeZone, slotKey: selectedPadKey, draft });
                }
                renderModal();
              }
            });
          }
        };
      }
      const clrCrysBtn = backdrop.querySelector('#mlrsClearCrystalBindBtn');
      if (clrCrysBtn) {
        clrCrysBtn.onclick = () => {
          const pObj = ensurePad(selectedPadKey);
          delete pObj.smartBind;
          const anyMulti = Object.values(draft.pads || {}).some(pd => pd && pd.smartBind && pd.smartBind.gesture && pd.smartBind.gesture !== 'single');
          draft.virtual_only = anyMulti;
          if (!anyMulti) delete draft.virtual_only_reason;
          renderModal();
        };
      }
      const plumbFnEl = backdrop.querySelector('#mlrsHubPlumbFn');
      if (plumbFnEl) {
        plumbFnEl.onchange = (e) => {
          const p = ensurePad();
          const nextFn = e.target.value;
          if (nextFn === 'default') {
            delete p.hubPlumb;
          } else {
            p.hubPlumb = Object.assign({ fn: nextFn, targets: [] }, p.hubPlumb || {}, { fn: nextFn });
            if (['brightness', 'hue', 'saturation', 'cct'].includes(nextFn) && supportsSliderGlobal(selectedPadKey)) {
              p.segmentMode = 'slider';
              p.sliderGraphic = nextFn;
              p.customTrack = true;
              if (p.sliderMin === undefined) p.sliderMin = nextFn === 'brightness' ? 5 : 0;
              if (p.sliderMax === undefined) p.sliderMax = 100;
            }
          }
          renderModal();
        };
      }
      function supportsSliderGlobal(pk) {
        const sd = bp.slots.find(s => s.key === pk);
        return Boolean(/^(hue|bri|cct|sat)_seg_\d+$/.test(String(pk || '')) || (sd && (sd.type === 'vbar' || sd.type === 'hbar' || sd.type === 'ring')));
      }
      const syncPlumbCheckboxes = () => {
        const p = ensurePad();
        p.hubPlumb = p.hubPlumb || { fn: 'toggle', targets: [] };
        const chosen = [];
        backdrop.querySelectorAll('[data-plumb-target]').forEach(cb => {
          if (cb.checked) {
            chosen.push({
              device_id: Number(cb.getAttribute('data-dev')),
              device_type: cb.getAttribute('data-type') || 'fut089',
              group_id: Number(cb.getAttribute('data-grp')),
              label: cb.getAttribute('data-lbl') || ''
            });
          }
        });
        p.hubPlumb.targets = chosen;
      };
      backdrop.querySelectorAll('[data-plumb-target]').forEach(cb => {
        cb.onchange = () => { syncPlumbCheckboxes(); };
      });
      backdrop.querySelectorAll('[data-plumb-quick]').forEach(qb => {
        qb.onclick = () => {
          const kind = qb.getAttribute('data-plumb-quick');
          const aliases = Array.isArray(backdrop._hubAliases) ? backdrop._hubAliases : [];
          const p = ensurePad();
          p.hubPlumb = p.hubPlumb || { fn: 'toggle', targets: [] };
          let matchFn = () => false;
          if (kind === 'all') matchFn = () => true;
          else if (kind === 'up') matchFn = (a) => /upstairs|bed|master/i.test(a.alias) || [2, 3].includes(a.group_id);
          else if (kind === 'out') matchFn = (a) => /entrance|fence|spot|patio|garden|out/i.test(a.alias) || [6, 7, 8].includes(a.group_id);
          else if (kind === 'down') matchFn = (a) => /main|kitchen|budha|living|dining|down/i.test(a.alias) || [1, 4, 5].includes(a.group_id);
          p.hubPlumb.targets = kind === 'none' ? [] : aliases.filter(matchFn).map(a => ({
            device_id: a.device_id, device_type: a.device_type, group_id: a.group_id, label: a.alias
          }));
          renderModal();
        };
      });

      const b0ConsoleBtn = backdrop.querySelector('#mlrsLoadB0ConsolePreset');
      if (b0ConsoleBtn) {
        b0ConsoleBtn.onclick = () => {
          const aliases = Array.isArray(backdrop._hubAliases) ? backdrop._hubAliases : [];
          const pickByGroup = (grpList) => {
            const matched = aliases.filter(a => grpList.includes(Number(a.group_id)));
            if (matched.length > 0) {
              return matched.map(a => ({ device_id: a.device_id, device_type: a.device_type, group_id: a.group_id, label: a.alias }));
            }
            return grpList.map(g => ({ device_id: 0x125C, device_type: 'fut089', group_id: g, label: `Zone ${g}` }));
          };
          const zName = (g, fallback) => {
            const hit = aliases.find(a => Number(a.group_id) === g);
            if (!hit) return fallback;
            return hit.alias.replace(/\s+(Downlights|Lights|Lamps|Light|Lamp)$/i, '').trim() || hit.alias.slice(0, 10);
          };
          const downstairs = pickByGroup([1, 4, 5]);
          const upstairs   = pickByGroup([2, 3]);
          const outside    = pickByGroup([6, 7, 8]);

          tz = normalizeTouchZones({
            sat_bar:  { enabled: true, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Up Bri', 'Dn Bri'] },
            hue_ring: { enabled: true, segments: 3, offset_deg: -60, zone_mask: 65535, labels: ['Dn Hue', 'Up Hue', 'Out Hue'] },
            bri_bar:  { enabled: true, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['Up Sat', 'Dn Sat'] },
            cct_bar:  { enabled: false, segments: 2, offset_deg: 0, zone_mask: 65535, labels: ['', ''] }
          });

          const padOrder = [
            ['btn_on',  1, 'bulb',     'Main'],
            ['btn_r',   2, 'bulb',     'Upstairs'],
            ['btn_g',   3, 'lamp',     'Bedside'],
            ['btn_b',   4, 'sparkles', 'Budha'],
            ['btn_off', 5, 'sun',      'Kitchen'],
            ['btn_m',   6, 'home_all', 'Entrance'],
            ['btn_sdn', 7, 'garden',   'Fence'],
            ['btn_sup', 8, 'sun',      'Spot']
          ];
          const nextPads = {
            center_w: { style: 'keycap', icon: 'sun', label: 'All W', luminous: true, hubPlumb: { fn: 'white', targets: pickByGroup([1,2,3,4,5,6,7,8]) } },
            sat_seg_1: { segmentMode: 'slider', sliderGraphic: 'brightness', customTrack: true, sliderMin: 5, sliderMax: 100, icon: 'sun', label: 'Up Bri', sublabel: '5→100%', luminous: true, hubPlumb: { fn: 'brightness', targets: upstairs } },
            sat_seg_2: { segmentMode: 'slider', sliderGraphic: 'brightness', customTrack: true, sliderMin: 5, sliderMax: 100, icon: 'bulb', label: 'Dn Bri', sublabel: '5→100%', luminous: true, hubPlumb: { fn: 'brightness', targets: downstairs } },
            hue_seg_1: { segmentMode: 'slider', sliderGraphic: 'hue', customTrack: true, sliderMin: 0, sliderMax: 100, style: 'outline', icon: 'sparkles', label: 'Dn Hue', luminous: true, hubPlumb: { fn: 'hue', targets: downstairs } },
            hue_seg_2: { segmentMode: 'slider', sliderGraphic: 'hue', customTrack: true, sliderMin: 0, sliderMax: 100, style: 'outline', icon: 'sparkles', label: 'Up Hue', luminous: true, hubPlumb: { fn: 'hue', targets: upstairs } },
            hue_seg_3: { segmentMode: 'slider', sliderGraphic: 'hue', customTrack: true, sliderMin: 0, sliderMax: 100, style: 'outline', icon: 'garden',   label: 'Out Hue', luminous: true, hubPlumb: { fn: 'hue', targets: outside } },
            bri_seg_1: { segmentMode: 'slider', sliderGraphic: 'saturation', customTrack: true, sliderMin: 0, sliderMax: 100, icon: 'sparkles', label: 'Up Sat', sublabel: 'W→Col', luminous: true, hubPlumb: { fn: 'saturation', targets: upstairs } },
            bri_seg_2: { segmentMode: 'slider', sliderGraphic: 'saturation', customTrack: true, sliderMin: 0, sliderMax: 100, icon: 'sparkles', label: 'Dn Sat', sublabel: 'W→Col', luminous: true, hubPlumb: { fn: 'saturation', targets: downstairs } }
          };
          padOrder.forEach(([pk, zNum, ico, fb]) => {
            nextPads[pk] = {
              style: 'dark_pill',
              segmentMode: 'button',
              icon: ico,
              label: zName(zNum, fb),
              sublabel: `Z${zNum}`,
              luminous: true,
              hubPlumb: { fn: 'toggle', targets: pickByGroup([zNum]) }
            };
          });

          Object.assign(draft, {
            v: 2,
            enabled: true,
            theme: 'matte_black',
            defaultPadStyle: 'dark_pill',
            panelTitle: 'WHOLE-HOME CONSOLE',
            showLedPinhole: true,
            hideLogo: true,
            luminous: { enabled: true, border: true, header: true, slots: true },
            pads: nextPads
          });
          selectedPadKey = 'btn_on';
          step1Confirmed = true;
          lastTestReadout = '✨ Loaded B0 Whole-Home Console (8 Zone Toggles + Split Bri/Hue/Sat)! Click any slot to customize or click Save below.';
          renderModal();
        };
      }

      // Preset Showcase Loader buttons
      backdrop.querySelectorAll('[data-preset-idx]').forEach(btn => {
        btn.onclick = () => {
          const pr = presets[Number(btn.getAttribute('data-preset-idx'))];
          if (!pr) return;
          tz = normalizeTouchZones(JSON.parse(JSON.stringify(pr.touch_zones)));
          const nextF = JSON.parse(JSON.stringify(pr.facia || {}));
          Object.keys(draft).forEach(k => { delete draft[k]; });
          Object.assign(draft, {
            v: 2, enabled: true,
            theme: baseModel.finish === 'black' ? 'matte_black' : 'pure_white',
            monochrome: false, bgPattern: 'clean', sliderStyle: 'factory',
            defaultPadStyle: 'keycap', hideLogo: true, showLedPinhole: true,
            panelTitle: '', material: 'matte_vinyl_peelable', colors: {}, pads: {}
          }, nextF, { enabled: true });
          if (draft.bgImage && draft.bgImage.presetId && Cat.buildDynamicFaciaArtwork) {
            applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          }
          selectedPadKey = Object.keys(draft.pads || {})[0] || selectedPadKey;
          step1Confirmed = true;
          lastTestReadout = `Loaded "${pr.name}" — inspect any slot or click 2. Interactive Test to scrub sliders live!`;
          renderModal();
        };
      });

      const applyLifecycleStage = (nextStage) => {
        studioStage = nextStage === 'production' ? 'production' : 'wip';
        mlrsActiveLifecycleTab = studioStage;
        if (opts.hexId) mlrsSetRemoteLifecycle(opts.hexId, studioStage);
        if (typeof opts.onLifecycleChange === 'function') opts.onLifecycleChange(studioStage);
        renderModal();
      };
      backdrop.querySelectorAll('[data-mlrs-stage]').forEach(btn => {
        btn.onclick = () => applyLifecycleStage(btn.getAttribute('data-mlrs-stage'));
      });
      const pullWipBtn = backdrop.querySelector('#mlrsPullToWipBtn');
      if (pullWipBtn) pullWipBtn.onclick = () => applyLifecycleStage('wip');

      const uniSegCnt = backdrop.querySelector('#mlrsUnifiedSegCount');
      if (uniSegCnt) {
        uniSegCnt.onchange = () => {
          const sk = uniSegCnt.getAttribute('data-surf');
          const nextN = Number(uniSegCnt.value || 2);
          const oldN = Number(tz[sk].segments || 2);
          tz[sk].enabled = true;
          tz[sk].segments = nextN;
          if (sk === 'hue_ring') tz[sk].offset_deg = nextN === 4 ? -45 : (-180 / nextN);
          while (tz[sk].labels.length < nextN) tz[sk].labels.push('');
          const pref = sk === 'hue_ring' ? 'hue_seg_' : sk === 'cct_bar' ? 'cct_seg_' : sk === 'sat_bar' ? 'sat_seg_' : 'bri_seg_';
          const curPadSample = (draft.pads && draft.pads[`${pref}1`]) || {};
          for (let si = oldN + 1; si <= nextN; si++) {
            if (!draft.pads[`${pref}${si}`]) {
              draft.pads[`${pref}${si}`] = curPadSample.segmentMode === 'slider'
                ? { segmentMode: 'slider', sliderMin: 0, sliderMax: 100, sliderGraphic: curPadSample.sliderGraphic || 'brightness', customTrack: true }
                : { segmentMode: 'button' };
            }
          }
          if (draft.bgImage && draft.bgImage.presetId) applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          renderModal();
        };
      }
      const unsplitBtn = backdrop.querySelector('#mlrsUnsplitSurfBtn');
      if (unsplitBtn) {
        unsplitBtn.onclick = () => {
          const sk = unsplitBtn.getAttribute('data-surf');
          tz[sk].enabled = false;
          selectedPadKey = unsplitBtn.getAttribute('data-rawslot') || sk;
          if (draft.bgImage && draft.bgImage.presetId) applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          renderModal();
        };
      }
      backdrop.querySelectorAll('[data-jump-pad]').forEach(jb => {
        jb.onclick = () => {
          selectedPadKey = jb.getAttribute('data-jump-pad');
          renderModal();
        };
      });

      const hideSubBtn = backdrop.querySelector('#mlrsToggleHideSubBtn');
      if (hideSubBtn) {
        hideSubBtn.onclick = () => {
          const p = ensurePad();
          if (p.hideSublabel || /^(none|off|-)$/i.test(String(p.sublabel || '').trim())) {
            delete p.hideSublabel;
            delete p.sublabel;
          } else {
            p.hideSublabel = true;
            p.sublabel = 'none';
          }
          renderModal();
        };
      }

      const bgMotifCol = backdrop.querySelector('#mlrsBgMotifCol');
      if (bgMotifCol) {
        bgMotifCol.oninput = (e) => {
          if (!draft.bgImage) return;
          draft.bgImage.bgColor = e.target.value;
          if (draft.bgImage.presetId) applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          refreshStageOnly();
        };
      }
      const bgMotifReset = backdrop.querySelector('#mlrsBgMotifColReset');
      if (bgMotifReset) {
        bgMotifReset.onclick = () => {
          if (!draft.bgImage) return;
          delete draft.bgImage.bgColor;
          if (draft.bgImage.presetId) applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          renderModal();
        };
      }

      const qsSlider = backdrop.querySelector('#mlrsQuickSplitSlider');
      if (qsSlider) qsSlider.onclick = () => {
        const sk = qsSlider.getAttribute('data-surf');
        const surfSlot = panelSurfaces.find(ps => ps.surf === sk);
        const isRing = Boolean(surfSlot && surfSlot.type === 'ring');
        tz[sk].enabled = true;
        tz[sk].segments = isRing ? 3 : 2;
        if (isRing) tz[sk].offset_deg = -60;
        const pref = sk === 'hue_ring' ? 'hue_seg_' : sk === 'cct_bar' ? 'cct_seg_' : sk === 'sat_bar' ? 'sat_seg_' : 'bri_seg_';
        const defGfx = sk === 'hue_ring' ? 'hue' : sk === 'sat_bar' ? 'brightness' : 'saturation';
        for (let i = 1; i <= tz[sk].segments; i++) {
          draft.pads[`${pref}${i}`] = Object.assign({ segmentMode: 'slider', sliderMin: 0, sliderMax: 100, sliderGraphic: defGfx, customTrack: true }, draft.pads[`${pref}${i}`] || {}, { segmentMode: 'slider' });
        }
        selectedPadKey = `${pref}1`;
        if (draft.bgImage && draft.bgImage.presetId) applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
        renderModal();
      };
      const qsBtn = backdrop.querySelector('#mlrsQuickSplitBtn');
      if (qsBtn) qsBtn.onclick = () => {
        const sk = qsBtn.getAttribute('data-surf');
        tz[sk].enabled = true;
        selectedPadKey = sk === 'hue_ring' ? 'hue_seg_1' : sk === 'cct_bar' ? 'cct_seg_1' : sk === 'sat_bar' ? 'sat_seg_1' : 'bri_seg_1';
        renderModal();
      };

      // Segmentation toggles & counts
      backdrop.querySelectorAll('[data-seg-toggle]').forEach(chk => {
        chk.onchange = () => {
          const sk = chk.getAttribute('data-seg-toggle');
          tz[sk].enabled = chk.checked;
          if (chk.checked) {
            const pref = sk === 'hue_ring' ? 'hue_seg_1' : sk === 'cct_bar' ? 'cct_seg_1' : sk === 'sat_bar' ? 'sat_seg_1' : 'bri_seg_1';
            selectedPadKey = pref;
          }
          renderModal();
        };
      });
      backdrop.querySelectorAll('[data-seg-count]').forEach(sel => {
        sel.onchange = () => {
          const sk = sel.getAttribute('data-seg-count');
          tz[sk].segments = Number(sel.value);
          if (sk === 'hue_ring') tz[sk].offset_deg = tz[sk].segments === 4 ? -45 : (-180 / tz[sk].segments);
          while (tz[sk].labels.length < tz[sk].segments) tz[sk].labels.push('');
          if (draft.bgImage && draft.bgImage.presetId && Cat.buildDynamicFaciaArtwork) {
            applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
            // Refresh contrast ink for new slices if sunflower / perkins / env_zones
            for (let si = 1; si <= tz[sk].segments; si++) {
              const pKey = `hue_seg_${si}`;
              if (!draft.pads[pKey]) draft.pads[pKey] = {};
              if (draft.bgImage.presetId === 'sunflower_auto') { draft.pads[pKey].style = 'minimal'; draft.pads[pKey].color = '#0f172a'; }
              else if (draft.bgImage.presetId === 'perkins_auto') { draft.pads[pKey].style = 'minimal'; draft.pads[pKey].color = (si % 2 === 1) ? '#09090b' : '#facc15'; }
              else if (draft.bgImage.presetId === 'env_zones_auto') { draft.pads[pKey].style = 'minimal'; draft.pads[pKey].color = (si % 4 === 3) ? '#ffffff' : '#0f172a'; }
            }
          }
          renderModal();
        };
      });

      // Surface Theme & Colors
      backdrop.querySelector('#mlrsThemeSel').onchange = (e) => {
        draft.theme = e.target.value; draft.colors = {};
        draft.monochrome = Boolean((Cat.FACIA_THEMES[draft.theme] || {}).mono);
        renderModal();
      };
      [['#mlrsColGlass','glass'],['#mlrsColPad','padFill'],['#mlrsColStroke','padStroke'],['#mlrsColInk','ink']].forEach(([id, k]) => {
        backdrop.querySelector(id).oninput = (e) => { draft.colors = draft.colors || {}; draft.colors[k] = e.target.value; refreshStageOnly(); };
      });
      backdrop.querySelector('#mlrsDefPadStyle').onchange = (e) => { draft.defaultPadStyle = e.target.value; renderModal(); };
      backdrop.querySelector('#mlrsPanelTitle').oninput = (e) => { draft.panelTitle = e.target.value; refreshStageOnly(); };
      const bgColEl = backdrop.querySelector('#mlrsBgColor');
      if (bgColEl) bgColEl.oninput = (e) => { draft.bgColor = e.target.value; refreshStageOnly(); };
      const bdrColEl = backdrop.querySelector('#mlrsBoundaryColor');
      if (bdrColEl) bdrColEl.oninput = (e) => { draft.boundaryColor = e.target.value; refreshStageOnly(); };
      const ensureLum = () => { if (!draft.luminous) draft.luminous = { enabled: false, border: true, header: false, slots: false }; return draft.luminous; };
      const lumMasterEl = backdrop.querySelector('#mlrsLumMaster');
      if (lumMasterEl) lumMasterEl.onchange = (e) => { const l = ensureLum(); l.enabled = e.target.checked; if (e.target.checked && !l.border && !l.header && !l.slots) l.border = true; refreshStageOnly(); };
      const lumBorderEl = backdrop.querySelector('#mlrsLumBorder');
      if (lumBorderEl) lumBorderEl.onchange = (e) => { const l = ensureLum(); l.border = e.target.checked; if (e.target.checked) l.enabled = true; refreshStageOnly(); };
      const lumHeaderEl = backdrop.querySelector('#mlrsLumHeader');
      if (lumHeaderEl) lumHeaderEl.onchange = (e) => { const l = ensureLum(); l.header = e.target.checked; if (e.target.checked) l.enabled = true; refreshStageOnly(); };
      const lumSlotsEl = backdrop.querySelector('#mlrsLumSlots');
      if (lumSlotsEl) lumSlotsEl.onchange = (e) => { const l = ensureLum(); l.slots = e.target.checked; if (e.target.checked) l.enabled = true; renderModal(); };
      const applyGlowAll = () => {
        draft.luminous = { enabled: true, border: true, header: true, slots: true };
        luminousPreview = true;
        renderModal();
      };
      const glowAllBtn = backdrop.querySelector('#mlrsGlowAllBtn');
      if (glowAllBtn) glowAllBtn.onclick = applyGlowAll;
      const topGlowAllBtn = backdrop.querySelector('#mlrsTopGlowAllBtn');
      if (topGlowAllBtn) topGlowAllBtn.onclick = applyGlowAll;
      const glowNoneBtn = backdrop.querySelector('#mlrsGlowNoneBtn');
      if (glowNoneBtn) glowNoneBtn.onclick = () => {
        draft.luminous = { enabled: false, border: false, header: false, slots: false };
        Object.values(draft.pads || {}).forEach(p => { if (p) delete p.luminous; });
        renderModal();
      };
      const padLumEl = backdrop.querySelector('#mlrsPadLuminous');
      if (padLumEl) padLumEl.onchange = (e) => { const p = ensurePad(); p.luminous = e.target.checked; refreshStageOnly(); };
      backdrop.querySelector('#mlrsMonoChk').onchange = (e) => { draft.monochrome = e.target.checked; renderModal(); };
      const unusedEl = backdrop.querySelector('#mlrsShowUnusedChk');
      if (unusedEl) unusedEl.onchange = (e) => { draft.showUnusedSlots = e.target.checked; renderModal(); };
      backdrop.querySelector('#mlrsLedHole').onchange = (e) => { draft.showLedPinhole = e.target.checked; refreshStageOnly(); };

      // Right Column Inspector
      const ensurePad = () => {
        if (!draft.pads[selectedPadKey]) draft.pads[selectedPadKey] = {};
        const slDef = bp.slots.find(sl => sl.key === selectedPadKey);
        if (slDef && (slDef.type === 'vbar' || slDef.type === 'hbar') && draft.pads[selectedPadKey].sliderArrows !== 'factory') {
          draft.pads[selectedPadKey].customTrack = true;
        }
        return draft.pads[selectedPadKey];
      };
      backdrop.querySelector('#mlrsPadStyle').onchange = (e) => { const p = ensurePad(); if (e.target.value) p.style = e.target.value; else delete p.style; renderModal(); };
      const segModeEl = backdrop.querySelector('#mlrsSegMode');
      if (segModeEl) segModeEl.onchange = (e) => {
        const p = ensurePad();
        p.segmentMode = e.target.value;
        if (p.segmentMode === 'slider' && p.multifunc) p.multifunc.enabled = false;
        renderModal();
      };
      const segMinEl = backdrop.querySelector('#mlrsSegMin');
      if (segMinEl) segMinEl.oninput = (e) => {
        const p = ensurePad();
        p.sliderMin = Math.max(0, Math.min(100, Number(e.target.value || 0)));
        refreshStageOnly();
      };
            const toggleNightPreview = () => {
        luminousPreview = !luminousPreview;
        if (luminousPreview && !(draft.luminous && (draft.luminous.enabled || Object.values(draft.pads || {}).some(p => p && p.luminous)))) {
          draft.luminous = Object.assign({ enabled: true, border: true, header: true, slots: false }, draft.luminous || {}, { enabled: true, border: true });
        }
        renderModal();
      };
      const lumPrevBtn = backdrop.querySelector('#mlrsLumPreviewBtn');
      if (lumPrevBtn) lumPrevBtn.onclick = toggleNightPreview;
      const lumCardPrevBtn = backdrop.querySelector('#mlrsLumCardPreviewBtn');
      if (lumCardPrevBtn) lumCardPrevBtn.onclick = toggleNightPreview;

      const sampleLabBtn = backdrop.querySelector('#mlrsOpenSampleLabBtn');
      if (sampleLabBtn) { sampleLabBtn.onclick = () => { backdrop.remove(); openSampleRemotesBrowser(opts); }; }
      const wipGalBtn = backdrop.querySelector('#mlrsOpenWipGalleryBtn');
      if (wipGalBtn) {
        wipGalBtn.onclick = () => {
          backdrop.remove();
          openWipDraftsManager(opts);
        };
      }
      const pubQrBtn = backdrop.querySelector('#mlrsPublishQrBtn');
      if (pubQrBtn) {
        pubQrBtn.onclick = async () => {
          const cleanName = (customModelName || '').trim() || `${baseModel.id} Published Remote`;
          const pubId = `PUB_${baseModel.id.toUpperCase()}_${Date.now().toString(36).toUpperCase()}`;
          const now = new Date();
          const pubRec = {
            id: pubId,
            name: cleanName,
            baseModelId: baseModel.id,
            hexId,
            hubBase,
            facia: JSON.parse(JSON.stringify(draft)),
            touchZones: JSON.parse(JSON.stringify(tz)),
            publishedAt: now.toISOString(),
            publishedAtShort: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
          savePublishedRemoteRecord(pubRec);
          if (typeof opts.onPublishWebRemote === 'function') {
            try { await opts.onPublishWebRemote(pubRec); } catch (_) {}
          }
          openPublishQrModal(pubRec, opts);
        };
      }

      const bareBtn = backdrop.querySelector('#mlrsResetBareBtn');
      if (bareBtn) bareBtn.onclick = () => {
        tz = normalizeTouchZones(null);
        Object.keys(draft).forEach(k => { delete draft[k]; });
        Object.assign(draft, {
          v: 2, enabled: true,
          theme: baseModel.finish === 'black' ? 'matte_black' : 'pure_white',
          monochrome: false, bgPattern: 'clean', sliderStyle: 'factory',
          defaultPadStyle: 'keycap', hideLogo: false, showLedPinhole: true,
          panelTitle: '', material: 'matte_vinyl_peelable', colors: {}, pads: {},
          luminous: { enabled: false, border: false, header: false, slots: false }
        });
        luminousPreview = false;
        selectedPadKey = (bp.slots && bp.slots[0] && bp.slots[0].key) || 'zone_1';
        step1Confirmed = true;
        lastTestReadout = `Reset to bare ${baseModel.id} panel — click any slot or template above to customize!`;
        renderModal();
      };

      const segPitchEl = backdrop.querySelector('#mlrsSegPitch');
      if (segPitchEl) segPitchEl.oninput = (e) => {
        const p = ensurePad();
        p.sliderPitch = Math.max(0, Math.min(8, Number(e.target.value ?? 2.2)));
        refreshStageOnly();
      };
      const padLabelColEl = backdrop.querySelector('#mlrsPadLabelCol');
      if (padLabelColEl) {
        padLabelColEl.oninput = (ev) => {
          ensurePad().color = ev.target.value;
          refreshStageOnly();
        };
      }
      const padLabelAutoBtn = backdrop.querySelector('#mlrsPadLabelColAuto');
      if (padLabelAutoBtn) {
        padLabelAutoBtn.onclick = () => {
          delete ensurePad().color;
          renderModal();
        };
      }
      const segTrackColEl = backdrop.querySelector('#mlrsSegTrackCol');
      if (segTrackColEl) {
        segTrackColEl.oninput = (ev) => {
          const p = ensurePad();
          p.sliderTrackColor = ev.target.value;
          p.customTrack = true;
          if (!p.segmentMode) p.segmentMode = 'slider';
          refreshStageOnly();
        };
      }
      const segTrackAutoBtn = backdrop.querySelector('#mlrsSegTrackColAuto');
      if (segTrackAutoBtn) {
        segTrackAutoBtn.onclick = () => {
          delete ensurePad().sliderTrackColor;
          renderModal();
        };
      }
      const segGfxEl = backdrop.querySelector('#mlrsSegGraphic');
      if (segGfxEl) {
        segGfxEl.onchange = (ev) => {
          const p = ensurePad();
          p.sliderGraphic = ev.target.value;
          p.customTrack = true;
          if (!p.segmentMode) p.segmentMode = 'slider';
          if (ev.target.value === 'height' && p.sliderMin === undefined && p.sliderMax === undefined) {
            p.sliderMin = 100; p.sliderMax = 0;
          }
          renderModal();
        };
      }
      const segArrowsEl = backdrop.querySelector('#mlrsSegArrows');
      if (segArrowsEl) segArrowsEl.onchange = (e) => {
        const p = ensurePad();
        p.sliderArrows = e.target.value || 'chevron';
        if (p.sliderArrows === 'factory') delete p.customTrack;
        else p.customTrack = true;
        refreshStageOnly();
      };

      const segMaxEl = backdrop.querySelector('#mlrsSegMax');
      if (segMaxEl) segMaxEl.oninput = (e) => {
        const p = ensurePad();
        p.sliderMax = Math.max(0, Math.min(100, Number(e.target.value || 100)));
        refreshStageOnly();
      };
      const pFontEl = backdrop.querySelector('#mlrsPanelFont');
      if (pFontEl) pFontEl.onchange = (e) => { draft.fontFamily = e.target.value || 'sans'; refreshStageOnly(); };
      const pScaleEl = backdrop.querySelector('#mlrsPanelFontScale');
      if (pScaleEl) pScaleEl.oninput = (e) => { draft.fontScale = Math.max(65, Math.min(145, Number(e.target.value || 100))); refreshStageOnly(); };

            backdrop.querySelectorAll('[data-slot-mode]').forEach(b => {
        b.onclick = () => {
          const mVal = b.getAttribute('data-slot-mode');
          const p = ensurePad();
          if (mVal === 'toggle') {
            p.segmentMode = 'toggle';
            if (p.multifunc) p.multifunc.enabled = false;
          } else if (mVal === 'slider') {
            p.segmentMode = 'slider';
            if (p.sliderMin === undefined) p.sliderMin = 0;
            if (p.sliderMax === undefined) p.sliderMax = 100;
            if (p.multifunc) p.multifunc.enabled = false;
          } else if (mVal === 'multistep') {
            p.segmentMode = 'button';
            p.multifunc = Object.assign({ steps: 5, unit: 'Spd' }, p.multifunc || {}, { enabled: true });
          } else {
            p.segmentMode = 'button';
            if (p.multifunc) p.multifunc.enabled = false;
          }
          renderModal();
        };
      });
      const iconEndEl = backdrop.querySelector('#mlrsPadIconEnd');
      if (iconEndEl) iconEndEl.onchange = (e) => { ensurePad().iconEnd = e.target.value || 'none'; refreshStageOnly(); };

      const iconPosEl = backdrop.querySelector('#mlrsPadIconPos');
      if (iconPosEl) iconPosEl.onchange = (e) => { ensurePad().iconPos = e.target.value || 'left'; renderModal(); };
      const padFontEl = backdrop.querySelector('#mlrsPadFont');
      if (padFontEl) padFontEl.onchange = (e) => { const p = ensurePad(); if (e.target.value) p.fontFamily = e.target.value; else delete p.fontFamily; refreshStageOnly(); };
      const padScaleEl = backdrop.querySelector('#mlrsPadFontScale');
      if (padScaleEl) padScaleEl.oninput = (e) => { const p = ensurePad(); const v = Number(e.target.value); if (v >= 65 && v <= 145) p.fontScale = v; else delete p.fontScale; refreshStageOnly(); };

      backdrop.querySelector('#mlrsPadLabel').oninput = (e) => { const p = ensurePad(); p.label = e.target.value; syncLabelToTouchZone(selectedPadKey, e.target.value); refreshStageOnly(); };
      backdrop.querySelector('#mlrsPadSub').oninput = (e) => { const p = ensurePad(); p.sublabel = e.target.value; refreshStageOnly(); };
      const mfChkLegacy = backdrop.querySelector('#mlrsMfChk'); if (mfChkLegacy) mfChkLegacy.onchange = (e) => {
        const p = ensurePad();
        p.multifunc = Object.assign({ steps: 6, unit: 'Spd' }, p.multifunc || {}, { enabled: e.target.checked });
        renderModal();
      };
      const mfS = backdrop.querySelector('#mlrsMfSteps');
      if (mfS) mfS.oninput = (e) => { ensurePad().multifunc.steps = Number(e.target.value || 4); refreshStageOnly(); };
      const mfU = backdrop.querySelector('#mlrsMfUnit');
      if (mfU) mfU.oninput = (e) => { ensurePad().multifunc.unit = e.target.value; refreshStageOnly(); };

      const runIconifySearch = async (qStr) => {
        const cleanQ = String(qStr || '').trim();
        if (!cleanQ) return;
        extIconQuery = cleanQ;
        extIconLoading = true;
        renderModal();
        try {
          const fetchMatches = async (term) => {
            const u = `https://api.iconify.design/search?query=${encodeURIComponent(term)}&prefixes=${encodeURIComponent(extIconPack)}&limit=96`;
            const r = await fetch(u);
            const d = await r.json();
            return Array.isArray(d && d.icons) ? d.icons : [];
          };
          let icons = await fetchMatches(cleanQ);
          // Fallback: if multi-word phrase returned few hits, also try hyphenated stem (e.g. 'robot vacuum' -> 'robot-vacuum') & primary noun!
          if (icons.length < 8 && cleanQ.includes(' ')) {
            const hyph = await fetchMatches(cleanQ.replace(/\s+/g, '-'));
            const lastWord = await fetchMatches(cleanQ.split(/\s+/).pop());
            icons = Array.from(new Set([...icons, ...hyph, ...lastWord])).slice(0, 96);
          }
          const byPref = {};
          icons.forEach(full => {
            const [pr, nm] = full.split(':');
            if (pr && nm) { (byPref[pr] = byPref[pr] || []).push(nm); }
          });
          const resolved = [];
          for (const [pr, names] of Object.entries(byPref)) {
            const jRes = await fetch(`https://api.iconify.design/${encodeURIComponent(pr)}.json?icons=${encodeURIComponent(names.join(','))}`);
            const jData = await jRes.json();
            const defW = Number((jData && jData.width) || 24);
            const iconsMap = (jData && jData.icons) || {};
            names.forEach(nm => {
              const item = iconsMap[nm];
              if (item && item.body) {
                resolved.push({
                  fullName: `${pr}:${nm}`,
                  shortName: nm,
                  body: item.body,
                  vb: Number(item.width || item.height || defW || 24)
                });
              }
            });
          }
          extIconResults = resolved;
        } catch (err) {
          lastTestReadout = 'Icon repository lookup failed (check internet connection): ' + err;
        }
        extIconLoading = false;
        renderModal();
      };

      backdrop.querySelector('#mlrsTabRoom').onclick = () => { iconTab = 'room'; renderModal(); };
      backdrop.querySelector('#mlrsTabDev').onclick = () => { iconTab = 'device'; renderModal(); };
      const tabRepoBtn = backdrop.querySelector('#mlrsTabRepo');
      if (tabRepoBtn) tabRepoBtn.onclick = () => {
        iconTab = 'repo';
        if (!extIconResults.length && !extIconLoading) runIconifySearch(extIconQuery || 'smart home');
        else renderModal();
      };

      const repoPackSel = backdrop.querySelector('#mlrsRepoPackSel');
      if (repoPackSel) repoPackSel.onchange = (e) => { extIconPack = e.target.value; if (extIconQuery) runIconifySearch(extIconQuery); };
      const repoInp = backdrop.querySelector('#mlrsRepoSearchInp');
      const repoBtn = backdrop.querySelector('#mlrsRepoSearchBtn');
      if (repoInp) {
        repoInp.oninput = (e) => { extIconQuery = e.target.value; };
        repoInp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); runIconifySearch(repoInp.value); } };
      }
      if (repoBtn && repoInp) repoBtn.onclick = () => runIconifySearch(repoInp.value);
      backdrop.querySelectorAll('[data-repo-quick]').forEach(qb => {
        qb.onclick = () => runIconifySearch(qb.getAttribute('data-repo-quick'));
      });
      const repoEndChk = backdrop.querySelector('#mlrsRepoToEndChk');
      if (repoEndChk) repoEndChk.onchange = (e) => { extIconApplyToEnd = e.target.checked; };

      backdrop.querySelectorAll('#mlrsRepoGrid [data-repo-idx]').forEach(cell => {
        cell.onclick = () => {
          const picked = extIconResults[Number(cell.getAttribute('data-repo-idx'))];
          if (!picked) return;
          const p = ensurePad();
          if (extIconApplyToEnd && p.iconPos === 'both') {
            p.iconEnd = picked.fullName;
            p.customEndSvg = picked.body;
            p.customEndVb = picked.vb;
          } else {
            p.icon = picked.fullName;
            p.customSvg = picked.body;
            p.customVb = picked.vb;
            if (!p.label) {
              const nice = picked.shortName.replace(/-(outline|filled|bold|duotone|linear|variant)$/i, '').replace(/-/g, ' ');
              p.label = nice.charAt(0).toUpperCase() + nice.slice(1, 10);
              syncLabelToTouchZone(selectedPadKey, p.label);
            }
          }
          lastTestReadout = `Embedded "${picked.fullName}" vector SVG directly into slot ${selectedPadKey}!`;
          renderModal();
        };
      });
      backdrop.querySelectorAll('#mlrsIconGrid .mlrs-icon-cell').forEach(btn => {
        btn.onclick = () => {
          const p = ensurePad();
          const icoKey = btn.getAttribute('data-ico');
          p.icon = icoKey;
          // Auto-fill clean room/device name if label wasn't set yet
          if (icoKey !== 'none' && !p.label) {
            const icObj = Cat.FACIA_ICONS[icoKey];
            if (icObj) {
              p.label = icObj.name.split(' (')[0].split(' / ')[0];
              syncLabelToTouchZone(selectedPadKey, p.label);
            }
          }
          renderModal();
        };
      });

      // Print & Export
      backdrop.querySelector('#mlrsPrintBtn').onclick = () => openPrintSheetWindow(remoteName, hexId, model, draft, tz, activeZone);
      backdrop.querySelector('#mlrsDlSvgBtn').onclick = (ev) => {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        const svgStr = buildOneToOnePrintSvg(model, draft, tz, activeZone);
        const fName = `${model.id.toLowerCase()}_${hexId.toLowerCase()}_stencil_1to1.svg`;
        downloadTextFile(fName, svgStr, 'image/svg+xml', { hubBase });
      };
      const podBtn = backdrop.querySelector('#mlrsDlPodBtn');
      if (podBtn) podBtn.onclick = (ev) => {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        const podObj = buildPodOrderPayload(remoteName, hexId, model, draft, tz, activeZone);
        const fName = `${model.id.toLowerCase()}_${hexId.toLowerCase()}_pod_order.json`;
        downloadTextFile(fName, JSON.stringify(podObj, null, 2), 'application/json', { hubBase });
      };

            // Background Graphic Upload, Fit, Zoom, Pan & Frosted Keycap Alpha handlers
      const bgFileInp = backdrop.querySelector('#mlrsBgImgFile');
      const bgPickBtn = backdrop.querySelector('#mlrsBgImgPickBtn');
      if (bgPickBtn && bgFileInp) {
        bgPickBtn.onclick = () => bgFileInp.click();
        bgFileInp.onchange = async (ev) => {
          const f = ev.target.files && ev.target.files[0];
          if (!f) return;
          bgPickBtn.textContent = '⏳ Loading…';
          try {
            const dUrl = await compressImageFileToDataUrl(f, 880);
            draft.bgImage = Object.assign({ fit: 'cover', scale: 100, x: 0, y: 0, opacity: 88, padAlpha: 72 }, draft.bgImage || {}, {
              dataUrl: dUrl,
              name: f.name || 'custom_graphic'
            });
            lastTestReadout = `Loaded background graphic "${f.name}" — adjust Zoom, Pan & Button Backing opacity on the left!`;
            renderModal();
          } catch (err) {
            bgPickBtn.textContent = '+ Upload Image';
            alert('Could not load image: ' + err);
          }
        };
      }
      const syncDynamicBgDataUrl = () => {
        if (draft.bgImage && draft.bgImage.presetId && Cat.buildDynamicFaciaArtwork) {
          applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
        }
      };
      const bgGalSel = backdrop.querySelector('#mlrsBgGallerySel');
      if (bgGalSel) {
        bgGalSel.onchange = (e) => {
          const gItem = (Cat.FACIA_BG_GALLERY || []).find(x => x.id === e.target.value);
          if (!gItem) return;
          // If the remote has a ring or bar and nothing is segmented yet, enable a sensible default split (4 for zones/Perkins, 6 for Sunflower)
          const hasRingSlot = panelSurfaces.some(ps => ps.surf === 'hue_ring' && ps.type === 'ring');
          if (hasRingSlot && !tz.hue_ring.enabled) {
            tz.hue_ring.enabled = true;
            tz.hue_ring.segments = /^(sunflower|botanical_stem|lotus_stem|aurora_petal)/.test(gItem.id) ? 6 : 4;
            tz.hue_ring.offset_deg = tz.hue_ring.segments === 4 ? -45 : (-180 / tz.hue_ring.segments);
            while (tz.hue_ring.labels.length < tz.hue_ring.segments) tz.hue_ring.labels.push('');
          } else if (hasRingSlot && tz.hue_ring.enabled) {
            // Snap offset_deg cleanly so petals/wedges & touch segments share exact symmetry
            tz.hue_ring.offset_deg = tz.hue_ring.segments === 4 ? -45 : (-180 / tz.hue_ring.segments);
          } else if (!hasRingSlot && panelSurfaces.length && !panelSurfaces.some(ps => tz[ps.surf] && tz[ps.surf].enabled)) {
            const sk0 = panelSurfaces[0].surf;
            tz[sk0].enabled = true;
            tz[sk0].segments = 4;
          }

          const genUrl = Cat.buildDynamicFaciaArtwork
            ? Cat.buildDynamicFaciaArtwork(model, tz, gItem.id)
            : gItem.dataUrl;

          draft.bgImage = {
            presetId: gItem.id,
            name: gItem.name.replace(/^[^A-Za-z0-9]+/, '').trim(),
            dataUrl: genUrl,
            fit: 'stretch',
            scale: 100, x: 0, y: 0,
            opacity: gItem.opacity ?? 96,
            padAlpha: gItem.padAlpha ?? 20
          };
          if (gItem.prefTheme && Cat.FACIA_THEMES[gItem.prefTheme]) {
            draft.theme = gItem.prefTheme;
            draft.colors = {};
          }
          if (gItem.prefInnerStyle) draft.defaultPadStyle = gItem.prefInnerStyle;

          // Tune outer ring slice legibility to match the chosen artwork!
          const segN = (tz.hue_ring && tz.hue_ring.enabled) ? Number(tz.hue_ring.segments || 4) : 0;
          for (let si = 1; si <= segN; si++) {
            const sk = `hue_seg_${si}`;
            if (!draft.pads[sk]) draft.pads[sk] = {};
            if (/^(sunflower|botanical_stem|lotus_stem|aurora_petal)/.test(gItem.id)) {
              // Dark navy ink directly inside each bright golden outer petal!
              draft.pads[sk].style = 'minimal';
              draft.pads[sk].color = '#0f172a';
            } else if (gItem.id === 'perkins_auto') {
              draft.pads[sk].style = 'minimal';
              draft.pads[sk].color = (si % 2 === 1) ? '#09090b' : '#facc15';
            } else if (gItem.id === 'env_zones_auto') {
              draft.pads[sk].style = 'minimal';
              // Slice 3 (midnight indigo) gets crisp white text; bright sunrise/sky/emerald slices get dark navy text!
              draft.pads[sk].color = (si % 4 === 3) ? '#ffffff' : '#0f172a';
            } else {
              draft.pads[sk].style = 'outline';
              delete draft.pads[sk].color;
            }
          }

          // Populate K6 inner buttons with smart-home badges if still factory-bare
          if (baseModel.layout === 'k_display') {
            const k6SmartDefaults = {
              btn_on:  { style: 'dark_pill', icon: 'home_all',    label: 'Master',  luminous: true },
              btn_bri: { style: 'dark_pill', icon: 'kettle',      label: 'Kettle' },
              btn_cct: { style: 'dark_pill', icon: 'garage_door', label: 'Garage',  luminous: true },
              btn_pal: { style: 'dark_pill', icon: 'gate',        label: 'Gate' },
              btn_sat: { style: 'dark_pill', icon: 'robot_vac',   label: 'Vacuum' },
              btn_m:   { style: 'dark_pill', icon: 'tv',          label: 'Cinema' },
              btn_dly: { style: 'dark_pill', icon: 'shield_home', label: 'Alarm',   luminous: true }
            };
            Object.entries(k6SmartDefaults).forEach(([pk, defObj]) => {
              if (!draft.pads[pk] || (!draft.pads[pk].label && !draft.pads[pk].icon)) {
                draft.pads[pk] = Object.assign({}, defObj, draft.pads[pk] || {});
              } else {
                draft.pads[pk].style = 'dark_pill';
              }
            });
          }

          lastTestReadout = `Aligned "${draft.bgImage.name}" 1:1 to ${model.id}'s physical buttons & ${segN || 'active'} outer segments! Try changing segment count (3-8) on the left to watch the artwork adapt live.`;
          renderModal();
        };
      }
      const bgClearBtn = backdrop.querySelector('#mlrsBgImgClearBtn');
      if (bgClearBtn) bgClearBtn.onclick = () => { delete draft.bgImage; renderModal(); };
      const bgFitEl = backdrop.querySelector('#mlrsBgImgFit');
      if (bgFitEl) bgFitEl.onchange = (e) => { if (draft.bgImage) { draft.bgImage.fit = e.target.value; refreshStageOnly(); } };
      [['#mlrsBgImgScale', 'scale', 'Zoom'], ['#mlrsBgImgX', 'x', 'Pan X'], ['#mlrsBgImgY', 'y', 'Pan Y'], ['#mlrsBgImgOp', 'opacity', 'Image Opacity'], ['#mlrsBgImgPadAlpha', 'padAlpha', 'Button Backing']].forEach(([sel, prop, lblTxt]) => {
        const el = backdrop.querySelector(sel);
        if (el) el.oninput = (e) => {
          if (!draft.bgImage) return;
          draft.bgImage[prop] = Number(e.target.value);
          const lbl = el.previousElementSibling;
          if (lbl) lbl.textContent = `${lblTxt} (${draft.bgImage[prop]}%)`;
          if (draft.bgImage.presetId) applyDynamicPresetContrastAndSync(draft.bgImage.presetId);
          refreshStageOnly();
        };
      });

      // Glow Everything / Clear Glow handlers (safe idempotent bind)
      const glowAllB = backdrop.querySelector('#mlrsGlowAllBtn');
      if (glowAllB && !glowAllB.onclick) glowAllB.onclick = () => { draft.luminous = { enabled: true, border: true, header: true, slots: true }; luminousPreview = true; renderModal(); };
      const glowNoneB = backdrop.querySelector('#mlrsGlowNoneBtn');
      if (glowNoneB && !glowNoneB.onclick) glowNoneB.onclick = () => { draft.luminous = { enabled: false, border: false, header: false, slots: false }; Object.values(draft.pads || {}).forEach(p => { if (p) delete p.luminous; }); renderModal(); };

      // Save & Resume Work-in-Progress (WIP) Draft handlers
      const saveWipBtn = backdrop.querySelector('#mlrsSaveWipBtn');
      if (saveWipBtn) {
        saveWipBtn.onclick = () => {
          const cleanName = (customModelName || '').trim() || `${baseModel.id} Draft`;
          const dId = currentDraftId || `WIP_${baseModel.id}_${Date.now().toString(36).toUpperCase()}`;
          currentDraftId = dId;
          const now = new Date();
          const savedAtShort = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const res = saveWipDraftRecord({
            id: dId,
            name: cleanName,
            baseModelId: baseModel.id,
            hexId,
            facia: JSON.parse(JSON.stringify(draft)),
            touchZones: JSON.parse(JSON.stringify(tz)),
            selectedPadKey,
            savedAt: now.toISOString(),
            savedAtShort
          });
          if (res.ok) {
            lastTestReadout = `📝 Saved WIP Draft "${cleanName}" (${savedAtShort}) — safe to close and resume anytime from the top bar!`;
            renderModal();
            const freshBtn = backdrop.querySelector('#mlrsSaveWipBtn');
            if (freshBtn) {
              freshBtn.textContent = `✅ Draft Saved (${savedAtShort})!`;
              freshBtn.style.background = '#059669';
              freshBtn.style.color = '#ffffff';
              freshBtn.style.borderColor = '#059669';
              setTimeout(() => { if (freshBtn.isConnected) { freshBtn.textContent = '📝 Save WIP Draft'; freshBtn.style.background = ''; freshBtn.style.color = '#0369a1'; freshBtn.style.borderColor = '#0369a1'; } }, 2400);
            }
          } else {
            alert('Could not save draft locally: ' + res.error);
          }
        };
      }
      const resumeWipSel = backdrop.querySelector('#mlrsResumeWipSel');
      if (resumeWipSel) {
        resumeWipSel.onchange = (e) => {
          const pickId = e.target.value;
          const found = loadWipDrafts().find(d => d.id === pickId);
          if (!found) return;
          if (found.baseModelId && found.baseModelId !== baseModel.id) {
            cleanClose();
            openFaciaDesigner(Object.assign({}, opts, {
              model: found.baseModelId,
              hexId: found.hexId || hexId,
              remoteName: found.name,
              draftId: found.id,
              initialWorkflow: 'resume_draft',
              initialMode: mode
            }));
            return;
          }
          currentDraftId = found.id;
          customModelName = found.name || customModelName;
          tz = normalizeTouchZones(found.touchZones);
          Object.keys(draft).forEach(k => delete draft[k]);
          Object.assign(draft, JSON.parse(JSON.stringify(found.facia || { enabled: true, pads: {} })));
          selectedPadKey = found.selectedPadKey || selectedPadKey;
          step1Confirmed = true;
          lastTestReadout = `📂 Loaded WIP Draft "${found.name}" (${found.savedAtShort || 'saved'})!`;
          renderModal();
        };
      }
      const delWipBtn = backdrop.querySelector('#mlrsDelWipBtn');
      if (delWipBtn) {
        delWipBtn.onclick = () => {
          if (!currentDraftId) return;
          deleteWipDraftRecord(currentDraftId);
          currentDraftId = null;
          lastTestReadout = 'Removed saved WIP draft.';
          renderModal();
        };
      }

      const nameInp = backdrop.querySelector('#mlrsCustomModelName');
      if (nameInp) nameInp.oninput = (e) => { customModelName = e.target.value; step1Confirmed = Boolean(customModelName.trim().length >= 2); if (typeof refreshTourState === 'function') refreshTourState(); };
      const bindChk = backdrop.querySelector('#mlrsBindNowChk');
      if (bindChk) bindChk.onchange = (e) => { bindCurrentRemote = e.target.checked; };

      const persistCustomModel = async (forceNewCopy) => {
        const cleanName = (customModelName || '').trim() || `${baseModel.id} Custom`;
        classifyAndStampFaciaOwnership(draft, tz, rawModel && rawModel.suggested_bindings);
        const targetId = (isEditingExistingCustom && !forceNewCopy) ? rawModel.id : slugifyCustomId(baseModel.id, cleanName);
        const payload = {
          id: targetId,
          name: forceNewCopy ? `${cleanName} Copy` : cleanName,
          base_model: baseModel.id,
          stencil_mode: 'full_panel',
          facia: draft,
          touch_zones: tz
        };
        if (typeof opts.onSaveCustomModel === 'function') {
          // Host integration (Home Assistant / Homebridge) handles persistence & Hub proxy!
          if (hubBase) {
            fetch(`${hubBase}/api/remotes/custom_models`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
            }).then(() => Cat.syncCustomModelsFromHub(hubBase)).catch(() => {});
          }
          if (Cat.upsertCustomModel) Cat.upsertCustomModel(payload);
          await opts.onSaveCustomModel({ customModel: payload, bindNow: bindCurrentRemote, calibration: cal, touchZones: tz, facia: draft });
        } else {
          const res = await fetch(`${hubBase}/api/remotes/custom_models`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await Cat.syncCustomModelsFromHub(hubBase);
          if (bindCurrentRemote && typeof opts.onSave === 'function') {
            await opts.onSave(draft, cal, tz, targetId);
          }
        }
        backdrop.remove();
      };

      const delBtn = backdrop.querySelector('#mlrsDeleteCustomBtn');
      if (delBtn) {
        delBtn.onclick = async () => {
          if (!confirm(`Delete custom remote "${rawModel.name}" (${rawModel.id})? Any bound remotes will safely revert to factory ${baseModel.id}.`)) return;
          await fetch(`${hubBase}/api/remotes/custom_models/delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: rawModel.id })
          });
          await Cat.syncCustomModelsFromHub(hubBase);
          if (typeof opts.onDeleteCustomModel === 'function') await opts.onDeleteCustomModel(rawModel.id, baseModel.id);
          backdrop.remove();
        };
      }

      const copyBtn = backdrop.querySelector('#mlrsSaveCopyBtn');
      if (copyBtn) copyBtn.onclick = () => persistCustomModel(true);

      backdrop.querySelector('#mlrsDeployBtn').onclick = async () => {
        const btn = backdrop.querySelector('#mlrsDeployBtn');
        btn.textContent = 'Saving Custom Remote...';
        try {
          await persistCustomModel(false);
        } catch (err) {
          btn.textContent = isEditingExistingCustom ? 'Update Custom Remote' : '+ Create Custom Remote';
          alert('Save failed: ' + err);
        }
      };

      applyCollapsibleSidebarCards(backdrop, collapsedSecs);
    }

    document.body.appendChild(backdrop);
    renderModal();
    return backdrop;
  }

function classifyAndStampFaciaOwnership(facia, touchZones, extraBindings) {
    if (!facia || typeof facia !== 'object') return facia;
    const NON_LIGHT_ICONS = new Set([
      'fan', 'blinds', 'curtains', 'shade', 'roller', 'ac', 'snowflake', 'climate', 'thermometer',
      'heater', 'radiator', 'speaker', 'sonos', 'music', 'tv', 'garage', 'garage_door', 'gate',
      'lock', 'shield', 'shield_home', 'sprinkler', 'water', 'lawn', 'pool', 'kettle', 'coffee', 'vacuum'
    ]);
    const NON_LIGHT_WORDS = /\b(fan|blind|curtain|shutter|sheer|blockout|ac|aircon|climate|temp|heater|radiator|sonos|speaker|vol|tv|garage|gate|lock|lockdown|sprinkler|lawn|pool|kettle)\b/i;

    const isNonMiLightEntityId = (eid) => {
      if (!eid) return false;
      const s = String(eid).trim().toLowerCase();
      if (!s) return false;
      const dom = s.split('.')[0];
      if (dom && dom !== 'light') return true;
      // Even within `light.*`, only keep unlocked if clearly a MiBoxer entity; otherwise treat explicit HA third-party lights as Smart Home
      if (dom === 'light' && !/milight|miboxer|fut0|b[0-8]_|k6_/.test(s)) return true;
      return false;
    };

    let hasNonMiLight = false;
    const allBinds = []
      .concat(Array.isArray(extraBindings) ? extraBindings : [])
      .concat(Array.isArray(facia.suggested_bindings) ? facia.suggested_bindings : []);

    for (const b of allBinds) {
      if (!b) continue;
      if (b.hb_aid || b.hb_iid || b.characteristic) { hasNonMiLight = true; break; }
      if (b.twin_domain && b.twin_domain !== 'milight' && b.twin_domain !== 'light') { hasNonMiLight = true; break; }
      if (b.twinId && !/light|lamp|downlight|strip|spot|bulb/i.test(String(b.twinId))) { hasNonMiLight = true; break; }
      if (isNonMiLightEntityId(b.entity_id || b.ha_entity)) { hasNonMiLight = true; break; }
    }

    const pads = facia.pads && typeof facia.pads === 'object' ? Object.values(facia.pads) : [];
    if (!hasNonMiLight) {
      for (const p of pads) {
        if (!p || p.style === 'blank') continue;
        if (p.hb_accessory || p.hb_aid || (p.domain && p.domain !== 'milight' && p.domain !== 'light')) { hasNonMiLight = true; break; }
        if (isNonMiLightEntityId(p.entity_id || p.ha_entity)) { hasNonMiLight = true; break; }
        if (p.multifunc && p.multifunc.enabled) { hasNonMiLight = true; break; }
        if (p.sliderGraphic && p.sliderGraphic !== 'brightness' && p.sliderGraphic !== 'cct') { hasNonMiLight = true; break; }
        if (p.icon && NON_LIGHT_ICONS.has(String(p.icon).toLowerCase())) { hasNonMiLight = true; break; }
        if (p.iconEnd && NON_LIGHT_ICONS.has(String(p.iconEnd).toLowerCase())) { hasNonMiLight = true; break; }
        if (NON_LIGHT_WORDS.test(`${p.label || ''} ${p.sublabel || ''}`)) { hasNonMiLight = true; break; }
      }
    }

    const platformHint = (typeof window !== 'undefined' && window.hassConnection) ? 'ha'
      : (typeof window !== 'undefined' && window.homebridge) ? 'homebridge'
      : (facia.managed_platform || 'hub');

    facia.has_non_milight_bindings = hasNonMiLight;
    facia.managed_by = hasNonMiLight ? 'smarthome' : 'milight_only';
    facia.managed_platform = hasNonMiLight ? platformHint : 'milight_hub';
    return facia;
  }

  function normalizeSliderPct(rawVal, act) {
    if (rawVal === undefined || rawVal === null || rawVal === '') return 0;
    const n = Number(rawVal);
    if (Number.isNaN(n)) return 0;
    let pct = n > 100 ? (n / 255) * 100 : n;
    const a = String(act || '').toLowerCase();
    if (a === 'brightness' || a === 'level') {
      // Physical MiBoxer brightness sliders report ~26 at the bottom stop and ~98-100 at the top
      if (pct <= 26.5) return 0;
      if (pct >= 98) return 100;
      pct = ((pct - 26.5) / (98 - 26.5)) * 100;
    }
    return Math.max(0, Math.min(100, pct));
  }

  // Physical RF hue -> clockwise degrees from 12 o'clock (0=top, 90=3h, 180=6h, 270=9h)
  function physicalHueToWheelDeg(rawHue, cal) {
    let h = Number(rawHue || 0);
    if (h > 360) h = (h / 255) * 360;
    h = ((h % 360) + 360) % 360;
    let deg = (248 - h + 360) % 360;
    if (cal && cal.hue_invert) deg = (360 - deg) % 360;
    if (cal && cal.hue_offset) deg = (deg + Number(cal.hue_offset) + 360) % 360;
    return deg;
  }

  function resolvePhysicalToCustomAction(action, value, zone, touchZones, calibration) {
    const tz = normalizeTouchZones(touchZones);
    const cal = Object.assign(defaultCalibration(), calibration || {});
    const z = Number(zone || 0);
    const zBit = z < 16 ? (1 << z) : 0x8000;
    const act = String(action || '').toLowerCase();
    const numVal = (value !== undefined && value !== null && value !== '') ? Number(value) : -1;

    if (act === 'hue' && numVal >= 0 && tz.hue_ring.enabled && (tz.hue_ring.zone_mask & zBit)) {
      const n = Math.min(12, Math.max(2, Number(tz.hue_ring.segments || 4)));
      const span = 360 / n;
      const deg = physicalHueToWheelDeg(numVal, cal);
      const rel = ((deg - Number(tz.hue_ring.offset_deg || 0)) % 360 + 360) % 360;
      const posInSeg = rel % span;
      const guardDeg = Math.min(4.5, span * 0.08);
      if (posInSeg < guardDeg || posInSeg > (span - guardDeg)) return { action, value, converted: false, deadzone: true };
      const idx = Math.min(n - 1, Math.max(0, Math.floor(rel / span)));
      return {
        action: `hue_seg_${idx + 1}`,
        value: idx + 1,
        label: tz.hue_ring.labels[idx] || `Slice ${idx + 1}`,
        converted: true
      };
    }

    let targetBar = null, pref = '';
    if (act === 'saturation' && tz.sat_bar.enabled && (tz.sat_bar.zone_mask & zBit)) {
      targetBar = tz.sat_bar; pref = 'sat_seg_';
    } else if ((act === 'color_temp' || act === 'kelvin') && tz.cct_bar.enabled && (tz.cct_bar.zone_mask & zBit)) {
      targetBar = tz.cct_bar; pref = 'cct_seg_';
    } else if ((act === 'color_temp' || act === 'kelvin') && tz.sat_bar.enabled && !tz.cct_bar.enabled && (tz.sat_bar.zone_mask & zBit)) {
      targetBar = tz.sat_bar; pref = 'sat_seg_';
    } else if ((act === 'brightness' || act === 'level') && tz.bri_bar.enabled && (tz.bri_bar.zone_mask & zBit)) {
      targetBar = tz.bri_bar; pref = 'bri_seg_';
    }

    if (targetBar && numVal >= 0) {
      const n = Math.min(6, Math.max(2, Number(targetBar.segments || 4)));
      const rawPct = numVal > 100 ? (numVal / 255) * 100 : Math.max(0, Math.min(100, numVal));
      // Physical B8 saturation bar outputs 0 at TOP and 100 at BOTTOM:
      // In miboxer_catalog.js, sat_seg_1 is drawn at BOTTOM (idx=0) and sat_seg_N at TOP (idx=n-1).
      // So 0% (top touch) -> sat_seg_N (top button), 50% -> middle, 100% (bottom touch) -> sat_seg_1 (bottom button)!
      if (pref === 'sat_seg_') {
        const fromTopIdx = Math.min(n - 1, Math.max(0, Math.floor((rawPct / 100.0001) * n)));
        const idx = (n - 1) - fromTopIdx;
        return {
          action: `${pref}${idx + 1}`,
          value: idx + 1,
          label: targetBar.labels[idx] || `Slot ${idx + 1}`,
          converted: true
        };
      }
      const effPct = (pref === 'bri_seg_') ? normalizeSliderPct(numVal, 'brightness') : rawPct;
      const idx = Math.min(n - 1, Math.max(0, Math.floor((effPct / 100.0001) * n)));
      return {
        action: `${pref}${idx + 1}`,
        value: idx + 1,
        label: targetBar.labels[idx] || `Slot ${idx + 1}`,
        converted: true
      };
    }

    return { action, value: numVal, label: '', converted: false };
  }


  function resolveCustomToPhysicalAction(action, value, zone, touchZones, cal) {
    const act = String(action || '');
    const m = act.match(/^(hue|sat|cct|bri)_seg_(\d+)$/);
    if (!m) return { action: act, value: value, visDeg: undefined, pct: undefined, converted: false };
    const kind = m[1];
    const segNum = Math.max(1, Number(m[2] || value || 1));
    const tz = normalizeTouchZones(touchZones);
    if (kind === 'hue') {
      const n = Math.min(12, Math.max(2, Number(tz.hue_ring.segments || 6)));
      const span = 360 / n;
      const off = Number(tz.hue_ring.offset_deg || 0);
      const visDeg = (((off + (segNum - 0.5) * span) % 360) + 360) % 360;
      const c = Object.assign(defaultCalibration(), cal || {});
      const topRaw = typeof c.hueTopRaw === 'number' ? c.hueTopRaw : (c.wheel_top_raw ?? 0);
      const dir = (c.hueDir === -1 || c.wheel_dir === -1) ? -1 : 1;
      const rawHue = Math.round((((topRaw + dir * visDeg) % 360) + 360) % 360);
      return { action: 'hue', value: rawHue, visDeg, converted: true };
    }
    const cfg = kind === 'sat' ? tz.sat_bar : (kind === 'cct' ? tz.cct_bar : tz.bri_bar);
    const n = Math.min(6, Math.max(2, Number((cfg && cfg.segments) || 4)));
    const pct = Math.max(0, Math.min(100, Math.round(((segNum - 0.5) / n) * 100)));
    if (kind === 'sat') return { action: 'saturation', value: Math.max(0, Math.min(100, Math.round(100 - pct))), pct, converted: true };
    if (kind === 'cct') return { action: 'color_temp', value: Math.round(370 - (pct / 100) * 217), pct, converted: true };
    return { action: 'brightness', value: pct, pct, converted: true };
  }


  function computePeelClipPolygons(peelPct) {
    const p = Math.max(0, Math.min(100, Number(peelPct) || 0));
    if (p <= 0.5) return { overClip: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', flapClip: 'polygon(100% 0%, 100% 0%, 100% 0%)', flapOpacity: 0 };
    if (p >= 99.5) return { overClip: 'polygon(0% 100%, 0% 100%, 0% 100%)', flapClip: 'polygon(0% 0%, 0% 0%, 0% 0%)', flapOpacity: 0 };
    const d = (p / 100) * 200;
    if (d <= 100) {
      const xCut = 100 - d, yCut = d;
      const fx = Math.max(0, xCut - d * 0.28), fy = Math.min(100, yCut + d * 0.28);
      return {
        overClip: `polygon(0% 0%, ${xCut.toFixed(1)}% 0%, 100% ${yCut.toFixed(1)}%, 100% 100%, 0% 100%)`,
        flapClip: `polygon(${xCut.toFixed(1)}% 0%, 100% ${yCut.toFixed(1)}%, ${fx.toFixed(1)}% ${fy.toFixed(1)}%)`,
        flapOpacity: 0.92
      };
    }
    const rem = 200 - d, xBot = rem, yLeft = 100 - rem;
    const fx = Math.max(0, xBot * 0.55), fy = Math.min(100, yLeft + (100 - yLeft) * 0.45);
    return {
      overClip: `polygon(0% ${yLeft.toFixed(1)}%, ${xBot.toFixed(1)}% 100%, 0% 100%)`,
      flapClip: `polygon(0% ${yLeft.toFixed(1)}%, ${xBot.toFixed(1)}% 100%, ${fx.toFixed(1)}% ${fy.toFixed(1)}%)`,
      flapOpacity: Math.max(0.18, rem / 110)
    };
  }

  function mountPeelableStage(containerEl, opts) {
    injectStudioStyles(containerEl);
    const Cat = root.MiBoxerCatalog;
    if (!containerEl || !Cat) return null;
    const overlayModel = typeof opts.overlayModel === 'string' ? (Cat.MODELS.find(m => m.id === opts.overlayModel) || Cat.MODELS[0]) : opts.overlayModel;
    const baseId = (overlayModel && (overlayModel.baseModel || overlayModel.base)) || opts.physicalModelId || 'B8';
    const candPhys = opts.physicalModel
      ? (typeof opts.physicalModel === 'string' ? Cat.MODELS.find(m => m.id === opts.physicalModel) : opts.physicalModel)
      : null;
    const physicalModel = (candPhys && (!Cat.areModelsPhysicallyCompatible || Cat.areModelsPhysicallyCompatible(overlayModel, candPhys)))
      ? candPhys
      : (Cat.MODELS.find(m => m.id === baseId && !m.isCustom) || Cat.MODELS.find(m => (m.base || m.id) === String(baseId).replace(/-B$/, '') && !m.isCustom) || Cat.MODELS[0]);

    let peelPct = Math.max(0, Math.min(100, Number(opts.initialPeelPct || 0)));
    const maxH = opts.maxHeight || 'clamp(370px, 56vh, 620px)';
    const linkedTitle = opts.linkedBadgeText || `Custom Stencil ⇄ Bare ${physicalModel.id}`;

    containerEl.innerHTML = `
      <div class="mlrs-peel-wrap">
        <div class="mlrs-peel-bar">
          <button type="button" class="mlrs-peel-btn" data-role="peel-toggle">🩹 Peel Back Stencil</button>
          <input type="range" min="0" max="100" value="${peelPct}" data-role="peel-range" style="width:105px;cursor:pointer;accent-color:#0369a1"/>
          <span data-role="peel-lbl" style="font-weight:700;min-width:110px;text-align:left">Stencil On (0%)</span>
          <span style="color:#0369a1;font-weight:700">${linkedTitle}</span>
        </div>
        <div class="mlrs-peel-stack" data-role="peel-stack">
          <div class="mlrs-peel-under" data-role="under-stage"></div>
          <div class="mlrs-peel-over" data-role="over-stage"></div>
          <div class="mlrs-peel-flap" data-role="peel-flap"></div>
          <div class="mlrs-peel-corner-hit" data-role="peel-corner" title="Click corner to peel back custom stencil"></div>
        </div>
      </div>
    `;

    const stackEl = containerEl.querySelector('[data-role="peel-stack"]');
    const underEl = containerEl.querySelector('[data-role="under-stage"]');
    const overEl  = containerEl.querySelector('[data-role="over-stage"]');
    const flapEl  = containerEl.querySelector('[data-role="peel-flap"]');
    const cornerEl = containerEl.querySelector('[data-role="peel-corner"]');
    const btnEl   = containerEl.querySelector('[data-role="peel-toggle"]');
    const rangeEl = containerEl.querySelector('[data-role="peel-range"]');
    const lblEl   = containerEl.querySelector('[data-role="peel-lbl"]');

    const underCtrl = mountInteractiveStage(underEl, {
      model: physicalModel, uid: `${opts.uid || 'peel'}_phys`, maxHeight: maxH,
      facia: null, touchZones: null,
      calibration: opts.physicalCalibration || opts.calibration, activeZone: opts.activeZone ?? 1,
      onZoneChange: (z) => { if (opts.onZoneChange) opts.onZoneChange(z); },
      onScrubPreview: opts.onScrubPreview,
      onAction: (act, val, z, lbl, meta) => { if (opts.onPhysicalAction) opts.onPhysicalAction(act, val, z, lbl, meta); else if (opts.onAction) opts.onAction(act, val, z, lbl, meta); }
    });

    const overCtrl = mountInteractiveStage(overEl, {
      model: overlayModel, uid: `${opts.uid || 'peel'}_cust`, maxHeight: maxH, squareHeight: opts.squareHeight,
      facia: opts.facia || (overlayModel && overlayModel.facia),
      touchZones: opts.touchZones || (overlayModel && overlayModel.touchZones),
      calibration: opts.calibration, activeZone: opts.activeZone ?? 1, stepState: opts.stepState, pinTouchPuck: opts.pinTouchPuck, hasBoundDevice: true,
      onZoneChange: (z) => { if (opts.onZoneChange) opts.onZoneChange(z); },
      onScrubPreview: opts.onScrubPreview,
      onAction: (act, val, z, lbl, meta) => { if (opts.onCustomAction) opts.onCustomAction(act, val, z, lbl, meta); else if (opts.onAction) opts.onAction(act, val, z, lbl, meta); }
    });

    function applyPeel(nextPct, isScrub) {
      peelPct = Math.max(0, Math.min(100, Number(nextPct) || 0));
      if (stackEl) stackEl.classList.toggle('scrubbing', Boolean(isScrub));
      const clips = computePeelClipPolygons(peelPct);
      if (overEl) { overEl.style.clipPath = clips.overClip; overEl.style.pointerEvents = peelPct >= 85 ? 'none' : 'auto'; }
      if (flapEl) { flapEl.style.clipPath = clips.flapClip; flapEl.style.opacity = String(clips.flapOpacity); }
      if (rangeEl && Number(rangeEl.value) !== Math.round(peelPct)) rangeEl.value = String(Math.round(peelPct));
      if (btnEl) {
        btnEl.classList.toggle('peeled', peelPct >= 50);
        btnEl.textContent = peelPct >= 85 ? '🩹 Re-Apply Stencil' : (peelPct > 10 ? '🩹 Peel Fully (100%)' : '🩹 Peel Back Stencil');
      }
      if (lblEl) lblEl.textContent = peelPct === 0 ? 'Stencil On (0%)' : (peelPct >= 98 ? `Bare ${physicalModel.id}` : `Peeled ${Math.round(peelPct)}%`);
    }
    const cyclePeel = () => applyPeel(peelPct < 40 ? 52 : (peelPct < 92 ? 100 : 0), false);
    if (btnEl) btnEl.onclick = cyclePeel;
    if (cornerEl) cornerEl.onclick = (e) => { e.stopPropagation(); cyclePeel(); };
    if (rangeEl) { rangeEl.oninput = (e) => applyPeel(e.target.value, true); rangeEl.onchange = (e) => applyPeel(e.target.value, false); }
    applyPeel(peelPct, false);

    return {
      underCtrl, overCtrl,
      setPeel: (p) => applyPeel(p, false),
      pulseAction: (action, zone, isRf, val, sourceLayer) => {
        if (sourceLayer === 'physical') {
          if (underCtrl && underCtrl.pulseAction) underCtrl.pulseAction(action, zone, isRf, val);
          const conv = resolvePhysicalToCustomAction(action, val ?? -1, zone, opts.touchZones || (overlayModel && overlayModel.touchZones), opts.calibration);
          if (overCtrl && overCtrl.pulseAction) overCtrl.pulseAction(conv.converted ? conv.action : action, zone, isRf, conv.converted ? conv.value : val);
        } else {
          if (overCtrl && overCtrl.pulseAction) overCtrl.pulseAction(action, zone, isRf, val);
          const rev = resolveCustomToPhysicalAction(action, val, zone, opts.touchZones || (overlayModel && overlayModel.touchZones), opts.physicalCalibration || opts.calibration);
          if (underCtrl && underCtrl.pulseAction) underCtrl.pulseAction(rev.action, zone, isRf, rev.value);
        }
      }
    };
  }


  function submitPostDownloadForm(actionUrl, safeName, text) {
    let ifr = document.getElementById('mlrs_hidden_dl_iframe');
    if (!ifr) {
      ifr = document.createElement('iframe');
      ifr.id = 'mlrs_hidden_dl_iframe';
      ifr.name = 'mlrs_hidden_dl_iframe';
      ifr.style.display = 'none';
      document.body.appendChild(ifr);
    }
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = actionUrl;
    form.target = 'mlrs_hidden_dl_iframe';
    form.enctype = 'application/x-www-form-urlencoded';
    form.style.display = 'none';
    const fnInput = document.createElement('input');
    fnInput.type = 'hidden'; fnInput.name = 'filename'; fnInput.value = safeName;
    const ctInput = document.createElement('input');
    ctInput.type = 'hidden'; ctInput.name = 'content'; ctInput.value = text;
    form.appendChild(fnInput);
    form.appendChild(ctInput);
    document.body.appendChild(form);
    form.submit();
    setTimeout(() => form.remove(), 5000);
  }

  async function triggerBrowserBlobOrDataDownload(safeName, text, mime) {
    if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
      try {
        const ext = safeName.endsWith('.json') ? '.json' : '.svg';
        const handle = await window.showSaveFilePicker({
          suggestedName: safeName,
          types: [{ description: ext === '.json' ? 'POD JSON' : '1:1 Vector SVG', accept: { [mime]: [ext] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    try {
      const blob = new Blob([text], { type: mime || 'application/octet-stream' });
      const bUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = bUrl;
      a.setAttribute('download', safeName);
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(bUrl); }, 60000);
      return true;
    } catch (_) {
      const b64 = btoa(unescape(encodeURIComponent(text)));
      const a = document.createElement('a');
      a.href = `data:${mime || 'application/octet-stream'};base64,${b64}`;
      a.setAttribute('download', safeName);
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 4000);
      return true;
    }
  }

  async function downloadTextFile(filename, content, mimeType, opts) {
    const safeName = String(filename || 'stencil_1to1.svg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const mime = mimeType || 'image/svg+xml';
    const text = String(content || '');
    if (root.__MLRS_STAGE_DOWNLOAD) {
      try {
        const dlUrl = await root.__MLRS_STAGE_DOWNLOAD(safeName, text, mime);
        if (dlUrl) {
          const iframe = document.createElement('iframe');
          iframe.style.display = 'none';
          iframe.src = dlUrl;
          document.body.appendChild(iframe);
          setTimeout(() => iframe.remove(), 60000);
          return true;
        }
      } catch (_) {}
    }
    const postEndpoint = (opts && opts.downloadEndpoint)
      || (opts && opts.hubBase ? `${String(opts.hubBase).replace(/\/+$/, '')}/api/remotes/download` : '');
    if (postEndpoint && typeof fetch === 'function') {
      try {
        const body = new URLSearchParams({ filename: safeName, content: text });
        const resp = await fetch(postEndpoint, { method: 'POST', body });
        if (resp && resp.ok) {
          const respText = await resp.text();
          if (respText && respText.length > 0 && !/^\s*<!doctype html/i.test(respText)) {
            return await triggerBrowserBlobOrDataDownload(safeName, respText, mime);
          }
        }
      } catch (_) {}
    }
    return await triggerBrowserBlobOrDataDownload(safeName, text, mime);
  }

  function mountShowcaseTour(containerEl, opts) {
    injectStudioStyles(containerEl);
    if (!containerEl || !opts || !Array.isArray(opts.steps) || !opts.steps.length) return null;
    const scopeRoot = opts.scopeEl || document;
    const storageKey = `mlrs_tour_${opts.tourId || 'default'}`;
    let idx = Number(localStorage.getItem(storageKey + '_idx') || 0);
    if (idx < 0 || idx >= opts.steps.length) idx = 0;
    let hidden = localStorage.getItem(storageKey + '_hide') === '1';

    function clearHighlights() {
      scopeRoot.querySelectorAll('.mlrs-tour-focus').forEach(el => el.classList.remove('mlrs-tour-focus'));
    }

    function applyHighlight(step) {
      clearHighlights();
      if (hidden || !step || !step.targetSelector) return;
      const target = scopeRoot.querySelector(step.targetSelector);
      if (target) {
        target.classList.add('mlrs-tour-focus');
        if (opts.autoScroll !== false && typeof target.scrollIntoView === 'function') {
          try { target.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
      }
    }

    function render(skipScroll) {
      if (hidden) {
        clearHighlights();
        containerEl.innerHTML = `<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><button type="button" class="mlrs-tour-reopen" data-tour="open">🧭 Guided Build Path (${opts.steps.length} Steps: Bare Remote → Device-Linked Stencil)</button></div>`;
        const ob = containerEl.querySelector('[data-tour="open"]');
        if (ob) ob.onclick = () => { hidden = false; localStorage.setItem(storageKey + '_hide', '0'); render(); };
        return;
      }
      const step = opts.steps[idx];
      const hasValidator = typeof step.isComplete === 'function';
      const done = hasValidator ? Boolean(step.isComplete()) : false;
      const dotsHtml = opts.steps.map((st, di) => {
        const stDone = typeof st.isComplete === 'function' && st.isComplete();
        return `<span class="mlrs-tour-dot ${di === idx ? 'on' : ''}" style="${stDone && di !== idx ? 'background:#10b981;opacity:0.85' : ''}"></span>`;
      }).join('');

      const statusBadge = hasValidator
        ? (done
            ? `<span class="mlrs-tour-done-badge">✅ Step Validated — Click Next ▶</span>`
            : `<span class="mlrs-tour-pending-badge">🎯 Highlighted Area Active: ${step.hintShort || 'Complete highlighted control'}</span>`)
        : '';

      containerEl.innerHTML = `
        <div class="mlrs-tour-bar" style="${done ? 'border-color:#86efac;background:linear-gradient(90deg,rgba(220,252,231,0.45),var(--mlrs-bg))' : ''}">
          <div style="display:flex;align-items:flex-start;gap:10px;min-width:0;flex:1">
            <span style="font-size:18px;line-height:1;margin-top:2px">${done ? '✅' : '🧭'}</span>
            <div style="min-width:0;flex:1">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px">
                <span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:var(--mlrs-primary)">GUIDED PATH ${idx + 1} OF ${opts.steps.length}</span>
                <span style="font-size:12.5px;font-weight:700;color:var(--mlrs-fg)">${step.title}</span>
                <span style="display:inline-flex;gap:4px;align-items:center">${dotsHtml}</span>
                ${statusBadge}
              </div>
              <div style="font-size:11.5px;color:var(--mlrs-muted-fg);line-height:1.38">${step.body}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex-shrink:0">
            <button type="button" class="mlrs-btn" data-tour="prev" style="padding:4px 9px;font-size:11.5px">◀ Prev</button>
            ${step.actionLabel ? `<button type="button" class="mlrs-btn ${done ? '' : 'primary'}" data-tour="act" style="padding:4px 10px;font-size:11.5px">${step.actionLabel}</button>` : ''}
            <button type="button" class="mlrs-btn ${done ? 'primary' : ''}" data-tour="next" style="padding:4px 10px;font-size:11.5px">${idx === opts.steps.length - 1 ? 'Finish ✓' : 'Next ▶'}</button>
            <button type="button" class="mlrs-btn" data-tour="hide" style="padding:4px 8px;font-size:11.5px">✕ Hide</button>
          </div>
        </div>`;

      if (!skipScroll) applyHighlight(step);
      else {
        clearHighlights();
        const t = step.targetSelector ? scopeRoot.querySelector(step.targetSelector) : null;
        if (t) t.classList.add('mlrs-tour-focus');
      }

      containerEl.querySelector('[data-tour="prev"]').onclick = () => {
        idx = (idx - 1 + opts.steps.length) % opts.steps.length;
        localStorage.setItem(storageKey + '_idx', String(idx));
        if (opts.steps[idx].onEnter) opts.steps[idx].onEnter();
        render();
      };
      containerEl.querySelector('[data-tour="next"]').onclick = () => {
        if (idx === opts.steps.length - 1) {
          hidden = true;
          localStorage.setItem(storageKey + '_hide', '1');
          render();
          return;
        }
        idx = (idx + 1) % opts.steps.length;
        localStorage.setItem(storageKey + '_idx', String(idx));
        if (opts.steps[idx].onEnter) opts.steps[idx].onEnter();
        render();
      };
      containerEl.querySelector('[data-tour="hide"]').onclick = () => {
        hidden = true;
        localStorage.setItem(storageKey + '_hide', '1');
        render();
      };
      const actBtn = containerEl.querySelector('[data-tour="act"]');
      if (actBtn && typeof step.onAction === 'function') {
        actBtn.onclick = () => { step.onAction(); };
      }
    }

    render();
    return { refresh: () => render(true), clearHighlights };
  }

  // ============================================================================
  // 4. SMART DEVICE-TO-REMOTE RECOMMENDER & AUTO-BUILDER WIZARD
  // ============================================================================
  function inferDeviceProfile(dev) {
    const dom = String(dev.domain || 'light').toLowerCase();
    const nm = String(dev.name || dev.entity_id || 'Device').trim();
    const low = nm.toLowerCase();
    // Pick best icon + preferred interaction style ('slider' | 'multistep' | 'button')
    if (dom === 'cover' || /blind|shade|shutter|roller|awning/.test(low)) {
      const isCurt = /curtain|drape|sheer/.test(low);
      return { kind: 'slider', icon: isCurt ? 'curtains' : 'blinds', iconEnd: 'sun', sMin: isCurt ? 0 : 100, sMax: isCurt ? 100 : 0, arrows: 'chevron', badge: 'Slider (100\u21920%)' };
    }
    if (dom === 'fan' || /\bfan\b|ventil|exhaust/.test(low)) {
      return { kind: 'multistep', icon: /exhaust|vent/.test(low) ? 'extractor' : 'fan', steps: 6, unit: 'Spd', badge: 'Step 1\u20136 + Hold' };
    }
    if (dom === 'climate' || /\bac\b|aircon|split|climate|heat|hvac/.test(low)) {
      return { kind: 'multistep', icon: /heat|towel/.test(low) ? 'heater' : 'ac', steps: 5, unit: 'Temp', badge: 'Step 1\u20135 + Hold' };
    }
    if (dom === 'media_player' || /sonos|speaker|tv|cinema|audio|amp/.test(low)) {
      const isTv = /\btv\b|cinema|projector/.test(low);
      return isTv
        ? { kind: 'button', icon: 'tv', badge: 'Tap Toggle' }
        : { kind: 'slider', icon: 'speaker', iconEnd: 'music', sMin: 0, sMax: 80, arrows: 'dots', badge: 'Vol Slider (0\u219280%)' };
    }
    if (dom === 'scene' || dom === 'script') {
      return { kind: 'button', icon: /night|sleep/.test(low) ? 'moon' : (/morning|coffee/.test(low) ? 'coffee' : 'sparkles'), badge: 'Scene Tap' };
    }
    if (dom === 'light') {
      const ic = /strip|cove|led/.test(low) ? 'strip' : (/pendant|chandelier/.test(low) ? 'pendant' : (/lamp|bed/.test(low) ? 'lamp' : (/downlight|spot/.test(low) ? 'downlight' : 'bulb')));
      const dimmable = dev.dimmable !== false;
      return dimmable
        ? { kind: 'slider_or_zone', icon: ic, iconEnd: 'sun', sMin: 5, sMax: 100, arrows: 'dots', badge: 'Dimmer / Zone' }
        : { kind: 'button', icon: ic, badge: 'Light Toggle' };
    }
    const roomIco = /garag/.test(low) ? 'garage' : (/garden|patio|lawn/.test(low) ? 'garden' : (/lock|away/.test(low) ? 'lock' : 'power'));
    return { kind: 'button', icon: roomIco, badge: 'Tap Toggle' };
  }

  function cleanShortLabel(rawName) {
    return String(rawName || 'Device')
      .replace(/^\[Virtual\]\s*/i, '')
      .replace(/^MiBoxer 3D Smart Home Twin\s*/i, '')
      .replace(/\b(Z\d+|Light|Switch|Cover|Entity|Smart)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 11) || 'Device';
  }

  const GUIDED_APP_PRESETS = {
    app_sonos: {
      title: 'SONOS MEDIA CONTROLLER',
      subtitle: 'Dedicated Sonos volume, transport, room grouping & WLED beat sync',
      items: [
        { entity_id: 'media_player.living_sonos_vol', name: 'Sonos Volume', domain: 'media_player', overrideKind: 'slider', customProf: { kind: 'slider', icon: 'speaker', iconEnd: 'music', sMin: 0, sMax: 80, arrows: 'dots', badge: 'Volume (0\u219280%)' } },
        { entity_id: 'media_player.sonos_play_pause', name: 'Play / Pause', domain: 'media_player', overrideKind: 'button', customProf: { kind: 'button', icon: 'music', badge: 'Tap Play/Pause' } },
        { entity_id: 'media_player.sonos_next', name: 'Next Track', domain: 'media_player', overrideKind: 'button', customProf: { kind: 'button', icon: 'sparkles', badge: 'Skip Next' } },
        { entity_id: 'media_player.sonos_source', name: 'PlaylistCycle', domain: 'media_player', overrideKind: 'multistep', customProf: { kind: 'multistep', icon: 'speaker', steps: 5, unit: 'Fav', badge: '5 Playlists' } },
        { entity_id: 'media_player.sonos_group', name: 'Room Group', domain: 'media_player', overrideKind: 'multistep', customProf: { kind: 'multistep', icon: 'tv', steps: 4, unit: 'Grp', badge: 'Speaker Group' } },
        { entity_id: 'scene.wled_beat_party', name: 'Beat Party', domain: 'scene', overrideKind: 'button', customProf: { kind: 'button', icon: 'strip', badge: 'WLED Beat Sync' } },
        { entity_id: 'light.lounge_downlights', name: 'Mood Dimmer', domain: 'light', dimmable: true, overrideKind: 'slider', customProf: { kind: 'slider', icon: 'lamp', iconEnd: 'sun', sMin: 5, sMax: 100, arrows: 'dots', badge: 'Mood Dimmer' } }
      ]
    },
    app_cinema: {
      title: 'HOME CINEMA SUITE',
      subtitle: 'One-touch blackout blinds, bias lighting, Sonos TV soundbar & climate',
      items: [
        { entity_id: 'cover.living_roller_blinds', name: 'Blackout', domain: 'cover', overrideKind: 'slider', customProf: { kind: 'slider', icon: 'blinds', iconEnd: 'moon', sMin: 100, sMax: 0, arrows: 'chevron', badge: 'Shade 100\u21920%' } },
        { entity_id: 'media_player.cinema_sonos', name: 'TV Audio', domain: 'media_player', overrideKind: 'slider', customProf: { kind: 'slider', icon: 'tv', iconEnd: 'speaker', sMin: 0, sMax: 85, arrows: 'dots', badge: 'Soundbar Vol' } },
        { entity_id: 'light.cove_bias_strip', name: 'Bias Glow', domain: 'light', dimmable: true, overrideKind: 'slider', customProf: { kind: 'slider', icon: 'strip', iconEnd: 'sun', sMin: 5, sMax: 60, arrows: 'dots', badge: 'Bias 5\u219260%' } },
        { entity_id: 'scene.movie_night', name: 'Movie Start', domain: 'scene', overrideKind: 'button', customProf: { kind: 'button', icon: 'sparkles', badge: 'Start Cinema' } },
        { entity_id: 'scene.intermission', name: 'Pause / Snack', domain: 'scene', overrideKind: 'button', customProf: { kind: 'button', icon: 'coffee', badge: '25% Lights' } },
        { entity_id: 'climate.split_system_ac', name: 'Quiet AC', domain: 'climate', overrideKind: 'multistep', customProf: { kind: 'multistep', icon: 'ac', steps: 4, unit: 'Temp', badge: 'Quiet Climate' } }
      ]
    },
    app_care: {
      title: 'EASY-LIVING BEDSIDE',
      subtitle: 'Uncluttered high-contrast controls with Night Glow for effortless reach',
      items: [
        { entity_id: 'light.bedroom_main', name: 'Main Light', domain: 'light', dimmable: true, overrideKind: 'slider', customProf: { kind: 'slider', icon: 'bulb', iconEnd: 'sun', sMin: 10, sMax: 100, arrows: 'dots', badge: 'Easy Dimmer' } },
        { entity_id: 'fan.ceiling_fan', name: 'Breeze Fan', domain: 'fan', overrideKind: 'multistep', customProf: { kind: 'multistep', icon: 'fan', steps: 4, unit: 'Spd', badge: 'Fan 1-4' } },
        { entity_id: 'cover.sheer_curtains', name: 'Curtains', domain: 'cover', overrideKind: 'button', customProf: { kind: 'button', icon: 'curtains', badge: 'Open / Close' } },
        { entity_id: 'scene.night_path', name: 'Night Path', domain: 'scene', overrideKind: 'button', customProf: { kind: 'button', icon: 'moon', badge: 'Hallway 10%' } },
        { entity_id: 'scene.morning_tea', name: 'Morning', domain: 'scene', overrideKind: 'button', customProf: { kind: 'button', icon: 'coffee', badge: 'Kettle + Blinds' } }
      ]
    }
  };

  function synthesizeRemoteForDevices(modelId, selectedDevs, synthOpts) {
    const so = synthOpts || {};
    const usageMode = so.usageMode || 'wall';
    const panelHeading = so.panelHeading || `${selectedDevs.length}-DEVICE SMART PANEL`;
    const Cat = root.MiBoxerCatalog;
    const baseModel = Cat.MODELS.find(m => m.id === modelId && !m.isCustom);
    if (!baseModel) return null;
    const bp = Cat.getPanelBlueprint ? Cat.getPanelBlueprint(baseModel) : null;
    if (!bp || !Array.isArray(bp.slots) || !bp.slots.length) return null;
    const dims = Cat.getPhysicalDims ? Cat.getPhysicalDims(baseModel) : { width_mm: 86, height_mm: 86, form_factor: 'panel' };
    const tz = normalizeTouchZones(null);
    const pads = {};
    const bindings = [];

    const sliders = [];
    const stepsAndBtns = [];
    selectedDevs.forEach(d => {
      const baseProf = d.customProf ? Object.assign({}, d.customProf) : inferDeviceProfile(d);
      const prof = Object.assign({}, baseProf, d.overrideKind ? { kind: d.overrideKind } : {});
      const item = { dev: d, prof, shortLbl: cleanShortLabel(d.name) };
      if (prof.kind === 'slider') sliders.push(item);
      else if (prof.kind === 'slider_or_zone') {
        if (sliders.length < 3 && selectedDevs.length <= 8) sliders.push(Object.assign({}, item, { prof: Object.assign({}, prof, { kind: 'slider' }) }));
        else stepsAndBtns.push(item);
      } else {
        stepsAndBtns.push(item);
      }
    });

    const ringSlot = bp.slots.find(s => s.surf === 'hue_ring' && s.type === 'ring');
    const hHueSlot = bp.slots.find(s => s.surf === 'hue_ring' && s.type === 'hbar');
    const barSlots = bp.slots.filter(s => s.surf && s.surf !== 'hue_ring');
    const allSegSurfaces = [];
    if (ringSlot) allSegSurfaces.push({ surf: 'hue_ring', pref: 'hue_seg_', maxSlider: 4, maxBtn: 6, isRing: true });
    if (hHueSlot) allSegSurfaces.push({ surf: 'hue_ring', pref: 'hue_seg_', maxSlider: 3, maxBtn: 4, isRing: false });
    barSlots.forEach(bs => {
      const pref = bs.surf.split('_')[0] + '_seg_';
      allSegSurfaces.push({ surf: bs.surf, pref, maxSlider: 2, maxBtn: 4, isRing: false, slotKey: bs.key });
    });

    const discreteSlots = bp.slots.filter(s => !s.surf && s.key !== 'btn_on' && s.key !== 'btn_off');
    const onOffSlots = bp.slots.filter(s => s.key === 'btn_on' || s.key === 'btn_off');

    const sliderQueue = sliders.slice();
    const btnQueue = stepsAndBtns.slice();

    allSegSurfaces.forEach(sf => {
      if (!sliderQueue.length && btnQueue.length <= discreteSlots.length) return;
      if (sliderQueue.length === 1 && !sf.isRing && sf.slotKey) {
        const it = sliderQueue.shift();
        pads[sf.slotKey] = {
          customTrack: true, segmentMode: 'slider',
          label: it.shortLbl, sublabel: `${it.prof.sMin ?? 0}\u2192${it.prof.sMax ?? 100}%`,
          icon: it.prof.icon, iconEnd: it.prof.iconEnd || 'sun', iconPos: 'both',
          sliderMin: it.prof.sMin ?? 0, sliderMax: it.prof.sMax ?? 100,
          sliderPitch: 2.0, sliderArrows: it.prof.arrows || 'chevron', luminous: true
        };
        bindings.push({ slot: sf.slotKey, gesture: 'slider', entity_id: it.dev.entity_id, label: it.dev.name, twinZone: it.dev.twinZone, twinId: it.dev.twinId });
        return;
      }
      const wantFromSliders = Math.min(sf.maxSlider, sliderQueue.length);
      const overflowBtns = Math.max(0, btnQueue.length - discreteSlots.length);
      const wantTotal = Math.min(sf.maxBtn, Math.max(wantFromSliders > 0 ? Math.max(2, wantFromSliders) : 0, wantFromSliders + Math.min(sf.maxBtn - wantFromSliders, overflowBtns)));
      if (wantTotal >= 2) {
        tz[sf.surf].enabled = true;
        tz[sf.surf].segments = wantTotal;
        if (sf.isRing) tz[sf.surf].offset_deg = wantTotal === 4 ? -45 : -30;
        tz[sf.surf].labels = [];
        for (let i = 0; i < wantTotal; i++) {
          const sKey = `${sf.pref}${i + 1}`;
          const it = sliderQueue.shift() || btnQueue.shift();
          if (!it) {
            pads[sKey] = { style: 'blank' };
            tz[sf.surf].labels.push('');
            continue;
          }
          tz[sf.surf].labels.push(it.shortLbl);
          if (it.prof.kind === 'slider') {
            pads[sKey] = {
              segmentMode: 'slider', label: it.shortLbl,
              sublabel: `${it.prof.sMin ?? 0}\u2192${it.prof.sMax ?? 100}%`,
              icon: it.prof.icon, iconEnd: it.prof.iconEnd || 'sun', iconPos: 'both',
              sliderMin: it.prof.sMin ?? 0, sliderMax: it.prof.sMax ?? 100,
              sliderPitch: 2.1, sliderArrows: it.prof.arrows || 'chevron', luminous: i === 0
            };
            bindings.push({ slot: sKey, gesture: 'slider', entity_id: it.dev.entity_id, label: it.dev.name, twinZone: it.dev.twinZone, twinId: it.dev.twinId });
          } else if (it.prof.kind === 'multistep') {
            pads[sKey] = {
              icon: it.prof.icon, iconPos: sf.isRing ? 'left' : 'top', label: it.shortLbl,
              sublabel: `1-${it.prof.steps || 5} \u2022 Hold`,
              multifunc: { enabled: true, steps: it.prof.steps || 5, unit: it.prof.unit || 'Spd' }
            };
            bindings.push({ slot: sKey, gesture: 'single_tap', entity_id: it.dev.entity_id, label: it.dev.name, twinZone: it.dev.twinZone, twinId: it.dev.twinId });
          } else {
            pads[sKey] = { icon: it.prof.icon, iconPos: sf.isRing ? 'left' : 'top', label: it.shortLbl };
            bindings.push({ slot: sKey, gesture: 'single_tap', entity_id: it.dev.entity_id, label: it.dev.name, twinZone: it.dev.twinZone, twinId: it.dev.twinId });
          }
        }
      }
    });

    const remAll = sliderQueue.concat(btnQueue);
    const allBtnTargets = discreteSlots.concat(onOffSlots);
    if (onOffSlots.find(s => s.key === 'btn_on') && remAll.length <= discreteSlots.length) {
      pads.btn_on = { icon: 'power', label: 'All ON', luminous: true };
    }
    if (onOffSlots.find(s => s.key === 'btn_off') && remAll.length <= discreteSlots.length) {
      pads.btn_off = { icon: 'moon', label: 'All OFF' };
    }

    allBtnTargets.forEach(sl => {
      if (pads[sl.key]) return;
      const it = remAll.shift();
      if (!it) {
        pads[sl.key] = { style: 'blank' };
        return;
      }
      if (it.prof.kind === 'multistep' || it.prof.kind === 'slider') {
        pads[sl.key] = {
          icon: it.prof.icon, label: it.shortLbl,
          multifunc: { enabled: true, steps: it.prof.steps || 5, unit: it.prof.unit || 'Lvl' }
        };
      } else {
        pads[sl.key] = { icon: it.prof.icon, label: it.shortLbl };
      }
      bindings.push({ slot: sl.key, gesture: 'single_tap', entity_id: it.dev.entity_id, label: it.dev.name, twinZone: it.dev.twinZone, twinId: it.dev.twinId });
    });

    const unplacedCount = remAll.length;
    const totalCap = allBtnTargets.length + allSegSurfaces.reduce((acc, s) => acc + s.maxBtn, 0);

    let score = 92;
    if (unplacedCount > 0) score -= unplacedCount * 18;
    const ratio = selectedDevs.length / Math.max(1, discreteSlots.length + allSegSurfaces.length * 3);
    if (ratio < 0.30) score -= Math.round((0.30 - ratio) * 40);
    if (sliders.length > 0 && allSegSurfaces.length === 0) score -= 24;

    const mid = baseModel.id;
    const isWallGlass = /^(B[0-8]|U[1-3]|M4)/.test(mid);
    let usageBadge = '';

    if (usageMode === 'wall') {
      if (isWallGlass) { score += 7; usageBadge = 'Wall Glass Fit'; }
      else if (mid === 'K6') { score += 5; usageBadge = 'Rotary Wall Dial'; }
      else { score -= 18; usageBadge = 'Handheld (Not Wall)'; }
    } else if (usageMode === 'sofa') {
      if (/^(FUT089|FUT089S|C8)/.test(mid)) { score += 8; usageBadge = 'Ergonomic Sofa Remote'; }
      else if (/^(K6|K3S|S2)/.test(mid)) { score += 7; usageBadge = 'Coffee-Table / Bedside Puck'; }
      else { score -= 14; usageBadge = 'Wall Plate Form Factor'; }
    } else if (usageMode === 'phone_qr') {
      if (mid === 'B8' && sliders.length >= 2) { score += 8; usageBadge = 'Ideal Mobile Portrait Layout'; }
      else if (mid === 'B0' || mid === 'K6' || mid === 'B4') { score += 6; usageBadge = 'Thumb-Friendly Phone Kiosk'; }
      else if (/^FUT/.test(mid)) { score += 3; usageBadge = 'Tall Phone Remote'; }
    }

    if (so.purposeMode === 'room' && so.subChoice === 'Whole House') {
      if (mid === 'B8' && usageMode !== 'sofa') { score += 11; usageBadge = '8-Zone Whole-Home Master Glass'; }
      else if ((mid === 'FUT089' || mid === 'C8') && usageMode === 'sofa') { score += 11; usageBadge = '8-Zone Whole-Home Sofa Master'; }
      else if (baseModel.zones < 8) { score -= 8; }
    } else if (so.purposeMode === 'room' && (so.subChoice === 'Garage' || so.subChoice === 'Garden & Patio' || so.subChoice === 'AC & Fan Room')) {
      if (usageMode === 'wall' && (mid === 'B0' || mid === 'B3' || mid === 'B4' || mid === 'K6')) { score += 8; }
      if (usageMode === 'sofa' && (mid === 'K6' || mid === 'S2W+')) { score += 10; usageBadge = 'Compact Rotary / Table Dial'; }
      if (mid === 'B8' && selectedDevs.length <= 5) { score -= 9; }
    }
    if (so.purposeMode === 'app' && so.subChoice === 'app_sonos' && (mid === 'K6' || mid === 'B0' || mid === 'FUT089')) {
      score += 4;
    }
    score = Math.max(30, Math.min(99, score));

    const facia = {
      v: 2, enabled: true,
      theme: (usageMode === 'phone_qr' || usageMode === 'sofa' || baseModel.finish === 'black') ? 'matte_black' : 'pure_white',
      fontFamily: 'geometric', fontScale: 100,
      panelTitle: String(panelHeading).slice(0, 26).toUpperCase(),
      defaultPadStyle: 'keycap', showLedPinhole: true, hideLogo: true,
      luminous: { enabled: true, border: true, header: true, slots: usageMode === 'sofa' },
      pads
    };

    const summaryReason = unplacedCount === 0
      ? `${usageBadge ? usageBadge + ' \u2022 ' : ''}Fits all ${selectedDevs.length} controls (${sliders.length} variable slider${sliders.length === 1 ? '' : 's'} + ${selectedDevs.length - sliders.length} tap/step pad${selectedDevs.length - sliders.length === 1 ? '' : 's'}) on ${dims.width_mm}\u00d7${dims.height_mm} mm.`
      : `Places ${selectedDevs.length - unplacedCount} of ${selectedDevs.length} controls (${unplacedCount} overflow \u2014 pick higher-capacity layout).`;

    return { model: baseModel, dims, score, unplacedCount, totalCap, tz, facia, bindings, summaryReason, usageBadge, sliderCount: sliders.length };
  }

  function openDeviceRecommenderWizard(opts) {
    injectStudioStyles();
    const o = opts || {};
    const Cat = root.MiBoxerCatalog;

    const twinStarterDevs = [
      // Climate Suite (AC + Ceiling Fan Room)
      { entity_id: 'climate.bedroom_split_ac', name: 'Split System AC (16–28°C)', domain: 'climate', room: 'AC & Fan Room', twinZone: 3, twinId: 'z3_ac' },
      { entity_id: 'fan.lounge_fan', name: 'Ceiling Fan (6-Speed / RPM)', domain: 'fan', room: 'AC & Fan Room', twinZone: 4, twinId: 'z4_fan' },
      { entity_id: 'cover.study_blinds', name: 'Room Roller Blinds', domain: 'cover', room: 'AC & Fan Room', twinZone: 2, twinId: 'z2_blinds' },
      { entity_id: 'light.lounge_downlights', name: 'Room Downlights', domain: 'light', dimmable: true, room: 'AC & Fan Room', twinZone: 1, twinId: 'z1_curtains' },
      // Garage & Driveway
      { entity_id: 'cover.garage_door', name: 'Garage Roller Door', domain: 'cover', room: 'Garage', overrideKind: 'button', twinZone: 6, twinId: 'z6_garage', customProf: { kind: 'button', icon: 'garage_door', badge: 'Door Open/Shut' } },
      { entity_id: 'cover.entrance_gate', name: 'Driveway Entrance Gate', domain: 'cover', room: 'Garage', overrideKind: 'button', twinZone: 7, twinId: 'z7_gate', customProf: { kind: 'button', icon: 'gate', badge: 'Gate Slide' } },
      { entity_id: 'light.driveway_lights', name: 'Garage & Driveway Floods', domain: 'light', dimmable: true, room: 'Garage', twinZone: 0, twinId: 'z0_driveway' },
      { entity_id: 'scene.garage_lockdown', name: 'Night Security Lockdown', domain: 'scene', room: 'Garage', twinZone: 0, twinId: 'master_all', customProf: { kind: 'button', icon: 'shield_home', badge: 'Lockdown Tap' } },
      // Garden & Patio
      { entity_id: 'switch.lawn_sprinklers', name: 'Lawn Pop-Up Sprinklers', domain: 'switch', room: 'Garden & Patio', overrideKind: 'slider', twinZone: 8, twinId: 'z8_sprinklers', customProf: { kind: 'slider', icon: 'sprinkler', iconEnd: 'sun', sMin: 0, sMax: 100, arrows: 'dots', badge: 'Water Throw 0–100%' } },
      { entity_id: 'cover.living_curtains', name: 'Patio Curtains / Awning', domain: 'cover', room: 'Garden & Patio', twinZone: 1, twinId: 'z1_curtains' },
      { entity_id: 'light.garden_pathway', name: 'Garden & Pathway Lights', domain: 'light', dimmable: true, room: 'Garden & Patio', twinZone: 0, twinId: 'z0_driveway', customProf: { kind: 'slider', icon: 'garden', iconEnd: 'sun', sMin: 10, sMax: 100, arrows: 'chevron', badge: 'Dimmer 10–100%' } },
      { entity_id: 'scene.scene_beat_mode', name: 'Sunset / Beat Party Scene', domain: 'scene', room: 'Garden & Patio', twinZone: 9, twinId: 'scene_mode', customProf: { kind: 'button', icon: 'sparkles', badge: 'Scene Cycle' } },
      // Additional Whole-House / Hallway & Audio
      { entity_id: 'climate.hall_radiator', name: 'Hallway Hydronic Radiator', domain: 'climate', room: 'Living & Hall', twinZone: 5, twinId: 'z5_radiator' },
      { entity_id: 'media_player.living_sonos', name: 'Lounge Sonos Audio', domain: 'media_player', room: 'Living & Hall', twinZone: 9, twinId: 'scene_mode' }
    ];

    let rawDevs = Array.isArray(o.devices) && o.devices.length ? o.devices.map(d => {
      const nm = `${d.name || ''} ${d.entity_id || ''}`.toLowerCase();
      const guessedRoom = d.room || (/bed|bath|hall/.test(nm) ? 'Bedroom & Bath' : (/garag|gate|drive|lawn|patio|front/.test(nm) ? 'Garage & Exterior' : 'Living & Study'));
      return Object.assign({}, d, { room: guessedRoom });
    }) : twinStarterDevs.slice();

    let purposeMode = o.initialPurpose || 'room';
    let subChoice = o.initialSubChoice || 'Whole House';
    let usageMode = o.initialUsage || 'wall';
    let searchTxt = '';
    const selectedMap = new Map();

    function applyGuidedPresetSelection() {
      selectedMap.clear();
      if (purposeMode === 'app') {
        const preset = GUIDED_APP_PRESETS[subChoice] || GUIDED_APP_PRESETS.app_sonos;
        preset.items.forEach(it => {
          if (!rawDevs.some(r => r.entity_id === it.entity_id)) rawDevs.unshift(Object.assign({}, it, { room: 'Application' }));
          selectedMap.set(it.entity_id, Object.assign({}, it));
        });
      } else if (purposeMode === 'room') {
        const targetRoom = subChoice || 'Whole House';
        if (targetRoom === 'Whole House') {
          // Curated 8-zone Whole-House Master selection spanning every 3D House subsystem!
          const whOrder = [
            'cover.living_curtains', 'cover.study_blinds', 'climate.bedroom_split_ac', 'fan.lounge_fan',
            'climate.hall_radiator', 'cover.garage_door', 'cover.entrance_gate', 'switch.lawn_sprinklers',
            'light.driveway_lights', 'scene.scene_beat_mode'
          ];
          const picked = whOrder.map(id => rawDevs.find(d => d.entity_id === id)).filter(Boolean);
          (picked.length >= 4 ? picked : rawDevs.slice(0, 9)).slice(0, 10).forEach(d => selectedMap.set(d.entity_id, Object.assign({}, d)));
        } else if (targetRoom === 'Garage') {
          const gIds = ['cover.garage_door', 'cover.entrance_gate', 'light.driveway_lights', 'scene.garage_lockdown'];
          const matches = rawDevs.filter(d => d.room === 'Garage' || gIds.includes(d.entity_id) || /garag|gate|drive/i.test(d.name));
          (matches.length ? matches : rawDevs.slice(0, 4)).slice(0, 6).forEach(d => selectedMap.set(d.entity_id, Object.assign({}, d)));
        } else if (targetRoom === 'Garden & Patio') {
          const pIds = ['switch.lawn_sprinklers', 'cover.entrance_gate', 'light.garden_pathway', 'cover.living_curtains', 'scene.scene_beat_mode'];
          const matches = pIds.map(id => rawDevs.find(d => d.entity_id === id)).filter(Boolean);
          const extra = rawDevs.filter(d => d.room === 'Garden & Patio' && !matches.includes(d));
          (matches.concat(extra).length ? matches.concat(extra) : rawDevs.slice(0, 4)).slice(0, 6).forEach(d => selectedMap.set(d.entity_id, Object.assign({}, d)));
        } else {
          const matches = rawDevs.filter(d => d.room === targetRoom);
          (matches.length ? matches : rawDevs.slice(0, 5)).slice(0, 8).forEach(d => selectedMap.set(d.entity_id, Object.assign({}, d)));
        }
      } else if (purposeMode === 'group') {
        const grpFilter = {
          grp_shades: d => d.domain === 'cover' || /blind|curtain|shade|garag|gate/i.test(d.name),
          grp_climate: d => d.domain === 'climate' || d.domain === 'fan' || /ac|fan|radiator|heat/i.test(d.name),
          grp_lighting: d => d.domain === 'light' || d.domain === 'scene' || /light|lamp|strip|scene/i.test(d.name),
          grp_exterior: d => d.room === 'Garage & Exterior' || /garag|gate|drive|sprinkler|lock/i.test(d.name)
        }[subChoice] || (d => d.domain === 'cover');
        const matches = rawDevs.filter(grpFilter);
        (matches.length ? matches : rawDevs.slice(0, 4)).slice(0, 8).forEach(d => selectedMap.set(d.entity_id, Object.assign({}, d)));
      } else {
        rawDevs.slice(0, 5).forEach(d => selectedMap.set(d.entity_id, Object.assign({}, d)));
      }
    }

    applyGuidedPresetSelection();

    const allCandidateIds = ['B8', 'B0', 'B4', 'B3', 'U3', 'K6', 'K3S', 'FUT089S', 'FUT089', 'C8', 'S2W+'];
    const backdrop = document.createElement('div');
    backdrop.className = 'mlrs-modal-backdrop' + (isHostDark() ? ' mlrs-dark' : '');

    function currentPanelHeading() {
      if (purposeMode === 'app') return (GUIDED_APP_PRESETS[subChoice] || GUIDED_APP_PRESETS.app_sonos).title;
      if (purposeMode === 'room') {
        const hMap = { 'Whole House': 'WHOLE-HOUSE MASTER', 'Garage': 'GARAGE & GATE', 'Garden & Patio': 'GARDEN & PATIO', 'AC & Fan Room': 'CLIMATE & FAN SUITE' };
        return hMap[subChoice] || `${subChoice || 'ROOM'} CONTROLLER`;
      }
      if (purposeMode === 'group') {
        const map = { grp_shades: 'SHADES & ACCESS', grp_climate: 'CLIMATE & FANS', grp_lighting: 'LIGHTING & SCENES', grp_exterior: 'GARAGE & EXTERIOR' };
        return map[subChoice] || 'GROUP CONTROLLER';
      }
      return `${selectedMap.size}-CONTROL SMART REMOTE`;
    }

    function renderWiz() {
      const selArr = Array.from(selectedMap.values());
      const heading = currentPanelHeading();

      let nSliders = 0, nSteps = 0, nBtns = 0;
      selArr.forEach(d => {
        const p = d.customProf || inferDeviceProfile(d);
        const k = d.overrideKind || (p.kind === 'slider_or_zone' ? 'slider' : p.kind);
        if (k === 'slider') nSliders++;
        else if (k === 'multistep') nSteps++;
        else nBtns++;
      });

      const recs = allCandidateIds
        .map(mid => synthesizeRemoteForDevices(mid, selArr, { usageMode, purposeMode, subChoice, panelHeading: heading }))
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      const roomsList = Array.from(new Set(['Living & Study', 'Bedroom & Bath', 'Garage & Exterior', ...rawDevs.map(d => d.room).filter(r => r && r !== 'Application')]));
      const filteredDevs = rawDevs.filter(d => {
        if (searchTxt && !`${d.name} ${d.entity_id} ${d.domain} ${d.room || ''}`.toLowerCase().includes(searchTxt.toLowerCase())) return false;
        return true;
      });

      let subPillsHtml = '';
      if (purposeMode === 'room') {
        subPillsHtml = roomsList.map(rm => `<button type="button" class="mlrs-btn ${subChoice === rm ? 'primary' : ''}" data-sub-choice="${rm.replace(/"/g, '&quot;')}" style="padding:4px 10px;font-size:11.5px">\uD83C\uDFE0 ${rm}</button>`).join('');
      } else if (purposeMode === 'group') {
        const grps = [
          ['grp_shades', '\uD83E\uDE9F Blinds, Curtains & Doors'],
          ['grp_climate', '\u2744\uFE0F AC, Fans & Heating'],
          ['grp_lighting', '\uD83D\uDCA1 Lighting & Scenes'],
          ['grp_exterior', '\uD83D\uDE97 Garage, Gate & Lawn']
        ];
        subPillsHtml = grps.map(([gid, glbl]) => `<button type="button" class="mlrs-btn ${subChoice === gid ? 'primary' : ''}" data-sub-choice="${gid}" style="padding:4px 10px;font-size:11.5px">${glbl}</button>`).join('');
      } else if (purposeMode === 'app') {
        const apps = [
          ['app_sonos', '\uD83C\uDFB5 Sonos Media & Beat Sync'],
          ['app_cinema', '\uD83C\uDFAC Home Cinema Suite'],
          ['app_care', '\uD83D\uDECF\uFE0F Easy Bedside / Care']
        ];
        subPillsHtml = apps.map(([aid, albl]) => `<button type="button" class="mlrs-btn ${subChoice === aid ? 'primary' : ''}" data-sub-choice="${aid}" style="padding:4px 10px;font-size:11.5px">${albl}</button>`).join('');
      }

      backdrop.innerHTML = `
        <div class="mlrs-modal" style="max-width:1460px;height:92vh" onclick="event.stopPropagation()">
          <div class="mlrs-topbar">
            <div>
              <div style="font-size:16px;font-weight:800">\uD83E\uDDED Guided Smart Remote Selector &amp; Auto-Builder</div>
              <div style="font-size:12px;color:var(--mlrs-muted-fg);margin-top:2px">Tell us what the remote controls and where it lives \u2014 we size the sliders/buttons, pick the best template &amp; generate a live QR or wall stencil!</div>
            </div>
            <button type="button" class="mlrs-btn" id="mlrsWizClose">\u2715 Close</button>
          </div>

          <div style="padding:10px 16px;border-bottom:1px solid var(--mlrs-border);background:var(--mlrs-bg);display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start">
            <div>
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.4px;color:var(--mlrs-muted-fg);margin-bottom:5px">Step 1 \u2014 What is this remote for?</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:${subPillsHtml ? '7px' : '0'}">
                <button type="button" class="mlrs-btn ${purposeMode === 'room' ? 'active-tab' : ''}" data-purp="room" style="padding:5px 10px;font-size:12px;font-weight:700">\uD83C\uDFE0 Specific Room</button>
                <button type="button" class="mlrs-btn ${purposeMode === 'group' ? 'active-tab' : ''}" data-purp="group" style="padding:5px 10px;font-size:12px;font-weight:700">\u26A1 Functional Group</button>
                <button type="button" class="mlrs-btn ${purposeMode === 'app' ? 'active-tab' : ''}" data-purp="app" style="padding:5px 10px;font-size:12px;font-weight:700">\uD83C\uDFB5 Dedicated App (Sonos / Cinema)</button>
                <button type="button" class="mlrs-btn ${purposeMode === 'custom' ? 'active-tab' : ''}" data-purp="custom" style="padding:5px 10px;font-size:12px;font-weight:700">\uD83C\uDF9B\uFE0F Custom Mix</button>
              </div>
              ${subPillsHtml ? `<div style="display:flex;gap:5px;flex-wrap:wrap">${subPillsHtml}</div>` : ''}
            </div>

            <div>
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.4px;color:var(--mlrs-muted-fg);margin-bottom:5px">Step 2 \u2014 How will this remote be placed &amp; used?</div>
              <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:6px">
                <button type="button" class="mlrs-btn ${usageMode === 'wall' ? 'primary' : ''}" data-usage="wall" style="flex-direction:column;align-items:flex-start;padding:6px 9px;gap:2px">
                  <span style="font-size:12px;font-weight:800">\uD83D\uDDBC\uFE0F Wall Panel</span>
                  <span style="font-size:10px;opacity:0.85;text-align:left">Entryway glass + POD stencil</span>
                </button>
                <button type="button" class="mlrs-btn ${usageMode === 'sofa' ? 'primary' : ''}" data-usage="sofa" style="flex-direction:column;align-items:flex-start;padding:6px 9px;gap:2px">
                  <span style="font-size:12px;font-weight:800">\uD83D\uDECB\uFE0F Sofa / Bedside</span>
                  <span style="font-size:10px;opacity:0.85;text-align:left">Handheld or rotary puck</span>
                </button>
                <button type="button" class="mlrs-btn ${usageMode === 'phone_qr' ? 'primary' : ''}" data-usage="phone_qr" style="flex-direction:column;align-items:flex-start;padding:6px 9px;gap:2px">
                  <span style="font-size:12px;font-weight:800">\uD83D\uDCF1 Phone QR Kiosk</span>
                  <span style="font-size:10px;opacity:0.85;text-align:left">Zero-hardware Wi-Fi remote</span>
                </button>
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:minmax(320px, 395px) 1fr;flex:1;min-height:0;overflow:hidden">
            <div class="mlrs-col" style="display:flex;flex-direction:column;gap:7px">
              <div style="display:flex;align-items:center;justify-content:space-between">
                <div class="mlrs-sec-title" style="margin:0">Step 3 \u2014 Controls Included (${selArr.length})</div>
                <button type="button" class="mlrs-btn" id="mlrsWizClearSel" style="padding:2px 7px;font-size:10.5px">Clear</button>
              </div>

              <div style="padding:6px 9px;border-radius:7px;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);font-size:11px;display:flex;gap:8px;flex-wrap:wrap">
                <span><b>\uD83C\uDF9A\uFE0F ${nSliders}</b> Slider${nSliders === 1 ? '' : 's'}</span>
                <span>\u2022</span>
                <span><b>\uD83D\uDD22 ${nSteps}</b> Step-Cycle${nSteps === 1 ? '' : 's'}</span>
                <span>\u2022</span>
                <span><b>\uD83D\uDD18 ${nBtns}</b> Tap/Hold</span>
              </div>

              <input type="text" class="mlrs-input" id="mlrsWizSearch" placeholder="Filter or add household devices\u2026" value="${searchTxt.replace(/"/g, '&quot;')}"/>

              <div style="flex:1;min-height:140px;overflow-y:auto;border:1px solid var(--mlrs-border);border-radius:8px;padding:6px;background:var(--mlrs-muted)">
                ${filteredDevs.slice(0, 80).map(d => {
                  const checked = selectedMap.has(d.entity_id);
                  const chosenObj = selectedMap.get(d.entity_id) || d;
                  const prof = chosenObj.customProf || inferDeviceProfile(chosenObj);
                  const effKind = chosenObj.overrideKind || (prof.kind === 'slider_or_zone' ? 'slider' : prof.kind);
                  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;margin-bottom:4px;border-radius:6px;background:var(--mlrs-bg);border:1px solid ${checked ? '#0369a1' : 'var(--mlrs-border)'}">
                    <label style="display:flex;align-items:center;gap:7px;cursor:pointer;min-width:0;flex:1;margin:0">
                      <input type="checkbox" data-wiz-chk="${d.entity_id.replace(/"/g, '&quot;')}" ${checked ? 'checked' : ''}/>
                      <span style="min-width:0;flex:1">
                        <span style="display:block;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${d.name}</span>
                        <span style="display:block;font-size:10px;color:var(--mlrs-muted-fg)">${d.room || d.domain} \u2022 ${prof.badge || d.domain}</span>
                      </span>
                    </label>
                    ${checked ? `
                      <select class="mlrs-select" data-wiz-kind="${d.entity_id.replace(/"/g, '&quot;')}" style="width:104px;padding:2px 4px;font-size:10.5px">
                        <option value="slider" ${effKind === 'slider' ? 'selected' : ''}>\uD83C\uDF9A\uFE0F Slider</option>
                        <option value="multistep" ${effKind === 'multistep' ? 'selected' : ''}>\uD83D\uDD22 Step</option>
                        <option value="button" ${effKind === 'button' ? 'selected' : ''}>\uD83D\uDD18 Button</option>
                      </select>
                    ` : ''}
                  </div>`;
                }).join('')}
              </div>

              <div class="mlrs-box-sub" style="margin:0">
                <div style="font-size:10.5px;font-weight:700;margin-bottom:4px">+ Add custom control or future device:</div>
                <div style="display:flex;gap:5px">
                  <input type="text" class="mlrs-input" id="mlrsWizCustomName" placeholder="e.g. Sonos Patio / Pergola" style="padding:4px 7px;font-size:11.5px"/>
                  <select class="mlrs-select" id="mlrsWizCustomDom" style="width:94px;padding:4px 5px;font-size:11px">
                    <option value="media_player">Audio</option>
                    <option value="cover">Blinds</option>
                    <option value="light">Light</option>
                    <option value="fan">Fan</option>
                    <option value="climate">AC</option>
                    <option value="scene">Scene</option>
                  </select>
                  <button type="button" class="mlrs-btn primary" id="mlrsWizAddCustom" style="padding:4px 8px;font-size:11.5px">+ Add</button>
                </div>
              </div>
            </div>

            <div style="padding:12px 16px;overflow-y:auto;background:var(--mlrs-muted)">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:6px">
                <div class="mlrs-sec-title" style="margin:0">Step 4 \u2014 Tailored Remote Recommendations for "${heading}"</div>
                <span style="font-size:11px;color:var(--mlrs-muted-fg)">Ranked for <b>${usageMode === 'wall' ? 'Wall Mounting' : (usageMode === 'sofa' ? 'Sofa / Bedside Ergonomics' : 'Fullscreen Phone QR')}</b></span>
              </div>
              ${selArr.length === 0 ? `<div class="mlrs-box-sub" style="background:var(--mlrs-bg);padding:24px;text-align:center">Pick a preset above or tick controls on the left to build your tailored remote!</div>` : `
                <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(295px, 1fr));gap:12px">
                  ${recs.map((rc, rIdx) => {
                    const svgHtml = Cat.renderCapacitiveStencilSvg(rc.model, {
                      size: 'large', uid: `wiz_rec_${rIdx}`, facia: rc.facia, touchZones: rc.tz, activeZone: 1
                    });
                    return `<div style="background:var(--mlrs-bg);border:${rIdx === 0 ? '2px solid #0369a1' : '1px solid var(--mlrs-border)'};border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 3px 10px rgba(15,23,42,0.06)">
                      <div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px">
                          <span style="font-size:13.5px;font-weight:800">${rIdx === 0 ? '\uD83C\uDFC6 #1 Recommended: ' : '#' + (rIdx + 1) + ' '}${rc.model.id}</span>
                          <span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;background:${rIdx === 0 ? '#dcfce7' : '#e0f2fe'};color:${rIdx === 0 ? '#166534' : '#0369a1'}">${rc.score}% Match</span>
                        </div>
                        <div style="font-size:11px;color:var(--mlrs-muted-fg);margin-bottom:8px;line-height:1.38">${rc.summaryReason}</div>
                        <div style="display:flex;align-items:center;justify-content:center;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-radius:9px;padding:10px;height:265px;overflow:hidden">
                          <div style="height:100%;display:flex;align-items:center;justify-content:center">${svgHtml.replace(/<svg /, '<svg style="max-height:245px;width:auto;max-width:100%" ')}</div>
                        </div>
                        <div style="margin-top:8px;font-size:10.5px;color:var(--mlrs-muted-fg)">
                          <b>Configured (${rc.bindings.length}):</b> ${rc.bindings.slice(0, 6).map(b => `<code style="background:var(--mlrs-muted);padding:1px 4px;border-radius:3px">${b.slot}\u2192${cleanShortLabel(b.label)}</code>`).join(' ')}${rc.bindings.length > 6 ? ` +${rc.bindings.length - 6}` : ''}
                        </div>
                      </div>
                      <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">
                        <button type="button" class="mlrs-btn ${usageMode === 'phone_qr' ? 'primary' : ''}" data-wiz-qr="${rIdx}" style="flex:1;justify-content:center;font-size:11.5px;font-weight:700">\uD83D\uDCF1 Publish &amp; Scan QR</button>
                        <button type="button" class="mlrs-btn ${usageMode !== 'phone_qr' ? 'primary' : ''}" data-wiz-edit="${rIdx}" style="flex:1;justify-content:center;font-size:11.5px">\uD83C\uDFA8 Edit Stencil</button>
                        <button type="button" class="mlrs-btn" data-wiz-apply="${rIdx}" style="justify-content:center;font-size:11px;border-color:#059669;color:#059669;font-weight:700">\u2705 Save</button>
                      </div>
                    </div>`;
                  }).join('')}
                </div>
              `}
            </div>
          </div>
        </div>`;

      backdrop.querySelector('#mlrsWizClose').onclick = () => backdrop.remove();
      backdrop.querySelectorAll('[data-purp]').forEach(btn => {
        btn.onclick = () => {
          purposeMode = btn.getAttribute('data-purp');
          if (purposeMode === 'room') subChoice = 'Whole House';
          else if (purposeMode === 'group') subChoice = 'grp_shades';
          else if (purposeMode === 'app') subChoice = 'app_sonos';
          applyGuidedPresetSelection();
          renderWiz();
        };
      });
      backdrop.querySelectorAll('[data-sub-choice]').forEach(btn => {
        btn.onclick = () => {
          subChoice = btn.getAttribute('data-sub-choice');
          applyGuidedPresetSelection();
          renderWiz();
        };
      });
      backdrop.querySelectorAll('[data-usage]').forEach(btn => {
        btn.onclick = () => {
          usageMode = btn.getAttribute('data-usage');
          renderWiz();
        };
      });

      const sInp = backdrop.querySelector('#mlrsWizSearch');
      if (sInp) {
        sInp.oninput = (e) => { searchTxt = e.target.value; renderWiz(); const el2 = backdrop.querySelector('#mlrsWizSearch'); if (el2) { el2.focus(); el2.setSelectionRange(searchTxt.length, searchTxt.length); } };
      }
      backdrop.querySelector('#mlrsWizClearSel').onclick = () => { purposeMode = 'custom'; selectedMap.clear(); renderWiz(); };
      backdrop.querySelectorAll('[data-wiz-chk]').forEach(chk => {
        chk.onchange = () => {
          const eid = chk.getAttribute('data-wiz-chk');
          const dObj = rawDevs.find(x => x.entity_id === eid);
          if (chk.checked && dObj) selectedMap.set(eid, Object.assign({}, dObj));
          else selectedMap.delete(eid);
          renderWiz();
        };
      });
      backdrop.querySelectorAll('[data-wiz-kind]').forEach(sel => {
        sel.onchange = () => {
          const eid = sel.getAttribute('data-wiz-kind');
          const cur = selectedMap.get(eid);
          if (cur) { cur.overrideKind = sel.value; renderWiz(); }
        };
      });
      backdrop.querySelector('#mlrsWizAddCustom').onclick = () => {
        const nm = (backdrop.querySelector('#mlrsWizCustomName').value || '').trim();
        const dm = backdrop.querySelector('#mlrsWizCustomDom').value || 'light';
        if (!nm) return;
        const eid = `${dm}.custom_${nm.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
        const newDev = { entity_id: eid, name: nm, domain: dm, dimmable: true, room: 'Custom' };
        rawDevs.unshift(newDev);
        selectedMap.set(eid, newDev);
        renderWiz();
      };

      backdrop.querySelectorAll('[data-wiz-qr]').forEach(btn => {
        btn.onclick = () => {
          const rc = recs[Number(btn.getAttribute('data-wiz-qr'))];
          if (!rc) return;
          const pubName = `${heading} (${rc.model.id})`;
          const pubId = `guided_${rc.model.id.toLowerCase()}_${heading.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 22)}`;
          const entry = {
            id: pubId,
            name: pubName,
            baseModelId: rc.model.id,
            hexId: o.hexId || '0xV100',
            hubBase: o.hubUrl || 'http://192.168.7.121',
            touchZones: rc.tz,
            facia: rc.facia,
            bindings: rc.bindings,
            publishedAt: new Date().toISOString()
          };
          savePublishedRemoteRecord(entry);
          backdrop.remove();
          openPublishQrModal(entry, o);
        };
      });

      backdrop.querySelectorAll('[data-wiz-edit]').forEach(btn => {
        btn.onclick = () => {
          const rc = recs[Number(btn.getAttribute('data-wiz-edit'))];
          if (!rc) return;
          backdrop.remove();
          openFaciaDesigner({
            model: rc.model,
            hexId: o.hexId || '',
            remoteName: `${heading} (${rc.model.id})`,
            facia: rc.facia,
            touchZones: rc.tz,
            hubUrl: o.hubUrl || '',
            bindRemoteByDefault: Boolean(o.hexId),
            onSaveCustomModel: async (saveRes) => {
              saveRes.customModel.suggested_bindings = rc.bindings;
              if (typeof o.onSaveCustomModel === 'function') await o.onSaveCustomModel(saveRes, rc.bindings);
            }
          });
        };
      });

      backdrop.querySelectorAll('[data-wiz-apply]').forEach(btn => {
        btn.onclick = async () => {
          const rc = recs[Number(btn.getAttribute('data-wiz-apply'))];
          if (!rc) return;
          classifyAndStampFaciaOwnership(rc.facia, rc.tz, rc.bindings);
          const cleanName = `${heading} (${rc.model.id})`;
          const targetId = slugifyCustomId(rc.model.id, cleanName);
          const payload = {
            id: targetId,
            name: cleanName,
            base_model: rc.model.id,
            stencil_mode: 'full_panel',
            facia: rc.facia,
            touch_zones: rc.tz,
            suggested_bindings: rc.bindings
          };
          if (Cat.upsertCustomModel) Cat.upsertCustomModel(payload);
          if (typeof o.onSaveCustomModel === 'function') {
            await o.onSaveCustomModel({ customModel: payload, bindNow: Boolean(o.hexId), calibration: defaultCalibration(), touchZones: rc.tz, facia: rc.facia }, rc.bindings);
          }
          backdrop.remove();
        };
      });
    }

    document.body.appendChild(backdrop);
    renderWiz();
    return backdrop;
  }


  function mountWorkflowLauncher(containerEl, handlers) {
    injectStudioStyles(containerEl);
    if (!containerEl) return null;
    const h = handlers || {};
    const storeKey = `mlrs_wf_launcher_${h.launcherId || 'main'}_collapsed`;
    let collapsed = localStorage.getItem(storeKey) === '1';

    const wipCount = loadWipDrafts().length;
    const items = [
      {
        id: 'sample_catalog',
        icon: '\uD83E\uDDE9',
        title: 'Browse Sample Remotes & Stencils',
        desc: 'Explore ready-made K6, B8, B0, B4 & handheld sample remotes with their custom stencils!',
        run: () => openSampleRemotesBrowser(h)
      },
      {
        id: 'recommender',
        icon: '\uD83E\uDE84',
        title: 'Recommend Remote for My Devices',
        desc: 'Pick your lights, blinds, fans & AC \u2014 auto-ranks the best MiBoxer remotes & builds the stencil!',
        run: () => h.onOpenRecommender ? h.onOpenRecommender() : openDeviceRecommenderWizard({})
      },
      {
        id: 'bare',
        icon: '\uD83E\uDDFC',
        title: 'Build Remote from Bare Glass',
        desc: 'Validated 6-step walkthrough: add custom background artwork, X\u2013Y% sliders & dual icons.',
        run: () => h.onOpenStencil && h.onOpenStencil('bare_walkthrough')
      },
      {
        id: 'template_or_wip',
        icon: wipCount > 0 ? '\uD83D\uDCC2' : '\u2728',
        title: wipCount > 0 ? `Resume WIP Draft (${wipCount}) or Template` : 'Create from Starter Template',
        desc: wipCount > 0 ? `Jump right back into your saved work-in-progress stencil draft (or pick a template).` : 'Start from a Hybrid Arc + Bar Slider or Room Rocker template and customise labels & glow.',
        run: () => wipCount > 0 ? openWipDraftsManager(h) : (h.onOpenStencil && h.onOpenStencil('template_edit'))
      },
      {
        id: 'mapper',
        icon: '\uD83C\uDF9B\uFE0F',
        title: 'Map Buttons & Sliders to Devices',
        desc: 'Bind 1\u00d7 Tap, 2\u00d7 Double, Long Hold & variable slider ranges to HA / Homebridge entities.',
        run: () => h.onFocusMapper && h.onFocusMapper()
      },
      {
        id: 'showcase',
        icon: '\uD83E\uDDED',
        title: 'Guided Studio Showcase',
        desc: 'Interactive tour of live 2.4 GHz RF reticles, Peel-Back Stencil X-Ray & Dark-Room Glow.',
        run: () => h.onStartShowcase && h.onStartShowcase()
      },
      {
        id: 'export_pod',
        icon: '\uD83D\uDDA8\uFE0F',
        title: '1:1 Print Sheet & Luminous POD',
        desc: 'Generate a calibrated 1:1 mm cut sheet (with background graphic), SVG, or POD JSON.',
        run: () => h.onOpenStencil && h.onOpenStencil('export_pod')
      }
    ];

    function render() {
      if (collapsed) {
        containerEl.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;background:var(--mlrs-bg,#fff);border:1px solid var(--mlrs-border,#e2e8f0);border-radius:8px;padding:6px 12px;margin-bottom:8px;font-size:12px">
            <span style="font-weight:700;color:var(--mlrs-fg,#0f172a)">\ud83e\udded What would you like to do today? <span style="font-weight:500;color:var(--mlrs-muted-fg,#64748b)">(Bare Build Walkthrough, Templates, Device Mapping, POD Export)</span></span>
            <button type="button" class="mlrs-tour-btn demo" data-wf-toggle="open" style="padding:3px 10px !important;font-size:11.5px !important">Show 6 Workflows \u25be</button>
          </div>`;
        const btn = containerEl.querySelector('[data-wf-toggle="open"]');
        if (btn) btn.onclick = () => { collapsed = false; localStorage.setItem(storeKey, '0'); render(); };
        return;
      }

      containerEl.innerHTML = `
        <div class="mlrs-launcher-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div>
              <span style="font-size:13.5px;font-weight:800;color:var(--mlrs-fg,#0f172a)">\ud83d\udc4b What would you like to do today?</span>
              <span style="font-size:11.5px;color:var(--mlrs-muted-fg,#64748b);margin-left:6px">Pick a guided workflow below to jump straight in:</span>
            </div>
            <button type="button" class="mlrs-tour-btn" data-wf-toggle="close" style="padding:3px 9px !important;font-size:11px !important">Hide Options \u25b4</button>
          </div>
          <div class="mlrs-launcher-grid">
            ${items.map(it => `
              <button type="button" class="mlrs-wf-item" data-wf-id="${it.id}">
                <span class="mlrs-wf-ico">${it.icon}</span>
                <span style="min-width:0;flex:1">
                  <span style="display:block;font-size:12px;font-weight:700;color:var(--mlrs-fg,#0f172a);margin-bottom:2px">${it.title}</span>
                  <span style="display:block;font-size:11px;color:var(--mlrs-muted-fg,#64748b);line-height:1.34">${it.desc}</span>
                </span>
              </button>
            `).join('')}
          </div>
        </div>`;

      const closeBtn = containerEl.querySelector('[data-wf-toggle="close"]');
      if (closeBtn) closeBtn.onclick = () => { collapsed = true; localStorage.setItem(storeKey, '1'); render(); };
      containerEl.querySelectorAll('[data-wf-id]').forEach(el => {
        el.onclick = () => {
          const found = items.find(x => x.id === el.getAttribute('data-wf-id'));
          if (found && found.run) found.run();
        };
      });
    }

    render();
    return { expand: () => { collapsed = false; localStorage.setItem(storeKey, '0'); render(); } };
  }
  function syncWorkingModeEverywhere(devIds, hexIds, mode, hueDeg) {
    const idSet = new Set((devIds || []).map(x => String(x)));
    const hxSet = new Set((hexIds || []).map(x => String(x || '').toUpperCase()).filter(Boolean));
    if (window.__mlrsMountedStages) {
      window.__mlrsMountedStages.forEach(s => {
        if (!s || !s.svgEl || !s.svgEl.isConnected) {
          window.__mlrsMountedStages.delete(s);
          return;
        }
        const u = String(s.stageUid || '');
        let match = (s.hexId && hxSet.has(String(s.hexId).toUpperCase()));
        if (!match) {
          idSet.forEach(id => {
            if (u === `dash_${id}` || u === `dash_bare_${id}` || u === `spot_${id}` || u === `spot_peel_${id}` || u === `hub_${id}` || u.startsWith(`kiosk_${id}_`)) {
              match = true;
            }
          });
        }
        if (match) {
          if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg) && typeof s.setActiveHue === 'function') {
            s.setActiveHue(hueDeg);
          }
          if ((mode === 'white' || mode === 'color') && typeof s.setWorkingMode === 'function') {
            s.setWorkingMode(mode);
          }
        }
      });
    }
    // Direct DOM guarantee across every mounted mini-tile & popup SVG on the page:
    idSet.forEach(id => {
      document.querySelectorAll('svg [data-dual-slider="1"]').forEach(dsEl => {
        const svgRoot = dsEl.ownerSVGElement;
        const svgHtml = (svgRoot && svgRoot.innerHTML) || dsEl.innerHTML || '';
        if (svgHtml.includes(`dash_${id}_`) || svgHtml.includes(`dash_${id}"`) || svgHtml.includes(`dash_bare_${id}`) || svgHtml.includes(`spot_${id}`) || svgHtml.includes(`hub_${id}`) || svgHtml.includes(`kiosk_${id}_`)) {
          if (typeof hueDeg === 'number' && !Number.isNaN(hueDeg)) {
            const h = ((Math.round(hueDeg) % 360) + 360) % 360;
            dsEl.querySelectorAll('[data-sat-vivid="1"]').forEach(st => st.setAttribute('stop-color', `hsl(${h}, 92%, 52%)`));
            dsEl.querySelectorAll('[data-sat-mid="1"]').forEach(st => st.setAttribute('stop-color', `hsl(${h}, 88%, 74%)`));
          }
          if (mode === 'white' || mode === 'color') {
            dsEl.setAttribute('data-act', mode === 'color' ? 'saturation' : 'kelvin');
            dsEl.querySelectorAll('[data-dual-vis="white"]').forEach(wEl => { wEl.style.display = mode === 'white' ? '' : 'none'; });
            dsEl.querySelectorAll('[data-dual-vis="color"]').forEach(cEl => { cEl.style.display = mode === 'color' ? '' : 'none'; });
            dsEl.querySelectorAll('[data-dual-border="1"]').forEach(bEl => { bEl.setAttribute('stroke', mode === 'color' ? '#ec4899' : '#f59e0b'); });
          }
        }
      });
    });
  };

  if (typeof window !== 'undefined' && window.location && window.location.search) {
    try {
      const qParams = new URLSearchParams(window.location.search);
      const autoWebId = qParams.get('mlrs_web_remote');
      if (autoWebId) {
        const bootFn = () => mountPublishedWebRemoteView(autoWebId, { standaloneQr: true });
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootFn);
        else setTimeout(bootFn, 250);
      }
    } catch (_) {}
  }
  if (typeof root !== 'undefined') {
    root.MiLightRemoteStudio = Object.assign(root.MiLightRemoteStudio || {}, {
      mountInteractiveStage,
      mountPeelableStage,
      openFaciaDesigner,
      openPrintSheetWindow,
      buildOneToOnePrintSvg,
      buildPodOrderPayload,
      openSampleRemotesBrowser,
      openWipDraftsManager,
      openPublishQrModal,
      mountPublishedWebRemoteView,
      openDeviceRecommenderWizard,
      syncWorkingModeEverywhere
    });
    if (typeof window !== 'undefined') {
      window.MiLightRemoteStudio = root.MiLightRemoteStudio;
      window.MiBoxerStudio = root.MiLightRemoteStudio;
    }
  }
  if (typeof window !== 'undefined' && window.MiLightRemoteStudio) {
    window.MiLightRemoteStudio.hsvToRingClockDeg = mbxHsvToRingClockDeg;
    window.MiLightRemoteStudio.ringClockDegToHsv = mbxRingClockDegToHsv;
  }
})(typeof window !== 'undefined' ? window : globalThis);


;(function(g) {
  var api = g.MiLightRemoteStudio || g.MiBoxerStudio || g.RemoteStudio;
  if (api && typeof api.openFaciaDesigner === 'function') {
    g.MiLightRemoteStudio = api;
    g.MiBoxerStudio = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

})();

/* === MLRS_REMOTE_DOCTOR_WIZARD_START === */
;(function(globalScope) {
  'use strict';

  const DOC_I18N = {
    en: {
      btnLabel: '🩺 Remote Doctor',
      title: '🩺 Interactive Remote Pairing Cockpit & Plumbing Doctor',
      subtitle: 'Use ↑/↓ keys (or swipe up/down) to roll through source remotes • Press physical buttons or click faceplates to watch live target translation.',
      tabPairs: '🎛️ 1. Live Dual-Stage Pairing Explorer',
      tabWizard: '🧭 2. Sniff, Unlink & Relink Wizard',
      refresh: '🔄 Refresh',
      clearAll: '🚨 Safe Reset All Pairings',
      spawnVirt: '➕ New Virtual B8 Base',
      srcStageTitle: 'SOURCE REMOTE (↑ / ↓ OR SWIPE)',
      tgtStageTitle: 'MAPPED TARGET / STENCIL (← / →)',
      physBadge: '🟢 Physical 2.4GHz RF',
      virtBadge: '🟠 Virtual Base',
      unlinkBtn: '⚡ Unlink Target',
      cleanLoopBtn: '🧹 Clean Self-Loop',
      relinkBtn: '🧭 Pair / Relink This Remote →',
      close: '✕ Close',
      idleHud: '👆 Press any button on your physical remote — or click/drag either faceplate above — to trace live button & device translation!'
    },
    'zh-CN': {
      btnLabel: '🩺 遥控器诊断向导',
      title: '🩺 交互式双舞台配对驾驶舱与链路诊断向导',
      subtitle: '使用 ↑/↓ 方向键（或上下滑动）切换底层遥控器 • 按下实体按键或点击面板即可实时查看目标映射与设备动作。',
      tabPairs: '🎛️ 1. 双舞台实时配对透视',
      tabWizard: '🧭 2. 按键嗅探与重配向导',
      refresh: '🔄 刷新',
      clearAll: '🚨 安全备份并清空配对',
      spawnVirt: '➕ 新建虚拟 B8 底座',
      srcStageTitle: '底层信号源遥控器（↑ / ↓ 或上下滑动切换）',
      tgtStageTitle: '已映射目标遥控 / 定制贴膜（← / → 切换）',
      physBadge: '🟢 实体 2.4GHz 射频',
      virtBadge: '🟠 虚拟底座',
      unlinkBtn: '⚡ 解除此绑定',
      cleanLoopBtn: '🧹 清理自环绑定',
      relinkBtn: '🧭 重新配对此遥控器 →',
      close: '✕ 关闭',
      idleHud: '👆 请按下实体遥控器任意按键，或用鼠标/手指点击上方任一面板，实时追踪按键映射与受控设备动作！'
    }
  };

  function getLang() {
    try {
      const l = localStorage.getItem('mlrs_ui_lang_v1') || localStorage.getItem('mlrs_lang') || 'en';
      return String(l).toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
    } catch (_) { return 'en'; }
  }
  function tr(k) {
    const l = getLang();
    return (DOC_I18N[l] && DOC_I18N[l][k]) || DOC_I18N.en[k] || k;
  }

  function normHex(h) {
    if (h === undefined || h === null || h === '') return '';
    if (typeof h === 'number' && h > 0) return '0x' + h.toString(16).toUpperCase().padStart(4, '0');
    const s = String(h).trim();
    if (!s) return '';
    if (/^0x[0-9a-fA-F]+$/i.test(s)) return '0x' + s.slice(2).toUpperCase().padStart(4, '0');
    if (/^\d+$/.test(s)) {
      const n = parseInt(s, 10);
      return n > 0 ? ('0x' + n.toString(16).toUpperCase().padStart(4, '0')) : '';
    }
    if (/^[0-9a-fA-F]{4}$/.test(s)) return '0x' + s.toUpperCase();
    return s.toUpperCase().startsWith('0X') ? ('0x' + s.slice(2).toUpperCase()) : s;
  }

  function hexToInt(h) {
    const nh = normHex(h);
    return /^0x[0-9A-F]{4}$/i.test(nh) ? parseInt(nh.slice(2), 16) : 0;
  }

  // Resolve exact MiBoxerCatalog model ID so FUT089 renders FUT089, FUT092 renders FUT092, K6 renders K6, B8 renders B8!
  function resolveCatalogModelId(rem, metaObj) {
    const Cat = globalScope.MiBoxerCatalog;
    const rawVm = String((rem && (rem.visual_model || rem.model)) || (metaObj && metaObj.base_model) || '').trim();
    const up = rawVm.toUpperCase();
    if (Cat && Array.isArray(Cat.MODELS)) {
      const exact = Cat.MODELS.find(m => String(m.id).toUpperCase() === up);
      if (exact) return exact.id;
      if (up.startsWith('CUST_')) {
        const rest = up.slice(5);
        const byPrefix = Cat.MODELS
          .slice()
          .sort((a, b) => b.id.length - a.id.length)
          .find(m => rest.startsWith(String(m.id).toUpperCase().replace('-', '_')) || rest.startsWith(String(m.base || m.id).toUpperCase()));
        if (byPrefix) return byPrefix.id;
      }
    }
    const proto = String((rem && (rem.remote_type || rem.type)) || 'fut089').toLowerCase();
    const nz = Number((rem && (rem.num_zones || rem.zones)) || 8);
    if (up.includes('FUT089')) return 'FUT089';
    if (up.includes('FUT092') || up.includes('FUT096')) return 'FUT092';
    if (up.includes('K6')) return 'K6';
    if (up.includes('K1')) return 'K1';
    if (up.includes('B4') || up.includes('T4')) return 'B4';
    if (up.includes('B0')) return 'B0';
    if (up.includes('B8')) return 'B8';
    if (proto === 'rgb_cct' && nz === 1) return 'B0';
    if (proto === 'rgb_cct' && nz <= 4) return 'FUT092';
    return nz >= 8 ? 'FUT089' : 'B4';
  }

  function isCustomStencilRemote(rem, metaObj) {
    const vm = String((rem && (rem.visual_model || rem.model)) || '').toUpperCase();
    if (vm.startsWith('CUST_')) return true;
    const m = metaObj || {};
    if (m.linked_hex_id || m.linked_device_id) return true;
    return false;
  }

  function createDoctorTransport(opts) {
    const o = opts || {};
    const hasHbUi = typeof window !== 'undefined' && window.homebridge && typeof window.homebridge.request === 'function';
    const findHass = () => {
      if (o.hass) return o.hass;
      if (window.hass) return window.hass;
      const el = document.querySelector('milight-remote-studio-panel') || document.querySelector('home-assistant');
      return (el && (el._hass || el.hass)) || null;
    };

    async function callBackend(op, payload) {
      const hass = findHass();
      if (hasHbUi) return await window.homebridge.request('/plumbing-doctor', Object.assign({ op }, payload || {}));
      if (hass && typeof hass.callApi === 'function') {
        const res = await hass.callApi('POST', 'milight_remote_studio/plumbing_doctor', Object.assign({ op }, payload || {}));
        if (op === 'snapshot' && hass.states) res.haStates = hass.states;
        return res;
      }
      const isTwinServer = String(location.port) === '8588' || location.pathname.includes('twin');
      if (isTwinServer) {
        const r = await fetch('/api/plumbing_doctor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ op }, payload || {}))
        });
        return await r.json();
      }
      return await directHubOp(o.hubUrl || '', op, payload || {});
    }

    async function directHubOp(baseUrl, op, payload) {
      const base = String(baseUrl || '').replace(/\/+$/, '');
      const jget = async (p) => (await fetch(base + p, { cache: 'no-store' })).json();
      const jsend = async (p, method, body) => {
        const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const t = await r.text();
        try { return JSON.parse(t); } catch (_) { return { ok: r.ok }; }
      };
      if (op === 'snapshot') {
        const [remotes, studio_meta, settings, about, last_seen] = await Promise.all([
          jget('/api/remotes').catch(() => []),
          jget('/api/remotes/studio_meta').catch(() => ({})),
          jget('/settings').catch(() => ({})),
          jget('/about').catch(() => ({})),
          jget('/api/remotes/last_seen').catch(() => ({}))
        ]);
        return { surface: 'esp32_hub', smartHomeAvailable: false, remotes, studio_meta, settings, about, last_seen, routing: null };
      }
      if (op === 'sniff') {
        const [about, last_seen] = await Promise.all([jget('/about').catch(() => ({})), jget('/api/remotes/last_seen').catch(() => ({}))]);
        return { about, last_seen };
      }
      if (op === 'save_remote') return await jsend('/api/remotes', 'POST', payload.remote);
      if (op === 'save_meta') return await jsend('/api/remotes/studio_meta', 'POST', payload.meta);
      if (op === 'save_settings') return await jsend('/settings', 'PUT', payload.settings);
      if (op === 'virtual_send') return await jsend('/api/remotes/virtual_send', 'POST', payload.cmd);
      return { error: 'Unsupported op ' + op };
    }

    return {
      findHass,
      snapshot: () => callBackend('snapshot'),
      sniff: () => callBackend('sniff'),
      saveRemote: (remote) => callBackend('save_remote', { remote }),
      saveMeta: (meta) => callBackend('save_meta', { meta }),
      saveSettings: (settings) => callBackend('save_settings', { settings }),
      saveRouting: (routing) => callBackend('save_routing', { routing }),
      virtualSend: (cmd) => callBackend('virtual_send', { cmd })
    };
  }

  function ensureStyles() {
    let st = document.getElementById('mlrs-remote-doctor-css');
    if (!st) {
      st = document.createElement('style');
      st.id = 'mlrs-remote-doctor-css';
      document.head.appendChild(st);
    }
    st.textContent = `
      .mlrs-doc-backdrop, .mlrs-doc-backdrop button, .mlrs-doc-backdrop input, .mlrs-doc-backdrop select { font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, var(--mdc-typography-font-family, Roboto, Noto, system-ui, -apple-system, sans-serif))); }
      
      
      .mlrs-doc-zgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin-top: 8px; overflow-y: auto; max-height: 315px; padding-right: 2px; }
      .mlrs-doc-live-ztile {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 7px 9px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #ffffff;
        cursor: pointer; text-align: left; transition: all .14s;
      }
      .mlrs-doc-live-ztile:hover { border-color: #0369a1; transform: translateY(-1px); box-shadow: 0 3px 8px rgba(2,132,199,0.12); }
      .mlrs-doc-live-ztile.is-on { border-color: rgba(245, 158, 11, 0.55); box-shadow: 0 2px 8px rgba(245, 158, 11, 0.14); }
      .mlrs-doc-zswatch { width: 22px; height: 22px; border-radius: 7px; border: 1px solid rgba(15,23,42,0.18); flex-shrink: 0; display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:700; color:#0f172a; }

      /* [MLRS_DOC_100PCT_FIT_V2] Fit 100% zoom desktop screens without clipping bottom controls! */
      .mlrs-doc-modal { max-height: 95vh !important; display: flex !important; flex-direction: column !important; }
      .mlrs-doc-hdr { padding: 10px 16px !important; flex-shrink: 0 !important; }
      .mlrs-doc-tabs { padding: 6px 16px !important; flex-shrink: 0 !important; }
      .mlrs-doc-body { padding: 10px 14px !important; flex: 1 1 auto !important; min-height: 0 !important; overflow-y: auto !important; display: flex !important; flex-direction: column !important; gap: 8px !important; }
      .mlrs-dual-cockpit { min-height: 0 !important; flex: 1 1 auto !important; grid-template-columns: 66px minmax(260px, 1fr) 132px minmax(320px, 1.2fr) !important; }
      .mlrs-stage-col { padding: 10px 12px !important; display: flex !important; flex-direction: column !important; justify-content: space-between !important; min-height: 0 !important; overflow: hidden !important; }
      .mlrs-stage-svg-box, .mlrs-stage-col svg { max-height: 252px !important; width: auto !important; }
      .mlrs-vdot { width: 52px !important; height: 60px !important; padding: 2px !important; }

      .mlrs-doc-backdrop { position:fixed; inset:0; z-index:2147483000; background:rgba(15,23,42,0.82); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:12px; font-family:var(--ha-font-family-body, var(--paper-font-body1_-_font-family, var(--mdc-typography-font-family, Roboto, Noto, system-ui, -apple-system, sans-serif))); }
      .mlrs-doc-modal { background:#ffffff; color:#0f172a; width:min(1260px, 98vw); height:min(880px, 95vh); border-radius:20px; box-shadow:0 28px 80px rgba(0,0,0,0.48); display:flex; flex-direction:column; overflow:hidden; border:1px solid #cbd5e1; outline:none; }
      .mlrs-doc-hdr { padding:13px 20px; background:linear-gradient(135deg,#0f172a,#1e293b); color:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
      .mlrs-doc-tabs { display:flex; gap:8px; padding:9px 20px; background:#f1f5f9; border-bottom:1px solid #e2e8f0; align-items:center; flex-wrap:wrap; }
      .mlrs-doc-tab { padding:7px 15px; border-radius:999px; border:1px solid #cbd5e1; background:#fff; color:#334155; font-weight:800; font-size:12.5px; cursor:pointer; }
      .mlrs-doc-tab.active { background:#0369a1; color:#fff; border-color:#0369a1; box-shadow:0 3px 10px rgba(2,132,199,0.28); }
      .mlrs-doc-body { padding:14px 18px; overflow-y:auto; flex:1; background:#f8fafc; display:flex; flex-direction:column; gap:12px; }
      .mlrs-dual-cockpit { display:grid; grid-template-columns: 68px minmax(280px, 1fr) 138px minmax(310px, 1.15fr); gap:0; min-height:540px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:16px; overflow:hidden; }
      @media (max-width: 980px) { .mlrs-dual-cockpit { grid-template-columns:1fr; min-height:auto; } }
      .mlrs-vrail { background:#f1f5f9; border-right:1px solid #e2e8f0; color:#0f172a; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding:8px 4px; user-select:none; }
      .mlrs-vdot { width:54px; height:68px; border-radius:10px; background:#ffffff; border:1.5px solid #cbd5e1; color:#334155; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:3px 2px; gap:1px; font-size:9px; font-weight:700; cursor:pointer; transition:all .14s; box-shadow:0 1px 2px rgba(15,23,42,0.06); overflow:hidden; }
      .mlrs-vdot.active { background:#eff6ff; border:2px solid #0369a1; color:#0369a1; box-shadow:0 0 0 3px rgba(2,132,199,0.18); transform:scale(1.03); }
      .mlrs-stage-pane { background:#ffffff; border:1.5px solid #cbd5e1; border-radius:18px; padding:12px 14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 4px 14px rgba(15,23,42,0.05); position:relative; }
      .mlrs-stage-pane.tgt-hw { border-color:#0ea5e9; background:linear-gradient(180deg,#f0f9ff 0%,#ffffff 26%); }
      .mlrs-stage-pane.tgt-stencil { border-color:#1e40af; background:linear-gradient(180deg,#eff6ff 0%,#ffffff 26%); }
      .mlrs-svg-host { flex:1; min-height:320px; max-height:430px; display:flex; align-items:center; justify-content:center; padding:6px; overflow:visible; }
      .mlrs-svg-host svg { max-height:395px !important; width:auto !important; max-width:100% !important; filter:drop-shadow(0 10px 20px rgba(15,23,42,0.14)); }
      .mlrs-bridge-col { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; text-align:center; padding:8px; background:#f1f5f9; border:1px dashed #94a3b8; border-radius:16px; }
      .mlrs-hud-bar { background:linear-gradient(135deg,#0f172a,#1e293b); color:#f8fafc; border-radius:14px; padding:11px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; border:1px solid #334155; }
      .mlrs-chip-list { display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; max-height:78px; overflow-y:auto; }
      .mlrs-map-chip { padding:4px 9px; border-radius:8px; background:#f1f5f9; border:1px solid #cbd5e1; font-size:11.5px; font-weight:700; color:#1e293b; cursor:pointer; transition:all .12s; }
      .mlrs-map-chip:hover, .mlrs-map-chip.hot { background:#0369a1; color:#fff; border-color:#0369a1; }
      .mlrs-btn { padding:7px 12px; border-radius:9px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:700; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:5px; }
      .mlrs-btn:hover { background:#f1f5f9; }
      .mlrs-btn.primary { background:#0369a1; color:#fff; border-color:#0369a1; }
      .mlrs-btn.danger { background:#fee2e2; color:#b91c1c; border-color:#fca5a5; }
      .mlrs-btn.emerald { background:#059669; color:#fff; border-color:#059669; }
      .mlrs-pill { display:inline-flex; align-items:center; gap:4px; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:800; }
      .mlrs-step-box { background:#fff; border:1px solid #cbd5e1; border-radius:14px; padding:15px; margin-bottom:12px; }
      @keyframes mlrsPipePulse { 0% { transform:scale(1); color:#0369a1; } 50% { transform:scale(1.18); color:#10b981; } 100% { transform:scale(1); color:#0369a1; } }
      .mlrs-pipe-hot { animation:mlrsPipePulse 0.55s ease; }
    `;
  }

  // Extract friendly zone/group names from _house_org & group_id_aliases
  function buildHouseZoneDirectory(meta, settings) {
    const dir = {}; // key: "<devInt>:<zone>" -> friendly label
    const house = (meta && meta._house_org) || {};
    const areasById = {};
    (house.areas || []).forEach(a => { if (a && a.id) areasById[a.id] = a.name || a.id; });
    const profiles = house.zone_profiles || {};
    Object.entries(profiles).forEach(([k, v]) => {
      const areaName = v && v.area_id ? areasById[v.area_id] : '';
      const zNum = k.split(':')[1] || '';
      dir[k] = v.name || (areaName ? `${areaName} Zone ${zNum}` : `Light Zone ${zNum}`);
    });
    (house.custom_groups || []).forEach(cg => {
      (cg.member_keys || []).forEach(mk => {
        const parts = String(mk).split(':'); // fut089:4700:5
        if (parts.length === 3) {
          const k = `${parts[1]}:${parts[2]}`;
          dir[k] = dir[k] ? `${cg.name} (${dir[k]})` : cg.name;
        }
      });
    });
    const aliases = (settings && settings.group_id_aliases) || {};
    Object.entries(aliases).forEach(([aliasName, arr]) => {
      if (Array.isArray(arr) && arr.length >= 3) {
        dir[`${arr[1]}:${arr[2]}`] = aliasName;
      }
    });
    return dir;
  }

  function buildPlumbingGraph(snap) {
    const remotes = Array.isArray(snap.remotes) ? snap.remotes : (snap.remotes && snap.remotes.remotes) || [];
    const meta = (snap.studio_meta && snap.studio_meta.studio_meta) ? snap.studio_meta.studio_meta : (snap.studio_meta || {});
    const settings = snap.settings || {};
    const bridges = Array.isArray(settings.zone_bridges) ? settings.zone_bridges : [];
    const routing = snap.routing || {};
    const rfRelays = Array.isArray(routing.rfRelays) ? routing.rfRelays : [];
    const realRules = Array.isArray(routing.realRules) ? routing.realRules : [];
    const sandboxBindings = Array.isArray(routing.sandboxBindings) ? routing.sandboxBindings : [];
    const zoneDir = buildHouseZoneDirectory(meta, settings);

    const byHex = new Map();
    remotes.forEach(r => {
      const hx = normHex(r.hex_id || r.hex || r.device_id || r.id);
      if (!hx || hx.startsWith('0xS')) return; // ignore pure UI sample presets
      const m = meta[hx] || meta[hx.toLowerCase()] || {};
      const catModel = resolveCatalogModelId(r, m);
      byHex.set(hx, Object.assign({}, r, {
        hex_norm: hx,
        dev_int: hexToInt(hx),
        cat_model: catModel,
        facia_eff: r.facia || m.facia || null,
        tz_eff: r.touch_zones || m.touch_zones || null,
        cal_eff: r.calibration || m.calibration || null
      }));
    });

    const underlying = [];
    const stencils = [];
    byHex.forEach((r) => {
      const m = meta[r.hex_norm] || meta[r.hex_norm.toLowerCase()] || {};
      if (isCustomStencilRemote(r, m)) stencils.push({ rem: r, meta: m });
      else underlying.push({ rem: r, meta: m });
    });

    const pairs = underlying.map(({ rem, meta: m }) => {
      const hx = rem.hex_norm;
      const devId = rem.dev_int;
      const targets = [];
      const whiteFilters = bridges.filter(b => Number(b.source_device_id) === devId && Number(b.target_device_id) === devId && b.white_mode && b.white_mode !== 'off');
      const selfLoops = bridges.filter(b => Number(b.source_device_id) === devId && Number(b.target_device_id) === devId && (!b.white_mode || b.white_mode === 'off'));
      const inboundSources = [...new Set(bridges.filter(b => Number(b.target_device_id) === devId && Number(b.source_device_id) !== devId).map(b => normHex(b.source_device_id)).filter(Boolean))];

      // 1. Real Hardware zone_bridges (excluding self-loops!)
      const validBridges = bridges.filter(b => Number(b.source_device_id) === devId && Number(b.target_device_id) !== devId);
      const bridgeTargets = [...new Set(validBridges.map(b => normHex(b.target_device_id)).filter(Boolean))];
      bridgeTargets.forEach(tgtHex => {
        const tgtRem = byHex.get(tgtHex) || { hex_norm: tgtHex, hex_id: tgtHex, cat_model: 'FUT089', visual_model: 'FUT089', num_zones: 8, name: `Zone Master ${tgtHex}` };
        const zPairs = validBridges.filter(b => normHex(b.target_device_id) === tgtHex);
        const mode = (rem.active === false) ? 'LIVE (Hardware Offline-Safe)' : 'BOTH (Hardware RF + Smart Home MQTT)';
        const mappings = zPairs.filter(b => Number(b.source_group) > 0).map(b => {
          const zk = `${hexToInt(tgtHex)}:${b.target_group}`;
          return {
            zone: Number(b.source_group),
            action: 'on',
            targetZone: Number(b.target_group),
            label: `Z${b.source_group} → ${tgtHex} Z${b.target_group}` + (zoneDir[zk] ? ` (${zoneDir[zk]})` : '')
          };
        });
        targets.push({
          kind: 'hw_bridge',
          badge: '💡 Native ESP32 Hardware RF Relay',
          targetHex: tgtHex,
          title: `${tgtRem.name || tgtHex} (${tgtHex})`,
          subtitle: `${zPairs.length} bridged groups • ${mode}`,
          rem: tgtRem,
          facia: tgtRem.facia_eff,
          zoneMap: Object.fromEntries(zPairs.map(b => [Number(b.source_group), Number(b.target_group)])),
          mappings
        });
      });

      // 2. Smart Home MQTT Relays
      rfRelays.filter(rl => rl.enabled !== false && normHex(rl.fromHex) === hx && normHex(rl.toHex) !== hx).forEach(rl => {
        const tgtHex = normHex(rl.toHex);
        if (!targets.some(t => t.kind === 'hw_bridge' && t.targetHex === tgtHex)) {
          const tgtRem = byHex.get(tgtHex) || { hex_norm: tgtHex, cat_model: 'FUT089', num_zones: 8 };
          targets.push({
            kind: 'mqtt_relay',
            badge: '📡 Smart Home MQTT Relay',
            targetHex: tgtHex,
            title: `${tgtRem.name || tgtHex} (${tgtHex})`,
            subtitle: `MQTT Passthrough (${rl.toProto || 'fut089'})`,
            rem: tgtRem,
            facia: tgtRem.facia_eff,
            zoneMap: {},
            mappings: [1,2,3,4].map(z => ({ zone: z, action: 'on', targetZone: z, label: `Z${z} → ${tgtHex} Z${z}` }))
          });
        }
      });

      // 3. Mounted Custom Stencils (linked_hex_id)
      stencils.forEach(st => {
        if (normHex(st.meta.linked_hex_id || st.meta.linked_device_id) === hx) {
          const pads = (st.rem.facia_eff && st.rem.facia_eff.pads) || (st.meta.facia && st.meta.facia.pads) || {};
          const mappings = Object.entries(pads)
            .filter(([, cfg]) => cfg && cfg.label && cfg.style !== 'mask')
            .map(([slotKey, cfg]) => ({
              zone: Number((slotKey.match(/zone_(\d+)/) || [])[1] || 1),
              action: slotKey.replace(/^btn_/, ''),
              padKey: slotKey,
              label: `${slotKey}: ${cfg.label}${cfg.subLabel ? ' (' + cfg.subLabel + ')' : ''}`
            }));
          targets.push({
            kind: 'mounted_stencil',
            badge: '🎨 Mounted 1:1 Custom Stencil Overlay',
            stencilHex: st.rem.hex_norm,
            targetHex: st.rem.hex_norm,
            title: `${st.rem.name || st.rem.hex_norm}`,
            subtitle: `Custom Stencil (${st.rem.hex_norm}) mounted over ${hx}`,
            rem: st.rem,
            facia: st.rem.facia_eff || st.meta.facia,
            mappings
          });
        }
      });

      // 4. Direct Facia attached directly onto this remote
      if (m && m.facia && m.facia.enabled) {
        const pads = m.facia.pads || {};
        const mappings = Object.entries(pads)
          .filter(([, cfg]) => cfg && cfg.label)
          .map(([slotKey, cfg]) => ({
            zone: Number((slotKey.match(/zone_(\d+)/) || [])[1] || 1),
            action: slotKey.replace(/^btn_/, ''),
            padKey: slotKey,
            label: `${slotKey}: ${cfg.label}`
          }));
        targets.push({
          kind: 'direct_facia',
          badge: '🎨 Direct Stencil Facia on Remote',
          stencilHex: hx,
          targetHex: hx,
          title: m.facia.panelTitle || `${rem.name} Stencil`,
          subtitle: `Overlay attached directly to ${hx}`,
          rem: rem,
          facia: m.facia,
          mappings
        });
      }

      // 5. Homebridge Real-World HAP Device Rules (e.g. 0x6AA6 -> Patio Blind!)
      const myRules = realRules.filter(rl => rl.enabled !== false && normHex(rl.remote_hex || rl.remoteHex) === hx);
      if (myRules.length > 0) {
        targets.push({
          kind: 'sh_rules',
          badge: '🏠 Real-World HomeKit / Smart Home Rules',
          targetHex: hx,
          title: `${myRules.length} Configured Smart Home Device Action(s)`,
          subtitle: 'Press or scrub buttons on the remote to preview exact device translation!',
          rem: rem, // Render interactive faceplate on right too so mapped zone buttons highlight!
          facia: rem.facia_eff,
          rules: myRules,
          mappings: myRules.map(rl => ({
            zone: Number(rl.zone || 1),
            action: String(rl.control || 'on'),
            rule: rl,
            label: `Z${rl.zone} ${rl.control} → ${(rl.hapTarget && rl.hapTarget.name) || rl.name || 'Smart Device'} (${rl.hapOperation || 'trigger'})`
          }))
        });
      }

      // 6. Home Assistant Automations targeting this remote's event entities (milight_<hex>_zone_<z>)
      if (snap.haStates) {
        const hxLow = hx.toLowerCase();
        const haAutos = Object.values(snap.haStates).filter(stObj =>
          stObj && String(stObj.entity_id || '').startsWith('automation.') &&
          (String(stObj.entity_id).toLowerCase().includes(hxLow) || String((stObj.attributes && stObj.attributes.friendly_name) || '').toLowerCase().includes(hxLow))
        );
        if (haAutos.length > 0) {
          targets.push({
            kind: 'ha_automations',
            badge: '🏡 Home Assistant Automations',
            targetHex: hx,
            title: `${haAutos.length} Home Assistant Automation(s)`,
            subtitle: 'Bound to event.milight_' + hxLow + '_zone_*',
            rem: rem,
            facia: rem.facia_eff,
            mappings: haAutos.map(a => ({
              zone: Number(((a.entity_id.match(/_zone_(\d+)/) || a.attributes.friendly_name.match(/Z(\d+)/) || [])[1]) || 1),
              action: 'on',
              label: (a.attributes && a.attributes.friendly_name) || a.entity_id
            }))
          });
        }
      }

      const isVirt = Boolean(rem.is_virtual || m.is_virtual || hx.startsWith('0x4B'));
      return { rem, meta: m, isVirt, targets, selfLoops };
    });

    return { pairs, stencils, byHex, meta, settings, routing, zoneDir, sandboxBindings };
  }

  // Translate any button/slider press on srcPair into a rich human-readable action summary + target pulse!
  function describeAndRelayPress(graph, srcPair, tgtItem, action, zone, val, isRf) {
    const hx = srcPair.rem.hex_norm;
    const z = (zone !== undefined && zone !== null) ? Number(zone) : 1;
    const act = String(action || 'on').toLowerCase();
    const valStr = (val !== undefined && val !== null && val !== -1) ? ` (${val})` : '';
    const originTag = isRf ? '🟢 Physical 2.4GHz RF' : '🟠 Interactive Faceplate';
    let summary = `${originTag}: ${srcPair.rem.name || hx} [${hx}] • Zone ${z} ${act.toUpperCase()}${valStr}`;
    let targetPulse = { action: act, zone: z, val };

    if (tgtItem) {
      if (tgtItem.kind === 'hw_bridge' || tgtItem.kind === 'mqtt_relay') {
        const tz = (tgtItem.zoneMap && tgtItem.zoneMap[z]) ? tgtItem.zoneMap[z] : z;
        const zk = `${hexToInt(tgtItem.targetHex)}:${tz}`;
        const roomName = graph.zoneDir[zk] || `Light Zone ${tz}`;
        summary += `  ══▶  💡 Relays to ${tgtItem.targetHex} Zone ${tz} (${roomName})`;
        targetPulse = { action: act, zone: tz, val };
      } else if (tgtItem.kind === 'mounted_stencil' || tgtItem.kind === 'direct_facia') {
        let pAct = act, pVal = val;
        const tzCfg = (tgtItem.rem && tgtItem.rem.tz_eff) || srcPair.rem.tz_eff;
        if (tzCfg && globalScope.MiLightRemoteStudio && globalScope.MiLightRemoteStudio.resolvePhysicalToCustomAction) {
          const conv = globalScope.MiLightRemoteStudio.resolvePhysicalToCustomAction(act, val ?? -1, z, tzCfg, srcPair.rem.cal_eff);
          if (conv && conv.converted) { pAct = conv.action; pVal = conv.value; }
        }
        const pads = (tgtItem.facia && tgtItem.facia.pads) || {};
        const padInfo = pads[pAct] || pads['btn_' + pAct] || pads[`zone_${z}`];
        const padDesc = padInfo && padInfo.label ? `"${padInfo.label}${padInfo.subLabel ? ' · ' + padInfo.subLabel : ''}"` : pAct.toUpperCase();
        summary += `  ══▶  🎨 Triggers Stencil Slot ${padDesc}`;
        targetPulse = { action: pAct, zone: z, val: pVal };
      } else if (tgtItem.kind === 'sh_rules' && Array.isArray(tgtItem.rules)) {
        const hitRule = tgtItem.rules.find(rl => Number(rl.zone) === z && (rl.control === act || (act === 'kelvin' && rl.control === 'color_temp')))
          || tgtItem.rules.find(rl => Number(rl.zone) === z);
        if (hitRule) {
          const devName = (hitRule.hapTarget && hitRule.hapTarget.name) || hitRule.name || 'HomeKit Device';
          summary += `  ══▶  🏠 Drives HomeKit "${devName}" (${hitRule.hapOperation || hitRule.control}${valStr})`;
        } else {
          summary += `  ══▶  (No rule bound to Zone ${z} ${act})`;
        }
      } else if (tgtItem.kind === 'ha_automations') {
        const m = (tgtItem.mappings || []).find(x => x.zone === z) || (tgtItem.mappings || [])[0];
        if (m) summary += `  ══▶  🏡 Fires HA Automation: "${m.label}"`;
      }
    } else {
      // Direct zone lights check (e.g. 0x125C Master Bulb Controller!)
      const zk = `${srcPair.rem.dev_int}:${z}`;
      if (graph.zoneDir[zk]) {
        summary += `  ══▶  💡 Directly Controls Paired Bulbs: ${graph.zoneDir[zk]}`;
      } else {
        summary += `  ══▶  Stand-alone (No active bridge or smart home rule on Z${z})`;
      }
    }
    return { summary, targetPulse };
  }

  async function openRemoteDoctorWizard(options) {
    ensureStyles();
    const opts = options || {};
    const transport = createDoctorTransport(opts);

    const old = document.getElementById('mlrs-remote-doctor-overlay');
    if (old) old.remove();

    const state = {
      tab: opts.initialTab || 'pairs',
      snap: null,
      graph: null,
      srcIdx: 0,
      tgtIdx: 0,
      activeZone: 1,
      liveDispatch: false,
      hudText: tr('idleHud'),
      hudIsRf: false,
      selectedHex: normHex(opts.initialHex || ''),
      sniffing: false,
      livePollTimer: null,
      lastSeenSeq: -1,
      baselineR2: '',
      lastSniffEvent: null,
      role: 'live',
      targetMasterHex: '0x125C',
      selectedStencilHex: '',
      pipelineStatus: { rx: null, route: null, tx: null },
      srcStageCtrl: null,
      tgtStageCtrl: null,
      busy: false,
      toast: ''
    };

    const overlay = document.createElement('div');
    overlay.id = 'mlrs-remote-doctor-overlay';
    overlay.className = 'mlrs-doc-backdrop';
    document.body.appendChild(overlay);

    function cleanupTimers() {
      if (state.livePollTimer) { clearInterval(state.livePollTimer); state.livePollTimer = null; }
      window.removeEventListener('keydown', onKeyNav, true);
    }

    function closeWizard() {
      cleanupTimers();
      overlay.remove();
      if (typeof opts.onClose === 'function') opts.onClose();
    }

    function stepSource(delta) {
      if (!state.graph || !state.graph.pairs.length) return;
      const len = state.graph.pairs.length;
      state.srcIdx = (state.srcIdx + delta + len) % len;
      state.tgtIdx = 0;
      state.selectedHex = state.graph.pairs[state.srcIdx].rem.hex_norm;
      render();
    }

    function stepTarget(delta) {
      if (!state.graph || !state.graph.pairs.length) return;
      const pair = state.graph.pairs[state.srcIdx];
      if (!pair || pair.targets.length <= 1) return;
      const len = pair.targets.length;
      state.tgtIdx = (state.tgtIdx + delta + len) % len;
      render();
    }

    function onKeyNav(ev) {
      if (!document.getElementById('mlrs-remote-doctor-overlay')) return;
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (state.tab !== 'pairs') return;
      if (ev.key === 'ArrowUp') { ev.preventDefault(); stepSource(-1); }
      else if (ev.key === 'ArrowDown') { ev.preventDefault(); stepSource(1); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); stepTarget(-1); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); stepTarget(1); }
      else if (ev.key === 'Escape') { ev.preventDefault(); closeWizard(); }
    }
    window.addEventListener('keydown', onKeyNav, true);

    // Continuous 380ms background RF sniffer so ANY physical button press animates the active faceplates live!
    state.livePollTimer = setInterval(async () => {
      if (!state.graph) return;
      try {
        const res = await transport.sniff();
        const ls = res.last_seen || {};
        const seq = Number(ls.seq || 0);
        if (state.lastSeenSeq === -1) {
          state.lastSeenSeq = seq;
          return;
        }
        if (seq > 0 && seq !== state.lastSeenSeq) {
          state.lastSeenSeq = seq;
          const detHex = normHex(ls.hex_id || ls.device_id);
          const detZone = ls.group_id !== undefined ? Number(ls.group_id) : 1;
          const detAct = String(ls.action || 'on').toLowerCase();
          const detVal = ls.value;
          const isRf = String(ls.source || 'rf') !== 'virtual';

          if (detHex) {
            state.lastSniffEvent = { hex: detHex, proto: ls.remote_type || 'fut089', zone: detZone, cmd: detAct };
            state.pipelineStatus.rx = `✓ Sniffed ${detHex} Z${detZone} ${detAct.toUpperCase()}`;
            // Auto-scroll left roller to the pressed physical remote if on Pairs tab!
            const hitIdx = state.graph.pairs.findIndex(p => p.rem.hex_norm === detHex);
            if (hitIdx >= 0 && state.tab === 'pairs' && hitIdx !== state.srcIdx) {
              state.srcIdx = hitIdx;
              state.tgtIdx = 0;
              state.selectedHex = detHex;
              render();
            } else if (state.tab === 'wizard' && state.sniffing) {
              state.selectedHex = detHex;
              render();
            }
            handleInteractiveOrRfTrigger(detAct, detZone, detVal, isRf);
          }
        }
      } catch (_) {}
    }, 380);

    function handleInteractiveOrRfTrigger(action, zone, val, isRf) {
      if (!state.graph || !state.graph.pairs.length) return;
      const pair = state.graph.pairs[state.srcIdx];
      if (!pair) return;
      const tgt = pair.targets[state.tgtIdx] || null;
      const z = (zone !== undefined && zone !== null) ? Number(zone) : state.activeZone;
      state.activeZone = z;

      const { summary, targetPulse } = describeAndRelayPress(state.graph, pair, tgt, action, z, val, isRf);
      state.hudText = summary;
      state.hudIsRf = Boolean(isRf);

      const hudEl = overlay.querySelector('#docLiveHudText');
      if (hudEl) {
        hudEl.textContent = summary;
        hudEl.style.color = isRf ? '#34d399' : '#fbbf24';
      }
      const pipeArrow = overlay.querySelector('#docBridgeArrow');
      if (pipeArrow) {
        pipeArrow.classList.remove('mlrs-pipe-hot');
        void pipeArrow.offsetWidth;
        pipeArrow.classList.add('mlrs-pipe-hot');
      }

      // Pulse Left Source Stage (when triggered by RF or mapping chip)
      if (state.srcStageCtrl && typeof state.srcStageCtrl.pulseAction === 'function') {
        try {
          state.srcStageCtrl.setActiveZone(z);
          if (isRf) state.srcStageCtrl.pulseAction(action, z, true, val);
        } catch (_) {}
      }
      // Pulse Right Target Stage synchronously!
      if (state.tgtStageCtrl && typeof state.tgtStageCtrl.pulseAction === 'function') {
        try {
          state.tgtStageCtrl.setActiveZone(targetPulse.zone);
          state.tgtStageCtrl.pulseAction(targetPulse.action, targetPulse.zone, Boolean(isRf), targetPulse.val);
        } catch (_) {}
      }

      // Optional live RF/Smart-Home test dispatch when user clicks faceplate with "Live Test Dispatch" ticked
      if (!isRf && state.liveDispatch) {
        const dispatchHex = (tgt && (tgt.kind === 'hw_bridge' || tgt.kind === 'mqtt_relay')) ? tgt.targetHex : pair.rem.hex_norm;
        const dispatchRem = state.graph.byHex.get(dispatchHex) || pair.rem;
        transport.virtualSend({
          hex: dispatchHex,
          device_id: hexToInt(dispatchHex),
          zone: targetPulse.zone,
          group_id: targetPulse.zone,
          remote_type: dispatchRem.remote_type || dispatchRem.type || 'fut089',
          action: action,
          value: val
        }).catch(() => {});
      }
    }

    async function loadSnapshot(msg) {
      state.busy = true;
      if (msg) state.toast = msg;
      render();
      try {
        state.snap = await transport.snapshot();
        state.graph = buildPlumbingGraph(state.snap);
        if (state.selectedHex) {
          const idx = state.graph.pairs.findIndex(p => p.rem.hex_norm === state.selectedHex);
          if (idx >= 0) state.srcIdx = idx;
        }
        if (state.srcIdx >= state.graph.pairs.length) state.srcIdx = 0;
        if (state.graph.pairs[state.srcIdx]) {
          state.selectedHex = state.graph.pairs[state.srcIdx].rem.hex_norm;
        }
      } catch (e) {
        state.toast = 'Error loading state: ' + (e && e.message ? e.message : String(e));
      }
      state.busy = false;
      render();
    }

    async function cleanSelfLoop(srcHex) {
      const devId = hexToInt(srcHex);
      const s = Object.assign({}, state.graph.settings);
      s.zone_bridges = (s.zone_bridges || []).filter(b => !(Number(b.source_device_id) === devId && Number(b.target_device_id) === devId && (!b.white_mode || b.white_mode === 'off')));
      await transport.saveSettings(s);
      await loadSnapshot(`Removed redundant self-loop bridge on ${srcHex}`);
    }

    async function unlinkTarget(srcHex, tgt) {
      if (!state.graph || !tgt) return;
      const devId = hexToInt(srcHex);
      state.busy = true; render();
      try {
        if (tgt.kind === 'hw_bridge') {
          const s = Object.assign({}, state.graph.settings);
          s.zone_bridges = (s.zone_bridges || []).filter(b => !(Number(b.source_device_id) === devId && normHex(b.target_device_id) === tgt.targetHex));
          await transport.saveSettings(s);
          const r = Object.assign({}, state.graph.byHex.get(srcHex));
          ['hex_norm','dev_int','cat_model','facia_eff','tz_eff','cal_eff'].forEach(k => delete r[k]);
          r.active = true;
          await transport.saveRemote(r);
        } else if (tgt.kind === 'mqtt_relay' && state.snap.routing) {
          const rt = Object.assign({}, state.graph.routing);
          rt.rfRelays = (rt.rfRelays || []).filter(rl => normHex(rl.fromHex) !== srcHex);
          await transport.saveRouting(rt);
        } else if (tgt.kind === 'mounted_stencil') {
          const sm = Object.assign({}, state.graph.meta[tgt.stencilHex] || {}, { hex_id: tgt.stencilHex, linked_device_id: 0, linked_hex_id: '' });
          await transport.saveMeta(sm);
        } else if (tgt.kind === 'direct_facia') {
          const sm = Object.assign({}, state.graph.meta[srcHex] || {}, { hex_id: srcHex, linked_device_id: 0, linked_hex_id: '', facia: { enabled: false, pads: {} } });
          await transport.saveMeta(sm);
        } else if (tgt.kind === 'sh_rules' && state.snap.routing) {
          const rt = Object.assign({}, state.graph.routing);
          rt.realRules = (rt.realRules || []).filter(rl => normHex(rl.remote_hex || rl.remoteHex) !== srcHex);
          await transport.saveRouting(rt);
        }
        state.tgtIdx = 0;
        await loadSnapshot(`Unlinked ${tgt.title} from ${srcHex}`);
      } catch (e) {
        state.busy = false; state.toast = 'Unlink failed: ' + e.message; render();
      }
    }

    async function clearAllPairingsSafeReset() {
      if (!state.graph) return;
      if (!confirm('Download a backup JSON and clear ALL remote-to-remote bridges & mounted stencils? (Your 0x125C light bulb pairings & room zones stay 100% intact.)')) return;
      try {
        const blob = new Blob([JSON.stringify({ ts: new Date().toISOString(), remotes: state.snap.remotes, studio_meta: state.graph.meta, zone_bridges: state.graph.settings.zone_bridges || [], routing: state.graph.routing }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `milight-plumbing-backup-${Date.now()}.json`; a.click();
      } catch (_) {}
      state.busy = true; render();
      try {
        await transport.saveSettings(Object.assign({}, state.graph.settings, { zone_bridges: [] }));
        for (const [k, v] of Object.entries(state.graph.meta)) {
          if (k.startsWith('_') || !v || typeof v !== 'object') continue;
          const hx = normHex(k);
          const rem = state.graph.byHex.get(hx);
          const isSt = rem ? isCustomStencilRemote(rem, v) : false;
          if (v.linked_hex_id || v.linked_device_id || (!isSt && v.facia && v.facia.enabled)) {
            const cl = Object.assign({}, v, { hex_id: hx, linked_device_id: 0, linked_hex_id: '' });
            if (!isSt && cl.facia) cl.facia = { enabled: false, pads: {} };
            await transport.saveMeta(cl);
          }
        }
        if (state.snap.routing) await transport.saveRouting(Object.assign({}, state.graph.routing, { rfRelays: [] }));
        await loadSnapshot('Backed up & cleared all remote-to-remote pairings!');
      } catch (e) {
        state.busy = false; state.toast = 'Reset error: ' + e.message; render();
      }
    }

    async function spawnVirtualB8Base() {
      if (!state.graph) return;
      let cand = 0x4B80;
      while (state.graph.byHex.has(normHex(cand))) cand++;
      const nh = normHex(cand);
      await transport.saveRemote({
        device_id: cand, hex_id: nh, hex: nh, remote_type: 'fut089', type: 'fut089',
        visual_model: 'B8', model: 'B8', name: `Virtual B8 Base (${nh})`,
        topic_prefix: `milight/actions/virt_b8_${nh.slice(2).toLowerCase()}`,
        num_zones: 8, zones: 8, active: true, is_virtual: true,
        gestures: { short: true, long: true, double: true, triple: false, window_ms: 360 }
      });
      await transport.saveMeta({ hex_id: nh, device_id: cand, is_virtual: true, managed_by: 'smarthome', facia: { enabled: false, pads: {} } });
      state.selectedHex = nh;
      await loadSnapshot(`Created Virtual B8 Base ${nh}`);
    }

    async function applyCleanRelink() {
      const srcHex = state.selectedHex;
      const srcRem = state.graph && state.graph.byHex.get(srcHex);
      if (!srcRem) return;
      state.busy = true; render();
      try {
        const srcId = hexToInt(srcHex);
        const tgtHex = normHex(state.targetMasterHex || '0x125C');
        const tgtId = hexToInt(tgtHex);
        const tgtRem = state.graph.byHex.get(tgtHex);
        const s = Object.assign({}, state.graph.settings);
        let nb = (s.zone_bridges || []).filter(b => Number(b.source_device_id) !== srcId && Number(b.source_device_id) !== Number(b.target_device_id));

        if ((state.role === 'live' || state.role === 'both') && srcId !== tgtId && tgtId > 0) {
          const mz = Number(srcRem.num_zones || srcRem.zones) || 8;
          const tmz = (tgtRem && Number(tgtRem.num_zones || tgtRem.zones)) || mz;
          const tt = (tgtRem && (tgtRem.remote_type || tgtRem.type)) || srcRem.remote_type || 'fut089';
          for (let z = 0; z <= mz; z++) {
            nb.push({
              source_device_id: srcId,
              source_type: srcRem.remote_type || srcRem.type || 'fut089',
              source_group: z,
              target_device_id: tgtId,
              target_type: tt,
              target_group: z === 0 ? 0 : Math.min(z, tmz),
              white_mode: 'pure_white_v2'
            });
          }
        }
        s.zone_bridges = nb;
        await transport.saveSettings(s);

        const rClean = Object.assign({}, srcRem);
        ['hex_norm','dev_int','cat_model','facia_eff','tz_eff','cal_eff'].forEach(k => delete rClean[k]);
        rClean.active = (state.role !== 'live');
        await transport.saveRemote(rClean);

        if (state.role === 'live') {
          for (const st of state.graph.stencils) {
            if (normHex(st.meta.linked_hex_id || st.meta.linked_device_id) === srcHex) {
              await transport.saveMeta(Object.assign({}, st.meta, { hex_id: st.rem.hex_norm, linked_device_id: 0, linked_hex_id: '' }));
            }
          }
        } else if (state.selectedStencilHex) {
          const stObj = state.graph.stencils.find(x => x.rem.hex_norm === state.selectedStencilHex);
          if (stObj) {
            await transport.saveMeta(Object.assign({}, stObj.meta, { hex_id: stObj.rem.hex_norm, linked_device_id: srcId, linked_hex_id: srcHex }));
          }
        }
        if (state.snap.routing) {
          const rt = Object.assign({}, state.graph.routing);
          rt.rfRelays = (rt.rfRelays || []).filter(rl => normHex(rl.fromHex) !== srcHex);
          await transport.saveRouting(rt);
        }
        state.tab = 'pairs';
        await loadSnapshot(`Saved clean ${state.role.toUpperCase()} pairing on ${srcHex}!`);
      } catch (e) {
        state.busy = false; state.toast = 'Relink error: ' + e.message; render();
      }
    }

    function mountFullInteractiveRemote(hostEl, remObj, faciaOverride, uidPrefix, onUserPress) {
      hostEl.innerHTML = '';
      const studio = globalScope.MiLightRemoteStudio;
      if (!studio || typeof studio.mountInteractiveStage !== 'function') return null;
      const stageDiv = document.createElement('div');
      stageDiv.className = 'mlrs-svg-host';
      hostEl.appendChild(stageDiv);

      const handleCb = (a0, a1, a2, a3) => {
        if (!onUserPress) return;
        if (a0 && typeof a0 === 'object') {
          onUserPress(a0.action || a0.act || 'on', a0.zone !== undefined ? a0.zone : a0.group_id, a0.value !== undefined ? a0.value : a0.val);
        } else {
          // mountInteractiveStage calls onAction(action, value, zone, meta) or (action, zone, value)
          // Distinguish zone (0..8) vs value
          let act = String(a0 || 'on'), z = state.activeZone, val = undefined;
          if (typeof a2 === 'number' && a2 >= 0 && a2 <= 16) { val = a1; z = a2; }
          else if (typeof a1 === 'number' && a1 >= 0 && a1 <= 8 && a2 === undefined) { z = a1; }
          else { val = a1; if (typeof a2 === 'number') z = a2; }
          onUserPress(act, z, val);
        }
      };

      const ctrl = studio.mountInteractiveStage(stageDiv, {
        model: remObj.cat_model || resolveCatalogModelId(remObj, null),
        uid: `${uidPrefix}_${remObj.hex_norm}`,
        size: 'large',
        hexId: remObj.hex_norm,
        facia: (faciaOverride && faciaOverride.enabled) ? faciaOverride : null,
        touchZones: remObj.tz_eff || undefined,
        calibration: remObj.cal_eff || undefined,
        activeZone: state.activeZone,
        onAction: handleCb,
        onCommand: handleCb,
        onEvent: handleCb
      });

      // Fallback direct SVG hit observer in case a model's hit zone doesn't fire onAction
      stageDiv.addEventListener('pointerdown', (ev) => {
        const hit = ev.target && ev.target.closest && ev.target.closest('.mbx-hit, .mbx-seg-hit, [data-act], [data-pad-key]');
        if (!hit || !onUserPress) return;
        const zAttr = hit.getAttribute('data-zone');
        const actAttr = hit.getAttribute('data-seg-act') || hit.getAttribute('data-act') || hit.getAttribute('data-pad-key') || '';
        if (zAttr !== null && !actAttr) {
          state.activeZone = Number(zAttr);
          if (ctrl && ctrl.setActiveZone) ctrl.setActiveZone(state.activeZone);
        } else if (actAttr) {
          const z = zAttr !== null ? Number(zAttr) : state.activeZone;
          setTimeout(() => onUserPress(actAttr.replace(/^btn_/, ''), z, undefined), 10);
        }
      });

      return ctrl;
    }

    function attachSwipeNavigation(el, onSwipeVertical, onSwipeHorizontal) {
      let sx = 0, sy = 0, tracking = false;
      el.addEventListener('pointerdown', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('svg, button, select, input')) return;
        sx = ev.clientX; sy = ev.clientY; tracking = true;
      });
      el.addEventListener('pointerup', (ev) => {
        if (!tracking) return;
        tracking = false;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (onSwipeVertical && Math.abs(dy) > 38 && Math.abs(dy) > Math.abs(dx)) {
          onSwipeVertical(dy < 0 ? 1 : -1);
        } else if (onSwipeHorizontal && Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy)) {
          onSwipeHorizontal(dx < 0 ? 1 : -1);
        }
      });
    }

    function render() {
      const g = state.graph;
      const surfaceBadge = state.snap
        ? (state.snap.surface === 'homeassistant' ? 'Home Assistant Studio'
          : state.snap.surface === 'homebridge' ? 'Homebridge Studio' : 'ESP32 Standalone Hub')
        : 'Connecting…';

      overlay.innerHTML = `
        <div class="mlrs-doc-modal" tabindex="0" onclick="event.stopPropagation()">
          <div class="mlrs-doc-hdr">
            <div>
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <span style="font-size:18.5px;font-weight:900;">${tr('title')}</span>
                <span class="mlrs-pill" style="background:#0369a1;color:#fff;">${surfaceBadge}</span>
              </div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">${tr('subtitle')}</div>
            </div>
            <div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;background:#1e293b;padding:6px 10px;border-radius:9px;border:1px solid #475569;cursor:pointer;">
                <input type="checkbox" id="docLiveDispatchChk" ${state.liveDispatch ? 'checked' : ''}/> 📡 Transmit RF on Click
              </label>
              <button type="button" class="mlrs-btn" id="docSpawnVirtBtn">${tr('spawnVirt')}</button>
              <button type="button" class="mlrs-btn danger" id="docClearAllBtn">${tr('clearAll')}</button>
              <button type="button" class="mlrs-btn" id="docCloseBtn">${tr('close')}</button>
            </div>
          </div>

          <div class="mlrs-doc-tabs">
            <button type="button" class="mlrs-doc-tab ${state.tab === 'pairs' ? 'active' : ''}" id="docTabPairs">${tr('tabPairs')} ${g ? `(${state.srcIdx + 1} / ${g.pairs.length})` : ''}</button>
            <button type="button" class="mlrs-doc-tab ${state.tab === 'wizard' ? 'active' : ''}" id="docTabWizard">${tr('tabWizard')}</button>
            ${state.toast ? `<span style="font-size:12px;font-weight:800;color:#0369a1;background:#e0f2fe;padding:4px 10px;border-radius:999px;">ℹ️ ${state.toast}</span>` : ''}
            <button type="button" class="mlrs-btn" id="docRefreshBtn" style="margin-left:auto;">${tr('refresh')}</button>
          </div>

          <div class="mlrs-doc-body" id="docBodyContainer"></div>
        </div>
      `;

      overlay.onclick = closeWizard;
      overlay.querySelector('#docCloseBtn').onclick = closeWizard;
      overlay.querySelector('#docRefreshBtn').onclick = () => loadSnapshot();
      overlay.querySelector('#docClearAllBtn').onclick = clearAllPairingsSafeReset;
      overlay.querySelector('#docSpawnVirtBtn').onclick = spawnVirtualB8Base;
      overlay.querySelector('#docLiveDispatchChk').onchange = (e) => { state.liveDispatch = e.target.checked; };
      overlay.querySelector('#docTabPairs').onclick = () => { state.tab = 'pairs'; render(); };
      overlay.querySelector('#docTabWizard').onclick = () => { state.tab = 'wizard'; render(); };

      const body = overlay.querySelector('#docBodyContainer');
      if (!g || !g.pairs.length) {
        body.innerHTML = `<div style="padding:48px;text-align:center;color:#64748b;font-weight:700;">${state.busy ? 'Loading remotes from Hub…' : 'No remotes found.'}</div>`;
        return;
      }

      if (state.tab === 'pairs') renderDualCockpitTab(body, g);
      else renderWizardTab(body, g);
    }

    function renderDualCockpitTab(body, g) {
      const pair = g.pairs[state.srcIdx] || g.pairs[0];
      const hx = pair.rem.hex_norm;
      const tgtCount = pair.targets.length;
      if (state.tgtIdx >= tgtCount) state.tgtIdx = 0;
      const activeTgt = tgtCount > 0 ? pair.targets[state.tgtIdx] : null;

      const cockpit = document.createElement('div');
      cockpit.className = 'mlrs-dual-cockpit';

      // 1. Vertical Roller Rail (↑ / ↓, Wheel, Dots)
      const vrail = document.createElement('div');
      vrail.className = 'mlrs-vrail';
      vrail.title = 'Use Up/Down Arrow keys or scroll wheel to switch source remote';
      vrail.innerHTML = `
        <button type="button" class="mlrs-btn" id="docPrevSrcBtn" style="padding:5px 8px;font-weight:900;" title="Previous Remote (↑)">▲</button>
        <div style="display:flex;flex-direction:column;gap:7px;align-items:center;margin:6px 0;" id="docVRailDots"></div>
        <button type="button" class="mlrs-btn" id="docNextSrcBtn" style="padding:5px 8px;font-weight:900;" title="Next Remote (↓)">▼</button>
      `;
      const dotsWrap = vrail.querySelector('#docVRailDots');
      g.pairs.forEach((p, idx) => {
        const d = document.createElement('div');
        d.className = 'mlrs-vdot ' + (idx === state.srcIdx ? 'active' : '');
        d.innerHTML = `<div class="js-mini-rem" style="width:36px;height:46px;display:flex;align-items:center;justify-content:center;overflow:hidden;pointer-events:none;"></div><span style="font-size:8.5px;line-height:1;font-weight:700;white-space:nowrap;">${p.rem.cat_model.slice(0,6)}</span>`;
        try {
          const C = window.MiBoxerCatalog;
          const renderFn = C && (C.renderModelSvg || C.renderStudioSvg || C.renderSvg);
          if (typeof renderFn === 'function') {
            const baseMod = (C.MODELS || []).find(m => m.id === p.rem.cat_model && !m.isCustom)
              || (C.MODELS || []).find(m => m.id === p.rem.cat_model)
              || (C.MODELS || [])[0];
            if (baseMod) {
              const modForThumb = (p.rem.facia_eff && p.rem.facia_eff.enabled !== false)
                ? Object.assign({}, baseMod, { isCustom: true, facia: p.rem.facia_eff, touchZones: p.rem.tz_eff || baseMod.touchZones })
                : Object.assign({}, baseMod, { isCustom: false, facia: undefined });
              const rawSvg = renderFn.call(C, baseMod, { size: 'thumb', activeZone: 1, uid: 'docrail_' + idx, facia: (p.rem.facia_eff && p.rem.facia_eff.enabled !== false) ? p.rem.facia_eff : null, touchZones: p.rem.tz_eff || null });
              let miniNode = null;
              if (typeof rawSvg === 'string') {
                const tpl = document.createElement('template');
                tpl.innerHTML = rawSvg.trim();
                miniNode = tpl.content.firstElementChild;
              } else if (rawSvg instanceof Element) {
                miniNode = rawSvg;
              }
              if (miniNode) {
                miniNode.style.width = '100%';
                miniNode.style.height = '100%';
                miniNode.style.maxWidth = '38px';
                miniNode.style.maxHeight = '50px';
                miniNode.style.display = 'block';
                d.querySelector('.js-mini-rem').appendChild(miniNode);
              }
            }
          }
        } catch (_) {}
        d.title = `${p.rem.name || p.rem.hex_norm} (${p.rem.hex_norm})`;
        d.onclick = () => { state.srcIdx = idx; state.tgtIdx = 0; state.selectedHex = p.rem.hex_norm; render(); };
        dotsWrap.appendChild(d);
      });
      vrail.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        stepSource(ev.deltaY > 0 ? 1 : -1);
      }, { passive: false });

      // 2. Left Full-Size Source Remote Stage
      const srcPane = document.createElement('div');
      srcPane.className = 'mlrs-stage-pane';
      srcPane.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">
          <div>
            <div style="font-size:10.5px;font-weight:900;color:#64748b;letter-spacing:.05em;">${tr('srcStageTitle')} • ${state.srcIdx + 1} OF ${g.pairs.length}</div>
            <div style="font-size:16px;font-weight:900;margin-top:2px;">${pair.rem.name || hx}</div>
            <div style="font-family:monospace;font-size:12.5px;color:#0369a1;font-weight:800;">
              ${hx} • Hardware: ${pair.rem.cat_model} • ${pair.rem.num_zones || pair.rem.zones || 8} Zones (${pair.rem.remote_type || 'fut089'})
            </div>
          </div>
          <span class="mlrs-pill" style="background:${pair.isVirt ? '#fef3c7;color:#b45309' : '#dcfce7;color:#15803d'};">
            ${pair.isVirt ? tr('virtBadge') : tr('physBadge')}
          </span>
        </div>
        <div id="docSrcSvgMount"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid #e2e8f0;padding-top:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:5px;">
            <button type="button" class="mlrs-btn" id="docSrcUp2">▲ Prev (↑)</button>
            <button type="button" class="mlrs-btn" id="docSrcDn2">▼ Next (↓)</button>
          </div>
          <button type="button" class="mlrs-btn primary" id="docJumpWizBtn">${tr('relinkBtn')}</button>
        </div>
      `;

      // 3. Center Animated Signal Bridge
      const bridgeCol = document.createElement('div');
      bridgeCol.className = 'mlrs-bridge-col';
      bridgeCol.innerHTML = `
        <div class="mlrs-pill" style="background:${tgtCount ? '#dcfce7;color:#166534' : '#e2e8f0;color:#475569'};">
          ${tgtCount ? `${tgtCount} Active Target${tgtCount > 1 ? 's' : ''}` : 'Direct / Unlinked'}
        </div>
        <div id="docBridgeArrow" style="font-size:30px;font-weight:900;color:${tgtCount ? '#0369a1' : '#94a3b8'};letter-spacing:-2px;">════▶</div>
        <div style="font-size:11.5px;color:#475569;font-weight:700;line-height:1.35;">
          ${activeTgt ? activeTgt.badge : (hx === '0x125C' ? '⭐ Master Bulb Controller' : 'Stand-alone Mode')}
        </div>
        ${pair.selfLoops && pair.selfLoops.length ? `
          <div style="background:#fffbeb;border:1px solid #f59e0b;border-radius:10px;padding:7px;font-size:11px;color:#92400e;font-weight:700;">
            ⚠️ Self-loop (${hx}→${hx}) found
            <button type="button" class="mlrs-btn danger" id="docCleanLoopBtn" style="margin-top:5px;width:100%;justify-content:center;">${tr('cleanLoopBtn')}</button>
          </div>
        ` : ''}
      `;

      // 4. Right Full-Size Interactive Target / Stencil Stage
      const tgtPane = document.createElement('div');
      const tgtCls = activeTgt ? ((activeTgt.kind === 'hw_bridge' || activeTgt.kind === 'mqtt_relay') ? 'tgt-hw' : 'tgt-stencil') : '';
      tgtPane.className = 'mlrs-stage-pane ' + tgtCls;

      if (activeTgt) {
        tgtPane.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;">
            <div>
              <div style="font-size:10.5px;font-weight:900;color:#64748b;letter-spacing:.05em;">
                ${tr('tgtStageTitle')} ${tgtCount > 1 ? `• TARGET ${state.tgtIdx + 1} OF ${tgtCount}` : ''}
              </div>
              <div style="font-size:16px;font-weight:900;margin-top:2px;">${activeTgt.title}</div>
              <div style="font-size:12px;color:#475569;font-weight:700;">${activeTgt.subtitle}</div>
            </div>
            <span class="mlrs-pill" style="background:#e0f2fe;color:#0369a1;">${activeTgt.badge}</span>
          </div>
          <div id="docTgtSvgMount"></div>
          <div>
            <div style="font-size:11px;font-weight:800;color:#64748b;">MAPPED CONTROLS (CLICK ANY CHIP OR BUTTON TO ANIMATE BOTH SIDES):</div>
            <div class="mlrs-chip-list" id="docMappedChips"></div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid #e2e8f0;padding-top:8px;margin-top:8px;">
              <div style="display:flex;gap:5px;">
                ${tgtCount > 1 ? `<button type="button" class="mlrs-btn" id="docPrevTgtBtn">◀ Prev (←)</button><button type="button" class="mlrs-btn" id="docNextTgtBtn">Next (→) ▶</button>` : `<span style="font-size:11.5px;color:#64748b;font-weight:700;">1:1 Synchronized Faceplate</span>`}
              </div>
              <button type="button" class="mlrs-btn danger" id="docUnlinkActiveBtn">${tr('unlinkBtn')}</button>
            </div>
          </div>
        `;
      } else {
        // Unlinked or Direct Master Bulb Remote (e.g. 0x125C): Show Direct Bulb Zone Map!
        const directZones = [];
        const maxZ = Number(pair.rem.num_zones || pair.rem.zones || 8);
        for (let z = 1; z <= maxZ; z++) {
          const lbl = g.zoneDir[`${pair.rem.dev_int}:${z}`];
          if (lbl) directZones.push({ zone: z, label: `Z${z}: ${lbl}` });
        }
        tgtPane.innerHTML = `
          <div style="border-bottom:1px solid #e2e8f0;padding-bottom:8px;">
            <div style="font-size:10.5px;font-weight:900;color:#64748b;">${tr('tgtStageTitle')}</div>
            <div style="font-size:16px;font-weight:900;margin-top:2px;">
              ${directZones.length ? '💡 Direct Paired MiBoxer Bulb Zones' : 'Unlinked — Stand-Alone Remote'}
            </div>
            <div style="font-size:12px;color:#475569;">
              ${directZones.length ? `${hx} directly drives ${directZones.length} house light zone(s). Click any zone below or button on the left!` : `No hardware relay, custom stencil, or smart home rule is currently attached to ${hx}.`}
            </div>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:12px;">
            ${directZones.length ? `
              <div class="mlrs-doc-zgrid" id="docDirectZonesGrid">
                ${directZones.map(dz => {
                  const z = Number(dz.zone);
                  const gws = (state.snap && Array.isArray(state.snap.gateways)) ? state.snap.gateways : [];
                  const gw = gws.find(x => x && x.device && Number(x.device.device_id) === Number(pair.rem.dev_int) && Number(x.device.group_id) === z);
                  const st = (gw && gw.state) || {};
                  const isOn = String(st.state || '').toUpperCase() === 'ON';
                  const lvl = typeof st.level === 'number' ? Math.round(st.level) : (isOn ? 100 : 0);
                  const isRgb = (String(st.color_mode || '').toLowerCase() === 'rgb' || String(st.bulb_mode || '').toLowerCase() === 'color') && st.color;
                  const swCss = !isOn ? '#cbd5e1' : (isRgb ? `rgb(${st.color.r},${st.color.g},${st.color.b})` : '#fcd34d');
                  const alias = (gw && gw.device && gw.device.alias) || dz.label.replace(/^Z\d+:\s*/, '');
                  const areaTxt = dz.label.includes('(') ? dz.label.slice(dz.label.indexOf('(') + 1, dz.label.lastIndexOf(')')) : `Zone ${z}`;
                  const subLine = isOn ? `${lvl}% · ${isRgb ? 'RGB+Sat' : 'White CCT'}` : 'OFF';
                  const bgTint = isOn
                    ? `radial-gradient(130% 130% at 0% 0%, ${isRgb ? `rgba(${st.color.r},${st.color.g},${st.color.b},0.20)` : 'rgba(251,191,36,0.22)'} 0%, #ffffff 78%)`
                    : '#f8fafc';
                  return `<div class="mlrs-doc-live-ztile mlrs-map-chip ${isOn ? 'is-on' : ''}" data-dz="${z}" style="background:${bgTint};">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                      <span class="mlrs-doc-zswatch" style="background:${swCss};color:${isOn && isRgb ? '#fff' : '#0f172a'};text-shadow:${isOn && isRgb ? '0 1px 2px rgba(0,0,0,.45)' : 'none'};${isOn ? 'box-shadow:0 0 8px '+swCss+';' : ''}">Z${z}</span>
                      <div style="min-width:0;">
                        <div style="font-size:12px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${alias}</div>
                        <div style="font-size:10px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${subLine} · ${areaTxt}</div>
                      </div>
                    </div>
                    <span style="padding:2px 7px;border-radius:999px;font-size:9.5px;font-weight:600;background:${isOn ? '#0f172a' : '#e2e8f0'};color:${isOn ? '#fff' : '#64748b'};flex-shrink:0;">${isOn ? 'ON' : 'OFF'}</span>
                  </div>`;
                }).join('')}
              </div>
            ` : `
              <div style="text-align:center;padding:24px;border:2px dashed #cbd5e1;border-radius:14px;color:#64748b;">
                <div style="font-size:15px;font-weight:800;margin-bottom:6px;">Ready to Pair ${pair.rem.name || hx}</div>
                <div style="font-size:12.5px;margin-bottom:14px;">Relay this remote to your 0x125C house lights in hardware, or mount a custom Smart Home stencil onto it.</div>
                <button type="button" class="mlrs-btn primary" id="docEmptyPairBtn" style="padding:10px 18px;font-size:13px;">🧭 Configure Pairing in Wizard →</button>
              </div>
            `}
          </div>
          <div style="border-top:1px solid #e2e8f0;padding-top:8px;font-size:11.5px;color:#64748b;font-weight:700;">
            Tip: Use ↑ / ↓ cursor keys or swipe vertically on the card to inspect the next remote.
          </div>
        `;
      }

      cockpit.appendChild(vrail);
      cockpit.appendChild(srcPane);
      cockpit.appendChild(bridgeCol);
      cockpit.appendChild(tgtPane);
      body.appendChild(cockpit);

      // Live Action & Translation HUD Strip at bottom
      const hud = document.createElement('div');
      hud.className = 'mlrs-hud-bar';
      hud.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;flex:1;">
          <span class="mlrs-pill" style="background:#334155;color:#38bdf8;">LIVE TRANSLATOR</span>
          <span id="docLiveHudText" style="font-family:monospace;font-size:13px;font-weight:800;color:${state.hudIsRf ? '#34d399' : '#f8fafc'};">${state.hudText}</span>
        </div>
        <span style="font-size:11.5px;color:#94a3b8;font-weight:700;">Keys: [↑/↓] Source • [←/→] Target</span>
      `;
      body.appendChild(hud);

      // Mount Full-Size Interactive SVGs on Both Stages!
      state.srcStageCtrl = mountFullInteractiveRemote(
        srcPane.querySelector('#docSrcSvgMount'),
        pair.rem,
        null, // Left side always shows the true underlying physical/base hardware!
        'doc_src',
        (act, z, val) => handleInteractiveOrRfTrigger(act, z, val, false)
      );

      if (activeTgt && activeTgt.rem) {
        state.tgtStageCtrl = mountFullInteractiveRemote(
          tgtPane.querySelector('#docTgtSvgMount'),
          activeTgt.rem,
          activeTgt.facia || null,
          'doc_tgt',
          (act, z, val) => {
            const hudEl = overlay.querySelector('#docLiveHudText');
            if (hudEl) {
              hudEl.style.color = '#c084fc';
              hudEl.textContent = `🎯 Target Faceplate [${activeTgt.title}] • Zone ${z} ${String(act).toUpperCase()}${val !== undefined ? ' (' + val + ')' : ''} ← Triggered by ${hx}`;
            }
            if (state.srcStageCtrl && state.srcStageCtrl.pulseAction) {
              try { state.srcStageCtrl.pulseAction(act, z, false, val); } catch (_) {}
            }
          }
        );

        const chipsHost = tgtPane.querySelector('#docMappedChips');
        (activeTgt.mappings || []).forEach(mp => {
          const ch = document.createElement('span');
          ch.className = 'mlrs-map-chip';
          ch.textContent = mp.label;
          ch.onclick = () => {
            if (state.srcStageCtrl && state.srcStageCtrl.pulseAction) {
              state.srcStageCtrl.setActiveZone(mp.zone || 1);
              state.srcStageCtrl.pulseAction(mp.action || 'on', mp.zone || 1, false, 75);
            }
            handleInteractiveOrRfTrigger(mp.action || 'on', mp.zone || 1, 75, false);
          };
          chipsHost.appendChild(ch);
        });
      } else {
        state.tgtStageCtrl = null;
        tgtPane.querySelectorAll('[data-dz]').forEach(el => {
          el.onclick = () => {
            const z = Number(el.getAttribute('data-dz'));
            if (state.srcStageCtrl && state.srcStageCtrl.pulseAction) {
              state.srcStageCtrl.setActiveZone(z);
              state.srcStageCtrl.pulseAction('on', z, false);
            }
            handleInteractiveOrRfTrigger('on', z, undefined, false);
          };
        });
      }

      // Wire buttons & touch swipe gestures
      vrail.querySelector('#docPrevSrcBtn').onclick = () => stepSource(-1);
      vrail.querySelector('#docNextSrcBtn').onclick = () => stepSource(1);
      srcPane.querySelector('#docSrcUp2').onclick = () => stepSource(-1);
      srcPane.querySelector('#docSrcDn2').onclick = () => stepSource(1);
      srcPane.querySelector('#docJumpWizBtn').onclick = () => { state.selectedHex = hx; state.tab = 'wizard'; render(); };
      attachSwipeNavigation(srcPane, (dir) => stepSource(dir), null);
      attachSwipeNavigation(tgtPane, null, (dir) => stepTarget(dir));

      const loopBtn = bridgeCol.querySelector('#docCleanLoopBtn');
      if (loopBtn) loopBtn.onclick = () => cleanSelfLoop(hx);
      const unBtn = tgtPane.querySelector('#docUnlinkActiveBtn');
      if (unBtn) unBtn.onclick = () => unlinkTarget(hx, activeTgt);
      const pTgt = tgtPane.querySelector('#docPrevTgtBtn');
      if (pTgt) pTgt.onclick = () => stepTarget(-1);
      const nTgt = tgtPane.querySelector('#docNextTgtBtn');
      if (nTgt) nTgt.onclick = () => stepTarget(1);
      const empBtn = tgtPane.querySelector('#docEmptyPairBtn');
      if (empBtn) empBtn.onclick = () => { state.selectedHex = hx; state.tab = 'wizard'; render(); };
    }

    function renderWizardTab(body, g) {
      const selPair = g.pairs.find(p => p.rem.hex_norm === state.selectedHex) || g.pairs[state.srcIdx] || g.pairs[0];
      const selRem = selPair.rem;
      const selHex = selRem.hex_norm;

      const optionsHtml = g.pairs.map(p =>
        `<option value="${p.rem.hex_norm}" ${p.rem.hex_norm === selHex ? 'selected' : ''}>${p.rem.hex_norm} — ${p.rem.name} (${p.rem.cat_model} • ${p.isVirt ? 'Virtual' : p.rem.remote_type})</option>`
      ).join('');

      const masterOptions = g.pairs
        .filter(p => p.rem.hex_norm !== selHex)
        .map(p => `<option value="${p.rem.hex_norm}" ${p.rem.hex_norm === state.targetMasterHex ? 'selected' : ''}>${p.rem.hex_norm} — ${p.rem.name} (${p.rem.num_zones || 8} Zones)</option>`)
        .join('');

      const stencilOptions = `<option value="">(Optional) Keep Bare / No Mounted Stencil</option>` + g.stencils
        .map(st => `<option value="${st.rem.hex_norm}" ${st.rem.hex_norm === state.selectedStencilHex ? 'selected' : ''}>${st.rem.hex_norm} — ${st.rem.name}</option>`)
        .join('');

      body.innerHTML = `
        <div class="mlrs-step-box">
          <div style="font-weight:900;font-size:14.5px;margin-bottom:10px;">Step 1 — Press Any Physical Button (Auto-Sniffer Active) or Select Remote</div>
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="mlrs-btn ${state.sniffing ? 'danger' : 'emerald'}" id="wizSniffBtn">
              ${state.sniffing ? '⏹ Auto-Jumping on RF Press… (Click to Lock Selection)' : '📡 Auto-Select Remote on Physical Press'}
            </button>
            <select id="wizSelectRemote" style="padding:8px 12px;border-radius:9px;border:1px solid #cbd5e1;font-weight:700;min-width:300px;">
              ${optionsHtml}
            </select>
            ${state.lastSniffEvent ? `<span class="mlrs-pill" style="background:#dcfce7;color:#166534;font-size:12.5px;padding:6px 12px;">🟢 Last RF: ${state.lastSniffEvent.hex} • ${state.lastSniffEvent.proto} • Z${state.lastSniffEvent.zone} (${state.lastSniffEvent.cmd})</span>` : ''}
          </div>
        </div>

        <div class="mlrs-step-box">
          <div style="font-weight:900;font-size:14.5px;margin-bottom:10px;">Step 2 — Choose Routing Role & Target for ${selHex} (${selRem.name})</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px;margin-bottom:12px;">
            <label style="padding:10px;border-radius:10px;border:2px solid ${state.role === 'live' ? '#0369a1' : '#cbd5e1'};background:${state.role === 'live' ? '#f0f9ff' : '#fff'};cursor:pointer;font-weight:700;font-size:12.5px;">
              <input type="radio" name="wizRole" value="live" ${state.role === 'live' ? 'checked' : ''}/> �� Hardware RF Lights Only (Offline-Safe C++ zone_bridges)
            </label>
            <label style="padding:10px;border-radius:10px;border:2px solid ${state.role === 'both' ? '#0369a1' : '#cbd5e1'};background:${state.role === 'both' ? '#f0f9ff' : '#fff'};cursor:pointer;font-weight:700;font-size:12.5px;">
              <input type="radio" name="wizRole" value="both" ${state.role === 'both' ? 'checked' : ''}/> ⚡ Both (Hardware RF Lights + Smart Home MQTT)
            </label>
            <label style="padding:10px;border-radius:10px;border:2px solid ${state.role === 'smart' ? '#0369a1' : '#cbd5e1'};background:${state.role === 'smart' ? '#f0f9ff' : '#fff'};cursor:pointer;font-weight:700;font-size:12.5px;">
              <input type="radio" name="wizRole" value="smart" ${state.role === 'smart' ? 'checked' : ''}/> 🏠 Smart Home / Custom Stencil Only (HA / Homebridge)
            </label>
          </div>

          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
            ${state.role !== 'smart' ? `
              <div>
                <div style="font-size:11.5px;font-weight:800;color:#475569;margin-bottom:4px;">Target Zone Master Lights Remote:</div>
                <select id="wizTargetMaster" style="padding:8px 12px;border-radius:9px;border:1px solid #cbd5e1;font-weight:700;">${masterOptions}</select>
              </div>
            ` : ''}
            ${state.role !== 'live' ? `
              <div>
                <div style="font-size:11.5px;font-weight:800;color:#475569;margin-bottom:4px;">Mount Custom Stencil Overlay onto ${selHex}:</div>
                <select id="wizStencilSelect" style="padding:8px 12px;border-radius:9px;border:1px solid #cbd5e1;font-weight:700;">${stencilOptions}</select>
              </div>
            ` : ''}
            <div style="margin-left:auto;align-self:flex-end;">
              <button type="button" class="mlrs-btn primary" id="wizApplyLinkBtn" style="padding:10px 18px;font-size:13px;">🔗 Save Clean Link & View in Dual Cockpit →</button>
            </div>
          </div>
        </div>
      `;

      body.querySelector('#wizSniffBtn').onclick = () => { state.sniffing = !state.sniffing; render(); };
      body.querySelector('#wizSelectRemote').onchange = (e) => {
        state.selectedHex = e.target.value;
        const idx = g.pairs.findIndex(p => p.rem.hex_norm === state.selectedHex);
        if (idx >= 0) state.srcIdx = idx;
        render();
      };
      body.querySelectorAll('input[name="wizRole"]').forEach(r => { r.onchange = () => { state.role = r.value; render(); }; });
      const tm = body.querySelector('#wizTargetMaster');
      if (tm) tm.onchange = (e) => { state.targetMasterHex = e.target.value; };
      const st = body.querySelector('#wizStencilSelect');
      if (st) st.onchange = (e) => { state.selectedStencilHex = e.target.value; };
      body.querySelector('#wizApplyLinkBtn').onclick = applyCleanRelink;
    }

    loadSnapshot();
  }

  function attachApi() {
    globalScope.MiLightRemoteStudio = Object.assign(globalScope.MiLightRemoteStudio || {}, {
      openRemoteDoctorWizard
    });
    globalScope.MiBoxerStudio = globalScope.MiLightRemoteStudio;
    globalScope.openRemoteDoctorWizard = openRemoteDoctorWizard;
  }
  attachApi();

  function injectDoctorButtons() {
    attachApi();
    const roots = [document];
    const haPanel = document.querySelector('milight-remote-studio-panel');
    if (haPanel && haPanel.shadowRoot) roots.push(haPanel.shadowRoot);

    roots.forEach(rootNode => {
      if (rootNode === document && document.querySelector('[data-hub-cockpit="1"]')) {
        return; // ESP32 Hub renders native clean outline Diagnostics & Parent-Child Stencil Carousel
      }
      const existingBtn = rootNode.querySelector('[data-mlrs-doctor-btn="1"], #openRemoteDoctorBtn');
      if (existingBtn) {
        if (!existingBtn.classList.contains('mbx-tools-item') && !existingBtn.querySelector('.mbx-ti-txt')) {
          existingBtn.textContent = tr('btnLabel');
        }
        if (!existingBtn._mlrsBound) {
          existingBtn._mlrsBound = true;
          existingBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); openRemoteDoctorWizard(); };
        }
        return;
      }
      let anchor = rootNode.querySelector('#refreshBtn')
        || rootNode.querySelector('button[onclick*="syncHubRemotesNow"]')
        || rootNode.querySelector('#btnGuidedBuilder3d');
      if (!anchor && rootNode === document) {
        anchor = Array.from(document.querySelectorAll('button')).find(b => {
          const t = (b.textContent || '').trim();
          return t === '+ Add Remote' || t === '+ 添加遥控器' || t.includes('Sync Remotes') || t.includes('Sync Hub Remotes');
        });
      }
      if (!anchor || !anchor.parentElement) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-mlrs-doctor-btn', '1');
      btn.className = anchor.className || '';
      btn.textContent = tr('btnLabel');
      btn._mlrsBound = true;
      btn.style.cssText = 'background:#0f766e;color:#ffffff;border:1px solid #0d9488;font-weight:800;border-radius:9px;padding:6px 12px;cursor:pointer;margin-left:6px;margin-right:6px;';
      btn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); openRemoteDoctorWizard(); };
      anchor.parentElement.insertBefore(btn, anchor);
      if (!rootNode.querySelector('[data-mlrs-workbench-btn="1"]')) {
        const wbBtn = document.createElement('button');
        wbBtn.type = 'button';
        wbBtn.setAttribute('data-mlrs-workbench-btn', '1');
        wbBtn.className = anchor.className || '';
        const wipN = (globalScope.MiLightRemoteStudio && globalScope.MiLightRemoteStudio.openWipDraftsManager) ? (() => {
          try { const r = localStorage.getItem('mlrs_facia_wip_drafts_v1'); return r ? JSON.parse(r).length : 0; } catch (_) { return 0; }
        })() : 0;
        wbBtn.textContent = getLang() === 'zh-CN'
          ? `\u{1F3A8} \u8D34\u819C\u5DE5\u4F5C\u53F0${wipN ? ' (' + wipN + ')' : ''}`
          : `\u{1F3A8} Stencil Studio${wipN ? ' (' + wipN + ' WIP)' : ''}`;
        wbBtn.style.cssText = 'background:#172554;color:#ffffff;border:1px solid #1e3a8a;font-weight:800;border-radius:9px;padding:6px 12px;cursor:pointer;margin-right:6px;';
        wbBtn.onclick = (ev) => {
          ev.preventDefault(); ev.stopPropagation();
          if (globalScope.MiLightRemoteStudio && globalScope.MiLightRemoteStudio.openWipDraftsManager) {
            globalScope.MiLightRemoteStudio.openSampleRemotesBrowser({});
          }
        };
        anchor.parentElement.insertBefore(wbBtn, btn);
      }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectDoctorButtons);
    else setTimeout(injectDoctorButtons, 200);
    setInterval(injectDoctorButtons, 1400);
    window.addEventListener('mlrs-lang-changed', injectDoctorButtons);
  }
})(typeof window !== 'undefined' ? window : globalThis);
/* === MLRS_REMOTE_DOCTOR_WIZARD_END === */

// ============================================================================
// [CRYSTAL_SMART_DEVICE_PICKER_V1] - Shared Bilingual Guided Crystal-Tile Smart Device & Control Mapper (HA + HB)
// ============================================================================
(function attachCrystalSmartDevicePicker() {
  const KIND_ICONS = {
    light: '\u{1F4A1}', fan: '\u{1F300}', purifier: '\u{1F32C}\uFE0F', climate: '\u2744\uFE0F', thermostat: '\u{1F321}\uFE0F', heater_cooler: '\u2744\uFE0F',
    cover: '\u{1FA9F}', garage: '\u{1F697}', lock: '\u{1F512}', security: '\u{1F6E1}\uFE0F', media_player: '\u{1F4FA}', tv: '\u{1F4FA}',
    humidifier: '\u{1F4A7}', valve: '\u{1F6BF}', switch: '\u{1F50C}', vacuum: '\u{1F916}', scene: '\u{1F3AC}', script: '\u26A1'
  };
  const AUTO_FACIA_ICON = {
    light: 'bulb', fan: 'fan', purifier: 'fan', climate: 'snowflake', thermostat: 'thermometer',
    heater_cooler: 'snowflake', cover: 'blinds', garage: 'garage', lock: 'lock',
    media_player: 'tv', tv: 'tv', humidifier: 'droplet', valve: 'droplet', switch: 'plug'
  };

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function tr(s) {
    if (window.MLRS_I18N && typeof window.MLRS_I18N.t === 'function') return window.MLRS_I18N.t(s);
    return s;
  }
  function applyI18nToNode(node) {
    if (!window.MLRS_I18N || !node) return;
    if (typeof window.MLRS_I18N.observe === 'function') window.MLRS_I18N.observe(node);
    if (typeof window.MLRS_I18N.apply === 'function') window.MLRS_I18N.apply(node);
  }

  function isVirtualGesture(g) {
    return g === 'double' || g === 'triple' || g === 'long';
  }

  function checkRemoteVirtualOnly(rem) {
  if (!rem) return false;
  if (rem.virtual_only === true || (rem.facia && rem.facia.virtual_only === true)) return true;
  const pads = (rem.facia && rem.facia.pads) || {};
  return Object.values(pads).some((p) => p && p.smartBind && (p.smartBind.gesture === "double" || p.smartBind.gesture === "triple" || p.smartBind.gesture === "long"));
}

  async function defaultFetchTargets(platform) {
    if (platform === 'hb') {
      const r = await fetch('/api/real_devices?sandboxes=1');
      if (r.ok) { const j = await r.json(); return j.devices || j || []; }
      return [];
    }
    const r = await fetch('/api/milight_remote_studio/smart_targets');
    if (r.ok) { const j = await r.json(); return j.devices || []; }
    return [];
  }

  function openSmartDeviceCrystalPicker(opts = {}) {
    const platform = opts.platform || 'ha';
    const supportsSlider = opts.supportsSlider !== false;
    const slotTitle = opts.slotLabel || opts.slotKey || 'Selected Control';
    const initBind = opts.currentBind || {};

    const existing = document.getElementById('mlrsCrystalPickerModal');
    if (existing) existing.remove();
    const overlay = document.createElement('div');
    overlay.id = 'mlrsCrystalPickerModal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(15,23,42,0.64);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:var(--mlrs-font-sans);color:#0f172a';

    const state = {
      loading: true,
      devices: [],
      search: '',
      catFilter: 'all',
      ecoFilter: 'all',
      roomFilter: 'all',
      selectedKey: initBind.targetKey || null,
      controlId: initBind.controlId || null,
      gesture: initBind.gesture || 'single',
      behaviorMode: initBind.behaviorMode || (supportsSlider ? 'slider_range' : 'step_cycle'),
      minVal: initBind.minVal ?? 0,
      maxVal: initBind.maxVal ?? 100,
      steps: initBind.steps ?? 6,
      includeOff: initBind.includeOff !== false,
      presetVal: initBind.presetVal ?? 50,
      smartToggleOff: initBind.smartToggleOff !== false,
      binaryAction: initBind.binaryAction || 'toggle',
      animStyle: initBind.animStyle || 'auto',
      showFoldDrawer: false,
      foldMsg: '',
      testStatus: ''
    };

    function getSelectedDevice() {
      return state.devices.find((d) => (d.key || d.entity_id) === state.selectedKey) || null;
    }

    function getSelectedControl(dev) {
      if (!dev) return null;
      const list = Array.isArray(dev.controls) && dev.controls.length ? dev.controls : [{ id: 'power', label: 'Power On / Off', type: 'binary', actions: ['toggle', 'on', 'off'] }];
      return list.find((c) => c.id === state.controlId) || list[0];
    }

    function syncDefaultsForControl(dev, ctrl) {
      if (!ctrl) return;
      state.controlId = ctrl.id;
      if (ctrl.type === 'range') {
        state.minVal = ctrl.min ?? 0;
        state.maxVal = ctrl.max ?? 100;
        state.steps = ctrl.defaultSteps || 6;
        state.presetVal = ctrl.defaultPreset ?? Math.round((state.minVal + state.maxVal) / 2);
        if (!['slider_range', 'step_cycle', 'preset_jump'].includes(state.behaviorMode)) {
          state.behaviorMode = supportsSlider ? 'slider_range' : 'step_cycle';
        }
        if (!supportsSlider && state.behaviorMode === 'slider_range') {
          state.behaviorMode = 'step_cycle';
        }
      } else if (ctrl.type === 'enum') {
        state.behaviorMode = 'enum_cycle';
      } else {
        state.behaviorMode = 'binary';
        state.binaryAction = 'toggle';
      }
    }

    function buildSelectionPayload() {
      const dev = getSelectedDevice();
      const ctrl = getSelectedControl(dev);
      if (!dev || !ctrl) return null;
      const unit = ctrl.unit || '';
      const virtOnly = isVirtualGesture(state.gesture);
      let summary = '';
      let autoSub = '';
      if (state.behaviorMode === 'slider_range') {
        summary = ctrl.label + ': Slider ' + state.minVal + '\u2192' + state.maxVal + unit;
        autoSub = state.minVal + '\u2192' + state.maxVal + unit;
      } else if (state.behaviorMode === 'step_cycle') {
        summary = ctrl.label + ': ' + (state.includeOff ? 'Off\u2192' : '') + '1\u2192' + state.steps + ' Step Cycle (' + state.minVal + '\u2013' + state.maxVal + unit + ')';
        autoSub = '1\u2192' + state.steps + ' ' + (unit || 'Step');
      } else if (state.behaviorMode === 'preset_jump') {
        summary = ctrl.label + ': Preset ' + state.presetVal + unit + (state.smartToggleOff ? ' (2nd Tap = Off)' : '');
        autoSub = 'Set ' + state.presetVal + unit;
      } else if (state.behaviorMode === 'enum_cycle') {
        summary = ctrl.label + ': Cycle Modes (' + (ctrl.options || []).join(' \u2192 ') + ')';
        autoSub = 'Mode \u21BB';
      } else {
        summary = ctrl.label + ': ' + state.binaryAction.toUpperCase();
        autoSub = state.binaryAction === 'toggle' ? 'Toggle' : state.binaryAction.toUpperCase();
      }
      const cleanDevName = String(dev.name || '').replace(/^\[(ASH|GSH|Virtual)\]\s*/i, '');
      return {
        targetKey: dev.key || dev.entity_id,
        entity_id: dev.entity_id || null,
        hapTarget: dev.aid ? dev : null,
        deviceName: dev.name,
        room: dev.room || dev.bridgeName || 'Whole Home',
        kind: dev.kind,
        source: dev.source,
        sourceBadge: dev.sourceBadge || 'Smart',
        controlId: ctrl.id,
        controlLabel: ctrl.label,
        controlType: ctrl.type,
        options: ctrl.options || null,
        unit,
        gesture: state.gesture,
        virtualOnly: virtOnly,
        behaviorMode: state.behaviorMode,
        minVal: Number(state.minVal),
        maxVal: Number(state.maxVal),
        steps: Number(state.steps),
        includeOff: Boolean(state.includeOff),
        presetVal: Number(state.presetVal),
        smartToggleOff: Boolean(state.smartToggleOff),
        binaryAction: state.binaryAction,
        animStyle: state.animStyle || 'auto',
        summary,
        autoLabel: cleanDevName.slice(0, 14),
        autoSublabel: autoSub,
        autoIcon: AUTO_FACIA_ICON[dev.kind] || 'plug'
      };
    }

    function computeFitnessAudit(sel) {
      if (!sel) return { ok: false, level: 'warn', msg: tr('Select a Smart Home Crystal Tile on the left to continue.') };
      if (sel.behaviorMode === 'slider_range' && !supportsSlider) {
        return { ok: false, level: 'err', msg: tr('Hardware Guardrail: Discrete push-buttons cannot sweep an analog slider. Choose Step-Cycle or Preset Jump.') };
      }
      if (sel.behaviorMode === 'step_cycle' && !sel.includeOff && !sel.virtualOnly) {
        return { ok: true, level: 'warn', msg: tr('Fitness Tip: "Include OFF step in loop" is unchecked \u2014 make sure another button on this remote can turn this device OFF!') };
      }
      if (sel.behaviorMode === 'preset_jump' && !sel.smartToggleOff && !sel.virtualOnly) {
        return { ok: true, level: 'warn', msg: tr('Fitness Tip: "2nd Tap toggles OFF" is unchecked \u2014 this button will only jump to ' + sel.presetVal + (sel.unit || '') + '.') };
      }
      if (sel.virtualOnly) {
        return { ok: true, level: 'virt', msg: tr('\u{1F7E3} Virtual-Only Gesture Selected (' + sel.gesture.toUpperCase() + '): Saving this mapping automatically color-codes and restricts this custom remote to Web / Phone QR Virtual Remote use (physical 2.4 GHz panels only transmit Single-Tap).') };
      }
      return { ok: true, level: 'ok', msg: tr('\u2705 Fit-for-Purpose Hardware Ready: Works reliably with a single press on physical 2.4 GHz MiBoxer hardware AND Web Virtual remotes.') };
    }

    function render() {
      const rooms = Array.from(new Set(state.devices.map((d) => d.room || d.bridgeName || 'Whole Home'))).sort();
      const filtered = state.devices.filter((d) => {
        if (state.catFilter !== 'all' && d.category !== state.catFilter) return false;
        if (state.ecoFilter !== 'all') {
          if (state.ecoFilter === 'alexa_sh' && d.source !== 'alexa_sh' && !d.isAlexaInbound) return false;
          if (state.ecoFilter === 'google_sh' && d.source !== 'google_sh' && !d.isGshInbound) return false;
          if (state.ecoFilter === 'native' && ['alexa_sh', 'google_sh', 'alexa_duplex', 'gsh_duplex'].includes(d.source)) return false;
        }
        if (state.roomFilter !== 'all' && (d.room || d.bridgeName || 'Whole Home') !== state.roomFilter) return false;
        if (state.search) {
          const q = state.search.toLowerCase();
          const hay = (d.name + ' ' + (d.room || '') + ' ' + (d.kind || '') + ' ' + (d.sourceBadge || '') + ' ' + (d.entity_id || '')).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const selDev = getSelectedDevice();
      const selCtrl = getSelectedControl(selDev);
      const selPayload = buildSelectionPayload();
      const fit = computeFitnessAudit(selPayload);
      const isVirt = isVirtualGesture(state.gesture);

      const roomOpts = rooms.map((rm) => '<option value="' + escHtml(rm) + '" ' + (state.roomFilter === rm ? 'selected' : '') + '>' + escHtml(tr(rm)) + '</option>').join('');
      const catBar = [
        ['all', 'All Categories'],
        ['lights_shades', '\u{1F4A1}\u{1FA9F} Lights & Shades'],
        ['climate_air', '\u2744\uFE0F\u{1F300} Climate & Air'],
        ['locks_safety', '\u{1F512}\u{1F697} Locks & Doors']
      ].map(([k, lbl]) => '<button type="button" class="cp-pill ' + (state.catFilter === k ? 'active' : '') + '" data-cp-cat="' + k + '">' + escHtml(tr(lbl)) + '</button>').join('');

      const ecoBar = [
        ['all', 'All Sources'],
        ['native', platform === 'ha' ? '\u{1F3E0} Native HA / Matter' : '\u{1F3E0} Native HB / HAP'],
        ['alexa_sh', '\u{1F535} Alexa SH'],
        ['google_sh', '\u{1F7E2} Google SH']
      ].map(([k, lbl]) => '<button type="button" class="cp-pill ' + (state.ecoFilter === k ? 'active' : '') + '" data-cp-eco="' + k + '">' + escHtml(tr(lbl)) + '</button>').join('');

      const cardsHtml = state.loading
        ? '<div style="grid-column:1/-1;padding:30px;text-align:center;color:#64748b;font-size:12.5px">' + escHtml(tr('Discovering reachable Smart Home devices\u2026')) + '</div>'
        : (filtered.length === 0
            ? '<div style="grid-column:1/-1;padding:30px;text-align:center;color:#64748b;font-size:12px">No matching devices in this filter.</div>'
            : filtered.map((d) => {
                const dk = d.key || d.entity_id;
                const isSel = dk === state.selectedKey;
                const rgb = d.accentRgb || '14, 165, 233';
                const ico = KIND_ICONS[d.kind] || '\u{1F50C}';
                const ecoColor = (d.source === 'alexa_sh' || d.isAlexaInbound) ? '#0369a1' : ((d.source === 'google_sh' || d.isGshInbound) ? '#15803d' : '#475569');
                return '<button type="button" class="crys-card ' + (isSel ? 'sel' : '') + '" data-cp-dev="' + escHtml(dk) + '" style="--crgb:' + rgb + '">' +
                  '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;width:100%">' +
                    '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
                      (window.MiBoxerKineticTiles ? window.MiBoxerKineticTiles.renderTileSquircle(d) : ('<div class="crys-ico">' + ico + '</div>')) +
                      '<div style="min-width:0">' +
                        '<div style="font-size:12px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(d.name) + '</div>' +
                        '<div style="font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(tr(d.room || d.bridgeName || 'Whole Home')) + '</div>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;margin-top:auto">' +
                    '<span style="font-size:9.5px;font-weight:800;padding:1.5px 6px;border-radius:99px;background:rgba(15,23,42,0.06);color:' + ecoColor + '">' + escHtml(tr(d.sourceBadge || d.kind)) + '</span>' +
                    '<span style="font-size:10px;font-weight:800;padding:1.5px 7px;border-radius:99px;background:rgba(' + rgb + ',0.16);color:#0f172a">' + escHtml(tr(d.statusBadge || d.kind)) + '</span>' +
                  '</div>' +
                '</button>';
              }).join(''));

      let rightPaneHtml = '';
      if (!selDev) {
        rightPaneHtml = '<div style="margin:auto;text-align:center;padding:28px;color:#64748b">' +
          '<div style="font-size:34px;margin-bottom:8px">\u{1F48E}</div>' +
          '<div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:4px">' + escHtml(tr('1. Click Any Smart Device Crystal Tile')) + '</div>' +
          '<div style="font-size:12px;line-height:1.45">' + escHtml(tr('Select a light, 6-speed fan, split AC, motorized blind, lock, speaker, or folded ASH/GSH appliance on the left to configure its exact control interface.')) + '</div>' +
        '</div>';
      } else {
        const gestHtml = [
          ['single', '\u{1F446} Single Tap', 'Physical RF + Web', false],
          ['double', '\u270C\uFE0F Double (2\u00D7)', 'Web Virtual Only', true],
          ['triple', '\u{1F91F} Triple (3\u00D7)', 'Web Virtual Only', true],
          ['long',   '\u23F1\uFE0F Long Hold',  'Web Virtual Only', true]
        ].map(([gk, gl, gsub, vOnly]) =>
          '<button type="button" data-cp-gest="' + gk + '" style="padding:6px 7px;border-radius:9px;text-align:left;cursor:pointer;border:1.5px solid ' + (state.gesture === gk ? (vOnly ? '#1e40af' : '#16a34a') : '#cbd5e1') + ';background:' + (state.gesture === gk ? (vOnly ? '#fdf4ff' : '#f0fdf4') : '#ffffff') + '">' +
            '<div style="font-size:11px;font-weight:800;color:' + (vOnly ? '#1e3a8a' : '#0f172a') + '">' + escHtml(tr(gl)) + '</div>' +
            '<div style="font-size:9.5px;color:' + (vOnly ? '#1e40af' : '#15803d') + ';font-weight:700">' + escHtml(tr(gsub)) + '</div>' +
          '</button>'
        ).join('');

        const ctrlPills = (selDev.controls || []).map((c) =>
          '<button type="button" class="cp-pill ' + (selCtrl && selCtrl.id === c.id ? 'active' : '') + '" data-cp-ctrl="' + escHtml(c.id) + '" style="padding:6px 11px;font-size:11.5px">' +
            (c.type === 'range' ? '\u{1F39A}\uFE0F ' : (c.type === 'enum' ? '\u{1F504} ' : '\u26A1 ')) + escHtml(tr(c.label)) +
          '</button>'
        ).join('');

        let step3Html = '';
        if (selCtrl && selCtrl.type === 'range') {
          const u = escHtml(selCtrl.unit || '');
          let paramsHtml = '';
          if (state.behaviorMode === 'slider_range') {
            paramsHtml = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
              '<div><label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px">' + escHtml(tr('Start / Min Value (' + (selCtrl.unit || '') + ')')) + '</label><input type="number" id="cpMinInp" value="' + state.minVal + '" style="width:100%;padding:5px 8px;border-radius:6px;border:1px solid #cbd5e1"/></div>' +
              '<div><label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px">' + escHtml(tr('End / Max Value (' + (selCtrl.unit || '') + ')')) + '</label><input type="number" id="cpMaxInp" value="' + state.maxVal + '" style="width:100%;padding:5px 8px;border-radius:6px;border:1px solid #cbd5e1"/></div>' +
            '</div>';
          } else if (state.behaviorMode === 'step_cycle') {
            paramsHtml = '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:8px">' +
              '<div><label style="font-size:10.5px;font-weight:700;display:block">' + escHtml(tr('Steps (2\u201310)')) + '</label><input type="number" min="2" max="10" id="cpStepsInp" value="' + state.steps + '" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1"/></div>' +
              '<div><label style="font-size:10.5px;font-weight:700;display:block">' + escHtml(tr('Low (' + (selCtrl.unit || '') + ')')) + '</label><input type="number" id="cpMinInp" value="' + state.minVal + '" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1"/></div>' +
              '<div><label style="font-size:10.5px;font-weight:700;display:block">' + escHtml(tr('High (' + (selCtrl.unit || '') + ')')) + '</label><input type="number" id="cpMaxInp" value="' + state.maxVal + '" style="width:100%;padding:5px 7px;border-radius:6px;border:1px solid #cbd5e1"/></div>' +
            '</div>' +
            '<label style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:700;cursor:pointer;color:#0f172a">' +
              '<input type="checkbox" id="cpIncOffChk" ' + (state.includeOff ? 'checked' : '') + '/> <span>Include OFF step in cycle (Off \u2192 1 \u2192 \u2026 \u2192 ' + state.steps + ' \u2192 Off)</span>' +
            '</label>';
          } else {
            paramsHtml = '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">' +
              '<div style="flex:1"><label style="font-size:11px;font-weight:700;display:block;margin-bottom:3px">' + escHtml(tr('Target Preset Value (' + selCtrl.min + '\u2013' + selCtrl.max + (selCtrl.unit || '') + ')')) + '</label><input type="number" min="' + selCtrl.min + '" max="' + selCtrl.max + '" id="cpPresetInp" value="' + state.presetVal + '" style="width:100%;padding:5px 8px;border-radius:6px;border:1px solid #cbd5e1"/></div>' +
            '</div>' +
            '<label style="display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:700;cursor:pointer;color:#0f172a">' +
              '<input type="checkbox" id="cpSmartToggleChk" ' + (state.smartToggleOff ? 'checked' : '') + '/> <span>Smart Toggle OFF if pressed when already at ' + state.presetVal + u + '</span>' +
            '</label>';
          }
          step3Html = '<div>' +
            '<label style="display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#475569;margin-bottom:5px">' + escHtml(tr('3. How Should "' + slotTitle + '" Drive ' + tr(selCtrl.label) + '?')) + '</label>' +
            '<div style="display:grid;grid-template-columns:1fr;gap:7px">' +
              '<button type="button" class="mode-card ' + (state.behaviorMode === 'slider_range' ? 'sel' : '') + ' ' + (!supportsSlider ? 'disabled' : '') + '" data-cp-bmode="slider_range">' +
                '<div style="font-size:12px;font-weight:800;color:#0f172a">' + escHtml(tr('\u{1F39A}\uFE0F Continuous Range Slider (' + state.minVal + ' \u2192 ' + state.maxVal + (selCtrl.unit || '') + ')')) + ' ' + (!supportsSlider ? '<span style="color:#dc2626;font-size:10px">' + escHtml(tr('(Requires Touch Bar / Ring)')) + '</span>' : '') + '</div>' +
                '<div style="font-size:10.5px;color:#64748b">' + escHtml(tr('Scrubbing sweeps smoothly across your configured X \u2192 Y range (invertible).')) + '</div>' +
              '</button>' +
              '<button type="button" class="mode-card ' + (state.behaviorMode === 'step_cycle' ? 'sel' : '') + '" data-cp-bmode="step_cycle">' +
                '<div style="font-size:12px;font-weight:800;color:#0f172a">' + escHtml(tr('\u{1F522} Step-Cycle Increment (e.g. 6-Speed Fan: ' + (state.includeOff ? 'Off \u2192 ' : '') + '1 \u2192 ' + state.steps + ' \u2192 ' + (state.includeOff ? 'Off' : '1') + ')')) + '</div>' +
                '<div style="font-size:10.5px;color:#64748b">' + escHtml(tr('Each single press steps upward by one increment and loops cleanly back around.')) + '</div>' +
              '</button>' +
              '<button type="button" class="mode-card ' + (state.behaviorMode === 'preset_jump' ? 'sel' : '') + '" data-cp-bmode="preset_jump">' +
                '<div style="font-size:12px;font-weight:800;color:#0f172a">' + escHtml(tr('\u{1F3AF} Go-To Pre-Configured Level / Value (' + state.presetVal + (selCtrl.unit || '') + ')')) + '</div>' +
                '<div style="font-size:10.5px;color:#64748b">' + escHtml(tr('Jumps immediately to one exact target level/temperature (with optional 2nd-tap OFF toggle).')) + '</div>' +
              '</button>' +
            '</div>' +
            '<div style="margin-top:9px;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0">' + paramsHtml + '</div>' +
          '</div>';
        } else if (selCtrl && selCtrl.type === 'enum') {
          step3Html = '<div style="padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:11.5px"><b>Mode Cycle Sequence:</b> <code>' + escHtml((selCtrl.options || []).join(' \u2192 ')) + '</code></div>';
        } else {
          const binPills = ((selCtrl && selCtrl.actions) || ['toggle', 'on', 'off']).map((act) =>
            '<button type="button" class="cp-pill ' + (state.binaryAction === act ? 'active' : '') + '" data-cp-bin="' + escHtml(act) + '" style="padding:6px 14px;font-size:11.5px;text-transform:capitalize">' + (act === 'toggle' ? escHtml(tr('\u{1F504} Smart Toggle (On \u21C4 Off)')) : escHtml(tr(act))) + '</button>'
          ).join('');
          step3Html = '<div><label style="display:block;font-size:11px;font-weight:800;text-transform:uppercase;color:#475569;margin-bottom:5px">' + escHtml(tr('3. Button Action')) + '</label><div style="display:flex;gap:6px;flex-wrap:wrap">' + binPills + '</div></div>';
        }

        const fitBdr = fit.level === 'err' ? '#ef4444' : (fit.level === 'virt' ? '#1e40af' : (fit.level === 'warn' ? '#f59e0b' : '#10b981'));
        const fitBg  = fit.level === 'err' ? '#fef2f2' : (fit.level === 'virt' ? '#fdf4ff' : (fit.level === 'warn' ? '#fffbeb' : '#ecfdf5'));
        rightPaneHtml =
          '<div><label style="display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#475569;margin-bottom:5px">' + escHtml(tr('1. Trigger Gesture (Hardware Compatibility Gate)')) + '</label><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px">' + gestHtml + '</div></div>' +
          '<div><label style="display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#475569;margin-bottom:5px">' + escHtml(tr('2. Control Interface on "' + selDev.name + '"')) + '</label><div style="display:flex;gap:6px;flex-wrap:wrap">' + ctrlPills + '</div></div>' +
          step3Html +
          '<div><label style="display:block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#475569;margin:6px 0 5px">' + escHtml(tr('4. Button & Blind / Appliance Animation FX')) + '</label>' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">' +
              (window.MiBoxerKineticTiles ? window.MiBoxerKineticTiles.renderTileSquircle(selDev, state.animStyle) : '') +
              ((window.MiBoxerKineticTiles ? window.MiBoxerKineticTiles.getAnimPresetsLocalized() : [{id:"auto",label:"Auto"}]).map((ap) => '<button type="button" class="cp-pill ' + (state.animStyle === ap.id ? 'active' : '') + '" data-cp-anim="' + ap.id + '" style="padding:4px 9px;font-size:11px">' + escHtml(ap.label) + '</button>').join('')) +
            '</div></div>' +
          '<div style="margin-top:auto;padding:10px 12px;border-radius:10px;font-size:11.5px;line-height:1.42;border:1.5px solid ' + fitBdr + ';background:' + fitBg + ';color:#0f172a">' + escHtml(fit.msg) + '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:8px;border-top:1px solid #e2e8f0">' +
            '<div style="display:flex;align-items:center;gap:8px">' +
              '<button type="button" class="cp-pill" id="cpTestLiveBtn" style="padding:7px 12px;font-size:11.5px;border-color:#0369a1;color:#0369a1">' + escHtml(tr('\u25B6 Test Action Live')) + '</button>' +
              (state.testStatus ? '<span style="font-size:11px;color:#059669;font-weight:700">' + escHtml(tr(state.testStatus)) + '</span>' : '') +
            '</div>' +
            '<button type="button" id="cpApplyBtn" ' + (!fit.ok ? 'disabled' : '') + ' style="padding:8px 18px;border-radius:10px;border:0;font-size:12.5px;font-weight:800;cursor:' + (fit.ok ? 'pointer' : 'not-allowed') + ';background:' + (!fit.ok ? '#94a3b8' : (isVirt ? '#1e40af' : '#0369a1')) + ';color:#ffffff">' +
              escHtml(tr(isVirt ? '\u{1F7E3} Apply Virtual-Only Mapping' : '\u2705 Apply Smart Device Mapping')) +
            '</button>' +
          '</div>';
      }

      const foldDrawerHtml = state.showFoldDrawer ? (
        '<div style="padding:10px 18px;background:#eff6ff;border-bottom:1px solid #bfdbfe;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:11.5px">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            '<strong style="color:#5b21b6">' + escHtml(tr('\u{1F310} Fold External ASH / GSH Device into HA:')) + '</strong>' +
            '<select id="cpFoldEco" style="padding:4px 7px;border-radius:6px;border:1px solid #c4b5fd;font-size:11.5px"><option value="alexa_sh">' + escHtml(tr('Alexa Smart Home (ASH)')) + '</option><option value="google_sh">' + escHtml(tr('Google Smart Home (GSH)')) + '</option></select>' +
            '<select id="cpFoldDom" style="padding:4px 7px;border-radius:6px;border:1px solid #c4b5fd;font-size:11.5px"><option value="fan">' + escHtml(tr('6-Speed Fan')) + '</option><option value="climate">' + escHtml(tr('Split AC / Thermostat')) + '</option><option value="cover">' + escHtml(tr('Blinds / Garage Cover')) + '</option><option value="light">' + escHtml(tr('Dimmable / RGB Light')) + '</option><option value="humidifier">' + escHtml(tr('Humidifier')) + '</option><option value="switch">' + escHtml(tr('Smart Plug / Switch')) + '</option><option value="lock">' + escHtml(tr('Smart Lock')) + '</option></select>' +
            '<input id="cpFoldName" placeholder="' + escHtml(tr('Device Name (e.g. Patio Fan)')) + '" style="padding:4px 8px;border-radius:6px;border:1px solid #c4b5fd;font-size:11.5px;width:165px"/>' +
            '<input id="cpFoldRoom" placeholder="' + escHtml(tr('Room (e.g. Patio)')) + '" style="padding:4px 8px;border-radius:6px;border:1px solid #c4b5fd;font-size:11.5px;width:115px"/>' +
            '<button type="button" class="cp-pill active" id="cpFoldAddCustomBtn" style="background:#1e3a8a;border-color:#172554">' + escHtml(tr('+ Create in HA')) + '</button>' +
          '</div>' +
          '<div style="display:flex;gap:6px;align-items:center">' +
            '<button type="button" class="cp-pill" id="cpFoldSyncBridgesBtn" title="' + escHtml(tr('Sync controllable ASH (:8589) & GSH (:8590) devices into HA')) + '">' + escHtml(tr('\u{1F504} Sync ASH/GSH Bridges')) + '</button>' +
            (state.foldMsg ? '<span style="color:#5b21b6;font-weight:700">' + escHtml(tr(state.foldMsg)) + '</span>' : '') +
          '</div>' +
        '</div>'
      ) : '';

      overlay.innerHTML =
        '<style>' +
          '#mlrsCrystalPickerModal .cp-shell{width:min(1160px,96vw);height:min(820px,92vh);background:#f8fafc;border-radius:18px;border:2px solid ' + (isVirt ? '#1e40af' : '#cbd5e1') + ';box-shadow:0 24px 60px rgba(15,23,42,0.35);display:flex;flex-direction:column;overflow:hidden}' +
          '#mlrsCrystalPickerModal .cp-hdr{padding:12px 18px;background:' + (isVirt ? 'linear-gradient(90deg,#fdf4ff,#fae8ff)' : '#ffffff') + ';border-bottom:1px solid ' + (isVirt ? '#f0abfc' : '#e2e8f0') + ';display:flex;align-items:center;justify-content:space-between;gap:12px}' +
          '#mlrsCrystalPickerModal .cp-body{flex:1;min-height:0;display:grid;grid-template-columns:1.25fr 0.95fr}' +
          '@media (max-width:860px){#mlrsCrystalPickerModal .cp-body{grid-template-columns:1fr;overflow-y:auto}}' +
          '#mlrsCrystalPickerModal .cp-left{padding:14px 16px;border-right:1px solid #e2e8f0;display:flex;flex-direction:column;min-height:0;background:#f1f5f9}' +
          '#mlrsCrystalPickerModal .cp-right{padding:16px 18px;display:flex;flex-direction:column;gap:12px;overflow-y:auto;background:#ffffff}' +
          '#mlrsCrystalPickerModal .cp-pill-bar{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}' +
          '#mlrsCrystalPickerModal .cp-pill{padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid #cbd5e1;background:#ffffff;color:#334155;transition:all .14s}' +
          '#mlrsCrystalPickerModal .cp-pill.active{background:#0369a1;color:#ffffff;border-color:#0369a1}' +
          '#mlrsCrystalPickerModal .cp-grid{flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:9px;align-content:start;padding:2px 4px 8px 2px}' +
          '#mlrsCrystalPickerModal .crys-card{position:relative;text-align:left;padding:10px 11px;border-radius:13px;cursor:pointer;background:linear-gradient(145deg,rgba(255,255,255,0.96),rgba(248,250,252,0.88));border:1.5px solid rgba(var(--crgb,14,165,233),0.30);box-shadow:0 3px 10px rgba(15,23,42,0.05);transition:transform .13s,box-shadow .13s,border-color .13s;display:flex;flex-direction:column;gap:7px}' +
          '#mlrsCrystalPickerModal .crys-card:hover{transform:translateY(-1.5px);border-color:rgba(var(--crgb,14,165,233),0.75)}' +
          '#mlrsCrystalPickerModal .crys-card.sel{border:2px solid rgb(var(--crgb,14,165,233));background:linear-gradient(145deg,rgba(var(--crgb,14,165,233),0.12),rgba(255,255,255,0.98));box-shadow:0 6px 18px rgba(var(--crgb,14,165,233),0.22)}' +
          '#mlrsCrystalPickerModal .crys-ico{width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px;background:rgba(var(--crgb,14,165,233),0.15);border:1px solid rgba(var(--crgb,14,165,233),0.32)}' +
          '#mlrsCrystalPickerModal .mode-card{padding:9px 11px;border-radius:10px;border:1.5px solid #cbd5e1;background:#f8fafc;cursor:pointer;text-align:left}' +
          '#mlrsCrystalPickerModal .mode-card.sel{border-color:#0369a1;background:#f0f9ff;box-shadow:0 0 0 1px #0369a1}' +
          '#mlrsCrystalPickerModal .mode-card.disabled{opacity:0.48;cursor:not-allowed}' +
        '</style>' +
        '<div class="cp-shell" onclick="event.stopPropagation()">' +
          '<div class="cp-hdr">' +
            '<div>' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                '<span style="font-size:16px;font-weight:900;letter-spacing:-0.01em">' + escHtml(tr('\u{1F48E} Link Smart Device & Control')) + '</span>' +
                '<span style="font-size:11px;font-weight:800;padding:2px 9px;border-radius:999px;background:#e0f2fe;color:#0369a1;border:1px solid #7dd3fc">' + escHtml(tr('Slot: ' + slotTitle)) + '</span>' +
                (isVirt
                  ? '<span style="font-size:11px;font-weight:800;padding:2px 9px;border-radius:999px;background:#fae8ff;color:#1e3a8a;border:1px solid #2563eb">' + escHtml(tr('\u{1F7E3} Virtual-Only Remote Mode (Multi-Tap / Hold)')) + '</span>'
                  : '<span style="font-size:11px;font-weight:800;padding:2px 9px;border-radius:999px;background:#dcfce7;color:#15803d;border:1px solid #86efac">' + escHtml(tr('\u{1F7E2} Physical 2.4 GHz + Virtual Compatible')) + '</span>') +
              '</div>' +
              '<div style="font-size:11.5px;color:#64748b;margin-top:2px">' + escHtml(tr('Choose any reachable device tile on the left, then pick its exact control interface and single-tap / slider behaviour on the right.')) + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:8px;align-items:center">' +
              (platform === 'ha' ? '<button type="button" class="cp-pill" id="cpToggleFoldBtn" style="border-color:#1e3a8a;color:#172554;background:#eff6ff">' + escHtml(tr('\u2795 Fold ASH / GSH Devices')) + '</button>' : '') +
              '<button type="button" class="cp-pill" id="cpCloseBtn" style="font-size:13px;padding:4px 10px">\u2715</button>' +
            '</div>' +
          '</div>' +
          foldDrawerHtml +
          '<div class="cp-body">' +
            '<div class="cp-left">' +
              '<div style="display:flex;gap:8px;margin-bottom:8px">' +
                '<input id="cpSearchInp" type="text" placeholder="' + escHtml(tr('\u{1F50D} Search devices, rooms, ASH, GSH, fan, AC, blinds\u2026')) + '" value="' + escHtml(state.search) + '" style="flex:1;padding:7px 11px;border-radius:9px;border:1px solid #cbd5e1;font-size:12px;background:#ffffff"/>' +
                '<select id="cpRoomSel" style="padding:6px 9px;border-radius:9px;border:1px solid #cbd5e1;font-size:11.5px;font-weight:700;background:#ffffff"><option value="all">' + escHtml(tr('All Rooms (' + state.devices.length + ')')) + '</option>' + roomOpts + '</select>' +
              '</div>' +
              '<div class="cp-pill-bar">' + catBar + '</div>' +
              '<div class="cp-pill-bar" style="margin-bottom:10px">' + ecoBar + '</div>' +
              '<div class="cp-grid">' + cardsHtml + '</div>' +
            '</div>' +
            '<div class="cp-right">' + rightPaneHtml + '</div>' +
          '</div>' +
        '</div>';

      applyI18nToNode(overlay);

      overlay.querySelector('#cpCloseBtn').onclick = () => overlay.remove();
      const foldBtn = overlay.querySelector('#cpToggleFoldBtn');
      if (foldBtn) foldBtn.onclick = () => { state.showFoldDrawer = !state.showFoldDrawer; render(); };

      const foldCustomBtn = overlay.querySelector('#cpFoldAddCustomBtn');
      if (foldCustomBtn) {
        foldCustomBtn.onclick = async () => {
          const nm = (overlay.querySelector('#cpFoldName').value || '').trim();
          if (!nm) return;
          const payload = {
            mode: 'add_custom',
            ecosystem: overlay.querySelector('#cpFoldEco').value,
            domain: overlay.querySelector('#cpFoldDom').value,
            name: nm,
            room: (overlay.querySelector('#cpFoldRoom').value || 'Whole Home').trim()
          };
          const res = opts.foldExternalDevices
            ? await opts.foldExternalDevices(payload)
            : await fetch('/api/milight_remote_studio/fold_external_devices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(r => r.json());
          if (res && res.devices) { state.devices = res.devices; state.foldMsg = 'Added ' + nm + '!'; render(); }
        };
      }

      const foldSyncBtn = overlay.querySelector('#cpFoldSyncBridgesBtn');
      if (foldSyncBtn) {
        foldSyncBtn.onclick = async () => {
          state.foldMsg = 'Syncing\u2026'; render();
          const payload = { mode: 'sync_bridges', host: window.location.hostname || '127.0.0.1' };
          const res = opts.foldExternalDevices
            ? await opts.foldExternalDevices(payload)
            : await fetch('/api/milight_remote_studio/fold_external_devices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(r => r.json());
          if (res && res.devices) { state.devices = res.devices; state.foldMsg = 'Synced ' + res.total_folded + ' ASH/GSH devices!'; render(); }
        };
      }

      const sInp = overlay.querySelector('#cpSearchInp');
      if (sInp) {
        sInp.oninput = (e) => {
          state.search = e.target.value;
          const pos = e.target.selectionStart;
          render();
          const ni = overlay.querySelector('#cpSearchInp');
          if (ni) { ni.focus(); ni.setSelectionRange(pos, pos); }
        };
      }
      const rSel = overlay.querySelector('#cpRoomSel');
      if (rSel) rSel.onchange = (e) => { state.roomFilter = e.target.value; render(); };

      overlay.querySelectorAll('[data-cp-cat]').forEach((b) => { b.onclick = () => { state.catFilter = b.dataset.cpCat; render(); }; });
      overlay.querySelectorAll('[data-cp-eco]').forEach((b) => { b.onclick = () => { state.ecoFilter = b.dataset.cpEco; render(); }; });
      overlay.querySelectorAll('[data-cp-dev]').forEach((b) => {
        b.onclick = () => {
          state.selectedKey = b.dataset.cpDev;
          const dev = getSelectedDevice();
          const ctrl = (dev && dev.controls && dev.controls[0]) || null;
          syncDefaultsForControl(dev, ctrl);
          state.testStatus = '';
          render();
        };
      });
      overlay.querySelectorAll('[data-cp-anim]').forEach((b) => { b.onclick = () => { state.animStyle = b.getAttribute('data-cp-anim') || 'auto'; render(); }; });
      overlay.querySelectorAll('[data-cp-gest]').forEach((b) => { b.onclick = () => { state.gesture = b.dataset.cpGest; render(); }; });
      overlay.querySelectorAll('[data-cp-ctrl]').forEach((b) => {
        b.onclick = () => {
          const dev = getSelectedDevice();
          const ctrl = (dev && dev.controls || []).find((c) => c.id === b.dataset.cpCtrl);
          syncDefaultsForControl(dev, ctrl);
          render();
        };
      });
      overlay.querySelectorAll('[data-cp-bmode]').forEach((b) => {
        b.onclick = () => {
          if (b.dataset.cpBmode === 'slider_range' && !supportsSlider) return;
          state.behaviorMode = b.dataset.cpBmode;
          render();
        };
      });
      overlay.querySelectorAll('[data-cp-bin]').forEach((b) => { b.onclick = () => { state.binaryAction = b.dataset.cpBin; render(); }; });

      const minI = overlay.querySelector('#cpMinInp');
      if (minI) minI.onchange = (e) => { state.minVal = Number(e.target.value); render(); };
      const maxI = overlay.querySelector('#cpMaxInp');
      if (maxI) maxI.onchange = (e) => { state.maxVal = Number(e.target.value); render(); };
      const stpI = overlay.querySelector('#cpStepsInp');
      if (stpI) stpI.onchange = (e) => { state.steps = Math.max(2, Math.min(10, Number(e.target.value) || 6)); render(); };
      const offC = overlay.querySelector('#cpIncOffChk');
      if (offC) offC.onchange = (e) => { state.includeOff = e.target.checked; render(); };
      const preI = overlay.querySelector('#cpPresetInp');
      if (preI) preI.onchange = (e) => { state.presetVal = Number(e.target.value); render(); };
      const smtC = overlay.querySelector('#cpSmartToggleChk');
      if (smtC) smtC.onchange = (e) => { state.smartToggleOff = e.target.checked; render(); };

      const testBtn = overlay.querySelector('#cpTestLiveBtn');
      if (testBtn) {
        testBtn.onclick = async () => {
          const sel = buildSelectionPayload();
          if (!sel) return;
          state.testStatus = 'Sending\u2026'; render();
          try {
            if (typeof opts.onTestRule === 'function') await opts.onTestRule(sel);
            state.testStatus = 'Triggered!';
          } catch (err) {
            state.testStatus = 'Error: ' + err.message;
          }
          render();
        };
      }

      const applyBtn = overlay.querySelector('#cpApplyBtn');
      if (applyBtn) {
        applyBtn.onclick = async () => {
          const sel = buildSelectionPayload();
          if (!sel) return;
          if (typeof opts.onApply === 'function') await opts.onApply(sel);
          overlay.remove();
        };
      }
    }

    overlay.onclick = () => overlay.remove();
    document.body.appendChild(overlay);
    render();

    const loader = typeof opts.fetchTargets === 'function' ? opts.fetchTargets() : defaultFetchTargets(platform);
    Promise.resolve(loader).then((list) => {
      state.loading = false;
      state.devices = Array.isArray(list) ? list : [];
      if (state.selectedKey) {
        const dev = getSelectedDevice();
        if (dev && !state.controlId) syncDefaultsForControl(dev, (dev.controls || [])[0]);
      } else if (state.devices.length > 0) {
        state.selectedKey = state.devices[0].key || state.devices[0].entity_id;
        syncDefaultsForControl(state.devices[0], (state.devices[0].controls || [])[0]);
      }
      render();
    }).catch(() => { state.loading = false; render(); });
  }

  if (window.MiLightRemoteStudio) {
    window.MiLightRemoteStudio.openSmartDeviceCrystalPicker = openSmartDeviceCrystalPicker;
    window.MiLightRemoteStudio.checkRemoteVirtualOnly = checkRemoteVirtualOnly;
  } else {
    window.addEventListener('DOMContentLoaded', () => {
      if (window.MiLightRemoteStudio) {
        window.MiLightRemoteStudio.openSmartDeviceCrystalPicker = openSmartDeviceCrystalPicker;
        window.MiLightRemoteStudio.checkRemoteVirtualOnly = checkRemoteVirtualOnly;
      }
    });
  }


// [SMART_HOME_REMOTE_WORKBENCH_V1]
(function attachSmartHomeRemoteWorkbench() {
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function tr(s) { return (window.MLRS_I18N && typeof window.MLRS_I18N.t === "function") ? window.MLRS_I18N.t(s) : s; }

  const ROLE_THEMES = {
    zone_master:  { main: "#0891b2", dark: "#164e63", border: "#06b6d4", chipBg: "#ecfeff", stageBg: "linear-gradient(160deg,#ecfeff 0%,#f8fafc 100%)", workBg: "linear-gradient(180deg,#ecfeff 0%,#ffffff 120px)", dot: "#06b6d4", keyLabel: "\u2605 Zone Master \u2192 Real Lights" },
    phys_relay:   { main: "#059669", dark: "#064e3b", border: "#10b981", chipBg: "#ecfdf5", stageBg: "linear-gradient(160deg,#ecfdf5 0%,#f8fafc 100%)", workBg: "linear-gradient(180deg,#ecfdf5 0%,#ffffff 120px)", dot: "#10b981", keyLabel: "RF Relay \u2192 Master" },
    hybrid: { main: "#0d9488", dark: "#115e59", border: "#5eead4", stageBg: "linear-gradient(180deg,#f0fdfa,#f8fafc)", workBg: "#ffffff", dot: "#0d9488", keyLabel: "Hybrid (Lights + Smart Home)" },
    phys_mqtt:    { main: "#0369a1", dark: "#0c4a6e", border: "#38bdf8", chipBg: "#f0f9ff", stageBg: "linear-gradient(160deg,#f0f9ff 0%,#f8fafc 100%)", workBg: "linear-gradient(180deg,#f0f9ff 0%,#ffffff 120px)", dot: "#0ea5e9", keyLabel: "Real Physical \u2192 Smart Home" },
    stencil_phys: { main: "#1d4ed8", dark: "#172554", border: "#818cf8", chipBg: "#eff6ff", stageBg: "linear-gradient(160deg,#eff6ff 0%,#f8fafc 100%)", workBg: "linear-gradient(180deg,#eff6ff 0%,#ffffff 120px)", dot: "#2563eb", keyLabel: "Stencil Overlay \u00B7 Physical RF" },
    stencil_virt: { main: "#1e40af", dark: "#701a75", border: "#2563eb", chipBg: "#fdf4ff", stageBg: "linear-gradient(160deg,#fdf4ff 0%,#f8fafc 100%)", workBg: "linear-gradient(180deg,#fdf4ff 0%,#ffffff 120px)", dot: "#1e40af", keyLabel: "Stencil Overlay \u00B7 Virtual (2\u00D7/Hold)" },
    virt_pure:    { main: "#1e3a8a", dark: "#4c1d95", border: "#a78bfa", chipBg: "#eff6ff", stageBg: "linear-gradient(160deg,#eff6ff 0%,#f8fafc 100%)", workBg: "linear-gradient(180deg,#eff6ff 0%,#ffffff 120px)", dot: "#1e40af", keyLabel: "Pure Virtual Smart Base" }
  };

  function hexToInt(hx) {
    const n = parseInt(String(hx || "").replace(/^0x/i, ""), 16);
    return Number.isFinite(n) ? n : 0;
  }

  function classifyWorkbenchRemote(r, allRules, hubTopology) {
    const nm = String(r.name || "");
    const vm = String(r.visual_model || r.model || "FUT089");
    const hx = String(r.hex || "").toUpperCase();
    const devId = Number(r.device_id || r.id || hexToInt(hx));
    const topo = hubTopology || {};
    const aliasCounts = topo.aliasCountByDev || {};
    const bridges = Array.isArray(topo.bridges) ? topo.bridges : [];

    const isSample = Boolean(r._isSample || /^CUST_B[048]_3D_/i.test(vm) || /\[showcase\]|\[\u793A\u8303\]/i.test(nm) || /^0X30D/i.test(hx));
    const isPureVirtBase = Boolean(r.is_virtual_base || /virtual.*base|\(smart\s*home\)/i.test(nm) || hx === "0X4B80");
    const padCount = Object.keys((r.facia && r.facia.pads) || {}).length;
    const isCustomStencil = Boolean(!isPureVirtBase && (vm.startsWith("CUST_") || (r.facia && r.facia.enabled && padCount > 0) || r.linked_hex_id || r.linked_device_id));

    const remRules = (allRules || []).filter((ru) => String(ru.remoteHex || "").toUpperCase() === hx);
    const hasVirtGestureRule = remRules.some((ru) => ru.virtualOnly || (ru.gesture && ru.gesture !== "single"));
    const hasVirtPad = Boolean(window.MiLightRemoteStudio && MiLightRemoteStudio.checkRemoteVirtualOnly && MiLightRemoteStudio.checkRemoteVirtualOnly(r));

    const realZones = Number(aliasCounts[devId] || aliasCounts[String(devId)] || r.paired_zones_count || (/main\s*8-zone/i.test(nm) || hx === "0X125C" ? 8 : 0));
    const myBridge = bridges.find((b) => Number(b.source_device_id || b.device_id) === devId) || (r.relay_target_hex ? { target_hex: r.relay_target_hex } : null) || (/wall\s*b8/i.test(nm) && hx === "0X4542" ? { target_hex: "0x125C" } : null);
    const relayTgtHex = myBridge ? (myBridge.target_hex || ("0x" + Number(myBridge.target_device_id || 0x125C).toString(16).toUpperCase().padStart(4, "0"))) : "";
    const mqttOn = r.active !== false;

    if (!isCustomStencil && !isSample && !isPureVirtBase && realZones > 0) {
      return {
        role: "zone_master", sortRank: 9, isSample: false, isLockedMaster: true, hasCustomLayer: false, isVirtualOnly: false,
        realZones, rules: remRules, badgeText: tr("\u2605 Zone Master (" + realZones + " Real Zones)")
      };
    }
    if (!isCustomStencil && !isSample && !isPureVirtBase && myBridge) {
      const k = mqttOn ? "hybrid" : "phys_relay";
      return {
        role: k, sortRank: mqttOn ? 3 : 2, isSample: false, isLockedMaster: !mqttOn, hasCustomLayer: mqttOn, isVirtualOnly: false,
        relayTgtHex, rules: remRules, badgeText: tr(mqttOn ? ("Hybrid \u2192 " + relayTgtHex + " + Smart Home") : ("RF Relay \u2192 " + relayTgtHex))
      };
    }
    if (isCustomStencil) {
      const isVirt = Boolean(hasVirtGestureRule || hasVirtPad);
      return {
        role: isVirt ? "stencil_virt" : "stencil_phys", sortRank: isVirt ? 6 : 4, isSample, isLockedMaster: false, hasCustomLayer: true, isVirtualOnly: isVirt,
        rules: remRules, badgeText: tr(isVirt ? "Stencil Overlay \u00B7 Virtual (2\u00D7/Hold)" : "Stencil Overlay \u00B7 Physical RF")
      };
    }
    if (isPureVirtBase || isSample) {
      const isVirt = Boolean(hasVirtGestureRule || hasVirtPad || isPureVirtBase);
      return {
        role: isVirt && (hasVirtGestureRule || hasVirtPad) ? "stencil_virt" : "virt_pure", sortRank: 7, isSample, isLockedMaster: false, hasCustomLayer: true, isVirtualOnly: true,
        rules: remRules, badgeText: tr("Pure Virtual Smart Base")
      };
    }
    if (hasVirtGestureRule || hasVirtPad) {
      return {
        role: "stencil_virt", sortRank: 6, isSample: false, isLockedMaster: false, hasCustomLayer: true, isVirtualOnly: true,
        rules: remRules, badgeText: tr("Stencil Overlay \u00B7 Virtual (2\u00D7/Hold)")
      };
    }
    return {
      role: "phys_mqtt", sortRank: 5, isSample: false, isLockedMaster: false, hasCustomLayer: true, isVirtualOnly: false,
      rules: remRules, badgeText: tr("Real Physical \u2192 Smart Home")
    };
  }

  function computeAutoStartState(r, cls) {
    if (!r) return { tab: 1, flowStep: 1, lockedReadOnly: false };
    if (cls.isLockedMaster) return { tab: 1, flowStep: 2, lockedReadOnly: true };
    const padBinds = Object.values((r.facia && r.facia.pads) || {}).filter((p) => p && p.smartBind).length;
    const totalMapped = cls.rules.length + padBinds;
    if (totalMapped === 0) return { tab: 2, flowStep: 3, lockedReadOnly: false };
    return { tab: 2, flowStep: 4, lockedReadOnly: false };
  }

  function getStandardSlotsForModel(mod, zone) {
    const z = Number(zone || 1);
    const isPanel = mod && (mod.cat === "panel" || /^B\d|^K\d|^T\d/i.test(mod.id));
    const list = [
      { key: "on", label: "Zone " + z + " ON / Tap", supportsSlider: false, icon: "\uD83D\uDD18" },
      { key: "off", label: "Zone " + z + " OFF", supportsSlider: false, icon: "\u26AB" },
      { key: "brightness", label: "Brightness Track", supportsSlider: true, icon: "\uD83D\uDD06" }
    ];
    if (!mod || mod.proto !== "cct") list.push({ key: "hue", label: "Color Wheel Track", supportsSlider: true, icon: "\uD83C\uDFA8" });
    list.push({ key: "kelvin", label: "Warm / Cool CCT", supportsSlider: true, icon: "\uD83C\uDF21\uFE0F" });
    list.push({ key: "set_white", label: "W / White Pad", supportsSlider: false, icon: "\u2600\uFE0F" });
    if (isPanel || (mod && mod.zones >= 4)) {
      list.push({ key: "mode", label: "Mode / Scene Pad", supportsSlider: false, icon: "\u2728" });
      list.push({ key: "mode_speed_up", label: "S+ / Speed Up", supportsSlider: false, icon: "\u23E9" });
      list.push({ key: "mode_speed_down", label: "S- / Speed Down", supportsSlider: false, icon: "\u23EA" });
    }
    return list;
  }

  function mountSmartHomeWorkbench(hostEl, adapter) {
    if (!hostEl) return null;
    const st = { selHex: null, activeZone: 1, activeTab: 1, flowStep: 1, readOnly: false, showSamples: false, showColorKey: false, userUnlockedHexes: new Set() };
    const getRemotes  = () => (adapter.getRemotes && adapter.getRemotes()) || [];
    const getRules    = () => (adapter.getRules && adapter.getRules()) || [];
    const getTopology = () => (adapter.getTopology && adapter.getTopology()) || {};

    function selectRemote(hex, forceAutoTab) {
      const list = getRemotes();
      const norm = String(hex || "").toUpperCase();
      const found = list.find((r) => String(r.hex || "").toUpperCase() === norm) || list[0] || null;
      st.selHex = found ? String(found.hex || "").toUpperCase() : null;
      if (found) {
        const cls = classifyWorkbenchRemote(found, getRules(), getTopology());
        const auto = computeAutoStartState(found, cls);
        if (forceAutoTab || st._initHex !== st.selHex) {
          st.activeTab = auto.tab; st.flowStep = auto.flowStep;
          st.readOnly = cls.isLockedMaster ? true : (st.userUnlockedHexes.has(st.selHex) ? false : auto.lockedReadOnly);
          st._initHex = st.selHex;
        }
        if (adapter.onSelectRemote) adapter.onSelectRemote(found);
      }
      render();
    }

    function render() {
      const allRems = getRemotes(), rules = getRules(), topo = getTopology();
      const primaryRems = allRems.filter((r) => !classifyWorkbenchRemote(r, rules, topo).isSample);
      const sampleRems  = allRems.filter((r) => classifyWorkbenchRemote(r, rules, topo).isSample);
      const visibleRems = (st.showSamples ? allRems : (primaryRems.length ? primaryRems : allRems)).slice().sort((a, b) => {
        return classifyWorkbenchRemote(a, rules, topo).sortRank - classifyWorkbenchRemote(b, rules, topo).sortRank;
      });

      if (window.__MLRS_INITIAL_REMOTE_HEX) {
        const reqHx = String(window.__MLRS_INITIAL_REMOTE_HEX).toUpperCase();
        window.__MLRS_INITIAL_REMOTE_HEX = null;
        const reqMatch = allRems.find((r) => String(r.hex || "").toUpperCase() === reqHx);
        if (reqMatch) {
          st.selHex = reqHx;
          const cr = classifyWorkbenchRemote(reqMatch, rules, topo);
          const ar = computeAutoStartState(reqMatch, cr);
          st.activeTab = ar.tab; st.flowStep = ar.flowStep; st.readOnly = cr.isLockedMaster ? true : ar.lockedReadOnly; st._initHex = st.selHex;
        }
      }
      if (!st.selHex && visibleRems.length) {
        const initHx = String((adapter.getInitialHex && adapter.getInitialHex()) || "").toUpperCase();
        const firstRem = (initHx && allRems.find((r) => String(r.hex || "").toUpperCase() === initHx)) || visibleRems[0];
        st.selHex = String(firstRem.hex || "").toUpperCase();
        const c0 = classifyWorkbenchRemote(firstRem, rules, topo);
        const a0 = computeAutoStartState(firstRem, c0);
        st.activeTab = a0.tab; st.flowStep = a0.flowStep; st.readOnly = c0.isLockedMaster ? true : a0.lockedReadOnly; st._initHex = st.selHex;
      }

      const curRem = allRems.find((r) => String(r.hex || "").toUpperCase() === st.selHex) || visibleRems[0] || null;
      const cls = curRem ? classifyWorkbenchRemote(curRem, rules, topo) : { role: "zone_master", isLockedMaster: true, hasCustomLayer: false, isVirtualOnly: false, rules: [], badgeText: "" };
      const thm = ROLE_THEMES[cls.role] || ROLE_THEMES.phys_mqtt;
      const Cat = window.MiBoxerCatalog;
      const vm = curRem ? String(curRem.visual_model || curRem.model || "FUT089") : "FUT089";
      const mod = (Cat && Cat.MODELS && (Cat.MODELS.find((m) => m.id === vm) || Cat.MODELS.find((m) => m.id === (curRem && curRem.base_model)) || Cat.MODELS[0])) || { id: "FUT089", name: "FUT089", zones: 8 };
      const padBindsCount = curRem ? Object.values((curRem.facia && curRem.facia.pads) || {}).filter((p) => p && p.smartBind).length : 0;
      const totalMapped = cls.rules.length + padBindsCount;

      if (cls.isLockedMaster) { st.readOnly = true; st.activeTab = 1; }
      const gateTab2Locked = Boolean(cls.isLockedMaster);
      const gateTab3Locked = Boolean(cls.isLockedMaster || (totalMapped === 0 && !(curRem && curRem.facia && curRem.facia.enabled)));
      const gateTab4Locked = Boolean(cls.isLockedMaster);
      st.flowStep = !curRem ? 1 : (cls.isLockedMaster ? 2 : (totalMapped === 0 ? 3 : 4));

      const keyPillsHtml = Object.entries(ROLE_THEMES).map(([rk, rv]) =>
        '<span class="shwb-kbadge role-' + rk + '"><i style="background:' + rv.dot + '"></i>' + esc(tr(rv.keyLabel)) + '</span>'
      ).join("");

      const chipsHtml = visibleRems.map((r) => {
        const hx = String(r.hex || "").toUpperCase();
        const c = classifyWorkbenchRemote(r, rules, topo);
        const mId = String(r.visual_model || r.model || "FUT089").replace(/^CUST_/, "");
        const zCnt = Number(r.num_zones || (Cat && Cat.MODELS.find((m) => m.id === mId)?.zones) || 8);
        return '<button type="button" class="shwb-rchip role-' + c.role + (hx === st.selHex ? " active" : "") + '" data-wb-rem="' + esc(hx) + '" data-remote-hex="' + esc(hx) + '">' +
          '<div class="shwb-rchip-top"><span class="shwb-rdot"></span><span class="shwb-rname">' + esc(r.name || hx) + '</span><span class="shwb-rmod">' + esc(mId.slice(0, 8)) + '</span></div>' +
          '<div class="shwb-rchip-sub"><span>' + esc(hx) + " \u00B7 " + zCnt + 'Z</span><span class="shwb-rrole-tag">' + esc(c.badgeText) + "</span></div></button>";
      }).join("");

      let tabBodyHtml = "";
      if (!curRem) {
        tabBodyHtml = '<div style="padding:28px;text-align:center;color:#64748b">No remotes found yet. Click <b>+ New Virtual Smart Remote</b> above.</div>';
      } else if (st.activeTab === 1) {
        const physCandidates = primaryRems.filter((p) => String(p.hex || "").toUpperCase() !== st.selHex);
        tabBodyHtml =
          (cls.isLockedMaster ? '<div class="shwb-step-kicker" style="color:#0f766e">' + esc(tr("2.4 GHZ LIGHTING REMOTE CONFIGURATION & ZONE ASSIGNMENT")) + '</div>' : '<div class="shwb-step-kicker">' + esc(tr("STEP 1 \u00B7 HARDWARE IDENTITY & SHELL PAIRING")) + '</div>') +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
            '<div><div style="font-size:17px;font-weight:900;color:#0f172a">' + esc(curRem.name || st.selHex) + ' <span style="font-size:12.5px;font-weight:700;color:#64748b">(' + esc(st.selHex) + ")</span></div>" +
            '<div style="font-size:11.5px;color:#475569;margin-top:2px">' + esc(mod.name || mod.id) + " \u00B7 " + (mod.zones || 8) + "Z</div></div>" +
            '<span class="shwb-kbadge role-' + cls.role + '" style="font-size:11.5px;padding:4px 10px"><i style="background:' + thm.dot + '"></i>' + esc(cls.badgeText) + "</span>" +
          "</div>" +
          (cls.isLockedMaster ? (() => {
            const devInt = parseInt(String(st.selHex || "").replace(/^0X/i, ""), 16) || 0;
            const allBr = (topo && Array.isArray(topo.bridges)) ? topo.bridges : [];
            const myBr = allBr.find((b) => Number(b.source_device_id) === devInt && Number(b.target_device_id) !== devInt);
            const effBulbInt = myBr ? Number(myBr.target_device_id) : devInt;
            const effBulbHex = "0x" + Number(effBulbInt || 0).toString(16).toUpperCase().padStart(4, "0");
            const rawZones = (topo && Array.isArray(topo.bulbZones)) ? topo.bulbZones : [];
            const myZones = rawZones.filter((z) => Number(z.device_id) === effBulbInt).sort((a, b) => Number(a.group_id || a.zone || 0) - Number(b.group_id || b.zone || 0));
            const maxZ = Number(mod.zones || curRem.num_zones || 8);
            const zMap = {};
            myZones.forEach((z) => { const zid = Number(z.group_id || z.zone || 0); if (zid > 0) zMap[zid] = z; });
            const roleBanner = myBr
              ? tr("⇄ 2.4 GHz Hardware RF Relay → Forwards physical button presses to Master ") + effBulbHex
              : tr("★ Direct 2.4 GHz Zone Master → Paired directly to MiBoxer 2.4 GHz receiver bulbs");
            let zRows = "";
            for (let zi = 1; zi <= maxZ; zi++) {
              const zo = zMap[zi];
              const isAct = Number(st.activeZone) === zi;
              const zName = zo ? (zo.alias || zo.name || ("Zone " + zi)) : tr("Unassigned Bulb Zone");
              const zState = zo ? (zo.isOn ? ("ON" + (zo.level ? " · " + zo.level + "%" : "")) : "OFF") : "—";
              zRows += '<div data-wb-zone="' + zi + '" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;cursor:pointer;background:' + (zo ? (isAct ? "#ecfeff" : "#ffffff") : "rgba(241,245,249,0.7)") + ';border:1.5px solid ' + (isAct ? "#0891b2" : (zo ? "#cbd5e1" : "#e2e8f0")) + '">' +
                '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
                  '<span style="min-width:26px;height:22px;padding:0 6px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:900;background:' + (zo ? (zo.isOn ? "#f59e0b" : "#0f172a") : "#94a3b8") + ';color:#fff">Z' + zi + '</span>' +
                  '<span style="font-size:12px;font-weight:' + (zo ? "800" : "600") + ';color:' + (zo ? "#0f172a" : "#64748b") + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(zName) + '</span>' +
                '</div>' +
                '<div style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0">' +
                  (zo ? (
                    '<span style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;background:' + (zo.isOn ? "#fef3c7" : "#f1f5f9") + ';color:' + (zo.isOn ? "#b45309" : "#475569") + '">' + esc(zState) + '</span>' +
                    '<button type="button" class="shwb-btn" data-wb-ltest="' + zi + ':on" style="padding:2px 7px!important;font-size:10px!important;min-height:30px!important;padding:3px 9px!important">ON</button>' +
                    '<button type="button" class="shwb-btn" data-wb-ltest="' + zi + ':off" style="padding:2px 7px!important;font-size:10px!important;min-height:30px!important;padding:3px 9px!important">OFF</button>'
                  ) : '<span style="font-size:10px;color:#94a3b8">' + esc(tr("Not paired")) + '</span>') +
                '</div>' +
              '</div>';
            }
            return (
              '<div style="padding:12px 14px;border-radius:12px;background:#f0fdfa;border:1.5px solid #0d9488">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
                  '<span style="padding:3px 10px;border-radius:999px;background:#0f766e;color:#fff;font-size:11px;font-weight:800">' + esc(roleBanner) + '</span>' +
                  '<button type="button" class="shwb-btn primary-teal" id="wbOpenLightingDoctorBtn" style="padding:5px 11px!important;font-size:11px!important">' + esc(tr("🩺 Pair / Unlink / Relay Doctor")) + '</button>' +
                '</div>' +
                '<div style="font-size:11.5px;color:#115e59;margin-bottom:8px">' +
                  esc(tr("Configured 2.4 GHz Lighting Zones (" + myZones.length + " of " + maxZ + " active) — click buttons on the faceplate or test zones directly:")) +
                '</div>' +
                '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:6px">' + zRows + '</div>' +
              '</div>'
            );
          })() : (
            '<div style="padding:14px;border-radius:12px;background:rgba(255,255,255,0.84);border:1.5px solid ' + thm.border + '">' +
              (cls.isVirtualOnly ? (
                '<div style="font-size:12.5px;font-weight:800;color:' + thm.dark + ';margin-bottom:4px">' + esc(cls.badgeText) + "</div>" +
                '<div style="font-size:12px;color:#475569;line-height:1.45;margin-bottom:10px">' + esc(tr("This remote uses Multi-Tap or Long-Hold gestures, which physical 2.4 GHz glass hardware does not transmit. Share it instantly via Phone/Tablet QR below, or switch its rules to Single-Tap to unlock 1:1 physical decal printing!")) + "</div>" +
                '<button type="button" class="shwb-btn primary-virt" id="wbGoStep2Btn">' + esc(tr("Go to 2. Button & Slider Actions \u2192")) + "</button>"
              ) : (
                '<div style="font-size:12px;font-weight:700;color:' + thm.dark + ';margin-bottom:8px">' + esc(tr("Base Hardware Pairing / Relay Identity:")) + "</div>" +
                '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                  '<select id="wbLinkPhysSel" ' + (st.readOnly ? "disabled" : "") + ' style="padding:6px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;font-weight:700;min-width:240px;background:#fff;color:#0f172a">' +
                    '<option value="">\u2014 Direct Physical / Hub ID (' + esc(st.selHex) + ") \u2014</option>" +
                    physCandidates.map((p) => '<option value="' + esc(p.hex) + '" ' + (String(curRem.linked_hex_id || "").toUpperCase() === String(p.hex || "").toUpperCase() ? "selected" : "") + ">" + esc(p.name + " (" + p.hex + ")") + "</option>").join("") +
                  "</select>" +
                  '<button type="button" class="shwb-btn primary-role" id="wbGoStep2Btn">' + esc(tr("Go to 2. Button & Slider Actions \u2192")) + "</button>" +
                "</div>"
              )) +
            "</div>"
          ));
      } else if (st.activeTab === 2) {
        const slots = getStandardSlotsForModel(mod, st.activeZone);
        const pads = (curRem.facia && curRem.facia.pads) || {};
        const rowsHtml = slots.map((sl) => {
          const matchingRules = cls.rules.filter((ru) => (ru.zone === "*" || Number(ru.zone) === Number(st.activeZone)) && String(ru.control || "").replace(/_(double|triple|hold)$/, "") === sl.key);
          const padBind = pads[sl.key] && pads[sl.key].smartBind;
          const hasMap = matchingRules.length > 0 || Boolean(padBind);
          const summaryTxt = matchingRules.length ? matchingRules.map((mr) => (mr.ruleSpec ? (mr.ruleSpec.deviceName + " \u2014 " + mr.ruleSpec.summary + (mr.virtualOnly ? " [2\u00D7/Hold]" : "")) : mr.name)).join(" | ") : (padBind ? (padBind.deviceName + " \u2014 " + padBind.summary) : tr("Unmapped (Default Lighting / Idle)"));
          const isVirtSlot = matchingRules.some((mr) => mr.virtualOnly) || Boolean(padBind && padBind.virtualOnly);
          const activeSpec = (matchingRules[0] && matchingRules[0].ruleSpec) || padBind || null;
          const slotKinIco = window.MiBoxerKineticTiles ? window.MiBoxerKineticTiles.renderTileSquircle(activeSpec || { slotKey: sl.key }, activeSpec && activeSpec.animStyle) : ('<span class="shwb-slot-ico">' + sl.icon + "</span>");
          return '<div class="shwb-slot-row ' + (hasMap ? (isVirtSlot ? "mapped-virt" : "mapped") : "") + '" data-slot-row="' + esc(sl.key) + '">' +
            '<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1">' + slotKinIco +
              '<div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(sl.label) + ' <code style="font-size:10px;color:#64748b">' + esc(sl.key) + "</code></div>" +
              '<div style="font-size:11px;color:' + (hasMap ? (isVirtSlot ? "#1e3a8a" : "#0369a1") : "#64748b") + ";font-weight:" + (hasMap ? "700" : "500") + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(summaryTxt) + "</div></div></div>" +
            '<div style="display:flex;gap:4px;align-items:center;flex-shrink:0">' +
              (matchingRules.length ? '<button type="button" class="shwb-btn" data-wb-test-slot="' + esc(sl.key) + '" style="padding:4px 8px!important">\u25B6</button>' : "") +
              (!st.readOnly ? '<button type="button" class="shwb-btn ' + (hasMap ? "" : "primary-role") + '" data-wb-map-slot="' + esc(sl.key) + '" data-wb-slider="' + (sl.supportsSlider ? "1" : "0") + '" data-wb-lbl="' + esc(sl.label) + '" style="padding:5px 10px!important">' + esc(tr(hasMap ? "\u270F\uFE0F Edit" : "Assign Action")) + "</button>" : "") +
              (!st.readOnly && matchingRules.length ? '<button type="button" class="shwb-btn danger" data-wb-del-rule="' + esc(matchingRules[0].id) + '" style="padding:4px 8px!important">\u2715</button>' : "") +
            "</div></div>";
        }).join("");

        tabBodyHtml =
          '<div class="shwb-step-kicker">' + esc(tr("STEP 2 \u00B7 SMART DEVICE & CONTROL MAPPINGS (ZONE " + st.activeZone + ")")) + "</div>" +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
            '<div style="font-size:11.5px;color:#334155">' + esc(tr("Click any button, wheel slice, or slider on the left remote \u2014 or click 'Map Control' on any slot below:")) + "</div>" +
            '<div style="display:flex;gap:4px;flex-wrap:wrap">' + Array.from({ length: Math.min(8, mod.zones || 1) }, (_, i) => i + 1).map((z) => '<button type="button" class="shwb-zpill ' + (st.activeZone === z ? "active" : "") + '" data-wb-zone="' + z + '">Z' + z + "</button>").join("") + "</div>" +
          "</div>" +
          '<div class="shwb-slot-grid">' + rowsHtml + "</div>" +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding-top:9px;border-top:1px solid rgba(148,163,184,0.3)">' +
            '<span style="font-size:11.5px;font-weight:800;color:#334155">' + esc(tr(totalMapped + " Smart Controls Mapped")) + "</span>" +
            '<button type="button" class="shwb-btn primary-role" id="wbNextToStep3Btn" ' + (totalMapped === 0 ? "disabled" : "") + ">" + esc(tr("Next Step: 3. Stencil Design \u2192")) + "</button>" +
          "</div>";
      } else if (st.activeTab === 3) {
        tabBodyHtml =
          '<div class="shwb-step-kicker">' + esc(tr("STEP 3 \u00B7 STENCIL ARTWORK, LABELS & TOUCH SPLITS")) + "</div>" +
          '<div style="padding:16px;border-radius:12px;background:rgba(255,255,255,0.86);border:1px solid #cbd5e1">' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
              '<button type="button" class="shwb-btn primary-role" id="wbOpenFullStencilBtn">' + esc(tr("\uD83C\uDFA8 Launch Stencil & Icon Designer")) + "</button>" +
              '<button type="button" class="shwb-btn" id="wbNextToStep4Btn">' + esc(tr("Next Step: 4. Pre-Flight Validate & Print \u2192")) + "</button>" +
            "</div></div>";
      } else {
        const fitnessOk = totalMapped > 0;
        tabBodyHtml =
          '<div class="shwb-step-kicker">' + esc(tr("STEP 4 \u00B7 PRE-FLIGHT FITNESS, QR & 1:1 PRINT / POD")) + "</div>" +
          '<div style="padding:13px;border-radius:12px;margin-bottom:12px;border:1.5px solid ' + (fitnessOk ? thm.border : "#f59e0b") + ';background:rgba(255,255,255,0.88)">' +
            '<div style="font-size:13px;font-weight:800;color:#0f172a">' + esc(tr(totalMapped + " Smart Controls Mapped")) + " \u00B7 " + esc(cls.badgeText) + "</div></div>" +
          (cls.isVirtualOnly ? (
            '<div style="padding:14px;border-radius:12px;background:#fdf4ff;border:1.5px dashed #1e40af;margin-bottom:12px">' +
              '<div style="font-size:12.5px;font-weight:800;color:#1e3a8a;margin-bottom:4px">\uD83D\uDD12 ' + esc(tr("1:1 Physical Decal Print Locked (Virtual-Only Remote)")) + "</div>" +
              '<div style="font-size:11.5px;color:#701a75;margin-bottom:10px;line-height:1.42">' + esc(tr("This remote uses Multi-Tap or Long-Hold gestures, which physical 2.4 GHz glass hardware does not transmit. Share it instantly via Phone/Tablet QR below, or switch its rules to Single-Tap to unlock 1:1 physical decal printing!")) + "</div>" +
              '<button type="button" class="shwb-btn primary-virt" id="wbOpenQrBtn">' + esc(tr("\uD83D\uDCF1 Open Phone / Tablet QR Remote")) + "</button></div>"
          ) : (
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
              '<button type="button" class="shwb-btn primary-teal" id="wbOpenQrBtn">' + esc(tr("\uD83D\uDCF1 Open Phone / Tablet QR Remote")) + "</button>" +
              '<button type="button" class="shwb-btn primary-role" id="wbPrint1to1Btn" ' + (!fitnessOk ? "disabled" : "") + ">" + esc(tr("\uD83D\uDDA8\uFE0F Print 1:1 Cut Sheet (10mm Ruler)")) + "</button>" +
              '<button type="button" class="shwb-btn" id="wbDlSvgBtn" ' + (!fitnessOk ? "disabled" : "") + ">" + esc(tr("\u2B07\uFE0F Download 1:1 Vector SVG")) + "</button>" +
              '<button type="button" class="shwb-btn" id="wbDlPodBtn" ' + (!fitnessOk ? "disabled" : "") + ">" + esc(tr("\uD83D\uDCE6 Download POD Order JSON")) + "</button></div>"
          )) +
          (fitnessOk && !st.readOnly ? '<button type="button" class="shwb-btn primary-indigo" id="wbLockActiveBtn">' + esc(tr("\uD83D\uDD12 Lock & Activate Remote")) + "</button>" : "");
      }

      hostEl.innerHTML =
        "<style>" +
          ".shwb-wrap{display:flex;flex-direction:column;gap:8px;font-family:var(--mlrs-font-sans);color:#0f172a;width:100%;box-sizing:border-box}" +
          ".shwb-wrap *{box-sizing:border-box}" +
          ".shwb-flowbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 12px;background:#ffffff;border:1px solid #cbd5e1;border-radius:11px}" +
          ".shwb-wrap button.shwb-fstep{padding:4px 11px!important;border-radius:999px!important;font-size:11px!important;font-weight:700!important;border:1px solid #cbd5e1!important;background:#f8fafc!important;color:#475569!important;cursor:pointer;box-shadow:none!important}" +
          ".shwb-wrap button.shwb-fstep.done{background:#f0fdf4!important;border-color:#86efac!important;color:#15803d!important}" +
          ".shwb-wrap button.shwb-fstep.cur{background:" + thm.main + "!important;border-color:" + thm.main + "!important;color:#ffffff!important;font-weight:800!important}" +
          ".shwb-keybar{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:6px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:10.5px}" +
          ".shwb-kbadge{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:6px;font-weight:700;border:1px solid #cbd5e1}" +
          ".shwb-kbadge i{width:7px;height:7px;border-radius:99px;display:inline-block}" +
          ".shwb-kbadge.role-zone_master{background:#ecfeff;color:#164e63;border-color:#67e8f9}" +
          ".shwb-kbadge.role-phys_relay{background:#ecfdf5;color:#064e3b;border-color:#6ee7b7}" +
          ".shwb-kbadge.role-hybrid{background:#fffbeb;color:#78350f;border-color:#fcd34d}" +
          ".shwb-kbadge.role-phys_mqtt{background:#f0f9ff;color:#0c4a6e;border-color:#7dd3fc}" +
          ".shwb-kbadge.role-stencil_phys{background:#eff6ff;color:#172554;border-color:#93c5fd}" +
          ".shwb-kbadge.role-stencil_virt{background:#fdf4ff;color:#701a75;border-color:#f0abfc}" +
          ".shwb-kbadge.role-virt_pure{background:#eff6ff;color:#4c1d95;border-color:#c4b5fd}" +
          ".shwb-strip-card{padding:9px 12px;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px}" +
          ".shwb-chips{display:flex;gap:8px;overflow-x:auto;padding:3px 2px}" +
          ".shwb-wrap button.shwb-rchip{min-width:195px;max-width:245px;padding:7px 10px!important;border-radius:10px!important;text-align:left!important;cursor:pointer;display:flex!important;flex-direction:column!important;gap:4px!important;box-shadow:none!important;transition:all .14s}" +
          ".shwb-rchip-top{display:flex;align-items:center;gap:6px;width:100%}.shwb-rname{font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}" +
          ".shwb-rmod{font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:4px;background:rgba(15,23,42,0.08)}.shwb-rchip-sub{display:flex;justify-content:space-between;align-items:center;gap:4px;font-size:10px;font-weight:700;width:100%}" +
          ".shwb-rrole-tag{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px}.shwb-rdot{width:8px;height:8px;border-radius:99px;flex-shrink:0}" +
          ".shwb-wrap button.shwb-rchip.role-zone_master{background:#ecfeff!important;border:1.5px solid #22d3ee!important;color:#164e63!important}.shwb-rchip.role-zone_master .shwb-rdot{background:#06b6d4}" +
          ".shwb-wrap button.shwb-rchip.role-zone_master.active{background:#0891b2!important;border:2px solid #155e75!important;color:#ffffff!important;box-shadow:0 4px 12px rgba(8,145,178,0.28)!important}" +
          ".shwb-wrap button.shwb-rchip.role-phys_relay{background:#ecfdf5!important;border:1.5px solid #34d399!important;color:#064e3b!important}.shwb-rchip.role-phys_relay .shwb-rdot{background:#10b981}" +
          ".shwb-wrap button.shwb-rchip.role-phys_relay.active{background:#059669!important;border:2px solid #065f46!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-rchip.role-hybrid{background:#fffbeb!important;border:1.5px solid #fbbf24!important;color:#78350f!important}.shwb-rchip.role-hybrid .shwb-rdot{background:#f59e0b}" +
          ".shwb-wrap button.shwb-rchip.role-hybrid.active{background:#d97706!important;border:2px solid #92400e!important;color:#ffffff!important;box-shadow:0 4px 12px rgba(217,119,6,0.26)!important}" +
          ".shwb-wrap button.shwb-rchip.role-phys_mqtt{background:#f0f9ff!important;border:1.5px solid #38bdf8!important;color:#0c4a6e!important}.shwb-rchip.role-phys_mqtt .shwb-rdot{background:#0ea5e9}" +
          ".shwb-wrap button.shwb-rchip.role-phys_mqtt.active{background:#0369a1!important;border:2px solid #075985!important;color:#ffffff!important;box-shadow:0 4px 12px rgba(2,132,199,0.26)!important}" +
          ".shwb-wrap button.shwb-rchip.role-stencil_phys{background:#eff6ff!important;border:1.5px solid #818cf8!important;color:#172554!important}.shwb-rchip.role-stencil_phys .shwb-rdot{background:#2563eb}" +
          ".shwb-wrap button.shwb-rchip.role-stencil_phys.active{background:#1d4ed8!important;border:2px solid #1e3a8a!important;color:#ffffff!important;box-shadow:0 4px 12px rgba(30, 64, 175,0.26)!important}" +
          ".shwb-wrap button.shwb-rchip.role-stencil_virt{background:#fdf4ff!important;border:1.5px solid #2563eb!important;color:#701a75!important}.shwb-rchip.role-stencil_virt .shwb-rdot{background:#1e40af}" +
          ".shwb-wrap button.shwb-rchip.role-stencil_virt.active{background:#1e40af!important;border:2px solid #1e3a8a!important;color:#ffffff!important;box-shadow:0 4px 12px rgba(30, 64, 175,0.28)!important}" +
          ".shwb-wrap button.shwb-rchip.role-virt_pure{background:#eff6ff!important;border:1.5px solid #a78bfa!important;color:#4c1d95!important}.shwb-rchip.role-virt_pure .shwb-rdot{background:#1e40af}" +
          ".shwb-wrap button.shwb-rchip.role-virt_pure.active{background:#1e3a8a!important;border:2px solid #5b21b6!important;color:#ffffff!important;box-shadow:0 4px 12px rgba(30, 64, 175,0.28)!important}" +
          ".shwb-rchip.active .shwb-rmod{background:rgba(255,255,255,0.24)!important;color:#fff!important}.shwb-rchip.active .shwb-rdot{background:#ffffff!important}" +
          ".shwb-main{display:grid;grid-template-columns:300px minmax(0,1fr);gap:12px;align-items:start}@media(max-width:960px){.shwb-main{grid-template-columns:1fr}}" +
          ".shwb-stage-card{background:" + thm.stageBg + ";border:2px solid " + thm.border + ";border-radius:14px;padding:12px}" +
          ".shwb-work-card{background:" + thm.workBg + ";border:2px solid " + thm.border + ";border-radius:14px;padding:13px;min-width:0}" +
          ".shwb-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px}@media(max-width:720px){.shwb-tabs{grid-template-columns:1fr 1fr}}" +
          ".shwb-wrap button.shwb-tab{padding:8px 10px!important;border-radius:9px!important;border:1.5px solid #cbd5e1!important;background:#ffffff!important;color:#334155!important;text-align:left!important;cursor:pointer;box-shadow:none!important}" +
          ".shwb-wrap button.shwb-tab.active{background:" + thm.main + "!important;border-color:" + thm.main + "!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-tab.locked{opacity:0.52!important;cursor:not-allowed!important;background:#f1f5f9!important;color:#94a3b8!important;border-style:dashed!important}" +
          ".shwb-tab-t{font-size:11.5px;font-weight:800;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.shwb-tab-s{font-size:10px;opacity:.85;display:block;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
          ".shwb-lock-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:10px;background:#f0fdf4;border:1.5px solid #86efac;margin-bottom:10px;flex-wrap:wrap}" +
          ".shwb-step-kicker{font-size:10.5px;font-weight:900;letter-spacing:.06em;color:" + thm.main + ";text-transform:uppercase;margin-bottom:5px}" +
          ".shwb-slot-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(295px,1fr));gap:6px}" +
          ".shwb-slot-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;border:1px solid #cbd5e1;background:rgba(255,255,255,0.92);min-width:0}" +
          ".shwb-slot-row.mapped{background:#f0f9ff;border-color:#38bdf8}.shwb-slot-row.mapped-virt{background:#fdf4ff;border-color:#2563eb}" +
          ".shwb-slot-ico{width:26px;height:26px;border-radius:7px;background:#f8fafc;border:1px solid #cbd5e1;display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0}" +
          ".shwb-wrap button.shwb-btn{padding:6px 11px!important;border-radius:8px!important;border:1px solid #cbd5e1!important;background:#ffffff!important;color:#0f172a!important;font-size:11.5px!important;font-weight:700!important;cursor:pointer;box-shadow:none!important}" +
          ".shwb-wrap button.shwb-btn:hover:not(:disabled){background:#f1f5f9!important}" +
          ".shwb-wrap button.shwb-btn:disabled{opacity:.45!important;cursor:not-allowed!important}" +
          ".shwb-wrap button.shwb-btn.primary-role{background:" + thm.main + "!important;border-color:" + thm.main + "!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-btn.primary-teal{background:#0d9488!important;border-color:#0f766e!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-btn.primary-blue{background:#0369a1!important;border-color:#0369a1!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-btn.primary-indigo{background:#1d4ed8!important;border-color:#1e40af!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-btn.primary-virt{background:#1e40af!important;border-color:#1e3a8a!important;color:#ffffff!important}" +
          ".shwb-wrap button.shwb-btn.danger{color:#dc2626!important;border-color:#fca5a5!important;background:#fef2f2!important}" +
          ".shwb-wrap button.shwb-zpill{padding:3px 8px!important;border-radius:6px!important;border:1px solid #cbd5e1!important;background:#ffffff!important;color:#334155!important;font-size:11px!important;font-weight:800!important;cursor:pointer;box-shadow:none!important}" +
          ".shwb-wrap button.shwb-zpill.active{background:" + thm.main + "!important;border-color:" + thm.main + "!important;color:#ffffff!important}" +
        "/* CRYSTAL_WB_INLINE_OVERRIDE */     /* === CRYSTAL_3D_SURFACE_POLISH_V1 === */     /* 1. Outer Workbench Cards: Frosted Acrylic Panels with Top Specular Edge & Soft Ambient Depth */     .shwb-strip-card, .shwb-stage-card, .shwb-work-card {       background: linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(248,250,252,0.93) 100%) !important;       border: 1px solid rgba(148,163,184,0.34) !important;       border-top-color: rgba(255,255,255,0.95) !important;       border-bottom: 2px solid rgba(148,163,184,0.42) !important;       border-radius: 16px !important;       box-shadow:         0 10px 26px -10px rgba(15,23,42,0.10),         0 2px 6px -1px rgba(15,23,42,0.04),         inset 0 1px 0 rgba(255,255,255,0.95) !important;     }      /* 2. Remote Selector Tiles: Translucent Crystal Cards (Eliminates Flat Solid Burnt-Orange Block!) */     .shwb-wrap button.shwb-rchip {       border-radius: 13px !important;       padding: 8px 12px !important;       transition: transform 0.16s cubic-bezier(0.2,0.8,0.2,1), box-shadow 0.16s ease, border-color 0.16s ease !important;       box-shadow:         0 3px 8px -2px rgba(15,23,42,0.07),         0 1px 2px rgba(15,23,42,0.04),         inset 0 1px 0 rgba(255,255,255,0.88),         inset 0 -2px 0 rgba(15,23,42,0.04) !important;     }     .shwb-wrap button.shwb-rchip:hover {       transform: translateY(-1.5px) !important;       box-shadow:         0 8px 18px -4px rgba(14,165,233,0.18),         inset 0 1px 0 rgba(255,255,255,0.95) !important;     }     /* Soft Frosted Pastel Tints for Inactive Remote Chips */     .shwb-wrap button.shwb-rchip.role-hybrid {       background: radial-gradient(130% 130% at 10% 10%, rgba(20,184,166,0.18) 0%, rgba(240,253,250,0.88) 65%, #ffffff 100%) !important;       border: 1px solid rgba(20,184,166,0.42) !important;       color: #0f766e !important;     }     .shwb-wrap button.shwb-rchip.role-phys_mqtt {       background: radial-gradient(130% 130% at 10% 10%, rgba(14,165,233,0.17) 0%, rgba(240,249,255,0.88) 65%, #ffffff 100%) !important;       border: 1px solid rgba(14,165,233,0.40) !important;       color: #0369a1 !important;     }     .shwb-wrap button.shwb-rchip.role-virt_pure,     .shwb-wrap button.shwb-rchip.role-stencil_virt {       background: radial-gradient(130% 130% at 10% 10%, rgba(30, 64, 175,0.16) 0%, rgba(250,245,255,0.88) 65%, #ffffff 100%) !important;       border: 1px solid rgba(30, 64, 175,0.38) !important;       color: #6b21a8 !important;     }     .shwb-wrap button.shwb-rchip.role-zone_master {       background: radial-gradient(130% 130% at 10% 10%, rgba(6,182,212,0.16) 0%, rgba(236,254,255,0.88) 65%, #ffffff 100%) !important;       border: 1px solid rgba(6,182,212,0.40) !important;       color: #155e75 !important;     }     /* Active Selected Remote Tile: Luminous Sapphire-Teal 3D Jewel Glass (NO MORE FLAT ORANGE!) */     .shwb-wrap button.shwb-rchip.active,     .shwb-wrap button.shwb-rchip.role-hybrid.active,     .shwb-wrap button.shwb-rchip.role-phys_mqtt.active,     .shwb-wrap button.shwb-rchip.role-zone_master.active,     .shwb-wrap button.shwb-rchip.role-phys_relay.active {       background:         radial-gradient(120% 140% at 12% 8%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 52%),         linear-gradient(135deg, #0369a1 0%, #0d9488 100%) !important;       border: 1px solid rgba(125,211,252,0.65) !important;       border-bottom: 2px solid #0f5257 !important;       color: #ffffff !important;       box-shadow:         0 8px 20px -5px rgba(2,132,199,0.42),         0 2px 6px rgba(13,148,136,0.22),         inset 0 1px 1px rgba(255,255,255,0.48) !important;     }     .shwb-wrap button.shwb-rchip.role-virt_pure.active,     .shwb-wrap button.shwb-rchip.role-stencil_virt.active,     .shwb-wrap button.shwb-rchip.role-stencil_phys.active {       background:         radial-gradient(120% 140% at 12% 8%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 52%),         linear-gradient(135deg, #2563eb 0%, #1e3a8a 100%) !important;       border: 1px solid rgba(216,180,254,0.65) !important;       border-bottom: 2px solid #4c1d95 !important;       color: #ffffff !important;       box-shadow:         0 8px 20px -5px rgba(30, 64, 175,0.40),         inset 0 1px 1px rgba(255,255,255,0.48) !important;     }      /* 3. The 4 Workflow Step Tabs: Sleek Tactile Segmented Crystal Cards (No Giant Solid Teal Brick!) */     .shwb-wrap button.shwb-tab {       border-radius: 12px !important;       padding: 9px 12px !important;       background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;       border: 1px solid rgba(148,163,184,0.38) !important;       border-bottom: 2px solid rgba(148,163,184,0.48) !important;       box-shadow: 0 2px 5px rgba(15,23,42,0.04), inset 0 1px 0 #ffffff !important;       transition: all 0.15s ease !important;     }     .shwb-wrap button.shwb-tab:hover:not(.locked):not(.active) {       transform: translateY(-1px) !important;       border-color: rgba(14,165,233,0.5) !important;       background: linear-gradient(180deg, #ffffff 0%, #e0f2fe 100%) !important;     }     .shwb-wrap button.shwb-tab.active {       background:         radial-gradient(130% 140% at 10% 0%, rgba(14,165,233,0.20) 0%, rgba(20,184,166,0.08) 60%, rgba(255,255,255,0.96) 100%) !important;       border: 1.5px solid rgba(14,165,233,0.62) !important;       border-bottom: 2.5px solid #0369a1 !important;       color: #0f172a !important;       box-shadow:         0 6px 16px -4px rgba(2,132,199,0.22),         inset 0 1px 0 #ffffff !important;     }     .shwb-wrap button.shwb-tab.active .shwb-tab-t { color: #0369a1 !important; }     .shwb-wrap button.shwb-tab.active .shwb-tab-s { color: #0f766e !important; font-weight: 700 !important; opacity: 1 !important; }      /* 4. Slot Cards: Elevated Frosted Glass Tiles with Subtle Hover Lift */     .shwb-slot-row {       border-radius: 12px !important;       padding: 8px 11px !important;       background: linear-gradient(180deg, #ffffff 0%, rgba(248,250,252,0.92) 100%) !important;       border: 1px solid rgba(203,213,225,0.75) !important;       border-bottom: 2px solid rgba(148,163,184,0.42) !important;       box-shadow: 0 2px 6px -1px rgba(15,23,42,0.04), inset 0 1px 0 #ffffff !important;       transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease !important;     }     .shwb-slot-row:hover {       transform: translateY(-1px);       border-color: rgba(56,189,248,0.65) !important;       box-shadow: 0 6px 14px -4px rgba(14,165,233,0.15), inset 0 1px 0 #ffffff !important;     }     .shwb-slot-row.mapped {       background: radial-gradient(130% 130% at 6% 10%, rgba(14,165,233,0.14) 0%, rgba(240,249,255,0.92) 58%, #ffffff 100%) !important;       border-color: rgba(14,165,233,0.52) !important;     }     .shwb-slot-row.mapped-virt {       background: radial-gradient(130% 130% at 6% 10%, rgba(30, 64, 175,0.14) 0%, rgba(253,244,255,0.92) 58%, #ffffff 100%) !important;       border-color: rgba(30, 64, 175,0.48) !important;     }      /* 5. Buttons ('Map Control', 'Edit Stencil', '+ New Virtual Remote', Zone Pills): Translucent Crystal Bevel! */     .shwb-wrap button.shwb-btn {       border-radius: 10px !important;       background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;       border: 1px solid rgba(148,163,184,0.45) !important;       border-bottom: 2px solid rgba(100,116,139,0.38) !important;       color: #1e293b !important;       font-weight: 750 !important;       box-shadow: 0 2px 4px rgba(15,23,42,0.05), inset 0 1px 0 #ffffff !important;       transition: all 0.14s cubic-bezier(0.2,0.8,0.2,1) !important;     }     .shwb-wrap button.shwb-btn:hover:not(:disabled) {       transform: translateY(-1px) !important;       background: linear-gradient(180deg, #ffffff 0%, #e0f2fe 100%) !important;       border-color: rgba(14,165,233,0.55) !important;       color: #0369a1 !important;       box-shadow: 0 4px 10px -2px rgba(14,165,233,0.20), inset 0 1px 0 #ffffff !important;     }     .shwb-wrap button.shwb-btn:active:not(:disabled) {       transform: translateY(0.5px) !important;     }      /* Soft Frosted Jewel Pill for 'Map Control' inside Slot Cards (Replaces 9 Heavy Solid Teal Bricks!) */     .shwb-slot-row button.shwb-btn.primary-role {       background: linear-gradient(180deg, rgba(240,249,255,0.96) 0%, rgba(224,242,254,0.88) 100%) !important;       border: 1px solid rgba(14,165,233,0.45) !important;       border-bottom: 2px solid rgba(2,132,199,0.42) !important;       color: #0369a1 !important;       box-shadow:         0 2px 6px -1px rgba(14,165,233,0.16),         inset 0 1px 0 rgba(255,255,255,0.95) !important;     }     .shwb-slot-row button.shwb-btn.primary-role:hover:not(:disabled) {       background: linear-gradient(135deg, #0ea5e9 0%, #0d9488 100%) !important;       border-color: #0369a1 !important;       color: #ffffff !important;       box-shadow:         0 5px 14px -3px rgba(14,165,233,0.38),         inset 0 1px 0 rgba(255,255,255,0.45) !important;     }      /* Hero Action Buttons (+ New Virtual Smart Remote, Edit Stencil, Next Step): 3D Specular Glass Pill */     #wbTopAddVirtBtn, #wbStageStencilBtn, #wbNextToStep3Btn, #wbOpenFullStencilBtn,     .shwb-wrap button.shwb-btn.primary-teal, .shwb-wrap button.shwb-btn.primary-indigo {       background:         radial-gradient(120% 130% at 15% 5%, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0) 50%),         linear-gradient(180deg, #14b8a6 0%, #0369a1 100%) !important;       border: 1px solid rgba(125,211,252,0.55) !important;       border-bottom: 2px solid #075985 !important;       color: #ffffff !important;       text-shadow: 0 1px 1px rgba(15,23,42,0.18) !important;       box-shadow:         0 4px 12px -2px rgba(2,132,199,0.34),         inset 0 1px 0 rgba(255,255,255,0.52) !important;     }     #wbTopAddVirtBtn:hover:not(:disabled), #wbStageStencilBtn:hover:not(:disabled), #wbNextToStep3Btn:hover:not(:disabled) {       filter: brightness(1.06);       box-shadow:         0 7px 18px -3px rgba(2,132,199,0.46),         inset 0 1px 0 rgba(255,255,255,0.65) !important;     }      /* Zone Pills (Z1..Z8) & Sample Pill: Tactile Keycaps */     .shwb-wrap button.shwb-zpill {       border-radius: 8px !important;       padding: 4px 9px !important;       background: linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%) !important;       border: 1px solid rgba(148,163,184,0.45) !important;       border-bottom: 2px solid rgba(148,163,184,0.55) !important;       box-shadow: inset 0 1px 0 #ffffff !important;       font-weight: 800 !important;     }     .shwb-wrap button.shwb-zpill.active {       background: linear-gradient(180deg, #0ea5e9 0%, #0369a1 100%) !important;       border-color: #0369a1 !important;       border-bottom: 2px solid #075985 !important;       color: #ffffff !important;       box-shadow: 0 3px 8px -2px rgba(2,132,199,0.42), inset 0 1px 0 rgba(255,255,255,0.45) !important;     }      /* Crystal Picker Modal Device Cards: Matching 3D Glass Elevation */     .crys-card {       border-radius: 13px !important;       background:         radial-gradient(130% 130% at 8% 8%, rgba(var(--crgb, 14,165,233), 0.13) 0%, rgba(255,255,255,0.96) 62%) !important;       border: 1px solid rgba(var(--crgb, 14,165,233), 0.34) !important;       border-bottom: 2px solid rgba(var(--crgb, 14,165,233), 0.44) !important;       box-shadow: 0 3px 10px -3px rgba(15,23,42,0.07), inset 0 1px 0 #ffffff !important;       transition: transform 0.15s ease, box-shadow 0.15s ease !important;     }     .crys-card:hover, .crys-card.sel {       transform: translateY(-1.5px);       background:         radial-gradient(135% 135% at 8% 8%, rgba(var(--crgb, 14,165,233), 0.25) 0%, rgba(240,249,255,0.96) 68%) !important;       border-color: rgba(var(--crgb, 14,165,233), 0.72) !important;       box-shadow: 0 8px 20px -5px rgba(var(--crgb, 14,165,233), 0.28), inset 0 1px 0 #ffffff !important;     }" + "</style>" +
        '<div class="shwb-wrap">' +
          '<div class="shwb-flowbar" style="display:none"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            '<strong style="font-size:11.5px;color:#0f172a">' + esc(tr("\uD83E\uDDED 4-Step Flow:")) + "</strong>" +
            '<button type="button" class="shwb-fstep ' + (st.flowStep > 1 ? "done" : "cur") + '" data-wb-tab="1">' + esc(tr("1. Pair / Virtual Remote")) + '</button><span style="color:#94a3b8">\u2192</span>' +
            '<button type="button" class="shwb-fstep ' + (st.flowStep > 2 ? "done" : (st.flowStep === 2 ? "cur" : "")) + '" data-wb-tab="1">' + esc(tr("2. Pick Stencil or Virtual Layer")) + '</button><span style="color:#94a3b8">\u2192</span>' +
            '<button type="button" class="shwb-fstep ' + (totalMapped > 0 && st.activeTab === 4 ? "done" : (st.flowStep >= 3 && st.activeTab !== 4 ? "cur" : "")) + '" data-wb-tab="2" data-wb-locked="' + (gateTab2Locked ? "1" : "0") + '">' + esc(tr("3. Map Smart Device Controls")) + '</button><span style="color:#94a3b8">\u2192</span>' +
            '<button type="button" class="shwb-fstep ' + (st.activeTab === 4 ? "cur" : (totalMapped > 0 ? "done" : "")) + '" data-wb-tab="4" data-wb-locked="' + (gateTab4Locked ? "1" : "0") + '">' + esc(tr("4. Pre-Flight Validate & Activate \u2713")) + "</button></div>" +
            '<button type="button" class="shwb-btn" id="wbToggleKeyBtn" style="padding:3px 9px!important;font-size:10.5px!important">' + esc(tr(st.showColorKey ? "Hide Key" : "Show Key")) + "</button></div>" +

          '<div class="shwb-keybar" style="' + (st.showColorKey ? "" : "display:none") + '"><div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap"><strong style="font-size:10px;color:#64748b;margin-right:2px">' + esc(tr("COLOR KEY:")) + "</strong>" + keyPillsHtml + "</div></div>" +

          '<div class="shwb-strip-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:11px;font-weight:900;letter-spacing:.05em;color:#475569">' + esc(tr("SMART HOME REMOTES & PANELS (" + primaryRems.length + ")")) + "</span>" +
              (sampleRems.length ? '<button type="button" class="shwb-btn" id="wbToggleSamplesBtn" style="padding:3px 10px!important;border-radius:999px!important;font-size:10.5px!important;border-color:#f59e0b!important;background:' + (st.showSamples ? "#fef3c7" : "#fffbeb") + '!important;color:#b45309!important">' + esc(tr("+ Smart Sample Stencils (B8 \u00B7 B4 \u00B7 B0 \u00B7 K6)")) + " (" + sampleRems.length + ")</button>" : "") + "</div>" +
            '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><button type="button" class="shwb-btn" id="wbToggleKeyPillBtn" style="padding:4px 10px!important;font-size:11px!important">&#x1F3A8; ' + esc(tr(st.showColorKey ? "Hide Role Key" : "Role Key")) + '</button><button type="button" class="shwb-btn" id="wbOpenSampleBrowserBtn" style="padding:4px 10px!important;font-size:11px!important">' + esc(tr("\uD83E\uDDE9 Sample Catalog")) + "</button>" +
              '<button type="button" class="shwb-btn primary-teal" id="wbTopAddVirtBtn" style="padding:4px 11px!important;font-size:11px!important">' + esc(tr("+ New Virtual Smart Remote")) + "</button></div></div>" +
            '<div class="shwb-chips">' + chipsHtml + "</div></div>" +

          '<div class="shwb-main">' +
            '<div class="shwb-stage-card">' +
              '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;margin-bottom:8px">' +
                '<div style="min-width:0"><div style="font-size:13.5px;font-weight:900;color:' + thm.dark + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(curRem ? (curRem.name || st.selHex) : "Remote") + "</div>" +
                '<div style="font-size:10.5px;color:#475569">' + esc(mod.id + " \u00B7 " + (st.selHex || "") + " \u00B7 " + (mod.zones || 8) + "Z") + "</div></div>" +
                '<div style="display:flex;gap:4px;flex-shrink:0">' +
                  (cls.isLockedMaster
                    ? '<span class="shwb-kbadge role-zone_master" style="font-size:10px">' + esc(tr("\uD83D\uDD12 Master Locked")) + "</span>"
                    : '<button type="button" class="shwb-btn primary-role" id="wbStageStencilBtn" style="padding:4px 9px!important;font-size:10.5px!important">' + esc(tr("\uD83C\uDFA8 Edit Stencil")) + "</button>") +
                  '<button type="button" class="shwb-btn" id="wbStageQrBtn" style="padding:4px 7px!important;font-size:10.5px!important">QR</button>' +
                "</div></div>" +
              '<div id="wbSvgMount" style="min-height:305px;display:flex;align-items:center;justify-content:center;padding:6px;border-radius:11px;background:rgba(255,255,255,0.88);border:1px solid ' + thm.border + '"></div>' +
              '<div id="wbLiveFeed" style="margin-top:6px;font-size:10.5px;color:#475569;text-align:center;font-family:ui-monospace,monospace">' + esc(tr("Click any button, wheel slice, or bar slot \u2014 or press your physical remote")) + "</div>" +
            "</div>" +

            '<div class="shwb-work-card"><div class="shwb-tabs" style="' + (cls.isLockedMaster ? 'display:none!important' : '') + '">' +
              '<button type="button" class="shwb-tab ' + (st.activeTab === 1 ? "active" : "") + '" data-wb-tab="1"><span class="shwb-tab-t">' + esc(tr("1. Hardware & Shell")) + '</span><span class="shwb-tab-s">' + esc(tr(cls.isLockedMaster ? "Locked Factory Master" : "Base Panel & Pairing")) + "</span></button>" +
              '<button type="button" class="shwb-tab ' + (st.activeTab === 2 ? "active" : "") + (gateTab2Locked ? " locked" : "") + '" data-wb-tab="2" data-wb-locked="' + (gateTab2Locked ? "1" : "0") + '"><span class="shwb-tab-t">' + (gateTab2Locked ? "\uD83D\uDD12 " : "") + esc(tr("2. Button & Slider Actions")) + '</span><span class="shwb-tab-s">' + esc(tr(gateTab2Locked ? "Requires Stencil Layer" : "Crystal-Tile Mapper")) + "</span></button>" +
              '<button type="button" class="shwb-tab ' + (st.activeTab === 3 ? "active" : "") + (gateTab3Locked ? " locked" : "") + '" data-wb-tab="3" data-wb-locked="' + (gateTab3Locked ? "1" : "0") + '"><span class="shwb-tab-t">' + (gateTab3Locked ? "\uD83D\uDD12 " : "") + esc(tr("3. Stencil Design")) + '</span><span class="shwb-tab-s">' + esc(tr(gateTab3Locked ? "Map \u22651 Control First" : "Labels, Icons & Splits")) + "</span></button>" +
              '<button type="button" class="shwb-tab ' + (st.activeTab === 4 ? "active" : "") + (gateTab4Locked ? " locked" : "") + '" data-wb-tab="4" data-wb-locked="' + (gateTab4Locked ? "1" : "0") + '"><span class="shwb-tab-t">' + (gateTab4Locked ? "\uD83D\uDD12 " : "") + esc(tr("4. Validate, QR & Print")) + '</span><span class="shwb-tab-s">' + esc(tr("Pre-Flight & 1:1 POD")) + "</span></button></div>" +

              (!cls.isLockedMaster && st.readOnly && curRem ? '<div class="shwb-lock-bar"><div style="font-size:11.5px;color:#14532d"><b>' + esc(tr("\uD83D\uDD12 Active In-Use Remote (Read-Only Protection)")) + '</b> <span style="color:#166534;margin-left:4px">' + esc(tr("Test controls live or scan QR safely in Step 4. Unlock to change device mappings or stencil design.")) + '</span></div><button type="button" class="shwb-btn primary-indigo" id="wbUnlockBtn">' + esc(tr("\uD83D\uDD13 Unlock to Edit")) + "</button></div>" : "") +
              '<div id="wbTabContent">' + tabBodyHtml + "</div>" +
            "</div>" +
          "</div>" +
        "</div>";

      if (window.MLRS_I18N && window.MLRS_I18N.apply) window.MLRS_I18N.apply(hostEl);

      const svgMount = hostEl.querySelector("#wbSvgMount");
      if (svgMount && curRem && window.MiLightRemoteStudio && MiLightRemoteStudio.mountInteractiveStage) {
        MiLightRemoteStudio.mountInteractiveStage(svgMount, {
          model: mod, hexId: st.selHex, uid: "shwb_stage_svg", maxHeight: "320px",
          facia: curRem.facia || null, touchZones: curRem.touch_zones || null, calibration: curRem.calibration || null,
          activeZone: st.activeZone, editMode: false,
          onZoneChange: (z) => { st.activeZone = Number(z) || 1; render(); },
          onAction: (act, val, z, badgeTxt, meta) => {
            const gTag = (meta && meta.gesture === "double_tap") ? "_double" : ((meta && meta.gesture === "triple_tap") ? "_triple" : ((meta && meta.gesture === "long_hold") ? "_hold" : ""));
            const effAct = gTag ? (act + gTag) : act;
            const feed = hostEl.querySelector("#wbLiveFeed");
            if (feed) feed.textContent = (badgeTxt || ("TX [" + st.selHex + " Z" + z + "] -> " + effAct + (val !== undefined && val !== "" ? "=" + val : "")));
            const rowEl = hostEl.querySelector('[data-slot-row="' + act + '"]');
            if (rowEl) { rowEl.classList.remove("mbx-slot-ping"); void rowEl.offsetWidth; rowEl.classList.add("mbx-slot-ping"); }
            if (adapter.onStageAction) adapter.onStageAction(curRem, effAct, val, z, meta);
          }
        });
      }

      hostEl.querySelectorAll("[data-wb-rem]").forEach((b) => { b.onclick = () => selectRemote(b.dataset.wbRem, true); });
      hostEl.querySelectorAll("[data-wb-tab]").forEach((b) => { b.onclick = () => { if (b.dataset.wbLocked !== "1") { st.activeTab = Number(b.dataset.wbTab) || 1; render(); } }; });
      hostEl.querySelectorAll("[data-wb-zone]").forEach((b) => { b.onclick = () => { st.activeZone = Number(b.dataset.wbZone) || 1; render(); }; });

      const bind = (sel, fn) => { const el = hostEl.querySelector(sel); if (el) el.onclick = fn; };
      bind("#wbToggleKeyBtn", () => { st.showColorKey = !st.showColorKey; render(); });
      bind("#wbToggleKeyPillBtn", () => { st.showColorKey = !st.showColorKey; render(); });
      bind("#wbToggleSamplesBtn", () => { st.showSamples = !st.showSamples; render(); });
      bind("#wbUnlockBtn", () => { if (!cls.isLockedMaster) { st.userUnlockedHexes.add(st.selHex); st.readOnly = false; if (st.activeTab === 1) st.activeTab = 2; render(); } });
      bind("#wbLockActiveBtn", () => { st.userUnlockedHexes.delete(st.selHex); st.readOnly = true; render(); });
      bind("#wbGoStep2Btn", () => { if (!gateTab2Locked) { st.activeTab = 2; render(); } });
      bind("#wbNextToStep3Btn", () => { if (!gateTab3Locked) { st.activeTab = 3; render(); } });
      bind("#wbNextToStep4Btn", () => { if (!gateTab4Locked) { st.activeTab = 4; render(); } });

      hostEl.querySelectorAll("[data-wb-map-slot]").forEach((b) => {
        b.onclick = () => {
          if (cls.isLockedMaster || !curRem || !window.MiLightRemoteStudio || !MiLightRemoteStudio.openSmartDeviceCrystalPicker) return;
          const slotKey = b.dataset.wbMapSlot;
          const existingRule = cls.rules.find((ru) => (ru.zone === "*" || Number(ru.zone) === Number(st.activeZone)) && (ru.control === "*" || String(ru.control || "").replace(/_(double|triple|hold)$/, "") === slotKey));
          MiLightRemoteStudio.openSmartDeviceCrystalPicker({
            platform: adapter.platform || "ha",
            slotKey,
            slotLabel: (curRem.name || st.selHex) + " \u00B7 Z" + st.activeZone + " \u00B7 " + b.dataset.wbLbl,
            supportsSlider: b.dataset.wbSlider === "1",
            currentBind: (existingRule && (existingRule.ruleSpec || (existingRule.hapTarget ? { hapTarget: existingRule.hapTarget, deviceName: existingRule.hapTarget.name, summary: existingRule.name, minVal: existingRule.hapOperation === "close" ? 100 : 0, maxVal: existingRule.hapOperation === "close" ? 0 : 100 } : null))) || null,
            fetchTargets: adapter.fetchTargets,
            foldExternalDevices: adapter.foldExternalDevices,
            onTestRule: adapter.onTestRule,
            onApply: async (sel) => { if (adapter.onSaveRule) await adapter.onSaveRule(curRem, st.activeZone, slotKey, sel); render(); }
          });
        };
      });
      hostEl.querySelectorAll("[data-wb-del-rule]").forEach((b) => { b.onclick = async () => { if (adapter.onDeleteRule) { await adapter.onDeleteRule(b.dataset.wbDelRule); render(); } }; });
      hostEl.querySelectorAll("[data-wb-test-slot]").forEach((b) => { b.onclick = () => { if (adapter.onStageAction && curRem) adapter.onStageAction(curRem, b.dataset.wbTestSlot, 100, st.activeZone); }; });

      const createPhys = async () => {
        if (adapter.onCreateCustomRemote) {
          const nh = await adapter.onCreateCustomRemote({ baseRem: curRem, virtualOnly: false });
          if (nh) { st.userUnlockedHexes.add(String(nh).toUpperCase()); selectRemote(nh, true); }
        }
      };
      const createVirt = async () => {
        if (adapter.onCreateCustomRemote) {
          const nh = await adapter.onCreateCustomRemote({ baseRem: curRem, virtualOnly: true });
          if (nh) { st.userUnlockedHexes.add(String(nh).toUpperCase()); selectRemote(nh, true); }
        }
      };
            bind("#wbOpenLightingDoctorBtn", () => {
        if (adapter.onOpenRemoteDoctor) adapter.onOpenRemoteDoctor(curRem);
        else if (window.MiLightRemoteStudio && MiLightRemoteStudio.openRemoteDoctorWizard) MiLightRemoteStudio.openRemoteDoctorWizard({ initialHex: st.selHex });
        else if (typeof window.openRemoteDoctorWizard === "function") window.openRemoteDoctorWizard(st.selHex);
      });
      hostEl.querySelectorAll("[data-wb-ltest]").forEach((b) => {
        b.onclick = (ev) => {
          ev.stopPropagation();
          const [zStr, act] = String(b.dataset.wbLtest || "1:on").split(":");
          const zNum = Number(zStr) || 1;
          st.activeZone = zNum;
          if (adapter.onStageAction && curRem) adapter.onStageAction(curRem, act, undefined, zNum, { gesture: "single_tap" });
          render();
        };
      });
      bind("#wbCreateStencilOnPhysBtn", createPhys);
      bind("#wbCreateVirtualRemBtn", createVirt);
      bind("#wbTopAddVirtBtn", createVirt);
      bind("#wbOpenSampleBrowserBtn", () => adapter.onOpenSampleCatalog && adapter.onOpenSampleCatalog());
      bind("#wbStageStencilBtn", () => { if (adapter.onOpenStencilStudio) adapter.onOpenStencilStudio(curRem); });
      bind("#wbOpenFullStencilBtn", () => { if (adapter.onOpenStencilStudio) adapter.onOpenStencilStudio(curRem); });
      bind("#wbStageQrBtn", () => adapter.onOpenQr && adapter.onOpenQr(curRem));
      bind("#wbOpenQrBtn", () => adapter.onOpenQr && adapter.onOpenQr(curRem));
      bind("#wbPrint1to1Btn", () => adapter.onPrint1to1 && adapter.onPrint1to1(curRem));
      bind("#wbDlSvgBtn", () => adapter.onDownloadSvg && adapter.onDownloadSvg(curRem));
      bind("#wbDlPodBtn", () => adapter.onDownloadPod && adapter.onDownloadPod(curRem));

      const linkSel = hostEl.querySelector("#wbLinkPhysSel");
      if (linkSel && adapter.onLinkPhysical) linkSel.onchange = async (e) => { await adapter.onLinkPhysical(curRem, e.target.value); render(); };
    }

    render();
    return { render, selectRemote, getState: () => st };
  }

  if (window.MiLightRemoteStudio) {
    window.MiLightRemoteStudio.mountSmartHomeWorkbench = mountSmartHomeWorkbench;
    window.MiLightRemoteStudio.classifyWorkbenchRemote = classifyWorkbenchRemote;
  }
})();
})();

/* === MBX_MODULAR_SLIDER_ADDON_V2_START === */
(function initMbxModularSliderAddon(global) {
  const ZH_HANS = {
    linked: "\u5f53\u524d\u5df2\u5173\u8054\uff1a", dirHdr: "1. \u6ed1\u6761\u6ed1\u52a8\u65b9\u5411 (0%\u2194100%)",
    std: "\u2b06\ufe0f \u6b63\u5411 (0% \u2192 100%)", inv: "\u2b07\ufe0f \u53cd\u5411 (100% \u2192 0%)", flip: "\u21c4 \u4e00\u952e\u53cd\u8f6c",
    pos: "\u5f00\u5408 / \u5347\u964d\u4f4d\u7f6e", tilt: "\u767e\u53f6\u7ffb\u8f6c\u89d2\u5ea6", pwr: "\u5f00 / \u5173\u5207\u6362",
    spd: "\u98ce\u901f\u6863\u4f4d", tmp: "\u76ee\u6807\u6e29\u5ea6", bri: "\u4eae\u5ea6\u8c03\u8282", cct: "\u8272\u6e29 (CCT)"
  };
  const ZH_HANT = {
    linked: "\u76ee\u524d\u5df2\u9023\u7d50\uff1a", dirHdr: "1. \u6ed1\u689d\u6ed1\u52d5\u65b9\u5411 (0%\u2194100%)",
    std: "\u2b06\ufe0f \u6b63\u5411 (0% \u2192 100%)", inv: "\u2b07\ufe0f \u53cd\u5411 (100% \u2192 0%)", flip: "\u21c4 \u4e00\u9375\u53cd\u8f49",
    pos: "\u958b\u95dc / \u5347\u964d\u4f4d\u7f6e", tilt: "\u767e\u8449\u7ffb\u8f49\u89d2\u5ea6", pwr: "\u958b / \u95dc\u5207\u63db",
    spd: "\u98a8\u901f\u6a94\u4f4d", tmp: "\u76ee\u6a19\u6eab\u5ea6", bri: "\u4eae\u5ea6\u8abf\u7bc0", cct: "\u8272\u6eab (CCT)"
  };
  const EN = {
    linked: "Currently Linked:", dirHdr: "1. SLIDER SWEEP DIRECTION (0% \u2194 100%)",
    std: "\u2b06\ufe0f Standard (0% \u2192 100%)", inv: "\u2b07\ufe0f Inverted (100% \u2192 0%)", flip: "\u21c4 Flip 100% \u2194 0%",
    pos: "Open / Lift Position", tilt: "Slat / Louver Tilt Angle", pwr: "Open / Close Toggle",
    spd: "Fan / Airflow Speed", tmp: "Target Temperature", bri: "Brightness Level", cct: "Color Temp (CCT)"
  };
  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? EN : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? ZH_HANT : ZH_HANS);
  }
  function devKey(d, i) {
    if (!d) return "dev_" + (i || 0);
    return d.key || d.entity_id || (d.aid !== undefined ? ("hap_" + (d.port || 0) + "_" + d.aid + "_" + (d.posIid || d.briIid || d.rotSpeedIid || d.targetTempIid || d.onIid || i || 0)) : ("dev_" + i));
  }
  function enrichDevices(list) {
    const t = L();
    return (Array.isArray(list) ? list : []).map((raw, i) => {
      const d = Object.assign({}, raw);
      d.key = devKey(d, i);
      const k = String(d.kind || "").toLowerCase(), nm = String(d.name || "").toLowerCase();
      if (!Array.isArray(d.controls) || !d.controls.length) {
        if (k === "cover" || d.posIid || /blind|curtain|shutter|shade|roller|venetian/.test(nm)) {
          d.controls = [
            { id: "position", label: t.pos, type: "range", min: 0, max: 100, unit: "%", defaultSteps: 5, defaultPreset: 50 },
            { id: "tilt_position", label: t.tilt, type: "range", min: 0, max: 100, unit: "%", defaultSteps: 5, defaultPreset: 50 },
            { id: "power", label: t.pwr, type: "binary", actions: ["toggle", "on", "off"] }
          ];
        } else if (k === "fan" || k === "purifier" || d.rotSpeedIid || /fan|dyson|purifier/.test(nm)) {
          d.controls = [{ id: "percentage", label: t.spd, type: "range", min: 0, max: 100, unit: "%", defaultSteps: 6, defaultPreset: 50 }, { id: "power", label: t.pwr, type: "binary", actions: ["toggle", "on", "off"] }];
        } else if (k === "thermostat" || k === "climate" || d.targetTempIid || /\bac\b|gree|andy/.test(nm)) {
          d.controls = [{ id: "temperature", label: t.tmp, type: "range", min: 16, max: 30, unit: "\u00b0C", defaultSteps: 7, defaultPreset: 22 }, { id: "power", label: t.pwr, type: "binary", actions: ["toggle", "on", "off"] }];
        } else if (k === "light" || d.briIid || /light|lamp|bulb/.test(nm)) {
          d.controls = [{ id: "brightness", label: t.bri, type: "range", min: 0, max: 100, unit: "%", defaultSteps: 5, defaultPreset: 75 }, { id: "color_temp", label: t.cct, type: "range", min: 2700, max: 6500, unit: "K", defaultSteps: 5, defaultPreset: 4000 }, { id: "power", label: t.pwr, type: "binary", actions: ["toggle", "on", "off"] }];
        }
      }
      return d;
    });
  }

  // Wrap openSmartDeviceCrystalPicker cleanly at runtime — zero core string surgery needed!
  function hookStudio() {
    const S = global.MiLightRemoteStudio;
    if (!S || !S.openSmartDeviceCrystalPicker || S.__mbxSliderWrapped) return;
    const origPicker = S.openSmartDeviceCrystalPicker;
    S.__mbxSliderWrapped = true;

    S.openSmartDeviceCrystalPicker = function wrappedCrystalPicker(opts) {
      const o = Object.assign({}, opts || {});
      const origFetch = o.fetchTargets;
      o.fetchTargets = async () => {
        const raw = origFetch ? await origFetch() : [];
        const list = enrichDevices(raw);
        // Hydrate legacy or currentBind targetKey by aid or deviceName so the linked tile auto-selects!
        if (o.currentBind && !list.some((x) => x.key === o.currentBind.targetKey)) {
          const hit = list.find((x) => (o.currentBind.hapTarget && Number(x.aid) === Number(o.currentBind.hapTarget.aid)) || (o.currentBind.deviceName && (String(x.name || "").toLowerCase() === String(o.currentBind.deviceName).toLowerCase() || String(o.currentBind.deviceName).toLowerCase().includes(String(x.name || "---").toLowerCase()))));
          if (hit) o.currentBind.targetKey = hit.key;
        }
        return list;
      };
      if (o.supportsSlider && o.currentBind && !o.currentBind.behaviorMode) {
        o.currentBind.behaviorMode = "slider_range";
      }
      const res = origPicker.call(this, o);

      // Enhance modal DOM with 1-click 0->100% / 100->0% Flip Bar & Linked Banner whenever it renders!
      const modal = document.getElementById("mlrsCrystalPickerModal");
      if (modal) {
        const injectBar = () => {
          const t = L();
          const right = modal.querySelector(".cp-right");
          if (!right) return;
          // 1. Show Currently Linked banner
          if (o.currentBind && (o.currentBind.deviceName || o.currentBind.summary) && !right.querySelector(".mbx-linked-banner")) {
            const b = document.createElement("div");
            b.className = "mbx-linked-banner";
            b.style.cssText = "padding:7px 11px;border-radius:9px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:11.5px;font-weight:800;";
            b.textContent = "\uD83D\uDD17 " + t.linked + " " + (o.currentBind.deviceName || "") + (o.currentBind.summary ? (" \u00b7 " + o.currentBind.summary) : "");
            right.insertBefore(b, right.firstChild);
          }
          // 2. On Slider slots, hide irrelevant 1x/2x/3x tap gesture row & inject 1-Click 0->100% / 100->0% Flip controls!
          const minInp = right.querySelector("#cpMinInp"), maxInp = right.querySelector("#cpMaxInp");
          if (o.supportsSlider) {
            const gestBtn = right.querySelector("[data-cp-gest]");
            if (gestBtn && gestBtn.parentElement && gestBtn.parentElement.parentElement) {
              gestBtn.parentElement.parentElement.style.display = "none";
            }
          }
          if (minInp && maxInp && !right.querySelector(".mbx-quick-flip-bar")) {
            const bar = document.createElement("div");
            bar.className = "mbx-quick-flip-bar";
            bar.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;";
            const setRange = (a, b) => {
              minInp.value = String(a); minInp.dispatchEvent(new Event("change"));
              const max2 = modal.querySelector("#cpMaxInp");
              if (max2) { max2.value = String(b); max2.dispatchEvent(new Event("change")); }
            };
            const isInv = Number(minInp.value) > Number(maxInp.value);
            bar.innerHTML =
              '<button type="button" class="cp-pill ' + (!isInv ? 'active' : '') + '" data-qdir="std" style="flex:1;padding:6px 9px">' + t.std + '</button>' +
              '<button type="button" class="cp-pill ' + (isInv ? 'active' : '') + '" data-qdir="inv" style="flex:1;padding:6px 9px">' + t.inv + '</button>' +
              '<button type="button" class="cp-pill" data-qdir="flip" style="padding:6px 10px;border-color:#0369a1;color:#0369a1">' + t.flip + '</button>';
            minInp.parentElement.parentElement.parentElement.insertBefore(bar, minInp.parentElement.parentElement);
            bar.querySelector('[data-qdir="std"]').onclick = () => setRange(0, 100);
            bar.querySelector('[data-qdir="inv"]').onclick = () => setRange(100, 0);
            bar.querySelector('[data-qdir="flip"]').onclick = () => setRange(Number(maxInp.value), Number(minInp.value));
          }
        };
        const obs = new MutationObserver(() => injectBar());
        obs.observe(modal, { childList: true, subtree: true });
        setTimeout(injectBar, 40);
      }
      return res;
    };
  }
  hookStudio();
  document.addEventListener("DOMContentLoaded", hookStudio);
  setTimeout(hookStudio, 150);
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_MODULAR_SLIDER_ADDON_V2_END === */

/* === MBX_MODAL_CRYSTAL_PILLS_V1 === */
(function injectModalCrystalTheme() {
  const ID = "mbx-modal-crystal-pills-css";
  if (typeof document === "undefined" || document.getElementById(ID)) return;
  const st = document.createElement("style");
  st.id = ID;
  st.textContent = `
    #mlrsCrystalPickerModal .cp-shell {
      background: linear-gradient(180deg, rgba(255,255,255,0.98), rgba(248,250,252,0.95)) !important;
      border: 1px solid rgba(148,163,184,0.38) !important;
      box-shadow: 0 24px 60px -15px rgba(15,23,42,0.28), inset 0 1px 0 #ffffff !important;
    }
    #mlrsCrystalPickerModal .cp-left {
      background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%) !important;
    }
    /* Unselected Pills: Frosted Glass Keycaps */
    #mlrsCrystalPickerModal .cp-pill {
      border-radius: 10px !important;
      padding: 5px 11px !important;
      white-space: nowrap !important;
      background: linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(241,245,249,0.88) 100%) !important;
      border: 1px solid rgba(148,163,184,0.38) !important;
      border-bottom: 2px solid rgba(148,163,184,0.48) !important;
      color: #334155 !important;
      box-shadow: 0 2px 4px rgba(15,23,42,0.04), inset 0 1px 0 #ffffff !important;
      transition: all 0.14s cubic-bezier(0.2,0.8,0.2,1) !important;
    }
    #mlrsCrystalPickerModal .cp-pill:hover {
      transform: translateY(-1px) !important;
      background: linear-gradient(180deg, #ffffff 0%, #e0f2fe 100%) !important;
      border-color: rgba(14,165,233,0.52) !important;
      color: #0369a1 !important;
      box-shadow: 0 5px 12px -3px rgba(14,165,233,0.18), inset 0 1px 0 #ffffff !important;
    }
    /* Active Selected Pills: Translucent Ice-Crystal Jewel (NO SOLID BLUE BLOBS!) */
    #mlrsCrystalPickerModal .cp-pill.active {
      background:
        radial-gradient(125% 140% at 15% 10%, rgba(56,189,248,0.28) 0%, rgba(20,184,166,0.12) 60%, rgba(240,249,255,0.95) 100%) !important;
      border: 1px solid rgba(14,165,233,0.62) !important;
      border-bottom: 2px solid #0369a1 !important;
      color: #0c4a6e !important;
      font-weight: 800 !important;
      box-shadow:
        0 5px 14px -3px rgba(2,132,199,0.22),
        inset 0 1px 0 rgba(255,255,255,0.92),
        inset 0 0 0 1px rgba(255,255,255,0.45) !important;
    }
    /* Behavior Mode Cards: Elevated Frosted Acrylic */
    #mlrsCrystalPickerModal .mode-card {
      border-radius: 12px !important;
      background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%) !important;
      border: 1px solid rgba(203,213,225,0.8) !important;
      border-bottom: 2px solid rgba(148,163,184,0.45) !important;
      box-shadow: 0 2px 5px rgba(15,23,42,0.03), inset 0 1px 0 #ffffff !important;
      transition: all 0.15s ease !important;
    }
    #mlrsCrystalPickerModal .mode-card.sel {
      background:
        radial-gradient(130% 140% at 8% 0%, rgba(14,165,233,0.16) 0%, rgba(240,249,255,0.92) 62%, #ffffff 100%) !important;
      border: 1.5px solid rgba(14,165,233,0.60) !important;
      border-bottom: 2.5px solid #0369a1 !important;
      box-shadow: 0 6px 16px -4px rgba(2,132,199,0.18), inset 0 1px 0 #ffffff !important;
    }
    /* Quick Flip Bar: Single-line sleek crystal row */
    #mlrsCrystalPickerModal .mbx-quick-flip-bar {
      display: grid !important;
      grid-template-columns: 1fr 1fr auto !important;
      gap: 6px !important;
    }
    /* Primary Apply Button: Specular Glass Jewel Button */
    #mlrsCrystalPickerModal #cpApplyBtn:not(:disabled) {
      background:
        radial-gradient(120% 130% at 18% 5%, rgba(255,255,255,0.34) 0%, transparent 52%),
        linear-gradient(180deg, #14b8a6 0%, #0369a1 100%) !important;
      border: 1px solid rgba(125,211,252,0.65) !important;
      border-bottom: 2px solid #075985 !important;
      box-shadow: 0 6px 16px -3px rgba(2,132,199,0.36), inset 0 1px 0 rgba(255,255,255,0.55) !important;
      text-shadow: 0 1px 1px rgba(15,23,42,0.18) !important;
    }
    /* Numeric Inputs: Clean Recessed Glass Wells */
    #mlrsCrystalPickerModal input[type="number"],
    #mlrsCrystalPickerModal #cpSearchInp,
    #mlrsCrystalPickerModal #cpRoomSel {
      border-radius: 10px !important;
      border: 1px solid rgba(148,163,184,0.45) !important;
      background: linear-gradient(180deg, #f8fafc 0%, #ffffff 100%) !important;
      box-shadow: inset 0 1px 2px rgba(15,23,42,0.05) !important;
    }
  `;
  (document.head || document.documentElement).appendChild(st);
})();
/* === MBX_MODAL_CRYSTAL_PILLS_END === */

/* === MBX_LIVE_TEST_SLIDER_V1_START === */
(function initMbxLiveTestSlider(global) {
  const TXT = {
    en:     { lbl: "\uD83C\uDF9A\uFE0F Live Hardware Scrub Test", trk: "Finger Travel", out: "Target Output", sent: "Sent" },
    zhHans: { lbl: "\uD83C\uDF9A\uFE0F \u5b9e\u65f6\u6ed1\u6761\u6d4b\u8bd5\uff08\u62d6\u52a8\u5373\u65f6\u9a71\u52a8\u8bbe\u5907\uff09", trk: "\u6ed1\u6761\u4f4d\u7f6e", out: "\u5b9e\u9645\u8f93\u51fa", sent: "\u5df2\u53d1\u9001" },
    zhHant: { lbl: "\uD83C\uDF9A\uFE0F \u5373\u6642\u6ed1\u689d\u6e2c\u8a66\uff08\u62d6\u66f3\u5373\u6642\u9a45\u52d5\u8a2d\u5099\uff09", trk: "\u6ed1\u689d\u4f4d\u7f6e", out: "\u5be6\u969b\u8f38\u51fa", sent: "\u5df2\u767c\u9001" }
  };
  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? TXT.en : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? TXT.zhHant : TXT.zhHans);
  }

  function hookLiveSlider() {
    const S = global.MiLightRemoteStudio;
    if (!S || !S.openSmartDeviceCrystalPicker || S.__mbxLiveTestSliderHooked) return;
    const prevPicker = S.openSmartDeviceCrystalPicker;
    S.__mbxLiveTestSliderHooked = true;

    S.openSmartDeviceCrystalPicker = function pickerWithLiveSlider(opts) {
      const o = Object.assign({}, opts || {});
      const origTest = o.onTestRule;
      let latestOptsTest = origTest;
      let lastPct = 50;

      o.onTestRule = async (sel) => {
        if (typeof latestOptsTest === "function") {
          const enriched = Object.assign({}, sel, { testPct: lastPct });
          return await latestOptsTest(enriched);
        }
      };

      const res = prevPicker.call(this, o);
      const modal = document.getElementById("mlrsCrystalPickerModal");
      if (!modal) return res;

      let debounceT = null;
      const mountScrubber = () => {
        const right = modal.querySelector(".cp-right");
        if (!right) return;
        const minInp = right.querySelector("#cpMinInp"), maxInp = right.querySelector("#cpMaxInp");
        if (!minInp || !maxInp || right.querySelector(".mbx-live-scrub-box")) return;

        const t = L();
        const calcOut = (pct) => {
          const lo = Number(minInp.value || 0), hi = Number(maxInp.value || 100);
          return Math.round(lo + (pct / 100) * (hi - lo));
        };

        const box = document.createElement("div");
        box.className = "mbx-live-scrub-box";
        box.style.cssText = "margin-top:10px;padding:9px 11px;border-radius:11px;background:linear-gradient(180deg,rgba(240,249,255,0.85),rgba(255,255,255,0.95));border:1px solid rgba(14,165,233,0.38);box-shadow:inset 0 1px 0 #fff;";
        box.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap">' +
            '<span style="font-size:11px;font-weight:800;color:#0369a1">' + t.lbl + '</span>' +
            '<span class="mbx-scrub-readout" style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#0c4a6e;border:1px solid #7dd3fc">' +
              t.trk + ': ' + lastPct + '% \u2192 ' + t.out + ': ' + calcOut(lastPct) +
            '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px">' +
            '<input type="range" min="0" max="100" value="' + lastPct + '" class="mbx-scrub-rng" style="flex:1;accent-color:#0369a1;cursor:pointer;height:6px"/>' +
            '<div style="display:flex;gap:3px">' +
              [0, 50, 100].map((p) => '<button type="button" class="cp-pill" data-qpct="' + p + '" style="padding:2px 7px!important;font-size:10px!important">' + p + '%</button>').join("") +
            '</div>' +
          '</div>';

        const hostCard = minInp.closest("div[style*='background:#f8fafc']") || maxInp.parentElement.parentElement;
        hostCard.appendChild(box);

        const rng = box.querySelector(".mbx-scrub-rng");
        const rd  = box.querySelector(".mbx-scrub-readout");

        const fireAt = (pct, immediate) => {
          lastPct = Math.max(0, Math.min(100, Number(pct)));
          rng.value = String(lastPct);
          const mapped = calcOut(lastPct);
          rd.textContent = t.trk + ": " + lastPct + "% \u2192 " + t.out + ": " + mapped;
          clearTimeout(debounceT);
          debounceT = setTimeout(() => {
            const testBtn = modal.querySelector("#cpTestLiveBtn");
            if (testBtn) testBtn.click();
          }, immediate ? 10 : 190);
        };

        rng.addEventListener("input", (e) => {
          lastPct = Number(e.target.value);
          rd.textContent = t.trk + ": " + lastPct + "% \u2192 " + t.out + ": " + calcOut(lastPct);
          fireAt(lastPct, false);
        });
        box.querySelectorAll("[data-qpct]").forEach((b) => {
          b.onclick = () => fireAt(Number(b.getAttribute("data-qpct")), true);
        });
      };

      const obs = new MutationObserver(() => mountScrubber());
      obs.observe(modal, { childList: true, subtree: true });
      setTimeout(mountScrubber, 55);
      return res;
    };
  }

  hookLiveSlider();
  document.addEventListener("DOMContentLoaded", hookLiveSlider);
  setTimeout(hookLiveSlider, 200);
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_LIVE_TEST_SLIDER_V1_END === */

/* === MBX_SERVICE_ADAPTIVE_DECK_V1_START === */
(function initMbxServiceAdaptiveDeck(global) {
  const I18N = {
    en: {
      blindHdr: "\uD83E\uDE9F Blind Mechanics, Style & Live Position Stage",
      styleRoller: "Roller Tube",
      styleVenetian: "Venetian (Lift+Tilt)",
      stylePlantation: "Plantation Shutter",
      styleCurtain: "Parting Drapes",
      modeTimed: "\u23F1\uFE0F Timed Up/Stop/Down (RF / Broadlink)",
      modeNative: "\uD83D\uDCE1 Native % Smart Motor",
      upSec: "\u25B2 Full UP (sec)",
      dnSec: "\u25BC Full DOWN (sec)",
      tiltSec: "\uD83D\uDD04 Slat Tilt 0\u2192100% (sec)",
      watchUp: "\u23F1\uFE0F Hold UP",
      watchDn: "\u23F1\uFE0F Hold DOWN",
      timingNow: "Timing\u2026",
      venModeHdr: "Venetian Control Channel for This Slot:",
      venLiftMode: "\u2195\uFE0F Mode A: Vertical Lift (Up / Stop / Down)",
      venTiltMode: "\uD83D\uDD04 Mode B: Slat Tilt (Open / Close Louvers)",
      btnCmdHdr: "Button Action Pulse:",
      cmdUp: "\u25B2 UP", cmdStop: "\u25A0 STOP", cmdDn: "\u25BC DOWN", cmdTog: "\u21C5 Cycle",
      tiltOpen: "\u2600\uFE0F Open (50%)", tiltCloseDn: "\u25BC Shut Down", tiltCloseUp: "\u25B2 Shut Up", tiltCycle: "\u21C5 Tilt Cycle",
      liftLbl: "Lift Height",
      tiltLbl: "Slat Pitch",
      openTxt: "Open", closedTxt: "Closed", movingTxt: "Moving",
      autoZone: "\u2728 Auto-bind Zone: ON = \u25B2 UP, OFF = \u25BC DOWN, W/M = \u25A0 STOP",
      fanHdr: "\uD83C\uDF00 Fan / Purifier Speed Gear Profile", fanGears: "Speed Gears:",
      acHdr: "\u2744\uFE0F Climate / Split-AC Comfort Bounds", acStep: "Temp Step:",
      lightHdr: "\uD83D\uDCA1 LED Dimming Curve & Anti-Flicker Floor", lightMin: "Min Floor (%):",
      scrubLbl: "Target"
    },
    zhHans: {
      blindHdr: "\uD83E\uDE9F \u7a97\u5e18\u7c7b\u578b\u3001\u884c\u7a0b\u6821\u51c6\u4e0e\u5b9e\u65f6\u52a8\u753b\u9884\u89c8",
      styleRoller: "\u7ba1\u72b6\u5377\u5e18",
      styleVenetian: "\u767e\u53f6\u5e18 (\u5347\u964d+\u7ffb\u53f6)",
      stylePlantation: "\u767e\u53f6\u6728\u7a97",
      styleCurtain: "\u5bf9\u5f00\u5e03\u5e18",
      modeTimed: "\u23F1\uFE0F \u4e0a/\u505c/\u4e0b \u8ba1\u65f6 (Broadlink/\u5c04\u9891)",
      modeNative: "\uD83D\uDCE1 \u539f\u751f\u767e\u5206\u6bd4\u7535\u673a",
      upSec: "\u25B2 \u5168\u5347 (\u79d2)",
      dnSec: "\u25BC \u5168\u964d (\u79d2)",
      tiltSec: "\uD83D\uDD04 \u7ffb\u53f6\u884c\u7a0b (\u79d2)",
      watchUp: "\u23F1\uFE0F \u6309\u4f4f\u6d4b\u5347",
      watchDn: "\u23F1\uFE0F \u6309\u4f4f\u6d4b\u964d",
      timingNow: "\u8ba1\u65f6\u4e2d\u2026",
      venModeHdr: "\u767e\u53f6\u5e18\u53cc\u6a21\u5f0f\u901a\u9053\u9009\u62e9\uff1a",
      venLiftMode: "\u2195\uFE0F \u6a21\u5f0f A\uff1a\u6574\u4f53\u5347\u964d (\u4e0a / \u505c / \u4e0b)",
      venTiltMode: "\uD83D\uDD04 \u6a21\u5f0f B\uff1a\u53f6\u7247\u5f00\u5408 (\u7ffb\u8f6c\u8c03\u5149)",
      btnCmdHdr: "\u6309\u952e\u89e6\u53d1\u52a8\u4f5c\uff1a",
      cmdUp: "\u25B2 \u4e0a\u5347", cmdStop: "\u25A0 \u505c\u6b62", cmdDn: "\u25BC \u4e0b\u964d", cmdTog: "\u21C5 \u5faa\u73af",
      tiltOpen: "\u2600\uFE0F \u5e73\u5f00\u900f\u5149(50%)", tiltCloseDn: "\u25BC \u4e0b\u5408\u906e\u5149", tiltCloseUp: "\u25B2 \u4e0a\u5408\u906e\u5149", tiltCycle: "\u21C5 \u7ffb\u53f6\u5faa\u73af",
      liftLbl: "\u5347\u964d\u4f4d\u7f6e",
      tiltLbl: "\u53f6\u7247\u5f00\u5408",
      openTxt: "\u900f\u5149", closedTxt: "\u95ed\u5408", movingTxt: "\u8fd0\u884c\u4e2d",
      autoZone: "\u2728 \u4e00\u952e\u7ed1\u5b9a\u672c\u533a\uff1aON=\u25B2\u4e0a\u5347\uff0cOFF=\u25BC\u4e0b\u964d\uff0cW/M=\u25A0\u505c\u6b62",
      fanHdr: "\uD83C\uDF00 \u98ce\u6247 / \u51c0\u5316\u5668\u6863\u4f4d\u53c2\u6570", fanGears: "\u6863\u4f4d\u6570\uff1a",
      acHdr: "\u2744\uFE0F \u7a7a\u8c03\u6e29\u63a7\u8303\u56f4\u4e0e\u6b65\u8fdb", acStep: "\u6e29\u5ea6\u6b65\u8fdb\uff1a",
      lightHdr: "\uD83D\uDCA1 \u706f\u5149\u8c03\u5149\u4e0e\u9632\u9891\u95ea\u4e0b\u9650", lightMin: "\u6700\u4f4e\u4eae\u5ea6\uff1a",
      scrubLbl: "\u76ee\u6807"
    },
    zhHant: {
      blindHdr: "\uD83E\uDE9F \u7a97\u7c3e\u985e\u578b\u3001\u884c\u7a0b\u6821\u6e96\u8207\u5373\u6642\u52d5\u756b\u9810\u89bd",
      styleRoller: "\u7ba1\u72c0\u6372\u7c3e",
      styleVenetian: "\u767e\u8449\u7c3e (\u5347\u964d+\u7ffb\u8449)",
      stylePlantation: "\u767e\u8449\u6728\u7a97",
      styleCurtain: "\u5c0d\u958b\u5e03\u7c3e",
      modeTimed: "\u23F1\uFE0F \u4e0a/\u505c/\u4e0b \u8a08\u6642 (Broadlink/\u5c04\u983b)",
      modeNative: "\uD83D\uDCE1 \u539f\u751f\u767e\u5206\u6bd4\u99ac\u9054",
      upSec: "\u25B2 \u5168\u5347 (\u79d2)",
      dnSec: "\u25BC \u5168\u964d (\u79d2)",
      tiltSec: "\uD83D\uDD04 \u7ffb\u8449\u884c\u7a0b (\u79d2)",
      watchUp: "\u23F1\uFE0F \u6309\u4f4f\u6e2c\u5347",
      watchDn: "\u23F1\uFE0F \u6309\u4f4f\u6e2c\u964d",
      timingNow: "\u8a08\u6642\u4e2d\u2026",
      venModeHdr: "\u767e\u8449\u7c3e\u96d9\u6a21\u5f0f\u901a\u9053\u9078\u64c7\uff1a",
      venLiftMode: "\u2195\uFE0F \u6a21\u5f0f A\uff1a\u6574\u9ad4\u5347\u964d (\u4e0a / \u505c / \u4e0b)",
      venTiltMode: "\uD83D\uDD04 \u6a21\u5f0f B\uff1a\u8449\u7247\u958b\u95dc (\u7ffb\u8f49\u8abf\u5149)",
      btnCmdHdr: "\u6309\u9375\u89f8\u767c\u52d5\u4f5c\uff1a",
      cmdUp: "\u25B2 \u4e0a\u5347", cmdStop: "\u25A0 \u505c\u6b62", cmdDn: "\u25BC \u4e0b\u964d", cmdTog: "\u21C5 \u5faa\u73af",
      tiltOpen: "\u2600\uFE0F \u5e73\u958b\u900f\u5149(50%)", tiltCloseDn: "\u25BC \u4e0b\u5408\u906e\u5149", tiltCloseUp: "\u25B2 \u4e0a\u5408\u906e\u5149", tiltCycle: "\u21C5 \u7ffb\u8449\u5faa\u73af",
      liftLbl: "\u5347\u964d\u4f4d\u7f6e",
      tiltLbl: "\u8449\u7247\u958b\u95dc",
      openTxt: "\u900f\u5149", closedTxt: "\u9589\u5408", movingTxt: "\u904b\u884c\u4e2d",
      autoZone: "\u2728 \u4e00\u9375\u7d81\u5b9a\u672c\u5340\uff1aON=\u25B2\u4e0a\u5347\uff0cOFF=\u25BC\u4e0b\u964d\uff0cW/M=\u25A0\u505c\u6b62",
      fanHdr: "\uD83C\uDF00 \u98a8\u6247 / \u6de8\u5316\u5668\u6a94\u4f4d\u53c3\u6578", fanGears: "\u6a94\u4f4d\u6578\uff1a",
      acHdr: "\u2744\uFE0F \u7a7a\u8abf\u6eab\u63a7\u7bc4\u570d\u8207\u6b65\u9032", acStep: "\u6eab\u5ea6\u6b65\u9032\uff1a",
      lightHdr: "\uD83D\uDCA1 \u71c8\u5149\u8abf\u5149\u8207\u9632\u983b\u9583\u4e0b\u9650", lightMin: "\u6700\u4f4e\u4eae\u5ea6\uff1a",
      scrubLbl: "\u76ee\u6a19"
    }
  };

  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? I18N.en : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? I18N.zhHant : I18N.zhHans);
  }

  const CAL_KEY = "mbx_blind_calibration_v2";
  function loadCalMap() { try { return JSON.parse(localStorage.getItem(CAL_KEY) || "{}"); } catch (_) { return {}; } }
  function saveCal(devName, cfg) {
    const m = loadCalMap();
    m[String(devName || "default").toLowerCase()] = {
      blindStyle: cfg.blindStyle, motorType: cfg.motorType,
      upSec: cfg.upSec, downSec: cfg.downSec, tiltSec: cfg.tiltSec
    };
    try { localStorage.setItem(CAL_KEY, JSON.stringify(m)); } catch (_) {}
  }

  function inferStyleFromName(nm, initBind) {
    if (initBind && initBind.blindConfig && initBind.blindConfig.blindStyle) return initBind.blindConfig.blindStyle;
    if (initBind && ["roller", "venetian", "plantation", "curtain"].includes(initBind.animStyle)) return initBind.animStyle;
    const s = String(nm || "").toLowerCase();
    if (/plantation|shutter/.test(s)) return "plantation";
    if (/venetian|slat/.test(s)) return "venetian";
    if (/curtain|drape/.test(s)) return "curtain";
    return "roller";
  }

  function getCal(devName, initBind) {
    const m = loadCalMap()[String(devName || "default").toLowerCase()] || {};
    const b = (initBind && initBind.blindConfig) || {};
    return {
      blindStyle: b.blindStyle || m.blindStyle || inferStyleFromName(devName, initBind),
      motorType: b.motorType || m.motorType || "timed_rf",
      upSec: Number(b.upSec ?? m.upSec ?? 18),
      downSec: Number(b.downSec ?? m.downSec ?? 16),
      tiltSec: Number(b.tiltSec ?? m.tiltSec ?? 1.6),
      venSubMode: (initBind && initBind.controlId === "tilt_position") ? "tilt" : (b.venSubMode || "lift"),
      pulseCmd: (initBind && initBind.blindPulseCmd) || "cycle",
      autoBindZone: false
    };
  }

  // Render dynamic architectural SVG window stage at exact liftPct (0=Closed Down .. 100=Raised Open) & tiltPct (0=Shut Down, 50=Open Horizontal, 100=Shut Up)
  function renderWindowStageSvg(style, liftPct, tiltPct) {
    const lift = Math.max(0, Math.min(100, Number(liftPct)));
    const tilt = Math.max(0, Math.min(100, Number(tiltPct)));
    // Sunlight intensity increases when blind is raised OR slats/louvers are pitched open (around 50%)
    const slatOpenness = 1 - Math.abs(tilt - 50) / 50; // 0 when 0% or 100%, 1.0 at 50% horizontal!
    const sunAlpha = style === "roller" ? (0.12 + (lift / 100) * 0.72)
      : (style === "plantation" ? (0.10 + slatOpenness * 0.78)
      : (style === "curtain" ? (0.12 + (lift / 100) * 0.75)
      : Math.max(lift / 100, slatOpenness * 0.82)));

    // Scenic outdoor sky + horizon glow behind window glass
    let svg = '<svg viewBox="0 0 180 124" width="148" height="102" style="flex-shrink:0;border-radius:10px;background:#0f172a;box-shadow:0 4px 12px rgba(15,23,42,0.16),inset 0 1px 0 rgba(255,255,255,0.4);">' +
      '<defs>' +
        '<linearGradient id="mbxSkyG" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#38bdf8" stop-opacity="' + (0.28 + sunAlpha * 0.72).toFixed(2) + '"/>' +
          '<stop offset="68%" stop-color="#bae6fd" stop-opacity="' + (0.22 + sunAlpha * 0.75).toFixed(2) + '"/>' +
          '<stop offset="100%" stop-color="#fef08a" stop-opacity="' + (0.18 + sunAlpha * 0.72).toFixed(2) + '"/>' +
        '</linearGradient>' +
        '<linearGradient id="mbxFabricG" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#cbd5e1"/>' +
        '</linearGradient>' +
      '</defs>' +
      // Window Recessed Frame & Daylight Glass
      '<rect x="12" y="10" width="156" height="104" rx="5" fill="#1e293b" stroke="#64748b" stroke-width="2"/>' +
      '<rect x="17" y="15" width="146" height="94" rx="3" fill="url(#mbxSkyG)"/>' +
      // Sun disc & window mullions
      '<circle cx="134" cy="36" r="11" fill="#fde047" fill-opacity="' + (0.2 + sunAlpha * 0.75).toFixed(2) + '"/>' +
      '<line x1="90" y1="15" x2="90" y2="109" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>' +
      '<line x1="17" y1="62" x2="163" y2="62" stroke="rgba(255,255,255,0.30)" stroke-width="1.5"/>';

    if (style === "roller") {
      // 0% lift = unrolled all the way down (dropH = 90); 100% lift = rolled up at ceiling tube (dropH = 4)
      const dropH = Math.max(4, Math.round(((100 - lift) / 100) * 90));
      const rollRadius = (4.2 + (lift / 100) * 2.4).toFixed(1);
      const rotDeg = Math.round(lift * 7.2);
      svg +=
        // Fabric sheet
        '<rect x="18" y="17" width="144" height="' + dropH + '" fill="url(#mbxFabricG)" fill-opacity="0.93" stroke="#94a3b8" stroke-width="0.8"/>' +
        // Weighted Aluminum Bottom Hem Bar
        '<rect x="16.5" y="' + (16 + dropH) + '" width="147" height="3.6" rx="1.6" fill="#64748b"/>' +
        // Top Smart Cylindrical Tube-Motor Housing + Spinning Motor End-Cap
        '<rect x="13" y="9" width="154" height="9" rx="4.5" fill="#f8fafc" stroke="#475569" stroke-width="1.4"/>' +
        '<g transform="translate(21,13.5) rotate(' + rotDeg + ')"><circle r="' + rollRadius + '" fill="#0369a1"/><line x1="-3" y1="0" x2="3" y2="0" stroke="#fff" stroke-width="1.3"/><line x1="0" y1="-3" x2="0" y2="3" stroke="#fff" stroke-width="1.3"/></g>' +
        '<circle cx="159" cy="13.5" r="2.6" fill="#0d9488"/>';

    } else if (style === "venetian") {
      // Multimodal Venetian: Lift stacks bottom rail up + Tilt pitches individual slats (50% = thin horizontal edge + sun rays; 0%/100% = thick overlapping slats!)
      const spanH = Math.max(10, Math.round(((100 - lift) / 100) * 88));
      const slatCount = 10;
      const slatThick = (1.5 + (1 - slatOpenness) * 5.8).toFixed(2); // 1.5px razor-thin at 50% open -> 7.3px overlapping closed!
      const shadeCol = tilt < 50 ? "#cbd5e1" : (tilt > 50 ? "#e2e8f0" : "#f8fafc");
      // Ladder cords
      svg += '<line x1="44" y1="16" x2="44" y2="' + (17 + spanH) + '" stroke="rgba(15,23,42,0.35)" stroke-width="0.9" stroke-dasharray="2 2"/>' +
             '<line x1="136" y1="16" x2="136" y2="' + (17 + spanH) + '" stroke="rgba(15,23,42,0.35)" stroke-width="0.9" stroke-dasharray="2 2"/>';
      for (let i = 0; i < slatCount; i++) {
        const sy = 19 + (i / slatCount) * (spanH - 4);
        const skew = ((tilt - 50) / 50) * 1.6;
        svg += '<rect x="19" y="' + (sy + skew).toFixed(1) + '" width="142" height="' + slatThick + '" rx="0.9" fill="' + shadeCol + '" stroke="#64748b" stroke-width="0.55"/>';
      }
      // Bottom weighted rail + Top Venetian Pelmet Headrail
      svg += '<rect x="18" y="' + (16 + spanH) + '" width="144" height="4" rx="1.5" fill="#475569"/>' +
             '<rect x="14" y="9.5" width="152" height="7.5" rx="2" fill="#f1f5f9" stroke="#475569" stroke-width="1.3"/>';

    } else if (style === "plantation") {
      // Twin-Panel Architectural Plantation Shutters: louvers pitch in place + vertical center tilt rods shift up/down!
      const louverH = (2.0 + (1 - slatOpenness) * 7.6).toFixed(2);
      const rodShift = (((tilt - 50) / 50) * 3.8).toFixed(1);
      svg += '<rect x="17" y="15" width="71" height="94" fill="none" stroke="#f8fafc" stroke-width="3.2"/>' +
             '<rect x="92" y="15" width="71" height="94" fill="none" stroke="#f8fafc" stroke-width="3.2"/>';
      for (let i = 0; i < 8; i++) {
        const ly = 21 + i * 11;
        svg += '<rect x="21" y="' + ly + '" width="63" height="' + louverH + '" rx="1.1" fill="#f1f5f9" stroke="#64748b" stroke-width="0.7"/>' +
               '<rect x="96" y="' + ly + '" width="63" height="' + louverH + '" rx="1.1" fill="#f1f5f9" stroke="#64748b" stroke-width="0.7"/>';
      }
      // Vertical Center Tilt-Rods on Left & Right Shutter Panels
      svg += '<line x1="52.5" y1="' + (19 + Number(rodShift)) + '" x2="52.5" y2="' + (103 + Number(rodShift)) + '" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>' +
             '<line x1="127.5" y1="' + (19 + Number(rodShift)) + '" x2="127.5" y2="' + (103 + Number(rodShift)) + '" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>';

    } else {
      // Parting Curtains / Drapes (0% = Closed Together at Center, 100% = Parted Wide to Outer Edges)
      const panelW = Math.max(14, Math.round(72 - (lift / 100) * 56));
      svg += '<line x1="13" y1="13" x2="167" y2="13" stroke="#e2e8f0" stroke-width="2.5" stroke-linecap="round"/>' +
             '<rect x="17" y="15" width="' + panelW + '" height="94" rx="2" fill="url(#mbxFabricG)" stroke="#64748b" stroke-width="0.9"/>' +
             '<rect x="' + (163 - panelW) + '" y="15" width="' + panelW + '" height="94" rx="2" fill="url(#mbxFabricG)" stroke="#64748b" stroke-width="0.9"/>';
    }

    svg += '</svg>';
    return svg;
  }

  function detectServiceKind(modal) {
    const sel = modal.querySelector(".crys-card.sel");
    if (!sel) return "generic";
    const txt = String(sel.textContent || "").toLowerCase();
    if (/\bcover\b|blind|shutter|curtain|shade|roller|venetian|plantation/.test(txt)) return "blind";
    if (/\bfan\b|purifier|dyson/.test(txt)) return "fan";
    if (/thermostat|climate|\bac\b|andy|gree/.test(txt)) return "ac";
    if (/\blight\b|lamp|bulb|strip/.test(txt)) return "light";
    return "generic";
  }

  function getSelectedDevTitle(modal) {
    const sel = modal.querySelector(".crys-card.sel");
    if (!sel) return "";
    const strong = sel.querySelector("div[style*='font-weight:800'], strong, b") || sel.firstElementChild;
    return strong ? String(strong.textContent || "").trim().split("\n")[0].trim() : "";
  }

  function hookAdaptiveDeck() {
    const S = global.MiLightRemoteStudio;
    if (!S || !S.openSmartDeviceCrystalPicker || S.__mbxAdaptiveDeckV2Hooked) return;
    const prevPicker = S.openSmartDeviceCrystalPicker;
    S.__mbxAdaptiveDeckV2Hooked = true;

    S.openSmartDeviceCrystalPicker = function adaptiveCrystalPickerV2(opts) {
      const o = Object.assign({}, opts || {});
      const origApply = o.onApply;
      const origTest  = o.onTestRule;

      const sim = {
        liftPct: 35,
        tiltPct: 50,
        targetLift: 35,
        targetTilt: 50,
        movingDir: 0, // +1 up, -1 down, 0 stopped
        rafId: 0,
        lastTs: 0,
        fanGears: (o.currentBind && o.currentBind.steps) || 6,
        acStep: (o.currentBind && o.currentBind.tempStep) || 1,
        lightFloor: (o.currentBind && o.currentBind.minFloor) || 3,
        genPct: 50,
        blindByDev: {}
      };

      function curBlindCfg(devTitle) {
        const k = devTitle || "default";
        if (!sim.blindByDev[k]) sim.blindByDev[k] = getCal(k, o.currentBind);
        return sim.blindByDev[k];
      }

      function enrichPayload(sel, extraTest) {
        const modal = document.getElementById("mlrsCrystalPickerModal");
        const kind = modal ? detectServiceKind(modal) : "generic";
        const out = Object.assign({}, sel, extraTest || {});
        if (kind === "blind") {
          const bc = curBlindCfg(out.deviceName);
          saveCal(out.deviceName, bc);
          out.animStyle = bc.blindStyle;
          out.blindConfig = {
            blindStyle: bc.blindStyle,
            motorType: bc.motorType,
            upSec: Number(bc.upSec) || 18,
            downSec: Number(bc.downSec) || 16,
            tiltSec: Number(bc.tiltSec) || 1.6,
            venSubMode: bc.venSubMode || "lift"
          };
          const isTiltChan = (bc.blindStyle === "venetian" && bc.venSubMode === "tilt") || bc.blindStyle === "plantation";
          if (isTiltChan) out.controlId = "tilt_position";
          if (!o.supportsSlider) {
            out.blindPulseCmd = bc.pulseCmd || "cycle";
            const cmdMap = {
              up: "\u25B2 UP", stop: "\u25A0 STOP", down: "\u25BC DOWN", cycle: "\u21C5 Up/Stop/Down",
              tilt_open: "\u2600\uFE0F Tilt Open 50%", tilt_close_dn: "\u25BC Tilt Shut", tilt_close_up: "\u25B2 Tilt Shut Up", tilt_cycle: "\u21C5 Tilt Cycle"
            };
            out.summary = (cmdMap[out.blindPulseCmd] || "\u25B2 UP") + " [" + bc.blindStyle + "]";
          } else {
            const dirTxt = out.minVal + "% \u2192 " + out.maxVal + "%";
            const modeTag = isTiltChan ? "\uD83D\uDD04 Tilt " : "\u2195\uFE0F Lift ";
            out.summary = modeTag + dirTxt + (bc.motorType === "timed_rf" ? (" (" + bc.upSec + "s\u25B2/" + bc.downSec + "s\u25BC)") : "");
          }
          out.autoBindBlindZone = Boolean(bc.autoBindZone);
        }
        return out;
      }

      o.onTestRule = async (sel) => {
        if (typeof origTest !== "function") return;
        const bc = curBlindCfg(sel.deviceName);
        const activePct = ((bc.blindStyle === "venetian" && bc.venSubMode === "tilt") || bc.blindStyle === "plantation") ? Math.round(sim.targetTilt) : Math.round(sim.targetLift);
        const p = enrichPayload(sel, sel.__directBlindCmd ? { blindDirectCmd: sel.__directBlindCmd } : { testPct: activePct });
        return await origTest(p);
      };

      o.onApply = async (sel) => {
        const p = enrichPayload(sel);
        if (typeof origApply === "function") await origApply(p);
        if (p.autoBindBlindZone && typeof global.__mbxAutoBindBlindZone === "function") {
          try { await global.__mbxAutoBindBlindZone(p, o); } catch (_) {}
        }
      };

      const res = prevPicker.call(this, o);
      const modal = document.getElementById("mlrsCrystalPickerModal");
      if (!modal) return res;

      let debounceT = null;

      function startStagePhysicsLoop(card, bc) {
        cancelAnimationFrame(sim.rafId);
        sim.lastTs = performance.now();
        const tick = (now) => {
          if (!document.body.contains(card)) return;
          const dt = Math.min(0.1, (now - sim.lastTs) / 1000);
          sim.lastTs = now;
          let dirty = false;

          // Smooth Lift Travel at Calibrated Up/Down Speed!
          if (sim.movingDir !== 0) {
            const rate = 100 / Math.max(1, sim.movingDir > 0 ? bc.upSec : bc.downSec);
            sim.liftPct = Math.max(0, Math.min(100, sim.liftPct + sim.movingDir * rate * dt));
            sim.targetLift = sim.liftPct;
            // Real Friction-Clutch Venetian Physics: reversing direction pitches slats first!
            if (bc.blindStyle === "venetian") {
              const tiltRate = 100 / Math.max(0.4, bc.tiltSec || 1.6);
              sim.tiltPct = Math.max(0, Math.min(100, sim.tiltPct + sim.movingDir * tiltRate * dt));
              sim.targetTilt = sim.tiltPct;
            }
            if (sim.liftPct <= 0 || sim.liftPct >= 100) sim.movingDir = 0;
            dirty = true;
          } else {
            if (Math.abs(sim.targetLift - sim.liftPct) > 0.25) {
              const dir = sim.targetLift > sim.liftPct ? 1 : -1;
              const speedFactor = bc.motorType === "timed_rf" ? (100 / Math.max(1.5, dir > 0 ? bc.upSec : bc.downSec)) * 2.2 : 140;
              const step = dir * speedFactor * dt;
              sim.liftPct = Math.abs(sim.targetLift - sim.liftPct) <= Math.abs(step) ? sim.targetLift : (sim.liftPct + step);
              dirty = true;
            }
            if (Math.abs(sim.targetTilt - sim.tiltPct) > 0.25) {
              const dirT = sim.targetTilt > sim.tiltPct ? 1 : -1;
              const stepT = dirT * (100 / Math.max(0.4, bc.tiltSec || 1.6)) * dt * 1.4;
              sim.tiltPct = Math.abs(sim.targetTilt - sim.tiltPct) <= Math.abs(stepT) ? sim.targetTilt : (sim.tiltPct + stepT);
              dirty = true;
            }
          }

          if (dirty) {
            const mount = card.querySelector(".mbx-stage-svg-host");
            if (mount) mount.innerHTML = renderWindowStageSvg(bc.blindStyle, sim.liftPct, sim.tiltPct);
            const hudL = card.querySelector(".mbx-hud-lift");
            if (hudL) hudL.textContent = Math.round(sim.liftPct) + "%";
            const hudT = card.querySelector(".mbx-hud-tilt");
            if (hudT) {
              const deg = Math.round(((sim.tiltPct - 50) / 50) * 85);
              hudT.textContent = Math.round(sim.tiltPct) + "% (" + (deg === 0 ? "0\u00b0 Open" : (deg > 0 ? "+" + deg + "\u00b0" : deg + "\u00b0")) + ")";
            }
            const rngL = card.querySelector(".mbx-rng-lift");
            if (rngL && document.activeElement !== rngL) rngL.value = String(Math.round(sim.liftPct));
            const rngT = card.querySelector(".mbx-rng-tilt");
            if (rngT && document.activeElement !== rngT) rngT.value = String(Math.round(sim.tiltPct));
          }
          sim.rafId = requestAnimationFrame(tick);
        };
        sim.rafId = requestAnimationFrame(tick);
      }

      const injectAdaptiveCard = () => {
        const right = modal.querySelector(".cp-right");
        if (!right) return;
        const kind = detectServiceKind(modal);
        const devTitle = getSelectedDevTitle(modal) || "Blind";
        const bc = curBlindCfg(devTitle);
        const sig = kind + "::" + devTitle + "::" + bc.blindStyle + "::" + bc.motorType + "::" + bc.venSubMode + "::" + (o.supportsSlider ? "S" : "B");

        const existing = right.querySelector(".mbx-service-adaptive-card");
        if (existing && existing.getAttribute("data-sig") === sig) return;
        if (existing) existing.remove();

        right.querySelectorAll(".mode-card").forEach((mc) => {
          const bmode = mc.getAttribute("data-cp-bmode");
          mc.style.display = (kind === "blind" && o.supportsSlider && (bmode === "step_cycle" || bmode === "preset_jump")) ? "none" : "";
        });

        const t = L();
        const card = document.createElement("div");
        card.className = "mbx-service-adaptive-card";
        card.setAttribute("data-sig", sig);
        card.style.cssText = "padding:11px 13px;border-radius:13px;background:radial-gradient(130% 130% at 10% 0%,rgba(14,165,233,0.13),rgba(255,255,255,0.98) 65%);border:1.5px solid rgba(14,165,233,0.48);border-bottom:2px solid #0369a1;box-shadow:0 6px 16px -4px rgba(2,132,199,0.16),inset 0 1px 0 #fff;display:flex;flex-direction:column;gap:9px;";

        if (kind === "blind") {
          const isTimed = bc.motorType === "timed_rf";
          const isVen   = bc.blindStyle === "venetian";
          const isPlant = bc.blindStyle === "plantation";
          const hasTilt = isVen || isPlant;
          const isTiltActive = (isVen && bc.venSubMode === "tilt") || isPlant;

          card.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">' +
              '<span style="font-size:11.5px;font-weight:900;color:#0c4a6e">' + t.blindHdr + '</span>' +
              '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
                [["roller", t.styleRoller], ["venetian", t.styleVenetian], ["plantation", t.stylePlantation], ["curtain", t.styleCurtain]].map(([stId, stLbl]) =>
                  '<button type="button" class="cp-pill ' + (bc.blindStyle === stId ? "active" : "") + '" data-bstyle="' + stId + '" style="padding:3px 8px!important;font-size:10.5px!important">' + stLbl + '</button>'
                ).join("") +
              '</div>' +
            '</div>' +

            // Live Architectural Window Graphic + Interactive Lift & Tilt Scrubber Stage!
            '<div style="display:flex;gap:11px;align-items:stretch;padding:9px 10px;border-radius:11px;background:linear-gradient(180deg,#f8fafc,#f1f5f9);border:1px solid rgba(148,163,184,0.38)">' +
              '<div class="mbx-stage-svg-host">' + renderWindowStageSvg(bc.blindStyle, sim.liftPct, sim.tiltPct) + '</div>' +
              '<div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-width:0">' +
                // Pulse Buttons: UP | STOP | DOWN (+ Open Slats 50% for Venetian/Plantation)
                '<div style="display:flex;gap:5px">' +
                  (!isPlant ? '<button type="button" class="cp-pill" data-bact="up" style="flex:1;padding:4px 6px!important;font-size:10.5px!important;text-align:center;color:#0f766e!important">\u25B2 UP</button>' : '') +
                  '<button type="button" class="cp-pill" data-bact="stop" style="flex:1;padding:4px 6px!important;font-size:10.5px!important;text-align:center;border-color:#f59e0b!important;color:#b45309!important">\u25A0 STOP</button>' +
                  (!isPlant ? '<button type="button" class="cp-pill" data-bact="down" style="flex:1;padding:4px 6px!important;font-size:10.5px!important;text-align:center;color:#0369a1!important">\u25BC DOWN</button>' : '') +
                  (hasTilt ? '<button type="button" class="cp-pill" data-bact="tilt50" style="flex:1;padding:4px 6px!important;font-size:10.5px!important;text-align:center">\u2600\uFE0F 50%</button>' : '') +
                '</div>' +

                // Slider 1: Vertical Lift Height (for Roller, Venetian & Curtain)
                (!isPlant ? (
                  '<div>' +
                    '<div style="display:flex;justify-content:space-between;font-size:10.5px;font-weight:800;color:#334155;margin-bottom:2px">' +
                      '<span>\u2195\uFE0F ' + t.liftLbl + '</span><span class="mbx-hud-lift" style="color:#0369a1">' + Math.round(sim.liftPct) + '%</span>' +
                    '</div>' +
                    '<div style="display:flex;align-items:center;gap:5px">' +
                      '<input type="range" min="0" max="100" value="' + Math.round(sim.liftPct) + '" class="mbx-rng-lift" style="flex:1;accent-color:#0369a1;cursor:pointer;height:5px"/>' +
                      [0, 50, 100].map((p) => '<button type="button" class="cp-pill" data-qlift="' + p + '" style="padding:1px 5px!important;font-size:9.5px!important">' + p + '%</button>').join("") +
                    '</div>' +
                  '</div>'
                ) : '') +

                // Slider 2: Slat / Louver Pitch Angle (for Venetian & Plantation Shutters!)
                (hasTilt ? (
                  '<div>' +
                    '<div style="display:flex;justify-content:space-between;font-size:10.5px;font-weight:800;color:#0f766e;margin-bottom:2px">' +
                      '<span>\uD83D\uDD04 ' + t.tiltLbl + '</span><span class="mbx-hud-tilt" style="color:#0d9488">' + Math.round(sim.tiltPct) + '% (0\u00b0 Open)</span>' +
                    '</div>' +
                    '<div style="display:flex;align-items:center;gap:5px">' +
                      '<input type="range" min="0" max="100" value="' + Math.round(sim.tiltPct) + '" class="mbx-rng-tilt" style="flex:1;accent-color:#0d9488;cursor:pointer;height:5px"/>' +
                      [[0, "\u25BC0%"], [50, "\u260050%"], [100, "\u25B2100%"]].map(([p, lbl]) => '<button type="button" class="cp-pill" data-qtilt="' + p + '" style="padding:1px 5px!important;font-size:9.5px!important">' + lbl + '</button>').join("") +
                    '</div>' +
                  '</div>'
                ) : '') +
              '</div>' +
            '</div>' +

            // Dual-Mode Selector specifically for Venetian Blinds (Mode A: Vertical Lift vs Mode B: Slat Open/Close)
            (isVen ? (
              '<div><div style="font-size:10.5px;font-weight:800;color:#475569;margin-bottom:4px">' + t.venModeHdr + '</div>' +
              '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
                '<button type="button" class="cp-pill ' + (bc.venSubMode !== "tilt" ? "active" : "") + '" data-vsub="lift" style="text-align:center;padding:5px 8px!important">' + t.venLiftMode + '</button>' +
                '<button type="button" class="cp-pill ' + (bc.venSubMode === "tilt" ? "active" : "") + '" data-vsub="tilt" style="text-align:center;padding:5px 8px!important">' + t.venTiltMode + '</button>' +
              '</div></div>'
            ) : '') +

            // Motor Drive Mode (Timed Broadlink RF vs Native %) & Calibration Seconds
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
              '<button type="button" class="cp-pill ' + (isTimed ? "active" : "") + '" data-bmtype="timed_rf" style="text-align:center;padding:5px 8px!important;font-size:10.5px!important">' + t.modeTimed + '</button>' +
              '<button type="button" class="cp-pill ' + (!isTimed ? "active" : "") + '" data-bmtype="native_pos" style="text-align:center;padding:5px 8px!important;font-size:10.5px!important">' + t.modeNative + '</button>' +
            '</div>' +
            (isTimed ? (
              '<div style="display:grid;grid-template-columns:' + (hasTilt ? "1fr 1fr 0.9fr" : "1fr 1fr") + ';gap:7px;padding:7px 9px;border-radius:10px;background:rgba(241,245,249,0.85);border:1px solid rgba(148,163,184,0.32)">' +
                '<div><label style="font-size:10px;font-weight:800;color:#0f766e;display:block;margin-bottom:2px">' + t.upSec + '</label>' +
                  '<div style="display:flex;gap:4px"><input type="number" step="0.5" min="1" max="180" class="mbx-up-sec" value="' + bc.upSec + '" style="width:56px;padding:4px 6px;font-weight:800;font-size:12px"/><button type="button" class="cp-pill mbx-watch-up" style="flex:1;padding:3px 5px!important;font-size:10px!important">' + t.watchUp + '</button></div></div>' +
                '<div><label style="font-size:10px;font-weight:800;color:#0369a1;display:block;margin-bottom:2px">' + t.dnSec + '</label>' +
                  '<div style="display:flex;gap:4px"><input type="number" step="0.5" min="1" max="180" class="mbx-dn-sec" value="' + bc.downSec + '" style="width:56px;padding:4px 6px;font-weight:800;font-size:12px"/><button type="button" class="cp-pill mbx-watch-dn" style="flex:1;padding:3px 5px!important;font-size:10px!important">' + t.watchDn + '</button></div></div>' +
                (hasTilt ? ('<div><label style="font-size:10px;font-weight:800;color:#0d9488;display:block;margin-bottom:2px">' + t.tiltSec + '</label>' +
                  '<input type="number" step="0.1" min="0.3" max="15" class="mbx-tilt-sec" value="' + bc.tiltSec + '" style="width:100%;padding:4px 6px;font-weight:800;font-size:12px"/></div>') : '') +
              '</div>'
            ) : '') +

            // Button Action Selector (when editing ON / OFF / W / M button rather than a slider!)
            (!o.supportsSlider ? (
              '<div><div style="font-size:10.5px;font-weight:800;color:#475569;margin-bottom:4px">' + t.btnCmdHdr + '</div>' +
              '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px">' +
                ((isTiltActive
                  ? [["tilt_open", t.tiltOpen], ["tilt_close_dn", t.tiltCloseDn], ["tilt_close_up", t.tiltCloseUp], ["tilt_cycle", t.tiltCycle]]
                  : [["up", t.cmdUp], ["stop", t.cmdStop], ["down", t.cmdDn], ["cycle", t.cmdTog]]
                ).map(([k, lbl]) => '<button type="button" class="cp-pill ' + (bc.pulseCmd === k ? "active" : "") + '" data-bpulse="' + k + '" style="padding:4px 5px!important;font-size:10px!important;text-align:center">' + lbl + '</button>').join("")) +
              '</div></div>'
            ) : '') +

            '<label style="display:flex;align-items:center;gap:7px;font-size:11px;font-weight:800;color:#0f766e;cursor:pointer">' +
              '<input type="checkbox" class="mbx-autobind-zone" ' + (bc.autoBindZone ? "checked" : "") + '/> <span>' + t.autoZone + '</span>' +
            '</label>';

          const anchor = right.children[1] || right.firstChild;
          right.insertBefore(card, anchor.nextSibling);
          startStagePhysicsLoop(card, bc);

          // Style switcher (syncs with Step 4 Animation FX pill too!)
          card.querySelectorAll("[data-bstyle]").forEach((b) => {
            b.onclick = () => {
              bc.blindStyle = b.getAttribute("data-bstyle");
              saveCal(devTitle, bc);
              const animPill = right.querySelector('[data-cp-anim="' + bc.blindStyle + '"]');
              if (animPill) animPill.click();
              card.removeAttribute("data-sig");
              injectAdaptiveCard();
            };
          });

          // Venetian Lift vs Tilt Mode switcher (syncs with Step 2 Control Interface pill!)
          card.querySelectorAll("[data-vsub]").forEach((b) => {
            b.onclick = () => {
              bc.venSubMode = b.getAttribute("data-vsub");
              const ctrlPill = right.querySelector('[data-cp-ctrl="' + (bc.venSubMode === "tilt" ? "tilt_position" : "position") + '"]');
              if (ctrlPill) ctrlPill.click();
              card.removeAttribute("data-sig");
              injectAdaptiveCard();
            };
          });

          card.querySelectorAll("[data-bmtype]").forEach((b) => {
            b.onclick = () => { bc.motorType = b.getAttribute("data-bmtype"); saveCal(devTitle, bc); card.removeAttribute("data-sig"); injectAdaptiveCard(); };
          });

          const upInp = card.querySelector(".mbx-up-sec"), dnInp = card.querySelector(".mbx-dn-sec"), tlInp = card.querySelector(".mbx-tilt-sec");
          if (upInp) upInp.onchange = (e) => { bc.upSec = Math.max(1, Number(e.target.value) || 18); saveCal(devTitle, bc); };
          if (dnInp) dnInp.onchange = (e) => { bc.downSec = Math.max(1, Number(e.target.value) || 16); saveCal(devTitle, bc); };
          if (tlInp) tlInp.onchange = (e) => { bc.tiltSec = Math.max(0.3, Number(e.target.value) || 1.6); saveCal(devTitle, bc); };

          const fireDirect = (cmd) => {
            const tb = modal.querySelector("#cpTestLiveBtn");
            if (!tb) return;
            const curFn = o.onTestRule;
            o.onTestRule = async (s) => origTest && origTest(enrichPayload(s, { blindDirectCmd: cmd }));
            tb.click();
            setTimeout(() => { o.onTestRule = curFn; }, 80);
          };

          // Live Stage Pulse Buttons (UP / STOP / DOWN / 50% Open Slats) animate the SVG stage AND fire hardware!
          card.querySelectorAll("[data-bact]").forEach((b) => {
            b.onclick = () => {
              const act = b.getAttribute("data-bact");
              if (act === "up") { sim.movingDir = 1; fireDirect("up"); }
              else if (act === "down") { sim.movingDir = -1; fireDirect("down"); }
              else if (act === "stop") { sim.movingDir = 0; sim.targetLift = sim.liftPct; sim.targetTilt = sim.tiltPct; fireDirect("stop"); }
              else if (act === "tilt50") { sim.movingDir = 0; sim.targetTilt = 50; fireDirect("tilt_open"); }
            };
          });

          const bindStopwatch = (btnSel, inpEl, dirCmd, prop) => {
            const wb = card.querySelector(btnSel);
            if (!wb || !inpEl) return;
            let t0 = 0;
            wb.addEventListener("pointerdown", (ev) => {
              ev.preventDefault();
              t0 = performance.now();
              wb.textContent = t.timingNow;
              sim.movingDir = dirCmd === "up" ? 1 : -1;
              fireDirect(dirCmd);
            });
            window.addEventListener("pointerup", () => {
              if (!t0) return;
              const sec = Math.max(1, Math.round(((performance.now() - t0) / 1000) * 2) / 2);
              t0 = 0; sim.movingDir = 0;
              bc[prop] = sec; inpEl.value = String(sec); saveCal(devTitle, bc);
              wb.textContent = prop === "upSec" ? t.watchUp : t.watchDn;
              fireDirect("stop");
            });
          };
          bindStopwatch(".mbx-watch-up", upInp, "up", "upSec");
          bindStopwatch(".mbx-watch-dn", dnInp, "down", "downSec");

          // Lift & Tilt Scrubbers
          const rngL = card.querySelector(".mbx-rng-lift");
          const setLift = (val, imm) => {
            sim.movingDir = 0; sim.targetLift = Number(val);
            clearTimeout(debounceT);
            debounceT = setTimeout(() => { bc.venSubMode = "lift"; const tb = modal.querySelector("#cpTestLiveBtn"); if (tb) tb.click(); }, imm ? 15 : 220);
          };
          if (rngL) rngL.addEventListener("input", (e) => setLift(e.target.value, false));
          card.querySelectorAll("[data-qlift]").forEach((b) => { b.onclick = () => setLift(b.getAttribute("data-qlift"), true); });

          const rngT = card.querySelector(".mbx-rng-tilt");
          const setTilt = (val, imm) => {
            sim.movingDir = 0; sim.targetTilt = Number(val);
            clearTimeout(debounceT);
            debounceT = setTimeout(() => { if (isVen) bc.venSubMode = "tilt"; const tb = modal.querySelector("#cpTestLiveBtn"); if (tb) tb.click(); }, imm ? 15 : 220);
          };
          if (rngT) rngT.addEventListener("input", (e) => setTilt(e.target.value, false));
          card.querySelectorAll("[data-qtilt]").forEach((b) => { b.onclick = () => setTilt(b.getAttribute("data-qtilt"), true); });

          card.querySelectorAll("[data-bpulse]").forEach((b) => {
            b.onclick = () => {
              bc.pulseCmd = b.getAttribute("data-bpulse");
              card.querySelectorAll("[data-bpulse]").forEach((x) => x.classList.toggle("active", x === b));
            };
          });
          const az = card.querySelector(".mbx-autobind-zone");
          if (az) az.onchange = (e) => { bc.autoBindZone = e.target.checked; };

        } else if (kind === "fan" || kind === "ac" || kind === "light") {
          let hdr = t.lightHdr, extraHtml = "";
          if (kind === "fan") {
            hdr = t.fanHdr;
            extraHtml = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<span style="font-size:11px;font-weight:700">' + t.fanGears + '</span>' +
              '<div style="display:flex;gap:4px">' + [3, 4, 6, 10].map((g) => '<button type="button" class="cp-pill ' + (sim.fanGears === g ? "active" : "") + '" data-fgear="' + g + '" style="padding:3px 9px!important">' + g + '-Speed</button>').join("") + '</div></div>';
          } else if (kind === "ac") {
            hdr = t.acHdr;
            extraHtml = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<span style="font-size:11px;font-weight:700">' + t.acStep + '</span>' +
              '<div style="display:flex;gap:5px">' + [0.5, 1].map((s) => '<button type="button" class="cp-pill ' + (sim.acStep === s ? "active" : "") + '" data-acstp="' + s + '" style="padding:3px 9px!important">' + s + '\u00b0C</button>').join("") + '</div></div>';
          } else {
            extraHtml = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
              '<span style="font-size:11px;font-weight:700">' + t.lightMin + '</span>' +
              '<div style="display:flex;gap:4px">' + [1, 3, 5, 10].map((f) => '<button type="button" class="cp-pill ' + (sim.lightFloor === f ? "active" : "") + '" data-lfloor="' + f + '" style="padding:3px 8px!important">' + f + '%</button>').join("") + '</div></div>';
          }
          card.innerHTML =
            '<div style="font-size:11.5px;font-weight:900;color:#0c4a6e">' + hdr + '</div>' + extraHtml +
            '<div style="display:flex;align-items:center;gap:7px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.25)">' +
              '<span class="mbx-gen-rd" style="font-size:10.5px;font-weight:800;color:#0369a1;min-width:68px">' + t.scrubLbl + ': ' + sim.genPct + '%</span>' +
              '<input type="range" min="0" max="100" value="' + sim.genPct + '" class="mbx-gen-rng" style="flex:1;accent-color:#0369a1;cursor:pointer"/>' +
              [0, 50, 100].map((p) => '<button type="button" class="cp-pill" data-gpct="' + p + '" style="padding:2px 7px!important;font-size:10px!important">' + p + '%</button>').join("") +
            '</div>';
          const anchor = right.children[1] || right.firstChild;
          right.insertBefore(card, anchor.nextSibling);

          card.querySelectorAll("[data-fgear]").forEach((b) => {
            b.onclick = () => {
              sim.fanGears = Number(b.getAttribute("data-fgear"));
              const stp = right.querySelector("#cpStepsInp");
              if (stp) { stp.value = String(sim.fanGears); stp.dispatchEvent(new Event("change")); }
              card.removeAttribute("data-sig"); injectAdaptiveCard();
            };
          });
          card.querySelectorAll("[data-acstp]").forEach((b) => { b.onclick = () => { sim.acStep = Number(b.getAttribute("data-acstp")); card.removeAttribute("data-sig"); injectAdaptiveCard(); }; });
          card.querySelectorAll("[data-lfloor]").forEach((b) => { b.onclick = () => { sim.lightFloor = Number(b.getAttribute("data-lfloor")); card.removeAttribute("data-sig"); injectAdaptiveCard(); }; });
          const gr = card.querySelector(".mbx-gen-rng"), gd = card.querySelector(".mbx-gen-rd");
          const fireGen = (p) => { sim.genPct = p; gr.value = String(p); gd.textContent = t.scrubLbl + ": " + p + "%"; clearTimeout(debounceT); debounceT = setTimeout(() => { const tb = modal.querySelector("#cpTestLiveBtn"); if (tb) tb.click(); }, 180); };
          gr.addEventListener("input", (e) => fireGen(Number(e.target.value)));
          card.querySelectorAll("[data-gpct]").forEach((b) => { b.onclick = () => fireGen(Number(b.getAttribute("data-gpct"))); });
        }
      };

      const obs = new MutationObserver(() => injectAdaptiveCard());
      obs.observe(modal, { childList: true, subtree: true });
      setTimeout(injectAdaptiveCard, 65);
      return res;
    };
  }

  hookAdaptiveDeck();
  document.addEventListener("DOMContentLoaded", hookAdaptiveDeck);
  setTimeout(hookAdaptiveDeck, 240);
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_SERVICE_ADAPTIVE_DECK_V1_END === */

/* === MBX_STAGE_PEEL_AND_GLOW_SHOWCASE_V1_START === */
(function initMbxStagePeelAndGlow(global) {
  const TXT = {
    en:     { peel: "\uD83E\uDE79 Peel", demo: "Peel Demo", glow: "\uD83C\uDF19 Night Glow", bare: "Bare Hardware Underneath", nightHint: "\u2728 Strontium-Aluminate Darkroom Glow Active" },
    zhHans: { peel: "\uD83E\uDE79 \u63ed\u819c\u900f\u89c6", demo: "\u81ea\u52a8\u63ed\u819c", glow: "\uD83C\uDF19 \u591c\u5149\u6a21\u5f0f", bare: "\u5e95\u5c42\u539f\u5382\u9762\u677f", nightHint: "\u2728 \u9536\u94dd\u9178\u76d0\u591c\u5149\u6697\u5ba4\u9884\u89c8\u5df2\u5f00\u542f" },
    zhHant: { peel: "\uD83E\uDE79 \u63ed\u819c\u900f\u8996", demo: "\u81ea\u52d5\u63ed\u819c", glow: "\uD83C\uDF19 \u591c\u5149\u6a21\u5f0f", bare: "\u5e95\u5c64\u539f\u5ee0\u9762\u677f", nightHint: "\u2728 \u9376\u92c1\u9178\u9e7d\u591c\u5149\u6697\u5ba4\u9810\u89bd\u5df2\u958b\u555f" }
  };
  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? TXT.en : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? TXT.zhHant : TXT.zhHans);
  }

  let glowOn = false;
  let peelPct = 0;
  let peelAnimId = 0;

  function ensureGlowCss() {
    if (document.getElementById("mbx-stage-peel-glow-css")) return;
    const s = document.createElement("style");
    s.id = "mbx-stage-peel-glow-css";
    s.textContent = `
      .shwb-stage.mbx-night-glow {
        background: radial-gradient(circle at 50% 42%, #071a1e 0%, #030712 78%) !important;
        border-color: rgba(45,212,191,0.45) !important;
        box-shadow: 0 18px 42px rgba(2,6,23,0.75), inset 0 0 28px rgba(45,212,191,0.16) !important;
        color: #ccfbf1 !important;
      }
      .shwb-stage.mbx-night-glow #wbStageMount svg {
        filter: brightness(0.88) contrast(1.22) drop-shadow(0 0 8px rgba(74,222,128,0.62)) drop-shadow(0 0 18px rgba(45,212,191,0.38)) !important;
      }
      .shwb-stage.mbx-night-glow #wbStageMount svg text,
      .shwb-stage.mbx-night-glow #wbStageMount svg [stroke]:not([stroke="none"]) {
        filter: drop-shadow(0 0 4px rgba(110,231,183,0.92));
      }
      .mbx-showcase-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;
        width: 100%; padding: 6px 9px; margin: 2px 0 4px; border-radius: 10px;
        background: linear-gradient(180deg, rgba(255,255,255,0.92), rgba(241,245,249,0.88));
        border: 1px solid rgba(148,163,184,0.36); box-shadow: inset 0 1px 0 #fff;
      }
      .shwb-stage.mbx-night-glow .mbx-showcase-bar {
        background: rgba(15,23,42,0.86); border-color: rgba(45,212,191,0.4); color: #99f6e4;
        box-shadow: 0 0 14px rgba(45,212,191,0.18);
      }
      .mbx-peel-stack { position: relative; display: inline-grid; place-items: center; width: 100%; }
      .mbx-peel-bare, .mbx-peel-top { grid-area: 1 / 1; width: 100%; display: flex; justify-content: center; align-items: center; }
      .mbx-peel-bare { opacity: 0.96; filter: saturate(0.92); }
      .mbx-peel-curl {
        grid-area: 1 / 1; pointer-events: none; width: 100%; height: 100%; z-index: 5;
        transition: opacity 0.15s ease;
      }
    `;
    (document.head || document.documentElement).appendChild(s);
  }

  function buildBareFactorySvg(topSvgEl) {
    // Synthesize bare factory hardware look beneath custom overlay (strips custom user labels/icons & colored stencil skin to reveal clean capacitive glass/pads!)
    const clone = topSvgEl.cloneNode(true);
    clone.querySelectorAll("text").forEach((tx) => {
      const s = (tx.textContent || "").trim();
      if (s.length > 3 && !/^(ON|OFF|M|W|S\+|S-|1|2|3|4|5|6|7|8|Z\d|\d+)$/i.test(s)) {
        tx.textContent = "";
      }
    });
    clone.style.filter = "grayscale(0.85) contrast(1.08) brightness(1.04)";
    return clone;
  }

  function applyPeelVisual(stage, mount, pct) {
    peelPct = Math.max(0, Math.min(100, Number(pct) || 0));
    let stack = mount.querySelector(".mbx-peel-stack");
    const rawSvg = mount.querySelector(":scope > svg") || (stack && stack.querySelector(".mbx-peel-top svg"));
    if (!rawSvg) return;

    if (!stack && peelPct > 0) {
      stack = document.createElement("div");
      stack.className = "mbx-peel-stack";
      const bareDiv = document.createElement("div");
      bareDiv.className = "mbx-peel-bare";
      bareDiv.appendChild(buildBareFactorySvg(rawSvg));
      const topDiv = document.createElement("div");
      topDiv.className = "mbx-peel-top";
      topDiv.appendChild(rawSvg);
      const curlDiv = document.createElement("div");
      curlDiv.className = "mbx-peel-curl";
      stack.appendChild(bareDiv);
      stack.appendChild(topDiv);
      stack.appendChild(curlDiv);
      mount.innerHTML = "";
      mount.appendChild(stack);
    }

    if (stack) {
      const topDiv = stack.querySelector(".mbx-peel-top");
      const curlDiv = stack.querySelector(".mbx-peel-curl");
      // Diagonal corner peel from top-right down to bottom-left!
      const cut = peelPct * 1.45;
      if (peelPct <= 0.5) {
        topDiv.style.clipPath = "none";
        curlDiv.style.background = "none";
      } else {
        const ax = Math.max(0, 100 - cut);
        const by = Math.min(100, cut);
        topDiv.style.clipPath = `polygon(0% 0%, ${ax}% 0%, 100% ${by}%, 100% 100%, 0% 100%)`;
        curlDiv.style.background = `linear-gradient(225deg, transparent ${Math.max(0, cut * 0.66 - 3)}%, rgba(255,255,255,0.82) ${cut * 0.66}%, rgba(14,165,233,0.28) ${cut * 0.66 + 2.5}%, rgba(15,23,42,0.22) ${cut * 0.66 + 4.5}%, transparent ${cut * 0.66 + 8}%)`;
      }
    }
    const rd = stage.querySelector(".mbx-peel-pct");
    if (rd) rd.textContent = Math.round(peelPct) + "%";
    const rng = stage.querySelector(".mbx-peel-rng");
    if (rng && document.activeElement !== rng) rng.value = String(Math.round(peelPct));
  }

  function enhanceStages() {
    ensureGlowCss();
    document.querySelectorAll(".shwb-stage").forEach((stage) => {
      const mount = stage.querySelector("#wbStageMount");
      if (!mount) return;
      stage.classList.toggle("mbx-night-glow", glowOn);

      if (!stage.querySelector(".mbx-showcase-bar")) {
        const t = L();
        const bar = document.createElement("div");
        bar.className = "mbx-showcase-bar";
        bar.innerHTML =
          '<div style="display:flex;align-items:center;gap:5px;flex:1;min-width:135px">' +
            '<button type="button" class="shwb-btn mbx-peel-demo-btn" style="padding:3px 8px!important;font-size:10.5px!important">' + t.peel + '</button>' +
            '<input type="range" min="0" max="100" value="' + Math.round(peelPct) + '" class="mbx-peel-rng" style="flex:1;min-width:55px;accent-color:#0369a1;cursor:pointer;height:5px"/>' +
            '<span class="mbx-peel-pct" style="font-size:10px;font-weight:800;min-width:28px;text-align:right">' + Math.round(peelPct) + '%</span>' +
          '</div>' +
          '<button type="button" class="shwb-btn mbx-glow-btn" style="padding:3px 9px!important;font-size:10.5px!important;' + (glowOn ? 'background:#0d9488!important;color:#fff!important;border-color:#2dd4bf!important' : '') + '">' + t.glow + '</button>';

        stage.insertBefore(bar, mount);

        const rng = bar.querySelector(".mbx-peel-rng");
        rng.addEventListener("input", (e) => {
          cancelAnimationFrame(peelAnimId);
          applyPeelVisual(stage, mount, Number(e.target.value));
        });

        // 1-Click Animated Peel Demo (0% -> 62% -> 0% or toggle) for showing off to friends!
        bar.querySelector(".mbx-peel-demo-btn").onclick = () => {
          cancelAnimationFrame(peelAnimId);
          const target = peelPct > 25 ? 0 : 62;
          const step = () => {
            const diff = target - peelPct;
            if (Math.abs(diff) < 1.2) { applyPeelVisual(stage, mount, target); return; }
            applyPeelVisual(stage, mount, peelPct + diff * 0.14);
            peelAnimId = requestAnimationFrame(step);
          };
          peelAnimId = requestAnimationFrame(step);
        };

        bar.querySelector(".mbx-glow-btn").onclick = (ev) => {
          glowOn = !glowOn;
          stage.classList.toggle("mbx-night-glow", glowOn);
          ev.currentTarget.style.cssText = "padding:3px 9px!important;font-size:10.5px!important;" + (glowOn ? "background:#0d9488!important;color:#fff!important;border-color:#2dd4bf!important" : "");
        };
      }
      if (peelPct > 0) applyPeelVisual(stage, mount, peelPct);
    });
  }

  if (typeof document !== "undefined") {
    new MutationObserver(() => enhanceStages()).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("DOMContentLoaded", enhanceStages);
    setTimeout(enhanceStages, 200);
  }
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_STAGE_PEEL_AND_GLOW_SHOWCASE_V1_END === */

/* === MBX_UX_CLARITY_ISOLATION_AND_ICONS_V1_START === */
(function initMbxUxClarityIsolationAndIcons(global) {
  const I18N = {
    en: {
      tab2Title: "2. Button & Slider Actions",
      tab2Sub: "Assign Devices & Functions",
      assignBtn: "Assign Action",
      editBtn: "Edit Action",
      modalTitle: "Assign Smart Device & Control Action",
      sniffPill: "\uD83D\uDCE1 Discovered RF",
      sniffDrawerHdr: "\uD83D\uDCE1 Passively Sniffed 2.4 GHz Remotes (Unclaimed)",
      sniffDrawerSub: "Your ESP32 Hub detected signals from these physical remotes nearby. Claim one to configure it, or hide stray neighbours.",
      claimBtn: "+ Claim Remote",
      hideBtn: "Hide",
      unhideAll: "Restore Hidden",
      expTpl: "\u2B07 Export Template",
      impTpl: "\u2B06 Import Template",
      impOk: "Template imported into this Studio!",
      litBannerTitle: "\uD83D\uDCA1 Lighting Studio Remote (Managed in ESP32 MiLight Hub)",
      litBannerSub: "This remote/stencil controls direct 2.4 GHz bulbs in Lighting Studio. Edit lighting zones there, or promote a copy into this Smart Home Studio.",
      openLitBtn: "\u2197 Open in Lighting Studio",
      promoteBtn: "\uD83D\uDE80 Promote Copy to Smart Home Studio",
      bulkImportBtn: "Bulk Import Alexa / Google Devices",
      bulkModalHdr: "Bulk Import & Tag Alexa / Google Smart Home Devices"
    },
    zhHans: {
      tab2Title: "2. \u6309\u952e\u4e0e\u6ed1\u6761\u52a8\u4f5c",
      tab2Sub: "\u5206\u914d\u8bbe\u5907\u4e0e\u63a7\u5236\u529f\u80fd",
      assignBtn: "\u5206\u914d\u52a8\u4f5c",
      editBtn: "\u7f16\u8f91\u52a8\u4f5c",
      modalTitle: "\u5206\u914d\u667a\u80fd\u8bbe\u5907\u4e0e\u63a7\u5236\u52a8\u4f5c",
      sniffPill: "\uD83D\uDCE1 \u53d1\u73b0\u7684\u5c04\u9891\u9065\u63a7",
      sniffDrawerHdr: "\uD83D\uDCE1 \u65e0\u7ebf\u55c5\u63a2\u5230\u7684 2.4 GHz \u7269\u7406\u9065\u63a7\u5668\uff08\u672a\u8ba4\u9886\uff09",
      sniffDrawerSub: "ESP32 \u7f51\u5173\u6355\u83b7\u5230\u4ee5\u4e0b\u9644\u8fd1\u9065\u63a7\u5668\u7684\u6309\u952e\u4fe1\u53f7\u3002\u70b9\u51fb\u201c\u8ba4\u9886\u201d\u52a0\u5165\u5de5\u4f5c\u53f0\uff0c\u6216\u9690\u85cf\u65e0\u5173\u9065\u63a7\u3002",
      claimBtn: "+ \u8ba4\u9886\u9065\u63a7\u5668",
      hideBtn: "\u9690\u85cf",
      unhideAll: "\u6062\u590d\u5df2\u9690\u85cf",
      expTpl: "\u2B07 \u5bfc\u51fa\u6a21\u677f",
      impTpl: "\u2B06 \u5bfc\u5165\u6a21\u677f",
      impOk: "\u6a21\u677f\u5df2\u5bfc\u5165\u5f53\u524d\u5de5\u4f5c\u5ba4\uff01",
      litBannerTitle: "\uD83D\uDCA1 \u706f\u5149\u5de5\u4f5c\u5ba4\u9065\u63a7\u5668\uff08\u7531 ESP32 \u706f\u5149\u7f51\u5173\u7ba1\u7406\uff09",
      litBannerSub: "\u8be5\u9065\u63a7/\u8d34\u819c\u96b6\u5c5e\u706f\u5149\u5de5\u4f5c\u5ba4\u3002\u5982\u9700\u4fee\u6539\u706f\u5177\u5206\u7ec4\u8bf7\u8fd4\u56de\u706f\u5149\u5de5\u4f5c\u5ba4\uff0c\u6216\u5c06\u5176\u5347\u7ea7\u590d\u5236\u4e3a\u667a\u80fd\u5bb6\u5c45\u9065\u63a7\u9762\u677f\u3002",
      openLitBtn: "\u2197 \u524d\u5f80\u706f\u5149\u5de5\u4f5c\u5ba4\u7f16\u8f91",
      promoteBtn: "\uD83D\uDE80 \u5347\u7ea7\u4e3a\u667a\u80fd\u5bb6\u5c45\u9065\u63a7\u5668",
      bulkImportBtn: "\u6279\u91cf\u5bfc\u5165 Alexa / Google \u8bbe\u5907",
      bulkModalHdr: "\u6279\u91cf\u5bfc\u5165\u4e0e\u540c\u6b65 Alexa / Google \u667a\u80fd\u5bb6\u5c45\u8bbe\u5907"
    },
    zhHant: {
      tab2Title: "2. \u6309\u9375\u8207\u6ed1\u689d\u52d5\u4f5c",
      tab2Sub: "\u5206\u914d\u8a2d\u5099\u8207\u63a7\u5236\u529f\u80fd",
      assignBtn: "\u5206\u914d\u52d5\u4f5c",
      editBtn: "\u7de8\u8f2f\u52d5\u4f5c",
      modalTitle: "\u5206\u914d\u667a\u6167\u8a2d\u5099\u8207\u63a7\u5236\u52d5\u4f5c",
      sniffPill: "\uD83D\uDCE1 \u767c\u73fe\u7684\u5c04\u983b\u9059\u63a7",
      sniffDrawerHdr: "\uD83D\uDCE1 \u7121\u7dda\u55c5\u63a2\u5230\u7684 2.4 GHz \u5be6\u9ad4\u9059\u63a7\u5668\uff08\u672a\u8a8d\u9818\uff09",
      sniffDrawerSub: "ESP32 \u7db2\u95dc\u5075\u6e2c\u5230\u9644\u8fd1\u9059\u63a7\u5668\u7684\u6309\u9375\u8a0a\u865f\u3002\u9ede\u64ca\u300c\u8a8d\u9818\u300d\u52a0\u5165\u5de5\u4f5c\u53f0\uff0c\u6216\u96b1\u85cf\u7121\u95dc\u9059\u63a7\u3002",
      claimBtn: "+ \u8a8d\u9818\u9059\u63a7\u5668",
      hideBtn: "\u96b1\u85cf",
      unhideAll: "\u6062\u5fa9\u5df2\u96b1\u85cf",
      expTpl: "\u2B07 \u532f\u51fa\u7bc4\u672c",
      impTpl: "\u2B06 \u532f\u5165\u7bc4\u672c",
      impOk: "\u7bc4\u672c\u5df2\u532f\u5165\u76ee\u524d\u5de5\u4f5c\u5ba4\uff01",
      litBannerTitle: "\uD83D\uDCA1 \u71c8\u5149\u5de5\u4f5c\u5ba4\u9059\u63a7\u5668\uff08\u7531 ESP32 \u71c8\u5149\u7db2\u95dc\u7ba1\u7406\uff09",
      litBannerSub: "\u6b64\u9059\u63a7/\u8cbc\u819c\u96b8\u5c6c\u71c8\u5149\u5de5\u4f5c\u5ba4\u3002\u8acb\u8fd4\u56de\u71c8\u5149\u5de5\u4f5c\u5ba4\u7de8\u8f2f\u71c8\u5177\u5206\u7fa4\uff0c\u6216\u5c07\u5176\u5347\u7d1a\u70ba\u667a\u6167\u5bb6\u5c45\u9059\u63a7\u9762\u677f\u3002",
      openLitBtn: "\u2197 \u524d\u5f80\u71c8\u5149\u5de5\u4f5c\u5ba4\u7de8\u8f2f",
      promoteBtn: "\uD83D\uDE80 \u5347\u7d1a\u70ba\u667a\u6167\u5bb6\u5c45\u9059\u63a7\u5668",
      bulkImportBtn: "\u6279\u6b21\u532f\u5165 Alexa / Google \u8a2d\u5099",
      bulkModalHdr: "\u6279\u6b21\u532f\u5165\u8207\u540c\u6b65 Alexa / Google \u667a\u6167\u5bb6\u5c45\u8a2d\u5099"
    }
  };

  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? I18N.en : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? I18N.zhHant : I18N.zhHans);
  }

  // Register bilingual translations into MLRS_I18N if present so tr(...) picks them up natively too!
  if (global.MLRS_I18N && global.MLRS_I18N.zh) {
    Object.assign(global.MLRS_I18N.zh, {
      "2. Button & Slider Actions": "2. \u6309\u952e\u4e0e\u6ed1\u6761\u52a8\u4f5c",
      "Assign Devices & Functions": "\u5206\u914d\u8bbe\u5907\u4e0e\u63a7\u5236\u529f\u80fd",
      "Assign Action": "\u5206\u914d\u52a8\u4f5c",
      "Assign Smart Device & Action": "\u5206\u914d\u667a\u80fd\u8bbe\u5907\u4e0e\u63a7\u5236\u52a8\u4f5c",
      "Launch Stencil & Icon Designer": "\u6253\u5f00\u8d34\u819c\u4e0e\u56fe\u6807\u8bbe\u8ba1\u5668"
    });
  }

  // Crisp Inline Brand SVGs for Amazon Alexa & Google Home (CSP-safe, zero external network calls!)
  const ALEXA_SVG = '<svg viewBox="0 0 20 20" width="14" height="14" style="vertical-align:-2.5px;margin-right:4px;flex-shrink:0"><circle cx="10" cy="10" r="9" fill="#00CAFF"/><path d="M5.3 11.4c2.1 2.2 6.2 2.4 9.1.2" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/><path d="M13.2 10.6l1.7.8-.6 1.8" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const GSH_SVG   = '<svg viewBox="0 0 20 20" width="14" height="14" style="vertical-align:-2.5px;margin-right:4px;flex-shrink:0"><path d="M10 2.4L3 8.4v8.8h14V8.4L10 2.4z" fill="#fff" stroke="#cbd5e1" stroke-width="0.8"/><path d="M10 2.4L3 8.4h4.2L10 5.9l2.8 2.5H17L10 2.4z" fill="#EA4335"/><rect x="3" y="8.4" width="3.3" height="8.8" fill="#FBBC05"/><rect x="13.7" y="8.4" width="3.3" height="8.8" fill="#4285F4"/><rect x="6.3" y="13.8" width="7.4" height="3.4" fill="#34A853"/></svg>';

  // 1. Preserve Role Color Key on Selected Remote Chip (Diffused Outer Halo + Crisp Dark Border, NEVER overwrite tile background or turn role dot white!)
  function injectSelectionAndBadgeCss() {
    if (typeof document === "undefined" || document.getElementById("mbx-role-key-preserve-css")) return;
    const st = document.createElement("style");
    st.id = "mbx-role-key-preserve-css";
    st.textContent = `
      /* Keep each remote chip's exact Role Key pastel background & colored role dot even when selected! */
      .shwb-wrap .shwb-rchip.sel {
        color: #0f172a !important;
        border: 2px solid #0f172a !important;
        box-shadow:
          0 0 0 3px rgba(14, 165, 233, 0.28),
          0 10px 20px -5px rgba(15, 23, 42, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;
        transform: translateY(-2px) !important;
        position: relative !important;
      }
      /* Restore role background tints on .shwb-rchip.sel based on data-mbx-bg or inline style */
      .shwb-wrap .shwb-rchip.sel * {
        text-shadow: none !important;
      }
      .shwb-wrap .shwb-rchip.sel::after {
        content: "\\2713";
        position: absolute;
        top: -7px;
        right: -6px;
        width: 17px;
        height: 17px;
        border-radius: 999px;
        background: #0f172a;
        color: #38bdf8;
        font-size: 10.5px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 6px rgba(15,23,42,0.3);
        border: 1.5px solid #ffffff;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  // Helper: platform-scoped claim/hide lists & ownership registry in localStorage (plus remote.facia.platform_scope!)
  function getClaimedMap(plat) { try { return JSON.parse(localStorage.getItem("mbx_claimed_rf_" + plat) || "{}"); } catch (_) { return {}; } }
  function setClaimed(plat, hex, state) {
    const m = getClaimedMap(plat); m[String(hex || "").toUpperCase()] = state;
    try { localStorage.setItem("mbx_claimed_rf_" + plat, JSON.stringify(m)); } catch (_) {}
  }

  function isSniffedUnclaimed(rem, plat, rules) {
    const hx = String(rem.hex || "").toUpperCase();
    const nm = String(rem.name || "");
    const claimState = getClaimedMap(plat)[hx];
    if (claimState === "claimed") return false;
    if (claimState === "hidden") return "hidden";
    const hasRules = Array.isArray(rules) && rules.some((ru) => String(ru.remoteHex || "").toUpperCase() === hx);
    if (hasRules) return false;
    if (/^sniffed\b/i.test(nm) || (rem.auto_discovered && !rem.facia)) return "unclaimed";
    return false;
  }

  function belongsToOtherSmartPlatform(rem, myPlat) {
    // Mutual Exclusion: remotes/stencils created in HA stay in HA; created in HB stay in HB!
    const scope = (rem.facia && rem.facia.platform_scope) || rem.platform_scope || "";
    if (scope === "ha" && myPlat === "hb") return true;
    if (scope === "hb" && myPlat === "ha") return true;
    const nm = String(rem.name || "");
    if (myPlat === "ha" && /\(HB\)|\[HB\]/i.test(nm)) return true;
    if (myPlat === "hb" && /\(HA\)|\[HA\]/i.test(nm)) return true;
    return false;
  }

  function hookWorkbenchIsolation() {
    const S = global.MiLightRemoteStudio;
    if (!S || !S.mountSmartHomeWorkbench || S.__mbxIsolationWrapped) return;
    const origMount = S.mountSmartHomeWorkbench;
    S.__mbxIsolationWrapped = true;

    S.mountSmartHomeWorkbench = function isolatedSmartHomeWorkbench(hostEl, adapter) {
      injectSelectionAndBadgeCss();
      const plat = (adapter && adapter.platform) || (location.port === "8581" ? "hb" : "ha");
      const wrappedAdapter = Object.assign({}, adapter || {});
      let sniffedList = [];
      let drawerOpen = false;

      // 1. Filter getRemotes() -> mutually exclude the other Big Brother platform (HA vs HB) & tuck unclaimed Sniffed RF remotes into drawer!
      const origGetRemotes = adapter.getRemotes;
      wrappedAdapter.getRemotes = () => {
        const all = origGetRemotes ? origGetRemotes() : [];
        const rules = adapter.getRules ? adapter.getRules() : [];
        sniffedList = [];
        return all.filter((r) => {
          if (belongsToOtherSmartPlatform(r, plat)) return false;
          const sn = isSniffedUnclaimed(r, plat, rules);
          if (sn === "hidden") { sniffedList.push({ rem: r, hidden: true }); return false; }
          if (sn === "unclaimed") { sniffedList.push({ rem: r, hidden: false }); return false; }
          return true;
        });
      };

      // 2. Stamp newly created virtual remotes & saved stencils with platform_scope ('ha' or 'hb') so they stay exclusive to this Studio!
      if (adapter.onCreateVirtual) {
        wrappedAdapter.onCreateVirtual = async (spec) => {
          const tagged = Object.assign({}, spec, {
            platform_scope: plat,
            facia: Object.assign({}, (spec && spec.facia) || {}, { platform_scope: plat })
          });
          return await adapter.onCreateVirtual(tagged);
        };
      }

      const api = origMount.call(this, hostEl, wrappedAdapter);

      // Post-render enhancer: preserve selected chip Role Color Key tint, inject Sniffed RF Drawer + Export/Import Template + Alexa/Google SVGs + Lighting Handoff!
      const enhanceWorkbenchDom = () => {
        if (!hostEl) return;
        const t = L();

        // A. Fix Selected Remote Chip so its Role Color Key background & colored dot remain visible!
        hostEl.querySelectorAll(".shwb-rchip.sel").forEach((chip) => {
          // Inspect role badge text inside chip to restore exact role pastel tint & dot color!
          const txt = chip.textContent || "";
          let bg = "linear-gradient(180deg,#ffffff 0%,#f0f9ff 100%)", dotCol = "#0369a1", subCol = "#0369a1";
          if (/Zone Master|\u4e3b\u63a7/i.test(txt)) { bg = "linear-gradient(180deg,#ffffff 0%,#ecfeff 100%)"; dotCol = "#0891b2"; subCol = "#0e7490"; }
          else if (/RF Relay|\u4e2d\u7ee7/i.test(txt)) { bg = "linear-gradient(180deg,#ffffff 0%,#ecfdf5 100%)"; dotCol = "#10b981"; subCol = "#047857"; }
          else if (/Hybrid|\u6df7\u5408/i.test(txt)) { bg = "linear-gradient(180deg,#ffffff 0%,#fffbeb 100%)"; dotCol = "#f59e0b"; subCol = "#b45309"; }
          else if (/Virtual.*2\u00d7|Stencil.*Virtual/i.test(txt)) { bg = "linear-gradient(180deg,#ffffff 0%,#fdf4ff 100%)"; dotCol = "#1e40af"; subCol = "#1e3a8a"; }
          else if (/Stencil|\u8d34\u819c/i.test(txt)) { bg = "linear-gradient(180deg,#ffffff 0%,#eff6ff 100%)"; dotCol = "#2563eb"; subCol = "#1e40af"; }
          else if (/Pure Virtual|\u7eaf\u865a\u62df/i.test(txt)) { bg = "linear-gradient(180deg,#ffffff 0%,#eff6ff 100%)"; dotCol = "#1e40af"; subCol = "#172554"; }

          chip.style.setProperty("background", bg, "important");
          chip.querySelectorAll("span").forEach((sp) => {
            if (sp.style.borderRadius === "50%" || sp.style.width === "8px") {
              sp.style.setProperty("background", dotCol, "important");
            } else if (sp.style.fontWeight === "800" && sp.textContent.trim().length <= 8) {
              sp.style.setProperty("background", "rgba(15,23,42,0.08)", "important");
              sp.style.setProperty("color", "#0f172a", "important");
            } else {
              sp.style.setProperty("color", subCol, "important");
            }
          });
          const titleDiv = chip.querySelector("div");
          if (titleDiv) titleDiv.style.setProperty("color", "#0f172a", "important");
        });

        // B. Update mapped slot buttons to say "Edit Action / 编辑动作" vs "Assign Action / 分配动作" (zero diamonds!)
        hostEl.querySelectorAll("[data-wb-map]").forEach((btn) => {
          const slotCard = btn.closest(".shwb-slot");
          const isMapped = slotCard && slotCard.classList.contains("mapped");
          const cleanLbl = isMapped ? t.editBtn : t.assignBtn;
          if (btn.textContent.trim() !== cleanLbl) btn.textContent = cleanLbl;
        });

        // C. Inject Sniffed RF Drawer Pill + Export/Import Template (.json) buttons in the Remotes Strip Toolbar!
        const addVirtBtn = hostEl.querySelector("#wbTopAddVirtBtn");
        if (addVirtBtn && addVirtBtn.parentElement && !hostEl.querySelector(".mbx-strip-tools-ext")) {
          const bar = addVirtBtn.parentElement;
          const wrap = document.createElement("span");
          wrap.className = "mbx-strip-tools-ext";
          wrap.style.cssText = "display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;";

          const visSniff = sniffedList.filter((x) => !x.hidden);
          const hidSniff = sniffedList.filter((x) => x.hidden);

          if (sniffedList.length > 0) {
            const sb = document.createElement("button");
            sb.type = "button";
            sb.className = "shwb-btn";
            sb.style.cssText = "padding:4px 10px!important;font-size:11px!important;border-color:rgba(14,165,233,0.45)!important;color:#0369a1!important;";
            sb.textContent = t.sniffPill + " (" + visSniff.length + (hidSniff.length ? "/" + sniffedList.length : "") + ")";
            sb.onclick = () => { drawerOpen = !drawerOpen; if (api && api.refresh) api.refresh(); else enhanceWorkbenchDom(); };
            wrap.appendChild(sb);
          }

          const expB = document.createElement("button");
          expB.type = "button"; expB.className = "shwb-btn";
          expB.style.cssText = "padding:4px 9px!important;font-size:11px!important;";
          expB.textContent = t.expTpl;
          expB.onclick = () => {
            const rems = wrappedAdapter.getRemotes();
            const selChip = hostEl.querySelector(".shwb-rchip.sel");
            const selHex = selChip ? selChip.getAttribute("data-wb-rem") : (rems[0] && rems[0].hex);
            const cur = rems.find((x) => String(x.hex).toUpperCase() === String(selHex).toUpperCase()) || rems[0];
            if (!cur) return;
            const payload = { schema: "miboxer_studio_template.v1", exported_from: plat, exported_at: new Date().toISOString(), remote: cur };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "stencil_template_" + String(cur.model_id || "remote").toLowerCase() + "_" + String(cur.hex || "").toLowerCase() + ".json";
            a.click();
          };
          wrap.appendChild(expB);

          const impB = document.createElement("button");
          impB.type = "button"; impB.className = "shwb-btn";
          impB.style.cssText = "padding:4px 9px!important;font-size:11px!important;";
          impB.textContent = t.impTpl;
          impB.onclick = () => {
            const inp = document.createElement("input");
            inp.type = "file"; inp.accept = ".json,application/json";
            inp.onchange = async (e) => {
              const f = e.target.files && e.target.files[0];
              if (!f) return;
              try {
                const j = JSON.parse(await f.text());
                const r = j.remote || j;
                if (wrappedAdapter.onCreateVirtual) {
                  await wrappedAdapter.onCreateVirtual({
                    name: (r.name || "Imported Template") + " (" + plat.toUpperCase() + ")",
                    base_model: r.base_model || r.model_id || "B8",
                    facia: Object.assign({}, r.facia || {}, { platform_scope: plat })
                  });
                  if (api && api.refresh) api.refresh();
                }
              } catch (_) {}
            };
            inp.click();
          };
          wrap.appendChild(impB);
          bar.insertBefore(wrap, addVirtBtn);
        }

        // D. Render Collapsible Sniffed RF Drawer if open
        let drawerEl = hostEl.querySelector(".mbx-sniff-drawer");
        if (drawerOpen && sniffedList.length > 0) {
          if (!drawerEl) {
            drawerEl = document.createElement("div");
            drawerEl.className = "mbx-sniff-drawer";
            drawerEl.style.cssText = "margin-top:8px;padding:10px 12px;border-radius:11px;background:rgba(240,249,255,0.9);border:1px dashed #38bdf8;";
            const stripCard = hostEl.querySelector(".shwb-strip");
            if (stripCard && stripCard.parentElement) stripCard.parentElement.appendChild(drawerEl);
          }
          const vis = sniffedList.filter((x) => !x.hidden);
          const hidCount = sniffedList.length - vis.length;
          drawerEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px">' +
              '<div><div style="font-size:11.5px;font-weight:800;color:#0c4a6e">' + t.sniffDrawerHdr + '</div><div style="font-size:10.5px;color:#475569">' + t.sniffDrawerSub + '</div></div>' +
              (hidCount > 0 ? '<button type="button" class="shwb-btn mbx-unhide-rf" style="padding:3px 8px!important;font-size:10px!important">' + t.unhideAll + ' (' + hidCount + ')</button>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              vis.map(({ rem }) =>
                '<div style="display:flex;align-items:center;gap:7px;padding:5px 9px;border-radius:9px;background:#fff;border:1px solid #bae6fd;font-size:11px">' +
                  '<strong>' + (rem.name || rem.hex) + '</strong><code style="font-size:10px;color:#0369a1">' + rem.hex + '</code>' +
                  '<button type="button" class="shwb-btn" data-claim-rf="' + rem.hex + '" style="padding:2px 7px!important;font-size:10px!important;color:#0f766e!important">' + t.claimBtn + '</button>' +
                  '<button type="button" class="shwb-btn" data-hide-rf="' + rem.hex + '" style="padding:2px 7px!important;font-size:10px!important;color:#64748b!important">' + t.hideBtn + '</button>' +
                '</div>'
              ).join("") +
            '</div>';
          drawerEl.querySelectorAll("[data-claim-rf]").forEach((b) => {
            b.onclick = () => { setClaimed(plat, b.getAttribute("data-claim-rf"), "claimed"); if (api && api.refresh) api.refresh(); };
          });
          drawerEl.querySelectorAll("[data-hide-rf]").forEach((b) => {
            b.onclick = () => { setClaimed(plat, b.getAttribute("data-hide-rf"), "hidden"); if (api && api.refresh) api.refresh(); };
          });
          const uh = drawerEl.querySelector(".mbx-unhide-rf");
          if (uh) uh.onclick = () => { localStorage.removeItem("mbx_claimed_rf_" + plat); if (api && api.refresh) api.refresh(); };
        } else if (drawerEl) {
          drawerEl.remove();
        }

        // E. Lighting Studio ("Little Brother") Handoff Banner when viewing a Zone Master / Pure Lighting Remote!
        const selChip = hostEl.querySelector(".shwb-rchip.sel");
        const isLightingMaster = selChip && /Zone Master|RF Relay|\u4e3b\u63a7|\u4e2d\u7ee7/i.test(selChip.textContent || "");
        const mainRight = hostEl.querySelector(".shwb-main > div:last-child");
        if (mainRight) {
          let litBan = mainRight.querySelector(".mbx-lighting-handoff-banner");
          if (isLightingMaster) {
            if (!litBan) {
              litBan = document.createElement("div");
              litBan.className = "mbx-lighting-handoff-banner";
              litBan.style.cssText = "margin-bottom:10px;padding:10px 12px;border-radius:11px;background:linear-gradient(180deg,#ecfeff,#f0f9ff);border:1.5px solid #67e8f9;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;";
              litBan.innerHTML =
                '<div style="flex:1;min-width:210px"><div style="font-size:12px;font-weight:800;color:#0e7490">' + t.litBannerTitle + '</div><div style="font-size:10.5px;color:#155e75;margin-top:2px">' + t.litBannerSub + '</div></div>' +
                '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
                  '<a href="http://192.168.7.121" target="_blank" rel="noopener" class="shwb-btn" style="text-decoration:none;padding:5px 10px!important;font-size:11px!important;color:#0e7490!important">' + t.openLitBtn + '</a>' +
                '</div>';
              mainRight.insertBefore(litBan, mainRight.firstChild);
            }
          } else if (litBan) {
            litBan.remove();
          }
        }
      };

      const mo = new MutationObserver(() => enhanceWorkbenchDom());
      mo.observe(hostEl, { childList: true, subtree: true });
      setTimeout(enhanceWorkbenchDom, 40);
      return api;
    };
  }

  // Inject crisp Amazon Alexa & Google Home inline SVGs anywhere source pills or bulk-import controls render!
  function injectBrandIconsEverywhere() {
    if (typeof document === "undefined") return;
    document.querySelectorAll("[data-cp-src='alexa_sh'], [data-port='8589'], .js-alexa-badge").forEach((el) => {
      if (!el.querySelector("svg")) {
        el.innerHTML = ALEXA_SVG + el.textContent.replace(/^[\uD83D\uDD35\uD83D\uDFE6\s]+/, "").trim();
      }
    });
    document.querySelectorAll("[data-cp-src='google_sh'], [data-port='8590'], .js-gsh-badge").forEach((el) => {
      if (!el.querySelector("svg")) {
        el.innerHTML = GSH_SVG + el.textContent.replace(/^[\uD83D\uDFE2\uD83C\uDFE0\s]+/, "").trim();
      }
    });
    // Remove leftover diamond icon in modal header if present
    const mh = document.querySelector("#mlrsCrystalPickerModal .cp-hdr div[style*='font-size:16px']");
    if (mh && mh.textContent.includes("\uD83D\uDC8E")) {
      mh.textContent = L().modalTitle;
    }
  }

  if (typeof document !== "undefined") {
    new MutationObserver(() => injectBrandIconsEverywhere()).observe(document.documentElement, { childList: true, subtree: true });
  }
  hookWorkbenchIsolation();
  document.addEventListener("DOMContentLoaded", () => { hookWorkbenchIsolation(); injectBrandIconsEverywhere(); });
  setTimeout(hookWorkbenchIsolation, 120);
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_UX_CLARITY_ISOLATION_AND_ICONS_V1_END === */

/* === MBX_RF_KEYSTROKE_SECURITY_VALIDATOR_V1_START === */
(function initMbxRfKeystrokeValidator(global) {
  const TXT = {
    en: {
      verifyBtn: "\uD83D\uDEE1\uFE0F Verify & Claim",
      verifiedBadge: "\uD83D\uDEE1\uFE0F Verified RF",
      verifiedTip: "Physical ownership verified via 3-step live 2.4 GHz keystroke challenge",
      modalTitle: "\uD83D\uDEE1\uFE0F Physical Remote Security Verification",
      modalSub: "Prove this physical remote is in your hand (and not a neighbour's stray signal) by pressing the 3 buttons below on remote ",
      step1: "Step 1: Press ANY 'ON' button",
      step2: "Step 2: Press ANY 'OFF' button",
      step3: "Step 3: Press 'ON' (or Brightness / Color) again",
      waiting: "Listening on 2.4 GHz RF for ",
      gotHit: "Captured! Move to next press\u2026",
      success: "\u2705 3/3 Keystrokes Verified! Remote Authenticated & Added.",
      cancel: "Cancel",
      simHint: "Tip: Press firmly with ~0.8s pause between presses so each RF frame registers cleanly."
    },
    zhHans: {
      verifyBtn: "\uD83D\uDEE1\uFE0F \u6309\u952e\u9a8c\u8bc1\u5e76\u8ba4\u9886",
      verifiedBadge: "\uD83D\uDEE1\uFE0F \u5df2\u5b89\u5168\u9a8c\u8bc1",
      verifiedTip: "\u5df2\u901a\u8fc7 3 \u6b65\u5b9e\u4f53\u6309\u952e\u5c04\u9891\u63e1\u624b\u5b89\u5168\u6821\u9a8c",
      modalTitle: "\uD83D\uDEE1\uFE0F \u7269\u7406\u9065\u63a7\u5668\u6309\u952e\u5b89\u5168\u6821\u9a8c",
      modalSub: "\u4e3a\u786e\u8ba4\u8be5\u9065\u63a7\u5668\u786e\u5b9e\u5728\u60a8\u624b\u4e2d\uff08\u6392\u9664\u90bb\u5c45\u8bef\u4fe1\u53f7\uff09\uff0c\u8bf7\u5728\u5b9e\u4f53\u9065\u63a7\u5668\u4e0a\u4f9d\u6b21\u6309\u4e0b\u4ee5\u4e0b 3 \u6b21\u6309\u952e\uff1a",
      step1: "\u7b2c 1 \u6b65\uff1a\u6309\u4e0b\u4efb\u610f\u300cON / \u5f00\u300d\u952e",
      step2: "\u7b2c 2 \u6b65\uff1a\u6309\u4e0b\u4efb\u610f\u300cOFF / \u5173\u300d\u952e",
      step3: "\u7b2c 3 \u6b65\uff1a\u518d\u6b21\u6309\u4e0b\u300cON / \u5f00\u300d\uff08\u6216\u4eae\u5ea6/\u8272\u73af\uff09",
      waiting: "\u6b63\u5728\u76d1\u542c 2.4 GHz \u5c04\u9891\u4fe1\u53f7\uff1a",
      gotHit: "\u5df2\u6355\u83b7\uff01\u8bf7\u8fdb\u884c\u4e0b\u4e00\u6b65\u6309\u952e\u2026",
      success: "\u2705 3/3 \u6309\u952e\u6821\u9a8c\u901a\u8fc7\uff01\u9065\u63a7\u5668\u5df2\u8ba4\u8bc1\u5e76\u52a0\u5165\u5de5\u4f5c\u53f0\u3002",
      cancel: "\u53d6\u6d88",
      simHint: "\u63d0\u793a\uff1a\u6bcf\u6b21\u6309\u952e\u8bf7\u95f4\u9694\u7ea6 0.8 \u79d2\uff0c\u4ee5\u786e\u4fdd\u5c04\u9891\u6570\u636e\u5e27\u51c6\u786e\u8bc6\u522b\u3002"
    },
    zhHant: {
      verifyBtn: "\uD83D\uDEE1\uFE0F \u6309\u9375\u9a57\u8b49\u4e26\u8a8d\u9818",
      verifiedBadge: "\uD83D\uDEE1\uFE0F \u5df2\u5b89\u5168\u9a57\u8b49",
      verifiedTip: "\u5df2\u901a\u904e 3 \u6b65\u5be6\u9ad4\u6309\u9375\u5c04\u983b\u63e1\u624b\u5b89\u5168\u6821\u9a57",
      modalTitle: "\uD83D\uDEE1\uFE0F \u5be6\u9ad4\u9059\u63a7\u5668\u6309\u9375\u5b89\u5168\u6821\u9a57",
      modalSub: "\u70ba\u78ba\u8a8d\u6b64\u9059\u63a7\u5668\u78ba\u5be6\u5728\u60a8\u624b\u4e2d\uff08\u6392\u9664\u9130\u5c45\u8aa4\u8a0a\u865f\uff09\uff0c\u8acb\u5728\u5be6\u9ad4\u9059\u63a7\u5668\u4e0a\u4f9d\u5e8f\u6309\u4e0b\u4ee5\u4e0b 3 \u6b21\u6309\u9375\uff1a",
      step1: "\u7b2c 1 \u6b65\uff1a\u6309\u4e0b\u4efb\u610f\u300cON / \u958b\u300d\u9375",
      step2: "\u7b2c 2 \u6b65\uff1a\u6309\u4e0b\u4efb\u610f\u300cOFF / \u95dc\u300d\u9375",
      step3: "\u7b2c 3 \u6b65\uff1a\u518d\u6b21\u6309\u4e0b\u300cON / \u958b\u300d\uff08\u6216\u4eae\u5ea6/\u8272\u74b0\uff09",
      waiting: "\u6b63\u5728\u76e3\u807d 2.4 GHz \u5c04\u983b\u8a0a\u865f\uff1a",
      gotHit: "\u5df2\u6355\u7372\uff01\u8acb\u9032\u884c\u4e0b\u4e00\u6b65\u6309\u9375\u2026",
      success: "\u2705 3/3 \u6309\u9375\u6821\u9a57\u901a\u904e\uff01\u9059\u63a7\u5668\u5df2\u8a8d\u8b49\u4e26\u52a0\u5165\u5de5\u4f5c\u53f0\u3002",
      cancel: "\u53d6\u6d88",
      simHint: "\u63d0\u793a\uff1a\u6bcf\u6b21\u6309\u9375\u8acb\u9593\u9694\u7d04 0.8 \u79d2\uff0c\u4ee5\u78ba\u4fdd\u5c04\u983b\u8cc7\u6599\u5e40\u6e96\u78ba\u8fa8\u8b58\u3002"
    }
  };

  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? TXT.en : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? TXT.zhHant : TXT.zhHans);
  }

  function getVerifiedMap() { try { return JSON.parse(localStorage.getItem("mbx_rf_verified_v1") || "{}"); } catch (_) { return {}; } }
  function markVerified(hex) {
    const m = getVerifiedMap();
    m[String(hex || "").toUpperCase()] = { verified_at: new Date().toISOString(), method: "3_keystroke_rf" };
    try { localStorage.setItem("mbx_rf_verified_v1", JSON.stringify(m)); } catch (_) {}
  }

  // Listen to live RF events across HB (/api/poll or /studio-state) & HA (/api/milight_remote_studio/state)
  async function pollLatestRfEventForHex(targetHex) {
    const hx = String(targetHex || "").toUpperCase();
    // 1. Check HA /api/milight_remote_studio/state (or Hub direct /remotes) if reachable
    const urls = location.port === "8581"
      ? ["http://192.168.7.121/studio/remotes"]
      : ["/api/milight_remote_studio/state"];
    for (const u of urls) {
      try {
        const headers = {};
        if (u.startsWith("/api/milight_remote_studio")) {
          const tok = JSON.parse(localStorage.getItem("hassTokens") || "{}").access_token;
          if (tok) headers["Authorization"] = "Bearer " + tok;
        }
        const r = await fetch(u, { headers });
        if (!r.ok) continue;
        const j = await r.json();
        const ev = j.last_rf_event || j.lastEvent || (Array.isArray(j.recent_events) && j.recent_events[0]) || null;
        if (ev) {
          const evHex = String(ev.hex_id || ev.remoteHex || ev.device_id || "").toUpperCase();
          if (evHex === hx) {
            return { ts: ev.ts || ev.timestamp || JSON.stringify(ev), cmd: String(ev.command || ev.cmd || ev.state || "").toLowerCase() };
          }
        }
        // Also check per-remote packet counter / last_cmd in remotes list!
        const rems = j.remotes || j.items || [];
        const hit = rems.find((x) => String(x.hex || x.hex_id || "").toUpperCase() === hx);
        if (hit && (hit.last_cmd || hit.packet_count || hit.last_seen)) {
          return { ts: String(hit.packet_count || "") + "_" + String(hit.last_seen || "") + "_" + String(hit.last_cmd || ""), cmd: String(hit.last_cmd || "any").toLowerCase() };
        }
      } catch (_) {}
    }
    return null;
  }

  function openRfSecurityChallengeModal(hex, onVerified) {
    const t = L();
    const old = document.getElementById("mbxRfChallengeModal");
    if (old) old.remove();

    const modal = document.createElement("div");
    modal.id = "mbxRfChallengeModal";
    modal.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.55);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;";

    const steps = [
      { idx: 0, label: t.step1, match: (c) => !c || c === "any" || /on|true|1/.test(c) },
      { idx: 1, label: t.step2, match: (c) => !c || c === "any" || /off|false|0/.test(c) },
      { idx: 2, label: t.step3, match: () => true }
    ];
    let curStep = 0;
    let baselineSig = null;
    let closed = false;

    const renderModal = (statusMsg, isDone) => {
      modal.innerHTML =
        '<div style="width:100%;max-width:460px;padding:18px 20px;border-radius:16px;background:linear-gradient(180deg,#ffffff,#f8fafc);border:1.5px solid rgba(14,165,233,0.5);box-shadow:0 24px 60px rgba(15,23,42,0.32);font-family:system-ui,sans-serif">' +
          '<div style="font-size:15px;font-weight:900;color:#0f172a;margin-bottom:5px">' + t.modalTitle + '</div>' +
          '<div style="font-size:12px;color:#475569;line-height:1.45;margin-bottom:12px">' + t.modalSub + '<code style="font-weight:900;color:#0369a1;background:#e0f2fe;padding:1px 6px;border-radius:5px">' + hex + '</code></div>' +
          '<div style="display:flex;flex-direction:column;gap:7px;margin-bottom:12px">' +
            steps.map((s, i) => {
              const done = i < curStep || isDone;
              const active = i === curStep && !isDone;
              const bg = done ? "#ecfdf5" : (active ? "#f0f9ff" : "#f8fafc");
              const bd = done ? "#10b981" : (active ? "#0369a1" : "#cbd5e1");
              const ic = done ? "\u2705" : (active ? "\uD83D\uDCE1" : "\u23F3");
              return '<div style="display:flex;align-items:center;gap:9px;padding:9px 11px;border-radius:10px;background:' + bg + ';border:1.5px solid ' + bd + ';font-size:12px;font-weight:' + (active || done ? '800' : '600') + ';color:#0f172a">' +
                '<span>' + ic + '</span><span>' + s.label + '</span></div>';
            }).join("") +
          '</div>' +
          '<div style="font-size:11.5px;font-weight:800;color:' + (isDone ? '#059669' : '#0369a1') + ';padding:7px 10px;border-radius:8px;background:' + (isDone ? '#d1fae5' : '#e0f2fe') + ';margin-bottom:10px">' +
            statusMsg +
          '</div>' +
          '<div style="font-size:10.5px;color:#64748b;margin-bottom:12px">' + t.simHint + '</div>' +
          '<div style="display:flex;justify-content:flex-end;gap:8px">' +
            '<button type="button" class="shwb-btn mbx-rf-cancel" style="padding:6px 14px!important">' + t.cancel + '</button>' +
          '</div>' +
        '</div>';
      const cb = modal.querySelector(".mbx-rf-cancel");
      if (cb) cb.onclick = () => { closed = true; modal.remove(); };
    };

    document.body.appendChild(modal);
    renderModal(t.waiting + hex + "\u2026", false);

    // Poll every 450ms for genuine physical RF frames from targetHex!
    (async function watchLoop() {
      const initEv = await pollLatestRfEventForHex(hex);
      baselineSig = initEv ? initEv.ts : "__none__";
      while (!closed && curStep < 3) {
        await new Promise((r) => setTimeout(r, 450));
        if (closed) return;
        const ev = await pollLatestRfEventForHex(hex);
        if (ev && ev.ts !== baselineSig) {
          baselineSig = ev.ts;
          if (steps[curStep].match(ev.cmd)) {
            curStep++;
            if (curStep >= 3) {
              markVerified(hex);
              renderModal(t.success, true);
              setTimeout(() => {
                if (!closed) { closed = true; modal.remove(); }
                if (typeof onVerified === "function") onVerified();
              }, 950);
              return;
            } else {
              renderModal(t.gotHit, false);
            }
          }
        }
      }
    })();
  }

  // Upgrade Sniffed Drawer buttons from blind "+ Claim" to "🛡️ Verify & Claim" AND decorate verified remote chips with "🛡️ Verified RF" badge!
  function decorateRfVerificationUi() {
    if (typeof document === "undefined") return;
    const t = L();
    const vMap = getVerifiedMap();

    // 1. Intercept [data-claim-rf] buttons inside Sniffed Drawer so they run the 3-keystroke challenge first!
    document.querySelectorAll("[data-claim-rf]").forEach((btn) => {
      if (btn.__mbxChallengeBound) return;
      btn.__mbxChallengeBound = true;
      btn.textContent = t.verifyBtn;
      const origClick = btn.onclick;
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const hx = btn.getAttribute("data-claim-rf");
        openRfSecurityChallengeModal(hx, () => {
          if (typeof origClick === "function") origClick(e);
        });
      };
    });

    // 2. Render emerald "🛡️ Verified RF" badge on any remote chip in the active strip that passed verification!
    document.querySelectorAll(".shwb-rchip[data-wb-rem]").forEach((chip) => {
      const hx = String(chip.getAttribute("data-wb-rem") || "").toUpperCase();
      if (vMap[hx] && !chip.querySelector(".mbx-rf-verified-pill")) {
        const b = document.createElement("span");
        b.className = "mbx-rf-verified-pill";
        b.title = t.verifiedTip;
        b.style.cssText = "display:inline-flex;align-items:center;padding:1px 6px;margin-left:4px;border-radius:999px;background:#d1fae5;color:#065f46;border:1px solid #6ee7b7;font-size:9.5px;font-weight:800;";
        b.textContent = t.verifiedBadge;
        const firstRow = chip.firstElementChild;
        if (firstRow) firstRow.appendChild(b);
      }
    });
  }

  if (typeof document !== "undefined") {
    new MutationObserver(() => decorateRfVerificationUi()).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("DOMContentLoaded", decorateRfVerificationUi);
    setTimeout(decorateRfVerificationUi, 200);
  }
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_RF_KEYSTROKE_SECURITY_VALIDATOR_V1_END === */

/* === MBX_DUPLEX_ACCOUNT_HEALTH_BANNER_V1_START === */
(function initMbxDuplexHealthBanner(global) {
  const TXT = {
    en: {
      alxTitle: "\u26A0\uFE0F Amazon Alexa Session Needs Re-Linking",
      alxDesc: "Auto-refresh could not renew your Amazon Smart Home token (account password/security changed). Devices like WiZ / Dyson are paused until re-linked.",
      alxBtn: "\uD83D\uDD17 Re-Link Amazon Account Now",
      gshTitle: "\u26A0\uFE0F Google Smart Home Session Needs Re-Linking",
      gshDesc: "Your Google Smart Home authorization expired or was revoked. Re-link your Google account to restore duplex control.",
      gshBtn: "\uD83D\uDD17 Open Google Integration Settings",
      wanTitle: "\uD83D\uDCE1 Recovering Cloud Connection After Network Drop\u2026",
      wanDesc: "Waiting for internet access to resume; Amazon / Google duplex sync will reconnect automatically."
    },
    zhHans: {
      alxTitle: "\u26A0\uFE0F Amazon Alexa \u8d26\u53f7\u4f1a\u8bdd\u9700\u8981\u91cd\u65b0\u6388\u6743",
      alxDesc: "\u81ea\u52a8\u7eed\u671f\u672a\u80fd\u5237\u65b0 Amazon \u4ee4\u724c\uff08\u8d26\u53f7\u5bc6\u7801\u6216\u5b89\u5168\u72b6\u6001\u5df2\u53d8\u66f4\uff09\u3002\u91cd\u65b0\u767b\u5f55\u540e\u5373\u53ef\u6062\u590d WiZ / Dyson \u7b49\u8bbe\u5907\u63a7\u5236\u3002",
      alxBtn: "\uD83D\uDD17 \u7acb\u5373\u91cd\u65b0\u5173\u8054 Amazon \u8d26\u53f7",
      gshTitle: "\u26A0\uFE0F Google Smart Home \u8d26\u53f7\u9700\u8981\u91cd\u65b0\u6388\u6743",
      gshDesc: "Google \u667a\u80fd\u5bb6\u5c45\u6388\u6743\u5df2\u8fc7\u671f\u6216\u88ab\u64a4\u9500\uff0c\u8bf7\u91cd\u65b0\u5173\u8054\u4ee5\u6062\u590d\u53cc\u5411\u63a7\u5236\u3002",
      gshBtn: "\uD83D\uDD17 \u6253\u5f00 Google \u96c6\u6210\u8bbe\u7f6e",
      wanTitle: "\uD83D\uDCE1 \u7f51\u7edc\u6062\u590d\u4e2d\uff0c\u6b63\u5728\u81ea\u52a8\u91cd\u8fde\u4e91\u7aef\u4f1a\u8bdd\u2026",
      wanDesc: "\u68c0\u6d4b\u5230\u5916\u7f51\u6ce2\u52a8\uff0c\u7f51\u7edc\u6062\u590d\u540e Amazon / Google \u53cc\u5411\u540c\u6b65\u5c06\u81ea\u52a8\u6062\u590d\uff0c\u65e0\u9700\u624b\u52a8\u64cd\u4f5c\u3002"
    },
    zhHant: {
      alxTitle: "\u26A0\uFE0F Amazon Alexa \u5e33\u6236\u5de5\u4f5c\u968e\u6bb5\u9700\u8981\u91cd\u65b0\u6388\u6b0a",
      alxDesc: "\u81ea\u52d5\u7e8c\u671f\u672a\u80fd\u91cd\u65b0\u6574\u7406 Amazon \u6b0a\u6756\uff08\u5e33\u6236\u5bc6\u78bc\u6216\u5b89\u5168\u72c0\u614b\u5df2\u8b8a\u66f4\uff09\u3002\u91cd\u65b0\u767b\u5165\u5f8c\u5373\u53ef\u6062\u5fa9 WiZ / Dyson \u7b49\u8a2d\u5099\u63a7\u5236\u3002",
      alxBtn: "\uD83D\uDD17 \u7acb\u5373\u91cd\u65b0\u9023\u7d50 Amazon \u5e33\u6236",
      gshTitle: "\u26A0\uFE0F Google Smart Home \u5e33\u6236\u9700\u8981\u91cd\u65b0\u6388\u6b0a",
      gshDesc: "Google \u667a\u6167\u5bb6\u5ead\u6388\u6b0a\u5df2\u904e\u671f\u6216\u88ab\u64a4\u92b7\uff0c\u8acb\u91cd\u65b0\u9023\u7d50\u4ee5\u6062\u5fa9\u96d9\u5411\u63a7\u5236\u3002",
      gshBtn: "\uD83D\uDD17 \u958b\u555f Google \u6574\u5408\u8a2d\u5b9a",
      wanTitle: "\uD83D\uDCE1 \u7db2\u8def\u6062\u5fa9\u4e2d\uff0c\u6b63\u5728\u81ea\u52d5\u91cd\u9023\u96f2\u7aef\u6703\u8a71\u2026",
      wanDesc: "\u5075\u6e2c\u5230\u5916\u7db2\u4e2d\u65b7\uff0c\u7db2\u8def\u6062\u5fa9\u5f8c Amazon / Google \u96d9\u5411\u540c\u6b65\u5c07\u81ea\u52d5\u6062\u5fa9\u3002"
    }
  };

  function L() {
    const r = String(localStorage.getItem("mlrs_ui_lang_v1") || localStorage.getItem("mlrs_lang") || navigator.language || "en").toLowerCase();
    return !r.startsWith("zh") ? TXT.en : ((r.includes("hant") || r.includes("hk") || r.includes("tw")) ? TXT.zhHant : TXT.zhHans);
  }

  async function pollDuplexHealth() {
    if (typeof document === "undefined") return;
    let health = null;
    try {
      if (global.homebridge && typeof global.homebridge.request === "function") {
        health = await global.homebridge.request("/duplex-health");
      } else if (location.port !== "8581") {
        const tok = JSON.parse(localStorage.getItem("hassTokens") || "{}").access_token;
        if (tok) {
          const r = await fetch("/api/milight_remote_studio/ecosystem_accounts", { headers: { Authorization: "Bearer " + tok } });
          if (r.ok) {
            const j = await r.json();
            health = j.duplex_health || null;
          }
        }
      }
    } catch (_) {}

    const host = document.querySelector(".shwb-wrap") || document.querySelector(".app-shell") || document.body;
    if (!host) return;
    let bar = document.getElementById("mbxDuplexHealthAlertBar");
    const alx = health && health.alexa_sh;
    const gsh = health && health.google_sh;
    const t = L();

    const cards = [];
    if (alx && alx.status === "relink_required") {
      const url = alx.relinkUrl || (location.protocol + "//" + location.hostname + ":7280/");
      cards.push(
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:linear-gradient(180deg,#fff1f2,#ffe4e6);border:1.5px solid #f43f5e;color:#881337;box-shadow:0 8px 20px rgba(244,63,94,0.16)">' +
          '<div style="flex:1;min-width:220px"><div style="font-size:12.5px;font-weight:900">' + t.alxTitle + '</div><div style="font-size:11px;margin-top:2px;color:#9f1239">' + t.alxDesc + '</div></div>' +
          '<a href="' + url + '" target="_blank" rel="noopener" style="padding:6px 13px;border-radius:9px;background:#e11d48;color:#fff;font-size:11.5px;font-weight:800;text-decoration:none;box-shadow:0 2px 6px rgba(225,29,72,0.3)">' + t.alxBtn + '</a>' +
        '</div>'
      );
    } else if (alx && alx.status === "recovering_wan") {
      cards.push(
        '<div style="padding:8px 13px;border-radius:11px;background:#fffbeb;border:1.5px solid #f59e0b;color:#78350f;font-size:11.5px">' +
          '<strong>' + t.wanTitle + '</strong> &middot; ' + t.wanDesc +
        '</div>'
      );
    }

    if (gsh && gsh.status === "relink_required") {
      const gUrl = gsh.relinkUrl || (location.port === "8581" ? "/plugins" : "/config/integrations");
      cards.push(
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:linear-gradient(180deg,#fff1f2,#ffe4e6);border:1.5px solid #f43f5e;color:#881337">' +
          '<div style="flex:1;min-width:220px"><div style="font-size:12.5px;font-weight:900">' + t.gshTitle + '</div><div style="font-size:11px;margin-top:2px;color:#9f1239">' + t.gshDesc + '</div></div>' +
          '<a href="' + gUrl + '" target="_blank" rel="noopener" style="padding:6px 13px;border-radius:9px;background:#e11d48;color:#fff;font-size:11.5px;font-weight:800;text-decoration:none">' + t.gshBtn + '</a>' +
        '</div>'
      );
    }

    if (cards.length > 0) {
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "mbxDuplexHealthAlertBar";
        bar.style.cssText = "display:flex;flex-direction:column;gap:8px;margin-bottom:10px;z-index:50;";
        host.insertBefore(bar, host.firstChild);
      }
      bar.innerHTML = cards.join("");
    } else if (bar) {
      bar.remove();
    }
  }

  if (typeof window !== "undefined") {
    window.addEventListener("DOMContentLoaded", () => { pollDuplexHealth(); setInterval(pollDuplexHealth, 25000); });
    setTimeout(pollDuplexHealth, 1200);
  }
})(typeof window !== "undefined" ? window : globalThis);
/* === MBX_DUPLEX_ACCOUNT_HEALTH_BANNER_V1_END === */
// [MLRS_LAYERED_PEEL_ENGINE_V1]
;(function installMlrsLayeredPeelEngine(globalScope) {
  const root = globalScope || (typeof window !== "undefined" ? window : globalThis);

  function hasMeaningfulFacia(facia, touchZones) {
    if (touchZones && typeof touchZones === "object") {
      for (const k of ["hue_ring", "cct_bar", "sat_bar", "bri_bar"]) {
        if (touchZones[k] && touchZones[k].enabled) return true;
      }
    }
    if (!facia || typeof facia !== "object" || facia.enabled === false) return false;
    if (facia.panelTitle && String(facia.panelTitle).trim()) return true;
    if (facia.bgImage && (facia.bgImage.dataUrl || facia.bgImage.presetId)) return true;
    if (facia.theme && facia.theme !== "pure_white" && facia.theme !== "factory") return true;
    if (facia.pads && typeof facia.pads === "object") {
      const vals = Object.values(facia.pads);
      if (vals.some((p) => p && typeof p === "object" && (
        p.label || p.sublabel || p.icon || p.color || p.bg ||
        (p.smartBind && (p.smartBind.entity_id || p.smartBind.targetKey || p.smartBind.deviceName)) ||
        p.hb_accessory || p.entity_id
      ))) return true;
    }
    return false;
  }

  function resolveLayeredRemoteSpec(rem, metaEntry, catRef) {
    const Cat = catRef || root.MiBoxerCatalog;
    const allModels = (Cat && Array.isArray(Cat.MODELS)) ? Cat.MODELS : [];
    const customList = (Cat && Array.isArray(Cat.CUSTOM_MODELS)) ? Cat.CUSTOM_MODELS : [];
    const r = rem || {};
    const m = metaEntry || {};
    const vm = String(r.visual_model || r.model || m.visual_model || "FUT089").trim();
    const nm = String(r.name || m.alias || "");

    const custEntry =
      customList.find((c) => c && c.id === vm) ||
      allModels.find((x) => x && x.id === vm && (x.isCustom || x.facia || x.touchZones || x.touch_zones)) ||
      null;

    let baseId = String(
      (custEntry && (custEntry.baseModel || custEntry.base)) ||
      m.base_model || r.base_model || r.baseModel || ""
    ).trim();

    if (!baseId) {
      if (vm === "CUST_B4_3D_HYBRID" || /B4-B/i.test(nm) || /B4-B/i.test(vm)) baseId = "B4-B";
      else if (/K4-B/i.test(nm) || /K4-B/i.test(vm)) baseId = "K4-B";
      else if (/K4/i.test(vm) && !vm.startsWith("CUST_")) baseId = vm;
      else if (vm === "CUST_B8_3D_ESTATE" || vm.startsWith("CUST_B8") || /\bB8\b/i.test(vm)) baseId = "B8";
      else if (vm === "CUST_B0_3D_SUITE" || vm.startsWith("CUST_B0") || /\bB0\b/i.test(vm)) baseId = "B0";
      else if (vm.startsWith("CUST_")) baseId = vm.replace(/^CUST_/, "").split("_")[0];
      else baseId = vm || "FUT089";
    }

    const baseMod =
      allModels.find((x) => x && x.id === baseId && !x.isCustom) ||
      allModels.find((x) => x && x.id === baseId.replace(/-B$/i, "") && !x.isCustom) ||
      allModels.find((x) => x && x.id === baseId) ||
      allModels.find((x) => x && x.proto === (r.remote_type || r.protocol) && !x.isCustom) ||
      allModels[0] ||
      null;

    const resolvedBaseId = (baseMod && baseMod.id) || baseId || "FUT089";

    let samplePreset = null;
    if ((vm.startsWith("CUST_") || /\[Showcase\]/i.test(nm)) && Cat && typeof Cat.getSamplePresetsForModel === "function" && baseMod) {
      const presets = Cat.getSamplePresetsForModel(baseMod) || [];
      if (vm === "CUST_B0_3D_SUITE" || /\bB0\b/i.test(resolvedBaseId)) {
        samplePreset = presets.find((p) => p && p.id === "b0_smart_suite") || presets[0] || null;
      } else if (vm === "CUST_B8_3D_ESTATE" || /\bB8\b/i.test(resolvedBaseId)) {
        samplePreset = presets.find((p) => p && p.id === "b8_petal_zone1_3d_home") || presets[0] || null;
      } else if (vm === "CUST_B4_3D_HYBRID" || /B4/i.test(resolvedBaseId)) {
        samplePreset = presets.find((p) => p && /hybrid|apartment/i.test(String(p.id || ""))) || presets[0] || null;
      } else {
        samplePreset = presets[0] || null;
      }
    }

    const rawFacia =
      (r.facia && r.facia.enabled !== false ? r.facia : null) ||
      (m.facia && m.facia.enabled !== false ? m.facia : null) ||
      (custEntry && custEntry.facia) ||
      (samplePreset && samplePreset.facia) ||
      null;

    const effTz =
      r.touch_zones || r.touchZones ||
      m.touch_zones || m.touchZones ||
      (custEntry && (custEntry.touchZones || custEntry.touch_zones)) ||
      (samplePreset && (samplePreset.touch_zones || samplePreset.touchZones)) ||
      null;

    let effFacia = rawFacia ? JSON.parse(JSON.stringify(rawFacia)) : null;
    if (effFacia && effFacia.bgImage && effFacia.bgImage.presetId && !effFacia.bgImage.dataUrl && Cat && typeof Cat.buildDynamicFaciaArtwork === "function") {
      try {
        effFacia.bgImage.dataUrl = Cat.buildDynamicFaciaArtwork(resolvedBaseId, effTz, effFacia.bgImage.presetId);
      } catch (_) {}
    }

    // Guardrail: prevent "factory stencil on identical factory remote" where facia & touchZones have no real customization
    const hasDistinctStencil = Boolean(vm.startsWith("CUST_") || hasMeaningfulFacia(effFacia, effTz));
    const overlayMod = (hasDistinctStencil && baseMod)
      ? Object.assign({}, baseMod, {
          id: vm || resolvedBaseId,
          baseModel: resolvedBaseId,
          isCustom: true,
          name: r.name || (custEntry && custEntry.name) || baseMod.name,
          facia: effFacia,
          touchZones: effTz
        })
      : (custEntry || baseMod);

    return {
      vm,
      baseId: resolvedBaseId,
      baseMod,
      overlayMod,
      effFacia: hasDistinctStencil ? effFacia : null,
      effTz: hasDistinctStencil ? effTz : null,
      hasDistinctStencil
    };
  }

  function isRemoteAlreadyStencilOrVirtual(rem, metaEntry) {
    if (!rem) return true;
    const m = metaEntry || {};
    const vm = String(rem.visual_model || rem.model || "");
    const hx = String(rem.hex || rem.hex_id || "").toUpperCase();
    if (vm.startsWith("CUST_") || /\[Showcase\]/i.test(String(rem.name || ""))) return true;
    if (rem.is_virtual || m.is_virtual || hx.startsWith("0X4B") || hx.startsWith("0X3D")) return true;
    if (hasMeaningfulFacia(rem.facia || m.facia, rem.touch_zones || m.touch_zones)) return true;
    return false;
  }

  function canMountStencilOnBase(stencilRem, candidateBaseRem, candidateMeta, catRef) {
    if (!stencilRem || !candidateBaseRem) return false;
    // Hard rule: NEVER mount a stencil on top of another stencil or virtual carrier
    if (isRemoteAlreadyStencilOrVirtual(candidateBaseRem, candidateMeta)) return false;
    const Cat = catRef || root.MiBoxerCatalog;
    if (Cat && typeof Cat.areModelsPhysicallyCompatible === "function") {
      return Cat.areModelsPhysicallyCompatible(stencilRem, candidateBaseRem);
    }
    const sSpec = resolveLayeredRemoteSpec(stencilRem, null, Cat);
    const bSpec = resolveLayeredRemoteSpec(candidateBaseRem, candidateMeta, Cat);
    return sSpec.baseId.replace(/-B$/i, "") === bSpec.baseId.replace(/-B$/i, "");
  }

  // Diagonal top-right dog-ear peel polygon + crease flap geometry
  function computeDogEarPeelStyle(peelPct) {
    const p = Math.max(0, Math.min(100, Number(peelPct) || 0));
    if (p <= 1) {
      return {
        clipPath: "polygon(0% 0%, 84% 0%, 100% 16%, 100% 100%, 0% 100%)",
        flapSizePx: 13,
        isPeeled: false,
        peelPct: p
      };
    }
    // Sweep diagonal cut from top-right (0%) toward bottom-left (100%)
    const d = (p / 100) * 185;
    const topX = Math.max(0, 100 - d);
    const rightY = Math.min(100, d);
    let poly;
    if (d <= 100) {
      poly = `polygon(0% 0%, ${topX.toFixed(1)}% 0%, 100% ${rightY.toFixed(1)}%, 100% 100%, 0% 100%)`;
    } else {
      const leftY = Math.min(100, d - 100);
      const botX = Math.max(0, 200 - d);
      poly = `polygon(0% ${leftY.toFixed(1)}%, ${botX.toFixed(1)}% 100%, 0% 100%)`;
    }
    return {
      clipPath: poly,
      flapSizePx: Math.round(13 + (p / 100) * 28),
      isPeeled: p >= 45,
      peelPct: p
    };
  }

  function installLayeredPeelCardCss(targetRoot) {
    const doc = (typeof document !== "undefined") ? document : null;
    if (!doc) return;
    const cssText = `
      /* === MLRS Layered Base + Stencil Dog-Ear Peel Tile === */
      .mlrs-stack-art-wrap {
        position: relative; width: 68px; height: 88px; flex-shrink: 0;
        padding-right: 6px; padding-bottom: 6px; box-sizing: border-box;
      }
      .mlrs-stack-backing {
        position: absolute; top: 6px; left: 6px; right: 0; bottom: 0;
        border-radius: 10px; z-index: 0; pointer-events: none;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      .mlrs-stack-backing.base-phys {
        background: linear-gradient(145deg, #e0f2fe 0%, #bae6fd 100%);
        border: 1.5px solid #0369a1;
        box-shadow: 1px 2px 5px rgba(2,132,199,0.22);
      }
      .mlrs-stack-backing.base-relay {
        background: linear-gradient(145deg, #ccfbf1 0%, #99f6e4 100%);
        border: 1.5px solid #0d9488;
        box-shadow: 1px 2px 5px rgba(13,148,136,0.25);
      }
      .mlrs-stack-backing.base-virt {
        background: repeating-linear-gradient(135deg, rgba(245,243,255,0.95) 0px, rgba(245,243,255,0.95) 4px, rgba(237,233,254,0.95) 4px, rgba(237,233,254,0.95) 8px);
        border: 1.5px dashed #1e40af;
      }
      .mlrs-stack-art-wrap .ha-rc-art {
        position: relative !important; width: 62px !important; height: 82px !important;
        z-index: 1; background: #f8fafc; border-radius: 10px;
        box-shadow: 0 2px 6px rgba(15,23,42,0.10);
      }
      .mlrs-stack-art-wrap.is-peeled .mlrs-stack-backing {
        transform: translate(1px, 1px);
      }
      .mlrs-dogear-btn, .app-shell .mlrs-dogear-btn {
        position: absolute !important; top: 0 !important; right: 6px !important; width: 32px !important; height: 32px !important; min-width: 32px !important; min-height: 32px !important; z-index: 6 !important;
        border: none !important; border-radius: 0 !important; padding: 0 !important; margin: 0 !important;
        background: transparent !important; box-shadow: none !important; outline: none !important; cursor: pointer !important;
      }
      .mlrs-dogear-flap {
        position: absolute; top: 1px; right: 1px; width: 14px; height: 14px; z-index: 5;
        pointer-events: none;
        background: linear-gradient(225deg, rgba(15,23,42,0.16) 0%, rgba(255,255,255,0.96) 48%, #cbd5e1 100%);
        border-bottom-left-radius: 5px;
        box-shadow: -2px 2px 4px rgba(15,23,42,0.22);
        transition: width 0.18s ease, height 0.18s ease, opacity 0.18s ease;
      }
      .mlrs-stack-art-wrap:hover .mlrs-dogear-flap {
        width: 18px; height: 18px;
      }
      .mlrs-base-tag-mini {
        position: absolute; bottom: -2px; right: 0; z-index: 7;
        font-size: 8px; font-weight: 800; letter-spacing: 0.02em;
        padding: 1px 4px; border-radius: 4px; line-height: 1.2;
        font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
        pointer-events: none; box-shadow: 0 1px 2px rgba(15,23,42,0.14);
      }
      .mlrs-base-tag-mini.base-phys { background: #0369a1; color: #ffffff; }
      .mlrs-base-tag-mini.base-relay { background: #0d9488; color: #ffffff; }
      .mlrs-base-tag-mini.base-virt { background: #1e3a8a; color: #ffffff; }
      .mlrs-info-layer-stack {
        display: grid; grid-template-columns: minmax(0, 1fr); align-items: stretch; margin-top: 2px;
      }
      .mlrs-info-layer-stack > .js-top-stencil-bindings,
      .mlrs-info-layer-stack > .mlrs-xray-box {
        grid-area: 1 / 1; transition: opacity 0.18s ease;
      }
      .mlrs-xray-box {
        display: flex !important; flex-direction: column; justify-content: center; gap: 4px;
        padding: 6px 8px; border-radius: 8px;
        font-size: 10px; line-height: 1.32;
        opacity: 0; pointer-events: none; visibility: hidden;
        box-sizing: border-box; height: 100%;
      }
      .mlrs-xray-box.base-virt {
        background: rgba(30, 64, 175, 0.09); border: 1px dashed rgba(30, 64, 175, 0.45); color: #5b21b6;
      }
      .mlrs-xray-box.base-phys {
        background: rgba(2, 132, 199, 0.09); border: 1px solid rgba(2, 132, 199, 0.38); color: #075985;
      }
      .mlrs-xray-box.base-relay {
        background: rgba(13, 148, 136, 0.10); border: 1px solid rgba(13, 148, 136, 0.42); color: #115e59;
      }
      .ha-hub-rcard.is-peeled-xray .mlrs-info-layer-stack > .js-top-stencil-bindings {
        opacity: 0 !important; pointer-events: none !important; visibility: hidden !important;
      }
      .ha-hub-rcard.is-peeled-xray .mlrs-info-layer-stack > .mlrs-xray-box {
        opacity: 1 !important; pointer-events: auto !important; visibility: visible !important;
      }
      .mlrs-night-pill {
        display: inline-flex; align-items: center; gap: 3px; padding: 1.5px 7px; border-radius: 999px;
        background: rgba(15, 23, 42, 0.06); border: 1px solid rgba(100, 116, 139, 0.34);
        font-size: 9.5px; font-weight: 700; color: #334155; cursor: pointer; user-select: none;
        transition: all 0.16s ease;
      }
      .mlrs-night-pill:hover {
        background: rgba(15, 23, 42, 0.12); border-color: #475569;
      }
      .mlrs-night-pill.is-night {
        background: #070b14 !important; color: #6ee7b7 !important; border-color: #10b981 !important;
        box-shadow: 0 0 8px rgba(16, 185, 129, 0.42) !important;
      }
      .mlrs-stack-art-wrap.is-night-glow .ha-rc-art {
        background: #070b14 !important; border-color: #1e293b !important;
        box-shadow: 0 0 12px rgba(110, 231, 183, 0.34), inset 0 0 6px rgba(16, 185, 129, 0.18) !important;
      }
      .mlrs-stack-art-wrap.is-night-glow .js-stencil-layer {
        background: #070b14 !important;
      }
    `;
    if (!doc.getElementById("mlrs-layered-peel-css")) {
      const st = doc.createElement("style");
      st.id = "mlrs-layered-peel-css";
      st.textContent = cssText;
      (doc.head || doc.documentElement).appendChild(st);
    }
    if (targetRoot && targetRoot.querySelector && !targetRoot.querySelector("#mlrs-layered-peel-local-css")) {
      const st2 = doc.createElement("style");
      st2.id = "mlrs-layered-peel-local-css";
      st2.textContent = cssText;
      targetRoot.appendChild(st2);
    }
  }


  // Strict HA vs HB Smart-Home Remote & Stencil Exclusivity Gate
  // Pure Lighting remotes/stencils -> visible in BOTH HA and HB.
  // Any remote/stencil with Smart-Home bindings or virtual SH carrier -> exclusive to its owning platform ('homeassistant' vs 'homebridge').
  function detectSmartHomePlatformOwner(rem, metaEntry, opts) {
    const r = rem || {};
    const m = metaEntry || {};
    const o = opts || {};
    const hx = String(r.hex || r.hex_id || "").toUpperCase();
    const pfx = String(r.topic_prefix || r.prefix || "").toLowerCase();
    const f = (r.facia && typeof r.facia === "object") ? r.facia : ((m.facia && typeof m.facia === "object") ? m.facia : {});

    // 1. Explicit platform ownership stamp on remote, studio_meta, or facia
    const explicitPlat = String(
      r.managed_platform || m.managed_platform || f.managed_platform || r.owner_platform || m.owner_platform || ""
    ).toLowerCase().trim();
    if (explicitPlat === "homeassistant" || explicitPlat === "ha" || explicitPlat === "home_assistant") return "homeassistant";
    if (explicitPlat === "homebridge" || explicitPlat === "hb") return "homebridge";

    // 2. Hex range & prefix conventions for platform-created virtual remotes
    if (hx.startsWith("0X4B") || pfx.includes("hb_virt") || pfx.includes("homekit_")) return "homebridge";
    if (hx.startsWith("0X3DA") || hx.startsWith("0X3DC") || hx.startsWith("0X3DE") || hx.startsWith("0X3DF") || pfx.includes("ha_virt")) return "homeassistant";

    // 3. Pad-level smart-home bindings inspection
    const pads = Object.assign({}, (m.facia && m.facia.pads) || {}, (r.facia && r.facia.pads) || {});
    let hasHaPad = false;
    let hasHbPad = false;
    for (const p of Object.values(pads)) {
      if (!p || typeof p !== "object") continue;
      if (p.hb_accessory || p.hb_aid || p.homekit_aid) hasHbPad = true;
      if (p.entity_id || (p.smartBind && (p.smartBind.entity_id || p.smartBind.ha_domain))) hasHaPad = true;
    }
    if (hasHaPad && !hasHbPad) return "homeassistant";
    if (hasHbPad && !hasHaPad) return "homebridge";

    // 4. Active local rule bindings in current surface
    if (o.hasLocalHaRules) return "homeassistant";
    if (o.hasLocalHbRules) return "homebridge";

    return "shared_lighting";
  }

  function isRemoteVisibleOnPlatform(rem, metaEntry, currentPlatform, opts) {
    const owner = detectSmartHomePlatformOwner(rem, metaEntry, opts);
    if (owner === "shared_lighting") return true;
    const cur = String(currentPlatform || "").toLowerCase();
    if (cur === "homeassistant" || cur === "ha") return owner === "homeassistant";
    if (cur === "homebridge" || cur === "hb") return owner === "homebridge";
    return true; // ESP32 Hub hardware console can inspect everything
  }


  function ensureLuminousFaciaForNight(facia) {
    if (!facia || typeof facia !== "object") return facia;
    const copy = JSON.parse(JSON.stringify(facia));
    const lum = copy.luminous || {};
    const pads = (copy.pads && typeof copy.pads === "object") ? copy.pads : {};
    const anyPadLum = Object.values(pads).some((p) => p && typeof p === "object" && p.luminous);
    if (!lum.enabled && !lum.border && !lum.header && !lum.slots && !anyPadLum) {
      copy.luminous = { enabled: true, border: true, header: true, slots: true };
    } else if (!lum.enabled) {
      copy.luminous = Object.assign({ border: true, header: true, slots: !anyPadLum }, lum, { enabled: true });
    }
    return copy;
  }


  // [MLRS_BIG_BROTHER_HUB_MANAGER_V1] In-place Hub Bulb Zone & Remote creator from HA / HB!
  function openBigBrotherHubZoneModal(opts) {
    opts = opts || {};
    const hubIp = String(opts.hubIp || window.__mlrsHubIp || "192.168.7.121").replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const hubBase = "http://" + hubIp;
    const isZh = Boolean(opts.isZh || (document.documentElement.lang || "").startsWith("zh"));
    const old = document.getElementById("mlrsBigBrotherZoneModal");
    if (old) old.remove();

    const backdrop = document.createElement("div");
    backdrop.id = "mlrsBigBrotherZoneModal";
    backdrop.style.cssText = "position:fixed;inset:0;z-index:20000;background:rgba(15,23,42,0.58);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;";
    backdrop.innerHTML = `
      <div style="width:min(480px,95vw);background:#ffffff;color:#0f172a;border-radius:16px;border:1px solid #cbd5e1;box-shadow:0 24px 48px rgba(15,23,42,0.28);overflow:hidden;">
        <div style="padding:14px 18px;background:linear-gradient(90deg,#0f172a,#1e293b);color:#ffffff;display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="background:#e11d48;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:4px;letter-spacing:0.05em;">MIBOXER HUB</span>
            <strong style="font-size:14px;">${isZh ? "新建 / 配对 2.4GHz 灯具分区" : "Add & Pair 2.4 GHz Hub Bulb Zone"}</strong>
          </div>
          <button type="button" id="bbzCloseBtn" style="background:transparent;border:0;color:#cbd5e1;font-size:18px;cursor:pointer;line-height:1;">✕</button>
        </div>
        <div style="padding:16px 18px;display:flex;flex-direction:column;gap:12px;font-size:12.5px;">
          <div style="padding:8px 10px;border-radius:10px;background:#f1f5f9;color:#334155;font-size:11.5px;line-height:1.45;">
            ${isZh
              ? `直接向网关 <b>${hubIp}</b> 注册灯具分区别名，并可在此发送 2.4 GHz 物理通电对码脉冲（无需离开当前工坊）。`
              : `Registers a new 2.4 GHz bulb zone directly on <b>${hubIp}</b> and optionally fires the 3-second power-on RF Pair burst right from here.`}
          </div>
          <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">
            <span>${isZh ? "分区名称 (Alias)" : "Zone Name (Alias)"}</span>
            <input id="bbzAlias" type="text" placeholder="${isZh ? "例如：走廊筒灯 / Studio Strip" : "e.g. Hallway Downlights"}" style="padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:13px;" />
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
            <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">
              <span>${isZh ? "遥控协议" : "Protocol"}</span>
              <select id="bbzProto" style="padding:7px 8px;border-radius:8px;border:1px solid #cbd5e1;font-size:12.5px;">
                <option value="fut089">FUT089 (8-Zone RGB+CCT)</option>
                <option value="rgb_cct">RGB+CCT (4-Zone)</option>
                <option value="fut091">FUT091 (4-Zone CCT)</option>
                <option value="rgbw">RGBW (4-Zone)</option>
                <option value="cct">CCT (Classic)</option>
              </select>
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">
              <span>${isZh ? "网关 Hex ID" : "Device Hex ID"}</span>
              <input id="bbzHex" type="text" value="0x125C" style="padding:7px 8px;border-radius:8px;border:1px solid #cbd5e1;font-family:monospace;font-size:12.5px;" />
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">
              <span>${isZh ? "分区号 (1-8)" : "Group (1-8)"}</span>
              <input id="bbzGrp" type="number" min="1" max="8" value="1" style="padding:7px 8px;border-radius:8px;border:1px solid #cbd5e1;font-size:12.5px;" />
            </label>
          </div>
          <div id="bbzStatus" style="min-height:18px;font-size:12px;font-weight:700;color:#0369a1;"></div>
          <div style="display:flex;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid #e2e8f0;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;">
              <button type="button" id="bbzPairBtn" style="padding:7px 12px;border-radius:8px;border:1px solid #10b981;background:#ecfdf5;color:#047857;font-weight:800;font-size:12px;cursor:pointer;">
                📡 ${isZh ? "发送对码 (Pair)" : "Send Pair Burst"}
              </button>
              <button type="button" id="bbzUnpairBtn" style="padding:7px 10px;border-radius:8px;border:1px solid #fda4af;background:#fff1f2;color:#be123c;font-weight:700;font-size:12px;cursor:pointer;">
                ${isZh ? "清码 (Unpair)" : "Unpair"}
              </button>
            </div>
            <button type="button" id="bbzSaveBtn" style="padding:7px 16px;border-radius:8px;border:0;background:#0f172a;color:#ffffff;font-weight:800;font-size:12.5px;cursor:pointer;">
              ✓ ${isZh ? "保存至网关" : "Save Zone to Hub"}
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const stEl = backdrop.querySelector("#bbzStatus");
    const getVals = () => {
      const alias = (backdrop.querySelector("#bbzAlias").value || "").trim();
      const proto = backdrop.querySelector("#bbzProto").value || "fut089";
      const rawHx = (backdrop.querySelector("#bbzHex").value || "0x125C").trim();
      const devId = rawHx.toLowerCase().startsWith("0x") ? parseInt(rawHx, 16) : parseInt(rawHx, 10);
      const grp = Math.max(1, Math.min(8, parseInt(backdrop.querySelector("#bbzGrp").value || "1", 10) || 1));
      const hexFmt = "0x" + (devId || 0x125C).toString(16).toUpperCase();
      return { alias, proto, devId: devId || 0x125C, hexFmt, grp };
    };

    backdrop.querySelector("#bbzCloseBtn").onclick = () => backdrop.remove();
    backdrop.onclick = (e) => { if (e.target === backdrop) backdrop.remove(); };

    const sendRfCmd = async (cmd) => {
      const v = getVals();
      stEl.style.color = "#0369a1";
      stEl.textContent = isZh ? `正在向 ${v.hexFmt} 分区 ${v.grp} 发送 ${cmd} 射频脉冲...` : `Firing 2.4 GHz '${cmd}' burst on ${v.hexFmt} Zone ${v.grp}...`;
      try {
        await fetch(`${hubBase}/gateways/${encodeURIComponent(v.hexFmt)}/${encodeURIComponent(v.proto)}/${v.grp}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command: cmd })
        });
        stEl.style.color = "#059669";
        stEl.textContent = isZh ? `✓ 已发送 ${cmd.toUpperCase()} 脉冲（请在灯具通电 3 秒内触发）` : `✓ Sent ${cmd.toUpperCase()} burst! (Trigger within 3s of powering bulb ON)`;
      } catch (err) {
        stEl.style.color = "#dc2626";
        stEl.textContent = "Hub HTTP error: " + err;
      }
    };

    backdrop.querySelector("#bbzPairBtn").onclick = () => sendRfCmd("pair");
    backdrop.querySelector("#bbzUnpairBtn").onclick = () => sendRfCmd("unpair");
    backdrop.querySelector("#bbzSaveBtn").onclick = async () => {
      const v = getVals();
      if (!v.alias) {
        stEl.style.color = "#dc2626";
        stEl.textContent = isZh ? "请输入分区名称" : "Please enter a Zone Name";
        return;
      }
      stEl.style.color = "#0369a1";
      stEl.textContent = isZh ? "正在保存至 ESP32 网关..." : "Saving zone alias to ESP32 Hub...";
      try {
        const sRes = await fetch(`${hubBase}/settings`, { cache: "no-store" });
        const cur = sRes.ok ? await sRes.json() : {};
        const aliases = Object.assign({}, cur.group_id_aliases || {});
        aliases[v.alias] = [v.proto, v.devId, v.grp];
        await fetch(`${hubBase}/settings`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ group_id_aliases: aliases })
        });
        stEl.style.color = "#059669";
        stEl.textContent = isZh ? `✓ 已保存 "${v.alias}"！正在刷新列表...` : `✓ Saved "${v.alias}" on Hub! Refreshing...`;
        if (typeof opts.onSaved === "function") opts.onSaved();
        setTimeout(() => backdrop.remove(), 700);
      } catch (err) {
        stEl.style.color = "#dc2626";
        stEl.textContent = "Save error: " + err;
      }
    };
  }
  window.openBigBrotherHubZoneModal = openBigBrotherHubZoneModal;


  // [MLRS_ABOUT_STATUS_MODAL_V1] Clean About & Hub Telemetry Dialog opened from Tools ▾
  async function openStudioAboutStatusModal(opts) {
    opts = opts || {};
    const platformName = opts.platformName || "Smart Home Studio";
    const hubIp = String(opts.hubIp || window.__mlrsHubIp || "192.168.7.121").replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const isZh = Boolean(opts.isZh || (document.documentElement.lang || "").startsWith("zh"));
    const old = document.getElementById("mlrsAboutStatusModal");
    if (old) old.remove();

    const backdrop = document.createElement("div");
    backdrop.id = "mlrsAboutStatusModal";
    backdrop.style.cssText = "position:fixed;inset:0;z-index:20000;background:rgba(15,23,42,0.56);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;";
    backdrop.innerHTML = `
      <div style="width:min(440px,94vw);background:#ffffff;color:#0f172a;border-radius:16px;border:1px solid #cbd5e1;box-shadow:0 24px 48px rgba(15,23,42,0.28);overflow:hidden;">
        <div style="padding:14px 18px;background:linear-gradient(90deg,#0f172a,#1e293b);color:#ffffff;display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="background:#e11d48;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:4px;letter-spacing:0.05em;">MIBOXER</span>
            <strong style="font-size:14px;">${isZh ? "关于与网关运行状态" : "About & Hub Connection Status"}</strong>
          </div>
          <button type="button" id="masCloseBtn" style="background:transparent;border:0;color:#cbd5e1;font-size:18px;cursor:pointer;line-height:1;">✕</button>
        </div>
        <div style="padding:16px 18px;display:flex;flex-direction:column;gap:10px;font-size:12.5px;">
          <div style="display:grid;grid-template-columns:130px 1fr;gap:8px 12px;align-items:center;padding:10px 12px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
            <span style="color:#64748b;font-weight:700;">${isZh ? "当前工作台" : "Studio Tier"}</span>
            <span style="font-weight:800;color:#0f172a;">${platformName}</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "ESP32 射频网关" : "ESP32 RF Hub"}</span>
            <span id="masHubState" style="font-family:monospace;font-weight:700;color:#0369a1;">${hubIp} (Checking...)</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "MQTT 消息总线" : "MQTT Broker"}</span>
            <span id="masMqttState" style="font-weight:700;color:#059669;">${opts.mqttText || "Connected / Active"}</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "2.4 GHz 射频层" : "2.4 GHz RF Radio"}</span>
            <span style="font-weight:700;color:#059669;">● Live (Dual-Protocol Ready)</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "灯具与遥控统计" : "Zones & Remotes"}</span>
            <span id="masCounts" style="font-weight:700;color:#334155;">${opts.countsText || "Loading..."}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:6px;">
            <a href="http://${hubIp}/#/dashboard" target="_blank" rel="noopener" style="color:#0369a1;font-weight:700;text-decoration:none;font-size:12px;">
              ↗ ${isZh ? "在新标签页打开网关控制台" : "Open Standalone Hub UI"}
            </a>
            <button type="button" id="masOkBtn" style="padding:6px 16px;border-radius:8px;border:0;background:#0f172a;color:#fff;font-weight:800;font-size:12px;cursor:pointer;">
              ${isZh ? "关闭" : "Close"}
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector("#masCloseBtn").onclick = close;
    backdrop.querySelector("#masOkBtn").onclick = close;
    backdrop.onclick = (e) => { if (e.target === backdrop) close(); };

    try {
      const [abRes, remRes, setRes] = await Promise.all([
        fetch("http://" + hubIp + "/about", { cache: "no-store" }).catch(() => null),
        fetch("http://" + hubIp + "/api/remotes", { cache: "no-store" }).catch(() => null),
        fetch("http://" + hubIp + "/settings", { cache: "no-store" }).catch(() => null),
      ]);
      const ab = (abRes && abRes.ok) ? await abRes.json() : {};
      const rems = (remRes && remRes.ok) ? await remRes.json() : [];
      const st = (setRes && setRes.ok) ? await setRes.json() : {};
      const ver = ab.version || ab.firmware || "ESP32 Studio";
      const hubEl = backdrop.querySelector("#masHubState");
      if (hubEl) {
        hubEl.style.color = abRes && abRes.ok ? "#059669" : "#d97706";
        hubEl.textContent = (abRes && abRes.ok) ? `● ${hubIp} (${ver})` : `● ${hubIp} (Via Proxy)`;
      }
      const mqEl = backdrop.querySelector("#masMqttState");
      if (mqEl && st.mqtt_server) {
        mqEl.textContent = `● ${st.mqtt_server}`;
      }
      const cntEl = backdrop.querySelector("#masCounts");
      if (cntEl) {
        const zCnt = st.group_id_aliases ? Object.keys(st.group_id_aliases).length : "—";
        const rCnt = Array.isArray(rems) ? rems.length : "—";
        cntEl.textContent = `${zCnt} Paired Zones · ${rCnt} Hub Remotes`;
      }
    } catch (_) {}
  }
  window.openStudioAboutStatusModal = openStudioAboutStatusModal;

  function attachExports() {
    const api = root.MiLightRemoteStudio;
    if (api && typeof api === "object") {
      api.hasMeaningfulFacia = hasMeaningfulFacia;
      api.resolveLayeredRemoteSpec = resolveLayeredRemoteSpec;
      api.isRemoteAlreadyStencilOrVirtual = isRemoteAlreadyStencilOrVirtual;
      api.canMountStencilOnBase = canMountStencilOnBase;
      api.computeDogEarPeelStyle = computeDogEarPeelStyle;
      api.installLayeredPeelCardCss = installLayeredPeelCardCss;
      api.ensureLuminousFaciaForNight = ensureLuminousFaciaForNight;
      api.detectSmartHomePlatformOwner = detectSmartHomePlatformOwner;
      api.isRemoteVisibleOnPlatform = isRemoteVisibleOnPlatform;
    }
    root.MlrsLayeredPeel = {
      hasMeaningfulFacia,
      resolveLayeredRemoteSpec,
      isRemoteAlreadyStencilOrVirtual,
      canMountStencilOnBase,
      computeDogEarPeelStyle,
      installLayeredPeelCardCss,
      ensureLuminousFaciaForNight,
      detectSmartHomePlatformOwner,
      isRemoteVisibleOnPlatform
    };
  }
  attachExports();
  setTimeout(attachExports, 0);
})(typeof window !== "undefined" ? window : globalThis);


/* [MLRS_SHARED_STUDIO_TOUCH_AND_I18N_V2] */
;(function injectMlrsSharedTouchCss() {
  if (typeof document === "undefined" || document.getElementById("mlrs-shared-touch-v2")) return;
  const st = document.createElement("style");
  st.id = "mlrs-shared-touch-v2";
  st.textContent = `
    .shwb-btn, .shwb-zpill, .mlrs-btn, #docPrevSrcBtn, #docNextSrcBtn, [data-mlrs-lang-wrap] button {
      min-height: 34px !important;
      min-width: 34px !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .shwb-btn, .mlrs-btn { padding-top: 6px !important; padding-bottom: 6px !important; }
    select.mlrs-select, input.mlrs-input { min-height: 36px !important; }
    @media (max-width: 680px) {
      .shwb-tabs {
        display: grid !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 6px !important;
      }
      .shwb-tab { width: 100% !important; min-width: 0 !important; }
    }
  `;
  (document.head || document.documentElement).appendChild(st);
})();


/* [MLRS_INLINE_LANG_AND_CHIP_TOUCH_V3] */
;(function fixMlrsInlineLangButtonsV3() {
  if (typeof document === "undefined") return;
  if (!document.getElementById("mlrs-inline-touch-v3")) {
    const st = document.createElement("style");
    st.id = "mlrs-inline-touch-v3";
    st.textContent = `
      button.rtab,
      button.mlrs-eco-tab,
      button#mlrsEcoCloseBtn,
      button.btn-chip,
      button.dock-only-open {
        min-height: 32px !important;
        min-width: 34px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        flex-shrink: 0 !important;
      }
      button.rtab { padding: 5px 10px !important; }
      button.mlrs-eco-tab { min-height: 34px !important; padding: 6px 12px !important; white-space: nowrap !important; }
      button#mlrsEcoCloseBtn { min-height: 34px !important; padding: 6px 12px !important; }
    `;
    (document.head || document.documentElement).appendChild(st);
  }
  function upgradeLangBtns() {
    document.querySelectorAll("button").forEach((b) => {
      const t = (b.textContent || "").trim();
      if (t === "🌐 EN" || t === "EN" || t === "简体中文") {
        b.style.setProperty("min-height", "32px", "important");
        b.style.setProperty("min-width", "42px", "important");
        b.style.setProperty("padding", "5px 10px", "important");
        b.style.setProperty("display", "inline-flex", "important");
        b.style.setProperty("align-items", "center", "important");
        b.style.setProperty("justify-content", "center", "important");
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", upgradeLangBtns);
  else upgradeLangBtns();
  setTimeout(upgradeLangBtns, 250);
  window.addEventListener("click", () => setTimeout(upgradeLangBtns, 60), { passive: true });
  window.addEventListener("mlrs-lang-changed", () => setTimeout(upgradeLangBtns, 40));
})();


/* [MLRS_SAMPLE_LAB_AND_MODAL_COLLISION_FIX_V4] */
;(function installMlrsModalCollisionFixesV4() {
  if (typeof document === "undefined") return;
  if (!document.getElementById("mlrs-modal-collision-fix-v4")) {
    const st = document.createElement("style");
    st.id = "mlrs-modal-collision-fix-v4";
    st.textContent = `
      /* 1. Prevent flex-column compression & vertical text bleed on all 36 Factory Base Remote rows! */
      #mlrsSampleBaseList > button.mlrs-wf-item,
      button.mlrs-wf-item,
      .mlrs-wf-item {
        flex-shrink: 0 !important;
        height: auto !important;
        min-height: 58px !important;
        padding: 8px 10px !important;
        align-items: flex-start !important;
        overflow: visible !important;
        line-height: 1.35 !important;
      }
      /* 2. Factory Base Hardware hero box: clean wrapping flex flow so CTA button NEVER collides with title/capabilities! */
      .mlrs-sample-hero {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: flex-start !important;
        justify-content: space-between !important;
        gap: 12px !important;
      }
      .mlrs-sample-hero-info {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: flex-start !important;
        gap: 12px !important;
        flex: 1 1 280px !important;
        min-width: 0 !important;
      }
      .mlrs-sample-hero-text {
        flex: 1 1 180px !important;
        min-width: 0 !important;
        overflow-wrap: anywhere !important;
      }
      .mlrs-sample-hero-actions {
        display: flex !important;
        flex-wrap: wrap !important;
        gap: 8px !important;
        align-items: center !important;
        flex: 0 0 auto !important;
        max-width: 100% !important;
      }
      #mlrsSampleStartBareBtn {
        white-space: normal !important;
        height: auto !important;
        min-height: 36px !important;
        max-width: 100% !important;
        text-align: center !important;
      }
      /* 3. Responsive Sample Lab 2-column -> stacked 1-column on tablets/phones (<= 920px) */
      @media (max-width: 920px) {
        .mlrs-sample-split {
          display: flex !important;
          flex-direction: column !important;
          overflow-y: auto !important;
          overflow-x: hidden !important;
        }
        .mlrs-sample-split > .mlrs-col {
          flex: 0 0 auto !important;
          max-height: 250px !important;
          width: 100% !important;
          border-right: none !important;
          border-bottom: 1px solid var(--mlrs-border, #e2e8f0) !important;
        }
        .mlrs-sample-split > .mlrs-sample-right {
          flex: 0 0 auto !important;
          overflow-y: visible !important;
          width: 100% !important;
        }
      }
      @media (max-width: 820px) {
        .mlrs-sample-compare-grid {
          grid-template-columns: 1fr !important;
        }
      }
      /* 4. Expand transparent dog-ear peel hitbox to 32x32px without changing the 14x14px visual flap */
      .mlrs-dogear-btn, .app-shell .mlrs-dogear-btn {
        width: 32px !important;
        height: 32px !important;
        min-width: 32px !important;
        min-height: 32px !important;
        top: -2px !important;
        right: 2px !important;
      }
      /* 5. Ensure BigBrother & About modal close buttons meet >=34px touch target */
      #bbzCloseBtn, #masCloseBtn {
        min-width: 34px !important;
        min-height: 34px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function normalizeDynamicLangPills(rootNode) {
    if (!rootNode || !rootNode.querySelectorAll) return;
    rootNode.querySelectorAll("button").forEach((b) => {
      const t = (b.textContent || "").trim();
      if (t === "🌐 EN" || t === "EN" || t === "简体中文") {
        b.style.setProperty("min-height", "32px", "important");
        b.style.setProperty("min-width", "44px", "important");
        b.style.setProperty("padding", "5px 10px", "important");
        b.style.setProperty("display", "inline-flex", "important");
        b.style.setProperty("align-items", "center", "important");
        b.style.setProperty("justify-content", "center", "important");
      }
    });
  }
  if (document.body) {
    normalizeDynamicLangPills(document.body);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.addedNodes && Array.from(m.addedNodes).some(n => n && n.nodeType === 1)) {
          normalizeDynamicLangPills(document.body);
          break;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  } else {
    window.addEventListener("DOMContentLoaded", () => normalizeDynamicLangPills(document.body));
  }
})();

/* [MLRS_STENCIL_ACC_LINKS_AND_PRESET_I18N_V5] */
;(function installMlrsAccLinksAndPresetI18nV5() {
  if (typeof document === "undefined") return;
  if (!document.getElementById("mlrs-acc-links-v5")) {
    const st = document.createElement("style");
    st.id = "mlrs-acc-links-v5";
    st.textContent = `
      .mlrs-col a[data-act="exp"],
      .mlrs-col a[data-act="col"],
      .mlrs-modal a[data-act="exp"],
      .mlrs-modal a[data-act="col"] {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        min-height: 32px !important;
        min-width: 52px !important;
        padding: 5px 10px !important;
        border-radius: 7px !important;
        border: 1px solid var(--mlrs-border, #cbd5e1) !important;
        background: var(--mlrs-muted, #f8fafc) !important;
        color: var(--mlrs-fg, #0f172a) !important;
        text-decoration: none !important;
        font-size: 11.5px !important;
        font-weight: 700 !important;
        white-space: nowrap !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  let busy = false;
  function localizeStencilPresetOptions() {
    if (busy) return;
    busy = true;
    try {
      const lang = String(localStorage.getItem("mlrs_ui_lang_v1") || document.documentElement.lang || "en").toLowerCase();
      const isZh = lang.startsWith("zh");
      document.querySelectorAll(".mlrs-modal select option").forEach((opt) => {
        if (!opt.dataset.origEn) opt.dataset.origEn = opt.textContent;
        const orig = opt.dataset.origEn;
        const nextTxt = isZh
          ? orig
              .replace(/Petal Hybrid:\s*Zone-1 Whole 3D Home\s*\(6-Petal Ring \+ Split Bars\)/gi, "花瓣混控：1区全屋 3D 智能空间 (六瓣环 + 分段条)")
              .replace(/Whole 3D Home/gi, "全屋 3D 空间")
              .replace(/3D Home/gi, "3D 空间")
          : orig;
        if (opt.textContent !== nextTxt) {
          opt.textContent = nextTxt;
        }
      });
    } finally {
      busy = false;
    }
  }

  if (document.body) {
    const mo = new MutationObserver((muts) => {
      if (busy) return;
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n && n.nodeType === 1) {
            localizeStencilPresetOptions();
            return;
          }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener("mlrs-lang-changed", () => setTimeout(localizeStencilPresetOptions, 30));
})();

/* [MLRS_RESPONSIVE_REDESIGN_V10]
 * Human-Sanity Mobile & Tablet Architecture (Portrait + Short Landscape):
 * 1. Higher CSS specificity (`html body ...`) + dynamic last-in-<head> promotion so
 *    Remote Doctor's dynamically injected line-8093 '66px ... !important' grid NEVER wins!
 * 2. Remote Doctor Short Landscape (<=540px tall): Single 36px header with pinned Close button,
 *    compact tab+dropdown row, 2-column side-by-side Source SVG + Target Zones, 28px HUD ticker.
 * 3. Stencil Designer Short Landscape (<=540px tall & >=560px wide): 2-column side-by-side
 *    workspace (Left 44%: full B8 SVG faceplate above the fold; Right 56%: scrollable inspector).
 * 4. Remotes Workbench (.shwb-wrap) Short Landscape: 2-column side-by-side (Left 34%: vertical
 *    scrollable remote list; Right 66%: active remote #wbSvgMount visible right at the top!).
 */
;(function installMlrsResponsiveRedesignV10() {
  if (typeof document === "undefined" || window.__mlrsResponsiveV10Installed) return;
  window.__mlrsResponsiveV10Installed = true;

  const V10_CSS = `
    .mlrs-doc-mob-switch { display: none !important; }

    /* --- STRICT SVG CONTAINMENT INSIDE REMOTE DOCTOR --- */
    html body .mlrs-doc-modal .mlrs-stage-pane,
    .mlrs-doc-modal .mlrs-stage-pane {
      display: flex !important;
      flex-direction: column !important;
      min-width: 0 !important;
    }
    html body .mlrs-doc-modal .mlrs-svg-host,
    .mlrs-doc-modal .mlrs-svg-host {
      position: relative !important;
      overflow: hidden !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 100% !important;
      padding: 6px !important;
      box-sizing: border-box !important;
    }
    html body .mlrs-doc-modal .mlrs-svg-host > div,
    .mlrs-doc-modal .mlrs-svg-host > div {
      max-width: 100% !important;
      max-height: 100% !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    html body .mlrs-doc-modal .mlrs-svg-host svg,
    .mlrs-doc-modal .mlrs-svg-host svg {
      max-width: 100% !important;
      width: auto !important;
      height: auto !important;
      object-fit: contain !important;
    }

    /* Unified Mobile Bar: [Remote Select Dropdown] + [Remote | Zones] */
    .mlrs-doc-mob-bar {
      display: none;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
      width: 100%;
      flex-shrink: 0;
    }
    .mlrs-doc-mob-sel {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 34px !important;
      padding: 4px 10px !important;
      border-radius: 9px !important;
      border: 1px solid #94a3b8 !important;
      background: #ffffff !important;
      color: #0f172a !important;
      font-size: 12px !important;
      font-weight: 800 !important;
    }
    .mlrs-doc-mob-seg {
      display: inline-flex;
      gap: 3px;
      padding: 3px;
      background: #e2e8f0;
      border-radius: 9px;
      flex-shrink: 0;
    }
    .mlrs-doc-mob-sbtn {
      min-height: 31px !important;
      padding: 3px 10px !important;
      border-radius: 7px !important;
      border: none !important;
      background: transparent !important;
      color: #334155 !important;
      font-size: 11.5px !important;
      font-weight: 800 !important;
      cursor: pointer;
      white-space: nowrap;
    }
    .mlrs-doc-mob-sbtn.active {
      background: #ffffff !important;
      color: #0369a1 !important;
      box-shadow: 0 1px 4px rgba(15,23,42,0.12) !important;
    }

    /* =========================================================================
       A1. REMOTE DOCTOR — PORTRAIT TABLETS (681..1080px wide AND >540px tall)
       ========================================================================= */
    @media (max-width: 1080px) and (min-width: 681px) and (min-height: 541px) {
      html body .mlrs-doc-backdrop .mlrs-doc-modal,
      .mlrs-doc-modal { width: 96vw !important; height: 95dvh !important; max-height: 95dvh !important; }
      html body .mlrs-doc-modal .mlrs-doc-hdr,
      .mlrs-doc-hdr { padding: 10px 14px !important; flex-wrap: wrap !important; gap: 6px !important; }
      html body .mlrs-doc-modal .mlrs-doc-hdr > div:first-child > div:last-child,
      .mlrs-doc-hdr > div:first-child > div:last-child { display: none !important; }
      html body .mlrs-doc-modal .mlrs-doc-body,
      .mlrs-doc-body { display: block !important; overflow-y: auto !important; overflow-x: hidden !important; padding: 10px 12px !important; }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit,
      .mlrs-doc-modal .mlrs-dual-cockpit {
        display: flex !important; flex-direction: column !important; grid-template-columns: 1fr !important;
        height: auto !important; min-height: 0 !important; gap: 8px !important; overflow: visible !important;
        border: none !important; background: transparent !important;
      }
      html body .mlrs-doc-modal .mlrs-vrail,
      .mlrs-doc-modal .mlrs-vrail {
        flex-direction: row !important; justify-content: flex-start !important; align-items: center !important;
        gap: 8px !important; padding: 6px 10px !important; border: 1px solid #cbd5e1 !important;
        border-radius: 11px !important; overflow-x: auto !important; width: 100% !important;
      }
      .mlrs-vrail #docVRailDots { flex-direction: row !important; margin: 0 !important; gap: 8px !important; }
      .mlrs-vdot { width: 46px !important; height: 50px !important; flex-shrink: 0 !important; }
      html body .mlrs-doc-modal .mlrs-bridge-col,
      .mlrs-doc-modal .mlrs-bridge-col {
        flex-direction: row !important; justify-content: space-between !important; align-items: center !important;
        padding: 6px 12px !important; border: 1px solid #cbd5e1 !important; border-radius: 10px !important; width: 100% !important;
      }
      .mlrs-bridge-col #docBridgeArrow { font-size: 16px !important; transform: rotate(90deg); }
      html body .mlrs-doc-modal .mlrs-svg-host,
      .mlrs-doc-modal .mlrs-svg-host { height: 280px !important; min-height: 260px !important; max-height: 290px !important; }
      html body .mlrs-doc-modal .mlrs-svg-host svg,
      .mlrs-doc-modal .mlrs-svg-host svg { max-height: 262px !important; }
      .mlrs-doc-zgrid { max-height: none !important; overflow: visible !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
      .mlrs-hud-bar { margin-top: 8px !important; padding: 7px 12px !important; border-radius: 10px !important; }
    }

    /* =========================================================================
       A2. REMOTE DOCTOR — PORTRAIT PHONES (<=680px wide AND >540px tall)
       ========================================================================= */
    @media (max-width: 680px) and (min-height: 541px) {
      html body .mlrs-doc-backdrop, .mlrs-doc-backdrop { padding: 0 !important; }
      html body .mlrs-doc-backdrop .mlrs-doc-modal,
      .mlrs-doc-modal { width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important; border-radius: 0 !important; }
      html body .mlrs-doc-modal .mlrs-doc-hdr,
      .mlrs-doc-hdr {
        padding: 6px 10px !important; gap: 5px !important; flex-wrap: wrap !important;
        justify-content: space-between !important;
      }
      html body .mlrs-doc-modal .mlrs-doc-hdr > div:first-child > div:last-child,
      .mlrs-doc-hdr > div:first-child > div:last-child { display: none !important; }
      .mlrs-doc-hdr span[style*="18.5px"] { font-size: 13px !important; }
      /* Keep Close button ALWAYS visible on-screen on portrait phones! */
      html body .mlrs-doc-modal .mlrs-doc-hdr > div:last-child,
      .mlrs-doc-hdr > div:last-child {
        width: 100% !important; display: flex !important; flex-wrap: wrap !important;
        justify-content: space-between !important; gap: 4px !important;
      }
      .mlrs-doc-hdr button, .mlrs-doc-hdr label {
        min-height: 31px !important; padding: 3px 7px !important; font-size: 10.5px !important;
        white-space: nowrap !important;
      }
      /* Hide non-essential New Virtual B8 & Safe Reset buttons in tiny phone header (available in Workbench/Wizard) so Close never overflows! */
      .mlrs-doc-hdr #docCreateVirtB8Btn, .mlrs-doc-hdr #docSafeResetBtn { display: none !important; }
      html body .mlrs-doc-modal .mlrs-doc-tabs,
      .mlrs-doc-tabs {
        padding: 4px 10px !important; gap: 5px !important; flex-wrap: nowrap !important;
        overflow-x: auto !important; scrollbar-width: none !important;
      }
      .mlrs-doc-tabs::-webkit-scrollbar { display: none !important; }
      .mlrs-doc-tab, .mlrs-doc-tabs .mlrs-btn {
        min-height: 31px !important; padding: 3px 9px !important; font-size: 11px !important;
        white-space: nowrap !important; flex-shrink: 0 !important;
      }
      html body .mlrs-doc-modal .mlrs-doc-body,
      .mlrs-doc-body {
        display: flex !important; flex-direction: column !important; overflow-y: auto !important;
        overflow-x: hidden !important; padding: 8px 10px !important; flex: 1 1 auto !important; min-height: 0 !important;
      }
      html body .mlrs-doc-modal .mlrs-vrail,
      html body .mlrs-doc-modal .mlrs-bridge-col,
      .mlrs-doc-modal .mlrs-vrail,
      .mlrs-doc-modal .mlrs-bridge-col { display: none !important; }
      .mlrs-doc-mob-bar { display: flex !important; }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit,
      .mlrs-doc-modal .mlrs-dual-cockpit {
        display: flex !important; flex-direction: column !important; grid-template-columns: 1fr !important;
        flex: 1 1 auto !important; height: auto !important; min-height: 0 !important;
        border: none !important; background: transparent !important; gap: 8px !important;
      }
      html body .mlrs-doc-modal .mlrs-dual-cockpit[data-mob-pane="src"] .mlrs-tgt-pane-v10,
      .mlrs-dual-cockpit[data-mob-pane="src"] .mlrs-tgt-pane-v10 { display: none !important; }
      html body .mlrs-doc-modal .mlrs-dual-cockpit[data-mob-pane="tgt"] .mlrs-src-pane-v10,
      .mlrs-dual-cockpit[data-mob-pane="tgt"] .mlrs-src-pane-v10 { display: none !important; }
      html body .mlrs-doc-modal .mlrs-stage-pane,
      .mlrs-doc-modal .mlrs-stage-pane { padding: 8px 10px !important; border-radius: 12px !important; border: 1px solid #cbd5e1 !important; background: #ffffff !important; }
      html body .mlrs-doc-modal .mlrs-svg-host,
      .mlrs-doc-modal .mlrs-svg-host { height: min(46dvh, 290px) !important; min-height: 230px !important; max-height: 290px !important; margin-top: 4px !important; }
      html body .mlrs-doc-modal .mlrs-svg-host svg,
      .mlrs-doc-modal .mlrs-svg-host svg { max-height: min(43dvh, 270px) !important; }
      .mlrs-doc-zgrid { max-height: none !important; overflow: visible !important; grid-template-columns: 1fr !important; }
      html body .mlrs-doc-modal .mlrs-hud-bar,
      .mlrs-doc-modal .mlrs-hud-bar { margin-top: 6px !important; padding: 5px 10px !important; border-radius: 9px !important; flex-shrink: 0 !important; }
      .mlrs-hud-bar > span:last-child { display: none !important; }
      #docLiveHudText { font-size: 11px !important; line-height: 1.25 !important; }
    }

    /* =========================================================================
       A3. REMOTE DOCTOR — SHORT LANDSCAPE PHONES (height <= 540px, e.g. 667x375 & 844x390)
       High-specificity override beats line 8093's '66px ... !important' so Source SVG (44%)
       and Target Zones (56%) sit side-by-side in full view with Close button pinned on-screen!
       ========================================================================= */
    @media (max-height: 540px) {
      html body .mlrs-doc-backdrop, .mlrs-doc-backdrop { padding: 0 !important; }
      html body .mlrs-doc-backdrop .mlrs-doc-modal,
      .mlrs-doc-modal {
        width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important;
        border-radius: 0 !important; display: flex !important; flex-direction: column !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-hdr,
      .mlrs-doc-modal .mlrs-doc-hdr {
        padding: 3px 10px !important; flex-wrap: nowrap !important; gap: 6px !important;
        justify-content: space-between !important; overflow: hidden !important; min-height: 36px !important;
      }
      .mlrs-doc-hdr > div:first-child { min-width: 0 !important; flex: 1 1 auto !important; overflow: hidden !important; }
      .mlrs-doc-hdr > div:first-child > div:first-child { flex-wrap: nowrap !important; white-space: nowrap !important; overflow: hidden !important; }
      .mlrs-doc-hdr > div:first-child > div:last-child { display: none !important; }
      .mlrs-doc-hdr span[style*="18.5px"] { font-size: 12.5px !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
      /* Hide secondary header buttons on short landscape so [TRANSMIT RF] + [X Close] ALWAYS fit 100% inside 0..vw! */
      .mlrs-doc-hdr > div:last-child { flex-wrap: nowrap !important; gap: 5px !important; flex-shrink: 0 !important; }
      .mlrs-doc-hdr > div:last-child button:not(:last-child) { display: none !important; }
      .mlrs-doc-hdr button, .mlrs-doc-hdr label {
        min-height: 30px !important; padding: 2px 8px !important; font-size: 10.5px !important; white-space: nowrap !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-tabs,
      .mlrs-doc-modal .mlrs-doc-tabs {
        padding: 2px 10px !important; gap: 5px !important; flex-wrap: nowrap !important;
        overflow-x: auto !important; min-height: 34px !important;
      }
      .mlrs-doc-tab, .mlrs-doc-tabs .mlrs-btn {
        min-height: 30px !important; padding: 2px 9px !important; font-size: 11px !important; white-space: nowrap !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-body,
      .mlrs-doc-modal .mlrs-doc-body {
        display: flex !important; flex-direction: column !important;
        overflow-y: auto !important; overflow-x: hidden !important;
        padding: 4px 8px !important; gap: 4px !important;
        flex: 1 1 auto !important; min-height: 0 !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-vrail,
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-bridge-col,
      .mlrs-doc-modal .mlrs-vrail,
      .mlrs-doc-modal .mlrs-bridge-col { display: none !important; }

      .mlrs-doc-mob-bar { display: flex !important; margin-bottom: 2px !important; }
      .mlrs-doc-mob-sel { min-height: 30px !important; padding: 2px 8px !important; font-size: 11.5px !important; }
      .mlrs-doc-mob-seg { display: none !important; }

      /* CRITICAL: Higher specificity than line 8093 '.mlrs-dual-cockpit' so 2 equal panes render side-by-side! */
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit,
      .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit {
        display: grid !important;
        grid-template-columns: minmax(210px, 0.88fr) minmax(240px, 1.12fr) !important;
        gap: 8px !important;
        flex: 1 1 auto !important;
        height: auto !important;
        min-height: 195px !important;
        border: none !important;
        background: transparent !important;
        align-items: stretch !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit .mlrs-src-pane-v10,
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit .mlrs-tgt-pane-v10,
      .mlrs-doc-modal .mlrs-dual-cockpit .mlrs-stage-pane {
        display: flex !important;
        flex-direction: column !important;
        padding: 6px 8px !important;
        border: 1px solid #cbd5e1 !important;
        border-radius: 10px !important;
        background: #ffffff !important;
        min-width: 0 !important;
        width: auto !important;
      }
      /* Hide verbose "SOURCE REMOTE (UP/DOWN OR SWIPE)" & "0x125C directly drives..." helper lines on 375px-tall landscape so SVG & Zones fit above the fold! */
      html body .mlrs-doc-modal .mlrs-stage-pane > div:first-child div[style*="uppercase"],
      html body .mlrs-doc-modal .mlrs-tgt-pane-v10 div[style*="color:#64748b"] {
        display: none !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-svg-host,
      .mlrs-doc-modal .mlrs-svg-host {
        height: 184px !important;
        min-height: 172px !important;
        max-height: 192px !important;
        padding: 2px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-svg-host svg,
      .mlrs-doc-modal .mlrs-svg-host svg {
        max-height: 176px !important;
        height: 174px !important;
      }
      html body .mlrs-doc-modal .mlrs-doc-zgrid,
      .mlrs-doc-modal .mlrs-doc-zgrid {
        max-height: 190px !important;
        overflow-y: auto !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 4px !important;
      }
      html body .mlrs-doc-modal .mlrs-hud-bar,
      .mlrs-doc-modal .mlrs-hud-bar {
        margin-top: 2px !important;
        padding: 3px 10px !important;
        border-radius: 8px !important;
        min-height: 26px !important;
        flex-shrink: 0 !important;
      }
      .mlrs-hud-bar > span:first-child { padding: 1px 6px !important; font-size: 9.5px !important; }
      .mlrs-hud-bar > span:last-child { display: none !important; }
      #docLiveHudText {
        font-size: 10.5px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
    }

    /* =========================================================================
       B1. STENCIL DESIGNER — PORTRAIT TABLETS & PORTRAIT PHONES
       (<=1120px wide AND >540px tall: Stage-First Vertical Stack)
       ========================================================================= */
    @media (max-width: 1120px) and (min-height: 541px) {
      html body .mlrs-modal, .mlrs-modal {
        width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important; border-radius: 0 !important;
      }
      .mlrs-modal .mlrs-topbar { padding: 6px 10px !important; gap: 5px !important; }
      .mlrs-modal .mlrs-preset-bar { padding: 5px 10px !important; gap: 5px !important; }
      .mlrs-modal .mlrs-stencil-flowbar, .mlrs-modal #mlrsStudioTourMount { display: none !important; }
      .mlrs-modal .mlrs-body {
        display: flex !important; flex-direction: column !important; grid-template-columns: 1fr !important;
        overflow-y: auto !important; overflow-x: hidden !important; flex: 1 1 auto !important; min-height: 0 !important;
      }
      .mlrs-modal .mlrs-stage-wrap {
        order: -1 !important; flex: 0 0 auto !important; width: 100% !important; max-width: 100% !important;
        padding: 6px 10px !important; overflow: hidden !important;
      }
      .mlrs-modal .mlrs-stage-wrap > div:first-child { display: none !important; }
      .mlrs-modal #mlrsCanvasStage { min-height: 230px !important; }
      .mlrs-modal .mlrs-stage-wrap svg {
        max-height: min(44dvh, 290px) !important; width: auto !important; height: auto !important; max-width: 100% !important;
      }
      .mlrs-modal .mlrs-col {
        flex: 0 0 auto !important; width: 100% !important; max-width: 100% !important; overflow: visible !important;
        border-right: none !important; border-left: none !important; border-top: 1px solid var(--mlrs-border, #cbd5e1) !important;
        padding: 10px 12px !important;
      }
    }

    /* =========================================================================
       B2. STENCIL DESIGNER — SHORT LANDSCAPE (height <= 540px, e.g. 667x375 & 844x390)
       TRUE 2-COLUMN SIDE-BY-SIDE WORKSPACE:
       Left 43%: Full B8 Faceplate SVG completely visible above the fold!
       Right 57%: Independently scrollable Slot Inspector + Theme controls!
       ========================================================================= */
    @media (max-height: 540px) {
      html body .mlrs-modal, .mlrs-modal {
        width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important;
        border-radius: 0 !important; display: flex !important; flex-direction: column !important;
      }
      /* Single slim 38px topbar: keep 1/2/3 step buttons + EN/ZH + Close; hide decorative mm & autosave pills */
      html body .mlrs-modal .mlrs-topbar, .mlrs-modal .mlrs-topbar {
        padding: 3px 10px !important; gap: 6px !important; flex-wrap: nowrap !important;
        overflow-x: auto !important; min-height: 38px !important; flex-shrink: 0 !important;
        scrollbar-width: none !important;
      }
      .mlrs-modal .mlrs-topbar::-webkit-scrollbar { display: none !important; }
      .mlrs-modal .mlrs-topbar span[style*="mm"],
      .mlrs-modal .mlrs-topbar #mlrsAutosaveBadge,
      .mlrs-modal .mlrs-topbar #mlrsFullscreenBtn {
        display: none !important;
      }
      .mlrs-modal .mlrs-topbar button {
        min-height: 31px !important; padding: 3px 9px !important; font-size: 11px !important; white-space: nowrap !important;
      }
      /* Hide 96px gold preset bar, tour mount, & 4-step flowbar on 390px-tall landscape so canvas gets 100% height! */
      html body .mlrs-modal .mlrs-preset-bar,
      html body .mlrs-modal .mlrs-stencil-flowbar,
      html body .mlrs-modal #mlrsStudioTourMount,
      .mlrs-modal .mlrs-preset-bar,
      .mlrs-modal .mlrs-stencil-flowbar,
      .mlrs-modal #mlrsStudioTourMount {
        display: none !important;
      }
      /* 2-Column Side-by-Side Body: Left = Fixed Full Faceplate Stage, Right = Scrollable Inspector + Style */
      html body .mlrs-modal .mlrs-body, .mlrs-modal .mlrs-body {
        display: grid !important;
        grid-template-columns: minmax(215px, 0.84fr) minmax(260px, 1.16fr) !important;
        grid-template-rows: auto auto !important;
        flex: 1 1 auto !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        align-items: start !important;
      }
      html body .mlrs-modal .mlrs-stage-wrap, .mlrs-modal .mlrs-stage-wrap {
        grid-column: 1 !important;
        grid-row: 1 / span 2 !important;
        position: sticky !important;
        top: 0 !important;
        padding: 4px 8px !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        overflow: hidden !important;
        border-right: 1px solid var(--mlrs-border, #cbd5e1) !important;
      }
      /* Hide verbose "Design Mode: Click any button..." text & test banner spacing above canvas on short landscape */
      .mlrs-modal .mlrs-stage-wrap > div:first-child { display: none !important; }
      .mlrs-modal .mlrs-stage-wrap > div:nth-child(2) { margin-bottom: 4px !important; transform: scale(0.94); }
      .mlrs-modal .mlrs-stage-card { padding: 4px !important; width: 100% !important; }
      .mlrs-modal #mlrsCanvasStage {
        min-height: 0 !important;
        height: calc(100dvh - 122px) !important;
        max-height: 270px !important;
      }
      .mlrs-modal #mlrsCanvasStage svg,
      .mlrs-modal .mlrs-stage-wrap svg {
        max-height: calc(100dvh - 128px) !important;
        height: calc(100dvh - 128px) !important;
        width: auto !important;
        max-width: 100% !important;
      }
      .mlrs-modal #mlrsTestBanner { margin-top: 2px !important; font-size: 10px !important; }
      /* Right Column: Selected Button Slot Inspector first (row 1), Whole-Panel Theme below (row 2) */
      html body .mlrs-modal .mlrs-body > .mlrs-col:last-child,
      .mlrs-modal .mlrs-body > .mlrs-col:last-child {
        grid-column: 2 !important;
        grid-row: 1 !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 8px 10px !important;
        border: none !important;
        overflow: visible !important;
      }
      html body .mlrs-modal .mlrs-body > .mlrs-col:first-child,
      .mlrs-modal .mlrs-body > .mlrs-col:first-child {
        grid-column: 2 !important;
        grid-row: 2 !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 8px 10px !important;
        border: none !important;
        border-top: 1px solid var(--mlrs-border, #cbd5e1) !important;
        overflow: visible !important;
      }
      /* Slim 36px bottom footer bar */
      html body .mlrs-modal > div:last-child,
      .mlrs-modal .mlrs-footer {
        padding: 4px 10px !important;
        min-height: 36px !important;
        flex-shrink: 0 !important;
      }
      .mlrs-modal > div:last-child button {
        min-height: 30px !important;
        padding: 3px 10px !important;
        font-size: 11px !important;
      }
    }

    /* =========================================================================
       C. SMART HOME REMOTES WORKBENCH (.shwb-wrap) — PORTRAIT + LANDSCAPE SPLIT
       ========================================================================= */
    .shwb-wrap, .shwb-strip-card { max-width: 100% !important; overflow-x: hidden !important; }

    /* Portrait Tablet (561..820px wide AND >540px tall): 2-col remote chips */
    @media (max-width: 820px) and (min-width: 561px) and (min-height: 541px) {
      .shwb-strip-card .shwb-chips {
        display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 8px !important; overflow-x: visible !important;
      }
      .shwb-wrap button.shwb-rchip { min-width: 0 !important; max-width: 100% !important; width: 100% !important; }
    }
    /* Portrait Phone (<=560px wide AND >540px tall): 1-col full-width remote chips */
    @media (max-width: 560px) and (min-height: 541px) {
      .shwb-strip-card .shwb-chips {
        display: grid !important; grid-template-columns: 1fr !important; gap: 7px !important;
      }
      .shwb-wrap button.shwb-rchip { min-width: 0 !important; max-width: 100% !important; width: 100% !important; }
    }
    /* Short Landscape Phone (height <= 540px AND width >= 560px):
       Put Remote Selector Strip on LEFT (34%) and Active Remote Stage on RIGHT (66%)
       so Master Bedroom FUT089 faceplate is 100% visible right at the top of the screen! */
    @media (max-height: 540px) and (min-width: 560px) {
      .shwb-wrap {
        display: grid !important;
        grid-template-columns: minmax(200px, 0.52fr) minmax(300px, 1fr) !important;
        gap: 8px !important;
        align-items: start !important;
      }
      .shwb-flowbar, .shwb-keybar { grid-column: 1 / -1 !important; }
      .shwb-strip-card {
        grid-column: 1 !important;
        padding: 7px 8px !important;
        max-height: calc(100dvh - 64px) !important;
        overflow-y: auto !important;
      }
      .shwb-strip-card .shwb-chips {
        display: flex !important;
        flex-direction: column !important;
        gap: 6px !important;
        overflow-x: hidden !important;
      }
      .shwb-wrap button.shwb-rchip {
        min-width: 0 !important;
        max-width: 100% !important;
        width: 100% !important;
        padding: 6px 8px !important;
      }
      /* Hide secondary Export/Import buttons in narrow left rail on phone landscape */
      .shwb-strip-card button[id*="Export"], .shwb-strip-card button[id*="Import"],
      .shwb-strip-card #wbToggleKeyPillBtn {
        display: none !important;
      }
      .shwb-main {
        grid-column: 2 !important;
        display: grid !important;
        grid-template-columns: minmax(190px, 0.85fr) minmax(200px, 1.15fr) !important;
        gap: 8px !important;
        align-items: start !important;
      }
      .shwb-stage-card { padding: 7px 9px !important; }
      .shwb-stage-card #wbSvgMount {
        min-height: 215px !important;
        max-height: 250px !important;
        padding: 4px !important;
      }
      .shwb-stage-card #wbSvgMount svg {
        max-height: 235px !important;
        height: 230px !important;
        width: auto !important;
        max-width: 100% !important;
      }
      .shwb-work-card {
        padding: 7px 9px !important;
        max-height: calc(100dvh - 64px) !important;
        overflow-y: auto !important;
      }
    }

    

    /* [V11_LANDSCAPE_DOCTOR_AND_WORKBENCH_FIT] */
    @media (max-height: 540px) {
      /* --- 1. REMOTE DOCTOR: Dock remote <select> into .mlrs-doc-tabs & fit 100% of B8 SVG --- */
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-tabs,
      .mlrs-doc-modal .mlrs-doc-tabs {
        display: flex !important;
        align-items: center !important;
        padding: 2px 8px !important;
        gap: 5px !important;
        min-height: 32px !important;
      }
      .mlrs-doc-tabs .mlrs-doc-mob-bar {
        display: inline-flex !important;
        width: auto !important;
        flex: 1 1 180px !important;
        margin: 0 !important;
      }
      .mlrs-doc-tabs .mlrs-doc-mob-sel {
        min-height: 30px !important;
        height: 30px !important;
        padding: 1px 6px !important;
        font-size: 11px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-body,
      .mlrs-doc-modal .mlrs-doc-body {
        overflow: hidden !important;
        padding: 4px 8px !important;
        gap: 4px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit,
      .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        height: 100% !important;
        overflow: hidden !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit .mlrs-src-pane-v10 {
        padding: 4px 8px !important;
        justify-content: flex-start !important;
        overflow: hidden !important;
        min-height: 0 !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child {
        margin-bottom: 2px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child > div:last-child,
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child div[style*="monospace"],
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child div[style*="11.5px"],
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child div[style*="11px"] {
        display: none !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child div[style*="16px"],
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child strong {
        font-size: 12px !important;
        line-height: 1.15 !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host,
      .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host {
        flex: 1 1 auto !important;
        height: calc(100dvh - 132px) !important;
        min-height: 0 !important;
        max-height: calc(100dvh - 132px) !important;
        padding: 2px !important;
        margin: 0 !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host svg,
      .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host svg {
        height: calc(100dvh - 138px) !important;
        max-height: calc(100dvh - 138px) !important;
        width: auto !important;
        max-width: 100% !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit .mlrs-tgt-pane-v10 {
        padding: 5px 8px !important;
        justify-content: flex-start !important;
        gap: 4px !important;
        overflow-y: auto !important;
        min-height: 0 !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-tgt-pane-v10 p,
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-tgt-pane-v10 div[style*="12px"][style*="#475569"],
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-tgt-pane-v10 div[style*="11.5px"][style*="#64748b"] {
        display: none !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-zgrid {
        margin-top: 2px !important;
        max-height: none !important;
        overflow-y: visible !important;
        grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        gap: 4px !important;
      }
    }

    /* --- 2. REMOTES WORKBENCH (.shwb-wrap) SHORT LANDSCAPE:
       Replace cramped 3-column squeeze ("Mas..." / "1. ... Crys...") with:
       Row 1: Slim single-line horizontal remote selector strip (44px)
       Row 2: Full-width 2-Column Split -> Left 40% Active Remote SVG | Right 60% Roomy Step 1-4 Inspector! --- */
    @media (max-height: 540px) and (min-width: 560px) {
      html body .shwb-wrap, .shwb-wrap {
        display: flex !important;
        flex-direction: column !important;
        gap: 6px !important;
      }
      html body .shwb-strip-card, .shwb-strip-card {
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        gap: 8px !important;
        padding: 4px 8px !important;
        max-height: 48px !important;
        overflow: hidden !important;
      }
      /* Compact header inside strip-card: keep only "+ New" button, hide verbose title & Export/Import */
      .shwb-strip-card > div:first-child {
        margin-bottom: 0 !important;
        flex-shrink: 0 !important;
        gap: 4px !important;
      }
      .shwb-strip-card > div:first-child > div:first-child > span:first-child,
      .shwb-strip-card button[id*="Export"],
      .shwb-strip-card button[id*="Import"],
      .shwb-strip-card #wbToggleKeyPillBtn,
      .shwb-strip-card #wbToggleSamplesBtn {
        display: none !important;
      }
      .shwb-strip-card .shwb-chips {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        gap: 6px !important;
        flex: 1 1 auto !important;
        min-width: 0 !important;
        scrollbar-width: none !important;
      }
      .shwb-strip-card .shwb-chips::-webkit-scrollbar { display: none !important; }
      .shwb-strip-card button.shwb-rchip {
        flex: 0 0 auto !important;
        width: auto !important;
        min-width: 155px !important;
        max-width: 210px !important;
        padding: 3px 8px !important;
        min-height: 32px !important;
      }
      /* Hide 2nd subtitle line inside remote chips on 390px-tall landscape so strip stays 42px slim */
      .shwb-strip-card button.shwb-rchip > div:last-child {
        display: none !important;
      }

      /* Full-width 2-Column Main Stage: Left 40% Remote Faceplate (full title + full SVG), Right 60% Step 1-4 Work Card */
      html body .shwb-main, .shwb-main {
        display: grid !important;
        grid-template-columns: minmax(235px, 0.78fr) minmax(300px, 1.22fr) !important;
        gap: 8px !important;
        align-items: stretch !important;
        width: 100% !important;
      }
      html body .shwb-stage-card, .shwb-stage-card {
        padding: 6px 10px !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: flex-start !important;
      }
      .shwb-stage-card > div:first-child { margin-bottom: 4px !important; }
      .shwb-stage-card #wbSvgMount {
        min-height: 0 !important;
        height: calc(100dvh - 152px) !important;
        max-height: calc(100dvh - 152px) !important;
        padding: 3px !important;
      }
      .shwb-stage-card #wbSvgMount svg {
        height: calc(100dvh - 160px) !important;
        max-height: calc(100dvh - 160px) !important;
        width: auto !important;
        max-width: 100% !important;
      }
      .shwb-stage-card #wbLiveFeed {
        margin-top: 3px !important;
        font-size: 10px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      html body .shwb-work-card, .shwb-work-card {
        padding: 6px 10px !important;
        max-height: calc(100dvh - 104px) !important;
        overflow-y: auto !important;
      }
      /* 2x2 grid for Step 1..4 tabs on narrower landscape (<780px) or roomy 4-col with hidden subtext so ZERO "1. ... Crys..." truncation! */
      .shwb-work-card .shwb-tabs {
        display: grid !important;
        grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
        gap: 4px !important;
        margin-bottom: 6px !important;
      }
      .shwb-work-card button.shwb-tab {
        padding: 4px 6px !important;
        min-height: 32px !important;
      }
      .shwb-work-card button.shwb-tab .shwb-tab-s {
        display: none !important;
      }
      .shwb-work-card button.shwb-tab .shwb-tab-t {
        font-size: 11px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
    }


    /* [V12_WORKBENCH_SVG_CONTAINMENT_AND_STRIP_POLISH] */
    @media (max-height: 540px) and (min-width: 560px) {
      html body .shwb-wrap, .shwb-wrap {
        gap: 5px !important;
      }
      html body .shwb-strip-card, .shwb-strip-card {
        padding: 3px 8px !important;
        max-height: 42px !important;
        min-height: 40px !important;
      }
      /* Hide Sample/Export/Import utility buttons in short-landscape strip (case-insensitive ID match + class hook) so remote chips get 75%+ of the width! */
      .shwb-strip-card button[id*="Sample" i],
      .shwb-strip-card button[id*="Export" i],
      .shwb-strip-card button[id*="Import" i],
      .shwb-strip-card .mlrs-v12-hide-short {
        display: none !important;
      }
      .shwb-strip-card button[id*="New" i],
      .shwb-strip-card button[id*="Add" i] {
        padding: 4px 10px !important;
        font-size: 11px !important;
        min-height: 30px !important;
        height: 30px !important;
        white-space: nowrap !important;
      }

      /* Lock .shwb-main & .shwb-stage-card strictly inside remaining viewport height (390 - 46 topbar - 44 strip - 16 pad = ~282px) */
      html body .shwb-main, .shwb-main {
        grid-template-columns: minmax(225px, 0.72fr) minmax(320px, 1.28fr) !important;
        height: calc(100dvh - 108px) !important;
        max-height: calc(100dvh - 108px) !important;
        min-height: 0 !important;
        overflow: hidden !important;
      }
      html body .shwb-stage-card, .shwb-stage-card {
        padding: 5px 8px !important;
        height: 100% !important;
        max-height: calc(100dvh - 108px) !important;
        min-height: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
      }
      .shwb-stage-card > div:first-child {
        flex: 0 0 auto !important;
        margin-bottom: 4px !important;
        position: relative !important;
        z-index: 2 !important;
      }
      /* CRITICAL: flex: 1 1 0 + min-height: 0 + overflow: hidden prevents flex-centered SVG from ever riding up over Edit Stencil! */
      html body .shwb-stage-card #wbSvgMount,
      .shwb-stage-card #wbSvgMount {
        flex: 1 1 0px !important;
        min-height: 0 !important;
        height: auto !important;
        max-height: calc(100dvh - 164px) !important;
        padding: 4px !important;
        overflow: hidden !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        box-sizing: border-box !important;
      }
      html body .shwb-stage-card #wbSvgMount > *,
      .shwb-stage-card #wbSvgMount > * {
        max-height: 100% !important;
        max-width: 100% !important;
        min-height: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .shwb-stage-card #wbSvgMount svg,
      .shwb-stage-card #wbSvgMount svg {
        height: calc(100dvh - 178px) !important;
        max-height: 100% !important;
        width: auto !important;
        max-width: 100% !important;
        display: block !important;
      }
      .shwb-stage-card #wbLiveFeed {
        flex: 0 0 auto !important;
        margin-top: 2px !important;
        font-size: 9.5px !important;
        line-height: 1.2 !important;
      }

      /* Right card: exact matching height + clean 2-line readable Step 1..4 tabs with ZERO "..." ellipsis! */
      html body .shwb-work-card, .shwb-work-card {
        height: 100% !important;
        max-height: calc(100dvh - 108px) !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        padding: 6px 10px !important;
      }
      .shwb-work-card button.shwb-tab {
        padding: 3px 5px !important;
        min-height: 32px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .shwb-work-card button.shwb-tab .shwb-tab-t {
        font-size: 10.5px !important;
        line-height: 1.12 !important;
        white-space: normal !important;
        overflow: visible !important;
        text-overflow: clip !important;
        display: -webkit-box !important;
        -webkit-line-clamp: 2 !important;
        -webkit-box-orient: vertical !important;
        text-align: center !important;
        word-break: break-word !important;
      }
    }


    /* [V13_DOCTOR_TRUE_FLEX_CONTAINMENT_SHORT_LANDSCAPE] */
    @media (max-height: 540px) {
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-body,
      .mlrs-doc-modal .mlrs-doc-body {
        display: flex !important;
        flex-direction: column !important;
        flex: 1 1 0px !important;
        min-height: 0 !important;
        overflow: hidden !important;
        padding: 4px 8px !important;
        gap: 4px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit,
      .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit {
        flex: 1 1 0px !important;
        min-height: 0 !important;
        height: auto !important;
        overflow: hidden !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit .mlrs-src-pane-v10 {
        display: flex !important;
        flex-direction: column !important;
        height: 100% !important;
        min-height: 0 !important;
        padding: 4px 8px !important;
        overflow: hidden !important;
      }
      /* Collapse 58px 3-line header in Source Remote pane to 1 single 20px title row! */
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child {
        flex: 0 0 auto !important;
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px !important;
        margin-bottom: 2px !important;
        padding-bottom: 2px !important;
      }
      /* Hide the 2-line "SOURCE REMOTE (UP/DOWN OR SWIPE) - 1 OF 3" kicker div above "Lounge B8 Wall Panel" */
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child > div:first-child > div:first-child {
        display: none !important;
      }
      /* Compact the green "Physical 2.4GHz RF" pill so it stays 1-line instead of wrapping onto 2 lines */
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child > span,
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-pill {
        white-space: nowrap !important;
        padding: 1px 6px !important;
        font-size: 9.5px !important;
      }

      /* Let .mlrs-svg-host take 100% of remaining flex height (flex: 1 1 0px; min-height: 0) — NEVER a fixed calc() taller than the pane! */
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host,
      .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host {
        flex: 1 1 0px !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: 100% !important;
        padding: 2px !important;
        margin: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host > *,
      .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host > * {
        max-height: 100% !important;
        max-width: 100% !important;
        min-height: 0 !important;
        height: 100% !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host svg,
      .mlrs-doc-modal .mlrs-src-pane-v10 .mlrs-svg-host svg {
        height: 100% !important;
        max-height: 100% !important;
        width: auto !important;
        max-width: 100% !important;
        display: block !important;
      }
    }


    /* [V14_PORTRAIT_STAGE_FIRST_STENCIL_WORKBENCH_DOCTOR] */
    /* 1. Portrait Stencil Designer (<=1120px wide & >540px tall):
          Guarantee B8 Faceplate Stage sits FIRST at the top (order: -10) with 100% of SVG above the fold! */
    @media (max-width: 1120px) and (min-height: 541px) {
      html body .mlrs-backdrop .mlrs-modal,
      html body .mlrs-modal {
        display: flex !important;
        flex-direction: column !important;
        width: 100vw !important;
        height: 100dvh !important;
        max-height: 100dvh !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-preset-bar,
      html body .mlrs-modal .mlrs-preset-bar {
        display: none !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-body,
      html body .mlrs-modal .mlrs-body {
        display: flex !important;
        flex-direction: column !important;
        flex: 1 1 0px !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-body > .mlrs-stage-wrap,
      html body .mlrs-modal .mlrs-body > .mlrs-stage-wrap {
        order: -10 !important;
        flex: 0 0 auto !important;
        width: 100% !important;
        padding: 6px 10px !important;
        border-bottom: 1px solid var(--mlrs-border, #cbd5e1) !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-body > .mlrs-col:last-child,
      html body .mlrs-modal .mlrs-body > .mlrs-col:last-child {
        order: 1 !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-body > .mlrs-col:first-child,
      html body .mlrs-modal .mlrs-body > .mlrs-col:first-child {
        order: 2 !important;
      }
      html body .mlrs-modal .mlrs-stage-card {
        padding: 6px !important;
      }
      html body .mlrs-modal #mlrsCanvasStage {
        min-height: 0 !important;
        height: 215px !important;
        max-height: 225px !important;
        overflow: hidden !important;
      }
      html body .mlrs-modal #mlrsCanvasStage svg {
        height: 205px !important;
        max-height: 210px !important;
        width: auto !important;
        max-width: 100% !important;
      }
      html body .mlrs-modal #mlrsTestBanner {
        margin-top: 4px !important;
        font-size: 10.5px !important;
      }
    }

    /* 2. Portrait Phone Remotes Workbench / Cockpit (<=680px wide & >540px tall):
          Compact horizontal remote-chip strip at top so Active Remote Faceplate (#wbSvgMount)
          is 100% visible above the fold on 375x667 iPhone SE Portrait! */
    @media (max-width: 680px) and (min-height: 541px) {
      html body .shwb-wrap, .shwb-wrap {
        gap: 6px !important;
      }
      html body .shwb-strip-card, .shwb-strip-card {
        padding: 6px 8px !important;
      }
      .shwb-strip-card > div:first-child {
        margin-bottom: 5px !important;
      }
      .shwb-strip-card button[id*="Sample" i],
      .shwb-strip-card button[id*="Export" i],
      .shwb-strip-card button[id*="Import" i],
      .shwb-strip-card #wbToggleKeyPillBtn,
      .shwb-strip-card .mlrs-v12-hide-short {
        display: none !important;
      }
      .shwb-strip-card .shwb-chips {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        gap: 6px !important;
        padding-bottom: 2px !important;
        scrollbar-width: none !important;
      }
      .shwb-strip-card .shwb-chips::-webkit-scrollbar { display: none !important; }
      .shwb-strip-card button.shwb-rchip {
        flex: 0 0 auto !important;
        width: auto !important;
        min-width: 150px !important;
        max-width: 195px !important;
        padding: 5px 8px !important;
      }
      .shwb-strip-card button.shwb-rchip > div:last-child {
        display: none !important;
      }
      html body .shwb-stage-card, .shwb-stage-card {
        padding: 8px 10px !important;
      }
      html body .shwb-stage-card #wbSvgMount, .shwb-stage-card #wbSvgMount {
        min-height: 0 !important;
        height: 235px !important;
        max-height: 245px !important;
        padding: 4px !important;
        overflow: hidden !important;
      }
      html body .shwb-stage-card #wbSvgMount svg, .shwb-stage-card #wbSvgMount svg {
        height: 222px !important;
        max-height: 228px !important;
        width: auto !important;
        max-width: 100% !important;
      }
    }

    /* 3. Portrait Phone Remote Doctor (<=680px wide & >540px tall):
          Compact Source Remote header + flex-contained SVG so bottom Z5-Z8 rockers never clip on 375x667! */
    @media (max-width: 680px) and (min-height: 541px) {
      html body .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child > div:first-child > div:first-child,
      html body .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child div[style*="monospace"] {
        display: none !important;
      }
      html body .mlrs-doc-modal .mlrs-src-pane-v10 > div:first-child {
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        justify-content: space-between !important;
        margin-bottom: 4px !important;
      }
      html body .mlrs-doc-modal .mlrs-svg-host {
        height: min(44dvh, 275px) !important;
        min-height: 210px !important;
        max-height: 275px !important;
        overflow: hidden !important;
      }
      html body .mlrs-doc-modal .mlrs-svg-host > * {
        max-height: 100% !important;
        height: 100% !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .mlrs-doc-modal .mlrs-svg-host svg {
        height: 100% !important;
        max-height: 100% !important;
        width: auto !important;
      }
    }


    /* [V15_STENCIL_I18N_CHROME_AND_TAB_FIT] */
    /* A. Portrait Phone Stencil Designer (<=680px wide & >540px tall):
          Compact 2-row topbar + 1-row bottom bar + 182px B8 stage so Slot Inspector is visible above the fold! */
    @media (max-width: 680px) and (min-height: 541px) {
      html body .mlrs-backdrop .mlrs-modal .mlrs-head,
      html body .mlrs-modal .mlrs-head {
        padding: 4px 8px !important;
        gap: 4px !important;
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: space-between !important;
      }
      /* Hide verbose "106 x 146 mm Glass Overlay", "Draft Auto-Save On" pill & "Fullscreen" button on narrow phones */
      html body .mlrs-modal .mlrs-head span[style*="Glass Overlay"],
      html body .mlrs-modal .mlrs-head [id*="AutoSave" i],
      html body .mlrs-modal .mlrs-head [id*="Fullscreen" i],
      html body .mlrs-modal .mlrs-v15-hide-mob {
        display: none !important;
      }
      html body .mlrs-modal .mlrs-head button,
      html body .mlrs-modal .mlrs-foot button {
        min-height: 31px !important;
        padding: 3px 8px !important;
        font-size: 11px !important;
      }
      /* Single-row compact footer instead of 3 stacked full-width rows! */
      html body .mlrs-backdrop .mlrs-modal .mlrs-foot,
      html body .mlrs-modal .mlrs-foot {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        padding: 5px 8px !important;
        gap: 5px !important;
      }
      html body .mlrs-modal .mlrs-foot > * {
        width: auto !important;
        flex: 1 1 auto !important;
        display: flex !important;
        gap: 4px !important;
        justify-content: center !important;
      }
      html body .mlrs-modal .mlrs-foot button {
        width: auto !important;
        flex: 1 1 0px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      /* Compact portrait stage wrap so B8 is 100% unclipped AND Slot Inspector tabs appear right underneath above the fold! */
      html body .mlrs-backdrop .mlrs-modal .mlrs-body > .mlrs-stage-wrap,
      html body .mlrs-modal .mlrs-body > .mlrs-stage-wrap {
        padding: 4px 8px !important;
      }
      html body .mlrs-modal .mlrs-stage-wrap > div:first-child,
      html body .mlrs-modal #mlrsTestBanner {
        display: none !important;
      }
      html body .mlrs-modal #mlrsCanvasStage {
        height: 186px !important;
        max-height: 190px !important;
        min-height: 0 !important;
        padding: 2px !important;
      }
      html body .mlrs-modal #mlrsCanvasStage svg {
        height: 178px !important;
        max-height: 182px !important;
        width: auto !important;
      }
    }

    /* B. Short-Landscape Stencil Designer (max-height: 540px, e.g. 844x390 & 667x375):
          1-row header (no wrapped "106x146 mm Glass Overlay" sub-row) + true flex-contained #mlrsCanvasStage
          so bottom B8 buttons (ALL / OFF / 1..8) are 100% unclipped! */
    @media (max-height: 540px) {
      html body .mlrs-backdrop .mlrs-modal .mlrs-head,
      html body .mlrs-modal .mlrs-head {
        padding: 3px 8px !important;
        min-height: 36px !important;
        max-height: 40px !important;
        flex-wrap: nowrap !important;
        overflow: hidden !important;
        gap: 5px !important;
      }
      html body .mlrs-modal .mlrs-head .mlrs-v15-hide-mob,
      html body .mlrs-modal .mlrs-head [id*="AutoSave" i],
      html body .mlrs-modal .mlrs-head [id*="Fullscreen" i] {
        display: none !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-body,
      html body .mlrs-modal .mlrs-body {
        flex: 1 1 0px !important;
        min-height: 0 !important;
        height: auto !important;
        overflow: hidden !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-body > .mlrs-stage-wrap,
      html body .mlrs-modal .mlrs-body > .mlrs-stage-wrap {
        display: flex !important;
        flex-direction: column !important;
        height: 100% !important;
        min-height: 0 !important;
        padding: 4px 8px !important;
        overflow: hidden !important;
      }
      html body .mlrs-modal .mlrs-stage-wrap > div:first-child,
      html body .mlrs-modal #mlrsTestBanner {
        display: none !important;
      }
      html body .mlrs-modal .mlrs-stage-card {
        flex: 1 1 0px !important;
        min-height: 0 !important;
        height: auto !important;
        padding: 4px !important;
        display: flex !important;
        flex-direction: column !important;
        overflow: hidden !important;
      }
      html body .mlrs-modal #mlrsCanvasStage {
        flex: 1 1 0px !important;
        min-height: 0 !important;
        height: auto !important;
        max-height: 100% !important;
        padding: 2px !important;
        overflow: hidden !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .mlrs-modal #mlrsCanvasStage > * {
        max-height: 100% !important;
        height: 100% !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .mlrs-modal #mlrsCanvasStage svg {
        height: 100% !important;
        max-height: 100% !important;
        width: auto !important;
        max-width: 100% !important;
        display: block !important;
      }
      html body .mlrs-backdrop .mlrs-modal .mlrs-foot,
      html body .mlrs-modal .mlrs-foot {
        padding: 3px 8px !important;
        min-height: 36px !important;
        max-height: 40px !important;
      }
    }

    /* C. Remotes Cockpit / Workbench Step 1..4 Tabs on 667x375 Landscape & 375x667 Portrait:
          4-column single-row concise tabs with ZERO ellipsis or 3-line overflow! */
    @media (max-width: 900px), (max-height: 540px) {
      .shwb-work-card .shwb-tabs {
        display: grid !important;
        grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
        gap: 4px !important;
        margin-bottom: 6px !important;
      }
      .shwb-work-card button.shwb-tab {
        padding: 4px 4px !important;
        min-height: 32px !important;
      }
      .shwb-work-card button.shwb-tab .shwb-tab-s {
        display: none !important;
      }
      .shwb-work-card button.shwb-tab .shwb-tab-t {
        font-size: 10.5px !important;
        font-weight: 800 !important;
        line-height: 1.15 !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: clip !important;
        display: block !important;
        -webkit-line-clamp: unset !important;
        text-align: center !important;
      }
    }


    /* [V17_FIX_STENCIL_LANDSCAPE_SVG_WORKBENCH_B8_AND_PORTRAIT_DOCTOR] */
    /* 1. Fix Stencil Designer Short Landscape (844x390 / 667x375): explicit non-collapsing stage & SVG height! */
    @media (max-height: 540px) {
      html body .mlrs-backdrop .mlrs-modal .mlrs-body > .mlrs-stage-wrap,
      html body .mlrs-modal .mlrs-body > .mlrs-stage-wrap {
        height: calc(100dvh - 80px) !important;
        max-height: calc(100dvh - 80px) !important;
        padding: 4px 8px !important;
      }
      html body .mlrs-modal .mlrs-stage-card {
        height: 100% !important;
        max-height: 100% !important;
        padding: 4px !important;
      }
      html body .mlrs-modal #mlrsCanvasStage {
        flex: 1 1 auto !important;
        height: calc(100dvh - 96px) !important;
        max-height: calc(100dvh - 96px) !important;
        min-height: 180px !important;
        overflow: hidden !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html body .mlrs-modal #mlrsCanvasStage > * {
        height: auto !important;
        max-height: 100% !important;
        max-width: 100% !important;
      }
      html body .mlrs-modal #mlrsCanvasStage svg {
        height: calc(100dvh - 106px) !important;
        max-height: calc(100dvh - 106px) !important;
        min-height: 170px !important;
        width: auto !important;
        max-width: 100% !important;
        display: block !important;
      }

      /* 2. Fix Remotes Workbench Short Landscape (667x375 & 844x390) when B8 Lighting Master is selected:
            Keep stage card header strictly 1 compact row (26px) so #wbSvgMount gets full height and B8 bottom row NEVER clips! */
      .shwb-stage-card > div:first-child {
        display: flex !important;
        flex-wrap: nowrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 4px !important;
        max-height: 30px !important;
        margin-bottom: 3px !important;
        overflow: hidden !important;
      }
      .shwb-stage-card > div:first-child > div:first-child > div:last-child {
        display: none !important; /* Hide redundant "B8 · 0x125C · 8Z" sub-line on 375px/390px tall screens to give +16px to B8 SVG! */
      }
      .shwb-stage-card .shwb-kbadge {
        white-space: nowrap !important;
        padding: 2px 6px !important;
        font-size: 9.5px !important;
      }
      html body .shwb-stage-card #wbSvgMount,
      .shwb-stage-card #wbSvgMount {
        height: calc(100dvh - 150px) !important;
        max-height: calc(100dvh - 150px) !important;
        padding: 2px !important;
      }
      html body .shwb-stage-card #wbSvgMount > *,
      .shwb-stage-card #wbSvgMount > * {
        height: auto !important;
        max-height: 100% !important;
      }
      html body .shwb-stage-card #wbSvgMount svg,
      .shwb-stage-card #wbSvgMount svg {
        height: calc(100dvh - 158px) !important;
        max-height: calc(100dvh - 158px) !important;
        width: auto !important;
        max-width: 100% !important;
      }
      /* Compact right-hand Lighting Remote panel header on short landscape so Z1..Z4 rows sit in view immediately! */
      .shwb-work-card #wbTabContent > div:nth-child(2) {
        margin-bottom: 6px !important;
      }
    }

    /* 3. Fix Portrait Phone Remote Doctor (375x667):
          Size B8 faceplate cleanly to 186px and compact top header/tabs so BOTH full B8 remote AND Direct Paired Bulb Zones (Z1-Z6) appear together! */
    @media (max-width: 680px) and (min-height: 541px) {
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-head {
        padding: 5px 8px !important;
        gap: 4px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-tabs {
        padding: 4px 8px !important;
        gap: 4px !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-doc-body {
        padding: 6px 8px !important;
        gap: 6px !important;
        overflow-y: auto !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-dual-cockpit {
        display: flex !important;
        flex-direction: column !important;
        gap: 6px !important;
      }
      html body .mlrs-doc-modal .mlrs-src-pane-v10 {
        padding: 6px 8px !important;
        flex: 0 0 auto !important;
      }
      html body .mlrs-doc-modal .mlrs-svg-host {
        height: 186px !important;
        min-height: 186px !important;
        max-height: 190px !important;
        padding: 2px !important;
        overflow: hidden !important;
      }
      html body .mlrs-doc-modal .mlrs-svg-host > * {
        height: auto !important;
        max-height: 182px !important;
      }
      html body .mlrs-doc-modal .mlrs-svg-host svg {
        height: 180px !important;
        max-height: 182px !important;
        width: auto !important;
        max-width: 100% !important;
      }
      html body .mlrs-doc-backdrop .mlrs-doc-modal .mlrs-live-bar {
        padding: 4px 8px !important;
        font-size: 10.5px !important;
      }
    }



/* [MLRS_IMPECCABLE_V18_OPERATE_DESIGN_SYSTEM] */
:root, :host {
  --mlrs-font-sans: "IBM Plex Sans", "Segoe UI Variable Text", "SF Pro Text", "PingFang SC", "Microsoft YaHei UI", sans-serif;
  --mlrs-font-mono: "IBM Plex Mono", "Cascadia Mono", "SF Mono", Consolas, monospace;
  --mlrs-primary: #0369a1;
  --mlrs-primary-hover: #075985;
  --mlrs-ink: #0f172a;
  --mlrs-muted: #475569;
  --mlrs-border: #cbd5e1;
  --mlrs-surface: #ffffff;
  --mlrs-canvas: #f1f5f9;
  --mlrs-elev-1: 0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04);
}

/* 1. Precision Instrument Font Stack */
body, .app-shell, .mlrs-modal, .mlrs-doc-modal, .shwb-wrap, button, input, select, textarea {
  font-family: var(--mlrs-font-sans) !important;
}
code, pre, .ha-addr-tag, .js-telem, .js-bri-val, .js-cct-val, #wbLiveFeed, #rdLiveReadout {
  font-family: var(--mlrs-font-mono) !important;
  font-variant-numeric: tabular-nums !important;
}

/* 2. Remove Decorative Repeating-Gradient Stripes & Flatten Nested Outer Card Wrappers */
body, .app-shell, #haOverviewWorkspace, #tab_overview {
  background-image: none !important;
  background-color: var(--mlrs-canvas) !important;
}
.hb-ov-slate-col,
.ha-ov-col,
.ha-ws-bar {
  background: transparent !important;
  background-image: none !important;
  border: none !important;
  box-shadow: none !important;
  padding-left: 2px !important;
  padding-right: 2px !important;
}
.ha-hub-rcard .ha-rc-art,
.mlrs-stack-backing {
  border: none !important;
  box-shadow: none !important;
  background-image: none !important;
}
.ha-hub-rcard .ha-rc-art {
  background: rgba(241, 245, 249, 0.65) !important;
}

/* 3. Eliminate Zero-Offset Chromatic Glow Shadows & Saturated Violet Gradients */
.ha-swatch-sq,
.telem-pill,
.src-pill,
.ha-lt-card,
.ha-lt-card.is-on,
.ha-hub-rcard,
.shwb-rchip {
  box-shadow: var(--mlrs-elev-1) !important;
}
.ha-swatch-sq {
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.22) !important;
}
.ha-hub-rcard.theme-stencil-virt,
.ha-hub-rcard.theme-stencil-real,
.ha-hub-rcard.theme-master,
.ha-hub-rcard.theme-phys {
  background-image: none !important;
  background-color: #ffffff !important;
  border: 1px solid #cbd5e1 !important;
}
.ha-hub-rcard.theme-master .ha-rc-top {
  background: #f0fdfa !important;
  border-bottom: 1px solid #ccfbf1 !important;
}
.ha-hub-rcard.theme-master .ha-rc-role {
  color: #0f766e !important;
  background: transparent !important;
}
.ha-hub-rcard.theme-stencil-virt .ha-rc-top,
.ha-hub-rcard.theme-stencil-real .ha-rc-top {
  background: #eff6ff !important;
  border-bottom: 1px solid #dbeafe !important;
}
.ha-hub-rcard.theme-stencil-virt .ha-rc-role,
.ha-hub-rcard.theme-stencil-real .ha-rc-role,
#mlrsTwinHbBadge {
  color: #1e3a8a !important;
  background-color: #eff6ff !important;
  background-image: none !important;
}
.shwb-rchip.role-stencil_virt,
.shwb-rchip.role-virt_pure,
.shwb-btn.primary-virt,
.shwb-btn.primary-indigo {
  background-image: none !important;
  background-color: #1e3a8a !important;
  border-color: #172554 !important;
  color: #ffffff !important;
}
.shwb-rchip.role-stencil_virt:not(.active),
.shwb-rchip.role-virt_pure:not(.active) {
  background-color: #eff6ff !important;
  border-color: #bfdbfe !important;
  color: #172554 !important;
}

/* 4. WCAG AA Contrast Upgrades (>= 4.5:1) */
.tab-btn.active,
#mbTabOvLbl,
.ha-nav-tab.active {
  color: #075985 !important;
}
#ovZonesCount,
.mbx-nav-badge,
.brand-tag,
.ha-brand-tag {
  background: #e0f2fe !important;
  color: #075985 !important;
  font-weight: 700 !important;
}
#mlrs-hb-lang-en,
#haLangEnBtn,
#btnGuidedBuilder3d,
button.btn,
.shwb-btn.primary-teal,
.shwb-btn.primary-role {
  background-image: none !important;
  background-color: #0369a1 !important;
  border-color: #075985 !important;
  color: #ffffff !important;
}
button.btn.warn,
button[style*="#ea580c"],
button[style*="#c2410c"] {
  background-color: #c2410c !important;
  color: #ffffff !important;
}
.ha-sec-cap,
.hb-sec-cap,
#hbOvZonesTitle,
#hbOvGroupsTitle,
#hbOvLightRemsHdr,
#haZonesSectionHdr,
#haLightingRemsHdr,
.ha-addr-tag,
.ha-sl-lbl,
.ha-sl-val,
.js-telem,
.js-sw-name,
.ha-rc-spec,
.ha-rc-summary,
.mc-chip.mc-empty,
.ha-pwr-pill:not(.is-on),
#rdBadge {
  color: #334155 !important;
}
.ha-lt-card:not(.is-on) .ha-pwr-pill {
  background: #e2e8f0 !important;
  color: #1e293b !important;
}
.ha-lt-card.is-on .ha-pwr-pill {
  background: #0f172a !important;
  color: #ffffff !important;
}

/* 5. Prevent Light Tile Footer Occlusion & Enforce >= 31px Modal Close Target */
.ha-lt-card {
  overflow: hidden !important;
}
.ha-lt-foot {
  display: flex !important;
  flex-wrap: wrap !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 6px !important;
  padding-top: 6px !important;
}
.ha-micro-swatches {
  display: flex !important;
  flex-wrap: wrap !important;
  align-items: center !important;
  gap: 5px !important;
  position: static !important;
  min-width: 0 !important;
}
.ha-micro-swatches .ha-sw-dot {
  position: static !important;
  flex: 0 0 14px !important;
  width: 14px !important;
  height: 14px !important;
  margin: 0 !important;
}
.ha-micro-swatches button.ha-night-chip {
  position: static !important;
  display: inline-flex !important;
  align-items: center !important;
  flex: 0 0 auto !important;
  margin-left: 4px !important;
  padding: 2px 8px !important;
  white-space: nowrap !important;
}
#mlrsEcoCloseBtn {
  min-height: 32px !important;
  padding: 4px 12px !important;
}

/* 6. Enforce >= 11.5px UI Control Floor & >= 12.5px Body Copy Floor */
.ha-sl-lbl,
.ha-sl-val,
.js-telem,
.js-sw-name,
.ha-pwr-pill,
.ha-mode-tag,
.ha-night-chip,
.ha-addr-tag,
.ha-rc-role,
.ha-rc-spec,
.ha-act-chip,
.ha-stat-chip,
.mlrs-night-pill,
.mlrs-night-pill span,
.mlrs-base-tag-mini,
.mc-chip,
.mc-chip span,
.ha-brand-tag,
.brand-tag,
.ha-sec-cap,
.hb-sec-cap,
.mbx-ti-sub,
.src-pill,
.telem-pill,
.btn-chip,
.rtab,
#rdBadge {
  font-size: 11.5px !important;
  line-height: 1.35 !important;
}
.mlrs-base-tag-mini {
  font-size: 11px !important;
  padding: 1px 5px !important;
  letter-spacing: 0 !important;
}
.ha-rc-summary,
#hbCenterFoot,
#rdLiveReadout,
#toastBar,
#toastBar b,
.hb-subbody,
.mbx-ti-txt {
  font-size: 12.5px !important;
  line-height: 1.42 !important;
}

/* [V19_FINAL_IMPECCABLE_ZERO_PASS] */
.ha-rc-role {
  font-size: 12px !important;
  line-height: 1.35 !important;
}
/* Flatten any outer container wrapping '.ha-lt-card' so '.ha-lt-card' is strictly Depth-1 (no nested-cards) */
.app-shell,
.ha-workspace,
#haOverviewWorkspace,
.ha-ov-grid,
.ha-ov-slate,
.ha-ov-left,
.ha-ov-right,
.hb-ov-grid-parity,
.hb-ov-slate-col,
#tab_overview > div {
  border: none !important;
  box-shadow: none !important;
}
.app-shell {
  background: var(--mlrs-canvas) !important;
}
span > button {
  background-image: none !important;
}


/* [V23_ZERO_JITTER_AND_UNCUT_WORKBENCH_REMOTES] */
.ha-rc-top, .hb-rc-top {
  min-height: 28px !important;
  max-height: 28px !important;
  display: flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  justify-content: space-between !important;
  box-sizing: border-box !important;
}
#wbSvgMount {
  min-height: 0 !important;
  overflow: hidden !important;
}
#wbSvgMount > * {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  max-height: 100% !important;
  min-height: 0 !important;
}
@media (max-height: 540px) {
  .shwb-strip-card {
    padding: 4px 8px !important;
    margin-bottom: 4px !important;
  }
  .shwb-strip-card > div:first-child {
    margin-bottom: 3px !important;
  }
  .shwb-chips {
    display: flex !important;
    flex-wrap: nowrap !important;
    overflow-x: auto !important;
    gap: 5px !important;
    padding-bottom: 2px !important;
  }
  .shwb-rchip {
    padding: 3px 8px !important;
    flex: 0 0 auto !important;
  }
  .shwb-rchip-sub {
    display: none !important;
  }
  .shwb-stage-card {
    padding: 5px 8px !important;
    display: flex !important;
    flex-direction: column !important;
    max-height: calc(100dvh - 126px) !important;
    min-height: 0 !important;
    overflow: hidden !important;
  }
  html body .shwb-stage-card #wbSvgMount,
  .shwb-stage-card #wbSvgMount {
    flex: 1 1 0px !important;
    height: calc(100dvh - 166px) !important;
    max-height: calc(100dvh - 166px) !important;
    min-height: 135px !important;
    padding: 2px !important;
  }
  html body .shwb-stage-card #wbSvgMount svg,
  .shwb-stage-card #wbSvgMount svg {
    height: 100% !important;
    max-height: calc(100dvh - 172px) !important;
    width: auto !important;
    max-width: 100% !important;
    object-fit: contain !important;
  }
  #wbLiveFeed {
    display: none !important;
  }
}


/* [MLRS_V24_IMPECCABLE_OPERATE_UX_OVERHAUL] */
:root, :host {
  --mlrs-shell-bg: #0f172a;
  --mlrs-shell-bdr: #1e293b;
  --mlrs-shell-ink: #f8fafc;
  --mlrs-shell-muted: #cbd5e1;
  --mlrs-canvas: #f1f5f9;
  --mlrs-surface: #ffffff;
  --mlrs-pedestal: #f8fafc;
  --mlrs-hairline: #cbd5e1;
  --mlrs-hairline-soft: #e2e8f0;
  --mlrs-accent: #0369a1;
  --mlrs-accent-strong: #075985;
  --mlrs-rf-teal: #0f766e;
  --mlrs-rf-tint: #f0fdfa;
  --mlrs-virt-slate: #1e40af;
  --mlrs-virt-tint: #eff6ff;
  --mlrs-elev-card: 0 1px 2px rgba(15, 23, 42, 0.05), 0 4px 12px -4px rgba(15, 23, 42, 0.06);
  --mlrs-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}

/* 1. Committed Precision-Instrument Top Shell Bar (Operate Mode) */
.mbx-unified-topbar,
.ha-top-bar {
  background: var(--mlrs-shell-bg) !important;
  background-image: none !important;
  border: none !important;
  border-bottom: 1px solid var(--mlrs-shell-bdr) !important;
  border-radius: 12px !important;
  color: var(--mlrs-shell-ink) !important;
  padding: 8px 14px !important;
  box-shadow: 0 4px 14px -4px rgba(15, 23, 42, 0.18) !important;
}
.mbx-unified-topbar .ha-title,
.ha-top-bar .ha-title,
.mbx-brand-title {
  color: #f8fafc !important;
  letter-spacing: -0.015em !important;
  font-weight: 700 !important;
}
.mbx-unified-topbar .ha-brand-tag,
.ha-top-bar .ha-brand-tag {
  background: #0369a1 !important;
  color: #ffffff !important;
  border: none !important;
}
/* Top Shell Navigation Tabs: Crisp Dark-Rail Pill Contrast (>= 5.8:1 AA) */
.mbx-unified-topbar .tab-btn,
.ha-top-bar .ha-nav-tab,
.ha-ws-tab {
  background: rgba(255, 255, 255, 0.07) !important;
  color: #e2e8f0 !important;
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
  border-radius: 8px !important;
  font-weight: 600 !important;
  transition: background 0.16s var(--mlrs-ease-out), border-color 0.16s var(--mlrs-ease-out) !important;
}
.mbx-unified-topbar .tab-btn:hover,
.ha-top-bar .ha-nav-tab:hover,
.ha-ws-tab:hover {
  background: rgba(255, 255, 255, 0.14) !important;
  color: #ffffff !important;
}
.mbx-unified-topbar .tab-btn.active,
.mbx-unified-topbar .tab-btn.active #mbTabOvLbl,
.ha-top-bar .ha-nav-tab.active,
.ha-ws-tab.active {
  background: #0369a1 !important;
  border-color: #38bdf8 !important;
  color: #ffffff !important;
}
/* Content-Area .tab-btn.active (e.g. HB Surface Tabs L1728): AA 5.9:1 white on #0369a1 */
.tab-btn.active {
  background: #0369a1 !important;
  background-image: none !important;
  border-color: #075985 !important;
  color: #ffffff !important;
}
.mbx-unified-topbar #ovZonesCount,
.mbx-unified-topbar .mbx-nav-badge {
  background: rgba(255, 255, 255, 0.18) !important;
  color: #ffffff !important;
}
.mbx-unified-topbar .ha-stat-chip,
.ha-top-bar .ha-stat-chip {
  background: #1e293b !important;
  border-color: #334155 !important;
  color: #e2e8f0 !important;
}

/* 2. Section Headers — Generous Rhythm & Clear Typographic Hierarchy */
.ha-sec-hdr,
.hb-sec-hdr {
  padding: 6px 2px 8px 2px !important;
  margin-bottom: 6px !important;
  border-bottom: 1px solid var(--mlrs-hairline-soft) !important;
}
.ha-sec-cap,
.hb-sec-cap,
#hbOvZonesTitle,
#hbOvGroupsTitle,
#hbOvLightRemsHdr,
#haZonesSectionHdr,
#haLightingRemsHdr {
  font-size: 12px !important;
  font-weight: 700 !important;
  letter-spacing: 0.03em !important;
  color: #1e293b !important;
}

/* 3. Signature Move: Distilled Progressive-Disclosure Zone Light Cards
      Default = Calm Luminance + Brightness Bar + Power + Tune button.
      Expanded (.is-tune-open) = Full 2D Hue Coin, CCT Slider, RGB/CCT Mode & Preset Swatches */
.ha-lt-card {
  background-color: #ffffff !important;
  border: 1px solid #cbd5e1 !important;
  border-radius: 12px !important;
  padding: 10px 12px !important;
  box-shadow: var(--mlrs-elev-card) !important;
  transition: border-color 0.18s var(--mlrs-ease-out), box-shadow 0.18s var(--mlrs-ease-out) !important;
}
.ha-lt-card.is-on {
  border-color: #94a3b8 !important;
}
.ha-lt-hdr {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
  margin-bottom: 8px !important;
}
.ha-lt-title {
  font-size: 13.5px !important;
  font-weight: 700 !important;
  color: #0f172a !important;
  letter-spacing: -0.01em !important;
}
.ha-lt-meta-row {
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  margin-top: 2px !important;
}
.ha-lt-card:not(.is-tune-open) .ha-mode-tag,
.ha-lt-card:not(.is-tune-open) .js-sw-name {
  display: none !important;
}
.ha-lt-card:not(.is-tune-open) .ha-hue-coin,
.ha-lt-card:not(.is-tune-open) .ha-sliders-col .ha-sl-row:nth-of-type(2),
.ha-lt-card:not(.is-tune-open) .ha-lt-foot {
  display: none !important;
}
.ha-lt-card:not(.is-tune-open) .ha-coin-body {
  display: block !important;
  margin: 0 !important;
  padding: 0 !important;
}
.ha-lt-card.is-tune-open .ha-coin-body {
  margin-top: 8px !important;
  padding-top: 8px !important;
  border-top: 1px solid #f1f5f9 !important;
}
.ha-lt-card.is-tune-open .ha-lt-foot {
  margin-top: 8px !important;
  padding-top: 8px !important;
  border-top: 1px solid #f1f5f9 !important;
}
.mlrs-tune-btn {
  appearance: none !important;
  background: #f1f5f9 !important;
  color: #334155 !important;
  border: 1px solid #cbd5e1 !important;
  border-radius: 7px !important;
  padding: 4px 9px !important;
  min-height: 30px !important;
  font-size: 11.5px !important;
  font-weight: 600 !important;
  cursor: pointer !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  transition: background 0.15s ease, color 0.15s ease !important;
}
.mlrs-tune-btn:hover,
.ha-lt-card.is-tune-open .mlrs-tune-btn {
  background: #e0f2fe !important;
  border-color: #7dd3fc !important;
  color: #075985 !important;
}
.ha-pwr-pill {
  min-height: 30px !important;
  padding: 4px 11px !important;
  border-radius: 8px !important;
  font-weight: 700 !important;
}

/* 4. Hardware-Hero Remote & Stencil Gallery Cards (.ha-hub-rcard) */
.ha-hub-rcard {
  border-radius: 12px !important;
  border: 1px solid #cbd5e1 !important;
  background: #ffffff !important;
  box-shadow: var(--mlrs-elev-card) !important;
  overflow: hidden !important;
  transition: transform 0.15s var(--mlrs-ease-out), border-color 0.15s var(--mlrs-ease-out) !important;
}
.ha-hub-rcard:hover {
  border-color: #94a3b8 !important;
}
.ha-hub-rcard.theme-stencil-virt .ha-rc-top,
.ha-hub-rcard.theme-stencil-real .ha-rc-top {
  background: var(--mlrs-virt-tint) !important;
  border-bottom: 1px solid #dbeafe !important;
}
.ha-hub-rcard.theme-stencil-virt .ha-rc-role,
.ha-hub-rcard.theme-stencil-real .ha-rc-role,
#mlrsTwinHbBadge {
  color: var(--mlrs-virt-slate) !important;
  background: transparent !important;
}
.ha-hub-rcard .ha-rc-title {
  font-size: 14px !important;
  font-weight: 700 !important;
  color: #0f172a !important;
  letter-spacing: -0.01em !important;
}
.ha-hub-rcard .ha-rc-foot {
  background: #f8fafc !important;
  border-top: 1px solid #f1f5f9 !important;
  padding: 7px 11px !important;
}
.ha-act-chip {
  background: #0f172a !important;
  color: #ffffff !important;
  border: 1px solid #0f172a !important;
  border-radius: 7px !important;
  font-weight: 600 !important;
  min-height: 30px !important;
  padding: 4px 11px !important;
}
.ha-act-chip:hover {
  background: #0369a1 !important;
  border-color: #0369a1 !important;
}

/* 5. Distilled Single-Rail Remotes Workbench (remote_studio.js) */
.shwb-strip-card {
  background: #ffffff !important;
  border: 1px solid #cbd5e1 !important;
  border-radius: 12px !important;
  box-shadow: var(--mlrs-elev-card) !important;
  padding: 8px 12px !important;
}
.shwb-stage-card,
.shwb-work-card {
  background: #ffffff !important;
  border: 1px solid #cbd5e1 !important;
  border-radius: 12px !important;
  box-shadow: var(--mlrs-elev-card) !important;
}
.shwb-rchip.role-stencil_virt,
.shwb-rchip.role-virt_pure,
.shwb-btn.primary-virt,
.shwb-btn.primary-indigo {
  background-color: #1e40af !important;
  border-color: #1e3a8a !important;
  color: #ffffff !important;
}
.shwb-rchip.role-stencil_virt:not(.active),
.shwb-rchip.role-virt_pure:not(.active) {
  background-color: #eff6ff !important;
  border-color: #bfdbfe !important;
  color: #1e3a8a !important;
}

  `;

  function promoteCssInto(rootNode) {
    if (!rootNode) return;
    const parent = rootNode.head || rootNode;
    let st = rootNode.getElementById
      ? rootNode.getElementById("mlrs-responsive-redesign-v10-css")
      : rootNode.querySelector("#mlrs-responsive-redesign-v10-css");
    if (!st) {
      st = document.createElement("style");
      st.id = "mlrs-responsive-redesign-v10-css";
      st.textContent = V10_CSS;
      parent.appendChild(st);
    } else if (parent.lastElementChild !== st) {
      /* Always keep V10 as the LAST stylesheet so dynamic modal <style> injections never override it! */
      parent.appendChild(st);
    }
  }


  const V15_ZH_STENCIL_MAP = [
    ["Choose Remote", "选择遥控器"],
    ["Edit Stencil", "编辑面板贴纸"],
    ["Test Stencil", "测试面板"],
    ["Glass Overlay", "玻璃面板贴纸"],
    ["Draft Auto-Save: On", "草稿自动保存"],
    ["Draft Auto-Save On", "草稿自动保存"],
    ["Fullscreen", "全屏"],
    ["× Close", "× 关闭"],
    ["✕ Close", "✕ 关闭"],
    ["Close", "关闭"],
    ["← Prev", "← 上一项"],
    ["Next →", "下一项 →"],
    ["Selected Slot Inspector", "当前按键配置"],
    ["Expand All", "全部展开"],
    ["Collapse", "折叠"],
    ["SELECTED BUTTON / BAR", "当前选中按键 / 滑条"],
    ["Selected Button / Bar", "当前选中按键 / 滑条"],
    ["Label & Icon", "标签与图标"],
    ["Touch & Split", "触控与分段"],
    ["Zones", "分区关联"],
    ["Slot Function & Touch Behaviour", "按键功能与触控行为"],
    ["Selected Slot", "选中按键"],
    ["Print, SVG & QR Share", "打印 / SVG / 二维码"],
    ["Next: Test Stencil", "下一步：测试"],
    ["Save & Apply Stencil", "保存并应用"],
    ["2.4 GHZ LIGHTING REMOTE CONFIGURATION & ZONE ASSIGNMENT", "2.4 GHz 照明遥控器配置与灯区分配"],
    ["🩺 Pair / Unlink / Relay Doctor", "🩺 配对 / 解绑 / 射频转发诊断"],
    ["Unassigned Bulb Zone", "未分配灯具分区"],
    ["Not paired", "未配对"],
    ["🔒 Master Locked", "🔒 主控锁定"],
    ["Load a Showcase Template above or click any stencil slot on the panel to customise.", "在上方加载示例模板，或点击面板上任意按键进行自定义。"]
  ];

  function applyV15PolishPass(r, tier) {
    const rawLang = String(
      (document.documentElement && document.documentElement.getAttribute("lang")) ||
      (window.MLRS_I18N && window.MLRS_I18N.lang) ||
      localStorage.getItem("mlrs_lang") || "en"
    ).toLowerCase();
    const isZh = rawLang.startsWith("zh");
    const isCompact = window.innerWidth <= 900 || window.innerHeight <= 540;

    r.querySelectorAll("button.shwb-tab .shwb-tab-t").forEach((el) => {
      if (!el.hasAttribute("data-v15-orig")) el.setAttribute("data-v15-orig", el.textContent || "");
      const orig = el.getAttribute("data-v15-orig") || el.textContent || "";
      const mNum = orig.trim().match(/^([1-4])\./);
      if (isCompact && mNum) {
        const idx = Number(mNum[1]);
        const shortEn = { 1: "1. Hardware", 2: "2. Buttons", 3: "3. Stencil", 4: "4. Validate" };
        const shortZh = { 1: "1. 硬件角色", 2: "2. 按键映射", 3: "3. 面板贴纸", 4: "4. 验证同步" };
        const want = isZh ? shortZh[idx] : shortEn[idx];
        if (want && el.textContent !== want) el.textContent = want;
      } else if (!isCompact && isZh && mNum) {
        const idx = Number(mNum[1]);
        const fullZh = { 1: "1. 硬件与外壳", 2: "2. 按键与滑条映射", 3: "3. 面板贴纸设计", 4: "4. 验证与打印" };
        if (fullZh[idx] && el.textContent !== fullZh[idx]) el.textContent = fullZh[idx];
      }
    });

    if (isZh) {
      r.querySelectorAll("button, a, span").forEach((el) => {
        if (el.children.length === 0 && (el.textContent || "").trim() === "🏡 Overview") {
          el.textContent = "🏡 网关总览";
        }
      });
    }
    const stBtn = r.querySelector("#wbStageStencilBtn");
    if (stBtn && isCompact) {
      const want = isZh ? "🎨 贴纸" : "🎨 Stencil";
      if (stBtn.textContent !== want) stBtn.textContent = want;
    }

    r.querySelectorAll(".mlrs-modal").forEach((mod) => {
      mod.querySelectorAll(".mlrs-head span, .mlrs-head div, .mlrs-head button, .mlrs-head label").forEach((el) => {
        if (el.children.length === 0) {
          const t = (el.textContent || "").trim();
          if (/Glass Overlay|Auto-Save|Fullscreen|玻璃面板|自动保存|全屏/i.test(t)) {
            el.classList.add("mlrs-v15-hide-mob");
          }
        }
      });

      if (isZh) {
        if (window.MLRS_I18N && typeof window.MLRS_I18N.apply === "function") {
          window.MLRS_I18N.apply(mod);
        }
        const walker = document.createTreeWalker(mod, NodeFilter.SHOW_TEXT, null);
        const tNodes = [];
        while (walker.nextNode()) tNodes.push(walker.currentNode);
        tNodes.forEach((tn) => {
          let v = tn.nodeValue;
          if (!v || !/[A-Za-z]/.test(v)) return;
          v = v.replace(/Slot\s+(\d+)\s+of\s+(\d+)/gi, "按键 $1 / $2");
          for (let i = 0; i < V15_ZH_STENCIL_MAP.length; i++) {
            const [enStr, zhStr] = V15_ZH_STENCIL_MAP[i];
            if (v.includes(enStr)) v = v.split(enStr).join(zhStr);
          }
          if (v !== tn.nodeValue) tn.nodeValue = v;
        });
      }

      if (window.innerWidth <= 480) {
        mod.querySelectorAll(".mlrs-foot button").forEach((b) => {
          const t = (b.textContent || "").trim();
          if (/Print,\s*SVG|打印\s*\/\s*SVG/i.test(t)) b.textContent = isZh ? "🖨️ 导出/二维码" : "🖨️ SVG & QR";
          else if (/Next:.*Test|下一步/i.test(t)) b.textContent = isZh ? "🧪 测试 →" : "🧪 Test →";
          else if (/Save\s*&\s*Apply|保存并应用/i.test(t)) b.textContent = isZh ? "✅ 保存应用" : "✅ Save";
        });
      }
    });
  }

  let busy = false;
  function applyV10() {
    if (busy) return;
    busy = true;
    try {
      promoteCssInto(document);
      const haHost = document.querySelector("milight-remote-studio-panel");
      const haSr = haHost && haHost.shadowRoot;
      if (haSr) promoteCssInto(haSr);

      const tier = window.innerHeight <= 540 ? "short" : (window.innerWidth <= 1080 ? "tab" : "desk");

      // 1. Clamp Stencil Designer & Workbench SVGs on short landscape so inline height:320px never overflows!
      const allRoots = [document, haSr].filter(Boolean);
      for (const r of allRoots) {
        r.querySelectorAll("#mlrsCanvasStage svg").forEach((svg) => {
          const tierKey = tier + ":" + window.innerWidth + "x" + window.innerHeight;
          if (svg.getAttribute("data-v10-tier") !== tierKey) {
            svg.setAttribute("data-v10-tier", tierKey);
            svg.style.setProperty("max-width", "100%", "important");
            svg.style.setProperty("width", "auto", "important");
            if (tier === "short") {
              const h = Math.max(180, window.innerHeight - 108);
              svg.style.setProperty("height", h + "px", "important");
              svg.style.setProperty("max-height", h + "px", "important");
            } else if (tier === "tab") {
              const h = window.innerWidth <= 680 ? 178 : 255;
              svg.style.setProperty("height", h + "px", "important");
              svg.style.setProperty("max-height", (h + 4) + "px", "important");
            } else {
              svg.style.removeProperty("height");
              svg.style.removeProperty("max-height");
            }
          }
        });
        applyV15PolishPass(r, tier);
        r.querySelectorAll(".shwb-strip-card button").forEach((b) => {
          const txt = (b.textContent || "").trim().toLowerCase();
          if (txt.includes("sample") || txt.includes("export") || txt.includes("import") || txt.includes("示例") || txt.includes("导出") || txt.includes("导入")) {
            b.classList.add("mlrs-v12-hide-short");
          }
        });
        r.querySelectorAll("#wbSvgMount svg").forEach((svg) => {
          const isPortPhone = window.innerWidth <= 680 && window.innerHeight > 540;
          const tierKey = tier + ":" + window.innerWidth + "x" + window.innerHeight;
          if (svg.getAttribute("data-v10-tier") !== tierKey) {
            svg.setAttribute("data-v10-tier", tierKey);
            svg.style.setProperty("max-width", "100%", "important");
            svg.style.setProperty("width", "auto", "important");
            if (tier === "short") {
              const mntRect = svg.closest('#wbSvgMount')?.getBoundingClientRect(); const avail = mntRect ? Math.min(mntRect.height - 4, window.innerHeight - mntRect.top - 10) : (window.innerHeight - 180); const wbH = Math.max(128, Math.floor(avail));
              svg.style.setProperty("height", wbH + "px", "important");
              svg.style.setProperty("max-height", wbH + "px", "important");
            } else if (isPortPhone) {
              svg.style.setProperty("height", "220px", "important");
              svg.style.setProperty("max-height", "224px", "important");
            } else {
              svg.style.removeProperty("height");
              svg.style.removeProperty("max-height");
            }
          }
        });
      }

      const docModal = document.querySelector(".mlrs-doc-modal") || (haSr && haSr.querySelector(".mlrs-doc-modal"));
      if (!docModal) return;

      const isZh = String(localStorage.getItem("mlrs_ui_lang_v1") || document.documentElement.lang || "en").toLowerCase().startsWith("zh");
      const isHa = Boolean(haHost || window.hass);
      const isHb = !isHa && Boolean(window.homebridge || document.getElementById("miboxerLinkedBar"));
      const isTwin = !isHa && !isHb && /twin/i.test(location.pathname || "");
      const trueLabel = isHa
        ? (isZh ? "Home Assistant 工作台" : "Home Assistant Studio")
        : isHb
          ? (isZh ? "Homebridge 工作台" : "Homebridge Studio")
          : isTwin
            ? (isZh ? "3D 智能空间" : "3D Smart Twin")
            : (isZh ? "ESP32 独立网关" : "ESP32 Standalone Hub");

      const badgeEl = docModal.querySelector(".mlrs-doc-hdr .mlrs-pill");
      const stampKey = (isZh ? "zh:" : "en:") + trueLabel;
      if (badgeEl && badgeEl.getAttribute("data-v10-stamp") !== stampKey) {
        badgeEl.setAttribute("data-v10-stamp", stampKey);
        badgeEl.textContent = trueLabel;
      }

      docModal.querySelectorAll(".mlrs-svg-host svg").forEach((svg) => {
        const host = svg.closest(".mlrs-svg-host");
        const hostH = host ? host.clientHeight : 0;
        const isPortPhone = window.innerWidth <= 680 && window.innerHeight > 540;
        const tierKey = tier + ":" + window.innerWidth + "x" + window.innerHeight + ":" + hostH;
        if (svg.getAttribute("data-v10-tier") !== tierKey) {
          svg.setAttribute("data-v10-tier", tierKey);
          svg.style.setProperty("max-width", "100%", "important");
          svg.style.setProperty("width", "auto", "important");
          if (tier === "short") {
            const fitH = hostH > 80 ? Math.max(130, hostH - 6) : Math.max(145, window.innerHeight - 184);
            svg.style.setProperty("height", fitH + "px", "important");
            svg.style.setProperty("max-height", fitH + "px", "important");
          } else if (isPortPhone) {
            svg.style.setProperty("height", "180px", "important");
            svg.style.setProperty("max-height", "182px", "important");
          } else if (tier === "tab") {
            svg.style.setProperty("height", "245px", "important");
            svg.style.setProperty("max-height", "250px", "important");
          } else {
            svg.style.removeProperty("height");
            svg.style.removeProperty("max-height");
          }
        }
      });

      const cockpit = docModal.querySelector(".mlrs-dual-cockpit");
      const docBody = docModal.querySelector(".mlrs-doc-body");
      if (cockpit && docBody) {
        const panes = cockpit.querySelectorAll(".mlrs-stage-pane");
        if (panes[0] && !panes[0].classList.contains("mlrs-src-pane-v10")) panes[0].classList.add("mlrs-src-pane-v10");
        if (panes[1] && !panes[1].classList.contains("mlrs-tgt-pane-v10")) panes[1].classList.add("mlrs-tgt-pane-v10");
        if (!cockpit.getAttribute("data-mob-pane")) {
          cockpit.setAttribute("data-mob-pane", window.__mlrsDocMobPane || "src");
        }

        const dots = Array.from(docModal.querySelectorAll(".mlrs-vrail .mlrs-vdot"));
        const docTabs = docModal.querySelector(".mlrs-doc-tabs");
        let mobBar = docModal.querySelector(".mlrs-doc-mob-bar");
        if (!mobBar) {
          mobBar = document.createElement("div");
          mobBar.className = "mlrs-doc-mob-bar";
        }
        const wantParent = (tier === "short" && docTabs) ? docTabs : docBody;
        if (mobBar.parentNode !== wantParent) {
          if (wantParent === docTabs) {
            const refBtn = docTabs.querySelector("button:last-child");
            docTabs.insertBefore(mobBar, refBtn || null);
          } else {
            docBody.insertBefore(mobBar, cockpit);
          }
        }

        const curPane = cockpit.getAttribute("data-mob-pane") || "src";
        const zoneCount = docModal.querySelectorAll(".mlrs-doc-live-ztile").length;
        const activeIdx = Math.max(0, dots.findIndex((d) => d.classList.contains("active")));
        const sig = `${dots.length}:${activeIdx}:${curPane}:${zoneCount}:${isZh}`;

        if (mobBar.getAttribute("data-sig") !== sig) {
          mobBar.setAttribute("data-sig", sig);
          const srcLbl = isZh ? "🎛️ 遥控面板" : "��️ Remote";
          const tgtLbl = isZh ? (zoneCount ? `🎯 分区 (${zoneCount})` : "🎯 目标") : (zoneCount ? `🎯 Zones (${zoneCount})` : "🎯 Targets");
          const optsHtml = dots.map((d, idx) => {
            const title = (d.getAttribute("title") || d.textContent || `Remote ${idx + 1}`).trim().replace(/\s+/g, " ");
            return `<option value="${idx}" ${idx === activeIdx ? "selected" : ""}>${idx + 1}/${dots.length}: ${title}</option>`;
          }).join("");

          mobBar.innerHTML = `
            ${dots.length > 0 ? `<select class="mlrs-doc-mob-sel" aria-label="Select Source Remote">${optsHtml}</select>` : ""}
            <div class="mlrs-doc-mob-seg">
              <button type="button" class="mlrs-doc-mob-sbtn ${curPane === 'src' ? 'active' : ''}" data-mp="src">${srcLbl}</button>
              <button type="button" class="mlrs-doc-mob-sbtn ${curPane === 'tgt' ? 'active' : ''}" data-mp="tgt">${tgtLbl}</button>
            </div>
          `;
          const selEl = mobBar.querySelector("select");
          if (selEl) {
            selEl.onchange = () => {
              const targetDot = docModal.querySelectorAll(".mlrs-vrail .mlrs-vdot")[Number(selEl.value)];
              if (targetDot) targetDot.click();
            };
          }
          mobBar.querySelectorAll(".mlrs-doc-mob-sbtn").forEach((b) => {
            b.onclick = () => {
              const mp = b.getAttribute("data-mp");
              window.__mlrsDocMobPane = mp;
              cockpit.setAttribute("data-mob-pane", mp);
              mobBar.querySelectorAll(".mlrs-doc-mob-sbtn").forEach((x) => x.classList.toggle("active", x === b));
            };
          });
        }
      }
    } finally {
      busy = false;
    }
  }

  let timer = null;
  function scheduleV10() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      applyV10();
    }, 50);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { promoteCssInto(document); scheduleV10(); });
  } else {
    promoteCssInto(document);
    scheduleV10();
  }

  const attachObs = () => {
    if (!document.body) return;
    const mo = new MutationObserver((muts) => {
      if (busy) return;
      for (const m of muts) {
        if (m.target && m.target.closest && m.target.closest(".mlrs-doc-mob-bar")) continue;
        for (const n of m.addedNodes) {
          if (n && n.nodeType === 1 && !n.classList?.contains("mlrs-doc-mob-bar") && n.id !== "mlrs-responsive-redesign-v10-css") {
            scheduleV10();
            return;
          }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) attachObs();
  else window.addEventListener("DOMContentLoaded", attachObs);
  window.addEventListener("resize", scheduleV10);
  window.addEventListener("mlrs-lang-changed", scheduleV10);
})();