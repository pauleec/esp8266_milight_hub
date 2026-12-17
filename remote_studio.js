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

/*!
 * Smart Spaces Suite — Mi-Light / MiBoxer Capacitive Stencil Studio & Catalog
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
        (active ? 'background:#0284c7;color:#ffffff;' : 'background:transparent;color:inherit;opacity:0.82;');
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
      b.style.background = active ? '#0284c7' : 'transparent';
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
})(typeof window !== "undefined" ? window : globalThis, {"en":{"meta":{"language":"English","code":"en","direction":"ltr","note":"Master English UI strings for Mi-Light / MiBOXER Remote & Panel Studio. Code comments and identifiers remain in English."},"exact":{"Mi-Light Visual Remote & Panel Studio":"Mi-Light Visual Remote & Panel Studio","1:1 finger-aligned reticles & peelable capacitive stencils (":"1:1 finger-aligned reticles & peelable capacitive stencils (","🟢 Physical RF":"🟢 Physical RF","🟠 Virtual UI":"🟠 Virtual UI","Live Dispatch":"Live Dispatch","🧩 Sample Remotes & Stencils":"🧩 Sample Remotes & Stencils","🪄 Recommend Remote":"🪄 Recommend Remote","🩺 Remote Doctor":"🩺 Remote Doctor","REMOTE DOCTOR":"REMOTE DOCTOR","🎨 Stencil Studio":"🎨 Stencil Studio","🔄 Sync Remotes":"🔄 Sync Remotes","⏳ Syncing Hub…":"⏳ Syncing Hub…","Hub #/remotes ↗":"Hub #/remotes ↗","🏠 3D Twin ↗":"🏠 3D Twin ↗","Loading registered remotes...":"Loading registered remotes...","🧭 What would you like to do today?":"🧭 What would you like to do today?","👋 What would you like to do today?":"👋 What would you like to do today?","(Bare Build Walkthrough, Templates, Device Mapping, POD Export)":"(Bare Build Walkthrough, Templates, Device Mapping, POD Export)","Pick a guided workflow below to jump straight in:":"Pick a guided workflow below to jump straight in:","Show 6 Workflows ▾":"Show 6 Workflows ▾","Hide Options ▴":"Hide Options ▴","Browse Sample Remotes & Stencils":"Browse Sample Remotes & Stencils","Recommend Remote for My Devices":"Recommend Remote for My Devices","Build Remote from Bare Glass":"Build Remote from Bare Glass","Map Buttons & Sliders to Devices":"Map Buttons & Sliders to Devices","Guided Studio Showcase":"Guided Studio Showcase","1:1 Print Sheet & Luminous POD":"1:1 Print Sheet & Luminous POD","Live 2.4 GHz RF vs Virtual Screen Reticles":"Live 2.4 GHz RF vs Virtual Screen Reticles","Physical MiBoxer wall-panel touches glow Green (RF) while screen clicks/drags glow Amber (UI) with 1:1 finger tracking.":"Physical MiBoxer wall-panel touches glow Green (RF) while screen clicks/drags glow Amber (UI) with 1:1 finger tracking.","Real-World Peel-Back Custom Stencils":"Real-World Peel-Back Custom Stencils","Visual Button & Gesture Mapper (Zero YAML Required)":"Visual Button & Gesture Mapper (Zero YAML Required)","Physical Finger Position Calibration":"Physical Finger Position Calibration","1:1 Millimeter SVG, 10 mm Ruler Print & POD JSON":"1:1 Millimeter SVG, 10 mm Ruler Print & POD JSON","Fullscreen Capacitive Stencil Studio":"Fullscreen Capacitive Stencil Studio","Design custom multi-zone room icons, mask unused buttons, and configure Step-Cycle (1 to 6) + Long-Hold pads.":"Design custom multi-zone room icons, mask unused buttons, and configure Step-Cycle (1 to 6) + Long-Hold pads.","Open Stencil Studio":"Open Stencil Studio","◀ Prev":"◀ Prev","Next ▶":"Next ▶","Pulse Live Demo":"Pulse Live Demo","✕ Hide":"✕ Hide","Test 2x Double Tap":"Test 2x Double Tap","Highlight Calibration":"Highlight Calibration","Download 1:1 SVG":"Download 1:1 SVG","1. Remotes & Stencils":"1. Remotes & Stencils","🧩 All Samples":"🧩 All Samples","All":"All","My Hub":"My Hub","✨ Samples":"✨ Samples","Capacitive Panel":"Capacitive Panel","Handheld RF":"Handheld RF","Idle — press remote or drag faceplate":"Idle — press remote or drag faceplate","Hardware Faceplate":"Hardware Faceplate","Click or drag wheel, sliders, or stencil pads":"Click or drag wheel, sliders, or stencil pads","🟠 Ready":"🟠 Ready","🟢 RF Touch":"🟢 RF Touch","🟠 Virtual Click":"🟠 Virtual Click","🟢 Paired Overlay":"🟢 Paired Overlay","⇄ Bare":"⇄ Bare","📱 Phone QR & Live 3D":"📱 Phone QR & Live 3D","🌙 Fullscreen + Glow":"🌙 Fullscreen + Glow","📡 Bare Factory Hardware":"📡 Bare Factory Hardware","🩹 Peel Back Stencil":"🩹 Peel Back Stencil","Peel back custom stencil to see original remote underneath":"Peel back custom stencil to see original remote underneath","Click corner to peel back stencil":"Click corner to peel back stencil","Click corner to peel back custom stencil":"Click corner to peel back custom stencil","🎯 1. Button Mapper":"🎯 1. Button Mapper","🔗 2. Hardware Link & Calibrate":"🔗 2. Hardware Link & Calibrate","🖨️ 3. Stencil & 1:1 Print / POD":"🖨️ 3. Stencil & 1:1 Print / POD","📄 4. YAML":"📄 4. YAML","Click any pad, zone, or wheel slice on the center faceplate to select it.":"Click any pad, zone, or wheel slice on the center faceplate to select it.","Step A — Choose Gesture & Click ▶ Test to Simulate Live":"Step A — Choose Gesture & Click ▶ Test to Simulate Live","👆 Single Tap (1x)":"👆 Single Tap (1x)","👆 Single Tap (1×)":"👆 Single Tap (1×)","Instant press":"Instant press","✌️ Double Tap (2x)":"✌️ Double Tap (2x)","✌️ Double Tap (2×)":"✌️ Double Tap (2×)","Quick 2-press":"Quick 2-press","🤟 Triple Tap (3x)":"🤟 Triple Tap (3x)","🤟 Triple Tap (3×)":"🤟 Triple Tap (3×)","3-press scene":"3-press scene","⏱️ Long Hold":"⏱️ Long Hold","Hold ~0.7s":"Hold ~0.7s","▶ Test":"▶ Test","Step B — Target Home Assistant Device & Action":"Step B — Target Home Assistant Device & Action","💡 Lights":"💡 Lights","🌀 Fans":"🌀 Fans","❄️ Climate":"❄️ Climate","🪟 Covers":"🪟 Covers","🔌 Switches":"🔌 Switches","🎬 Scenes":"🎬 Scenes","▶ Test Device":"▶ Test Device","🔄 Toggle":"🔄 Toggle","🟢 Turn ON":"🟢 Turn ON","⚫ Turn OFF":"⚫ Turn OFF","⬆️ Open":"⬆️ Open","⬇️ Close":"⬇️ Close","Toggle":"Toggle","Turn On":"Turn On","Turn Off":"Turn Off","Open Cover":"Open Cover","Close Cover":"Close Cover","Optional automation label (auto-named if blank)":"Optional automation label (auto-named if blank)","✨ Save Mapping to HA":"✨ Save Mapping to HA","💾 Save Mapping to HA":"💾 Save Mapping to HA","🔗 Two-Way Physical Panel & Custom Stencil Pairing":"🔗 Two-Way Physical Panel & Custom Stencil Pairing","Pair a custom stencil exclusively with its matching base hardware shell so physical 2.4 GHz touches animate your custom stencil & peel-back view.":"Pair a custom stencil exclusively with its matching base hardware shell so physical 2.4 GHz touches animate your custom stencil & peel-back view.","🎯 Physical Capacitive Wheel & Slider Calibration":"🎯 Physical Capacitive Wheel & Slider Calibration","Open Custom View →":"Open Custom View →","Unlink":"Unlink","+ New Stencil":"+ New Stencil","Link & Open":"Link & Open","Reset":"Reset","12 o'clock (Top)":"12 o'clock (Top)","3 o'clock (Right)":"3 o'clock (Right)","Left / Bottom End:":"Left / Bottom End:","Right / Top End:":"Right / Top End:","Lock Left End →":"Lock Left End →","Save Right End ✓":"Save Right End ✓","Finish":"Finish","Cancel":"Cancel","🖨️ Stencil Designer & 1:1 Millimeter Print / POD":"🖨️ Stencil Designer & 1:1 Millimeter Print / POD","Design full custom stencils or export calibrated 1:1 vector decals.":"Design full custom stencils or export calibrated 1:1 vector decals.","🎨 Launch Fullscreen Stencil Studio":"🎨 Launch Fullscreen Stencil Studio","🎨 Edit Stencil":"🎨 Edit Stencil","Overlay & Accessibility Theme":"Overlay & Accessibility Theme","Standard Overlay":"Standard Overlay","High-Contrast Labels":"High-Contrast Labels","Large-Print / Accessibility":"Large-Print / Accessibility","Print / Sticker Material":"Print / Sticker Material","Peelable / Repositionable Matte Vinyl":"Peelable / Repositionable Matte Vinyl","Permanent Matte Vinyl":"Permanent Matte Vinyl","Laminated PET Decal":"Laminated PET Decal","Die-Cut Stencil":"Die-Cut Stencil","Quick Badge Target":"Quick Badge Target","Quick Badge Icon & Text":"Quick Badge Icon & Text","None":"None","Set":"Set","⬇ Download 1:1 SVG":"⬇ Download 1:1 SVG","⬇ Download 1:1 Stencil Cut SVG":"⬇ Download 1:1 Stencil Cut SVG","🖨️ Print Sheet (10mm Ruler)":"🖨️ Print Sheet (10mm Ruler)","📦 Download POD JSON":"📦 Download POD JSON","📋 Copy POD JSON":"📋 Copy POD JSON","10 mm × 10 mm Scale Check Box (Measure with ruler before cutting)":"10 mm × 10 mm Scale Check Box (Measure with ruler before cutting)","Optional Home Assistant Automation YAML (updates live from Tab 1):":"Optional Home Assistant Automation YAML (updates live from Tab 1):","📋 Copy YAML":"📋 Copy YAML","📡 Fire Virtual Event":"📡 Fire Virtual Event","🧩 Sample Remotes & Custom Stencil Lab":"🧩 Sample Remotes & Custom Stencil Lab","Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.":"Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.","✕ Close":"✕ Close","Close":"Close","Sliders":"Sliders","Zones":"Zones","starter":"starter","Factory Base Hardware":"Factory Base Hardware","1 Starter Layout":"1 Starter Layout","✏️ Design Preview":"✏️ Design Preview","🧪 Test Sample Interactive":"🧪 Test Sample Interactive","🎨 Customise & Save for POD":"🎨 Customise & Save for POD","Selected on Stage":"Selected on Stage","🧪 Test on Stage":"🧪 Test on Stage","🧪 Test":"🧪 Test","✏️ Customise & Save":"✏️ Customise & Save","⚖️ Side-by-Side Compare":"⚖️ Side-by-Side Compare","🎨 Stencil Overlay":"🎨 Stencil Overlay","+ 1:1 Stencil":"+ 1:1 Stencil","Sample stencil template":"Sample stencil template","Default pad and zone layout ready for custom 1:1 mm stencil design":"Default pad and zone layout ready for custom 1:1 mm stencil design","Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.":"Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.","1. Design Stencil":"1. Design Stencil","2. Interactive Test":"2. Interactive Test","✨ Glow All":"✨ Glow All","🎛️ Gestures & Segments":"🎛️ Gestures & Segments","Custom Remote Name:":"Custom Remote Name:","Custom Remote Name":"Custom Remote Name","🧩 Sample":"🧩 Sample","🛠️ Work in Progress":"🛠️ Work in Progress","✅ In Production / Configured":"✅ In Production / Configured","Map/Relay to Already Configured Remote:":"Map/Relay to Already Configured Remote:","Direct (No Relay)":"Direct (No Relay)","🧼 Bare Panel":"🧼 Bare Panel","Templates:":"Templates:","Expand All":"Expand All","Collapse":"Collapse","1. Segment Wheels & Bars (Buttons or Sliders)":"1. Segment Wheels & Bars (Buttons or Sliders)","2. Surface Theme & Print Palette":"2. Surface Theme & Print Palette","Theme Preset":"Theme Preset","Glass":"Glass","Keycap Fill":"Keycap Fill","Cut/Border":"Cut/Border","Icon/Text Ink":"Icon/Text Ink","Default Pad Style":"Default Pad Style","Filled Keycap":"Filled Keycap","Crisp Dark Badge (Best on Graphics)":"Crisp Dark Badge (Best on Graphics)","Crisp Dark Badge (High Contrast)":"Crisp Dark Badge (High Contrast)","Solid White Badge (High Contrast)":"Solid White Badge (High Contrast)","Crisp Stencil Outline":"Crisp Stencil Outline","Crisp Outline":"Crisp Outline","Frameless Icon + Label":"Frameless Icon + Label","Icon + Label Only":"Icon + Label Only","Mask / Blank Unused Slot":"Mask / Blank Unused Slot","Background Colour":"Background Colour","Boundary Line Colour":"Boundary Line Colour","🖼️ Custom Background Graphic":"🖼️ Custom Background Graphic","🎨 Or pick a Built-In Accessible / Showcase Artwork…":"🎨 Or pick a Built-In Accessible / Showcase Artwork…","Fit Mode":"Fit Mode","Cover (Fill Glass)":"Cover (Fill Glass)","Contain (Whole Image)":"Contain (Whole Image)","Stretch 1:1":"Stretch 1:1","Panel Header Title":"Panel Header Title","Default Stencil Font":"Default Stencil Font","Luminous Glow Ink":"Luminous Glow Ink","✨ Glow Everything":"✨ Glow Everything","✕ Clear Glow":"✕ Clear Glow","🌙 Test in Dark":"🌙 Test in Dark","Outer Boundary":"Outer Boundary","Header / Title":"Header / Title","All Buttons, Wheel & Sliders":"All Buttons, Wheel & Sliders","Pure Monochrome / B&W Ink":"Pure Monochrome / B&W Ink","Show Unused / Unconfigured Buttons":"Show Unused / Unconfigured Buttons","Show Status LED Pinhole":"Show Status LED Pinhole","📱 Mobile Fullscreen Test QR":"📱 Mobile Fullscreen Test QR","Continuous Touch Surface Selected":"Continuous Touch Surface Selected","⚡ Split as Variable Sliders":"⚡ Split as Variable Sliders","Split as Tap/Hold Buttons":"Split as Tap/Hold Buttons","Slot Function & Touch Behaviour":"Slot Function & Touch Behaviour","🔘 Tap":"🔘 Tap","🔀 Toggle":"🔀 Toggle","🔢 Step Cycle":"🔢 Step Cycle","🎚️ X–Y% Slider":"🎚️ X–Y% Slider","Main Label (Line 1)":"Main Label (Line 1)","Sub-Label (Line 2)":"Sub-Label (Line 2)","Label & Icon Colour":"Label & Icon Colour","Icon Placement":"Icon Placement","⬅️ Left of Text":"⬅️ Left of Text","➡️ Right of Text":"➡️ Right of Text","⬆️ Above Text":"⬆️ Above Text","⬇️ Below Text":"⬇️ Below Text","🔤 Text Only (No Icon)":"🔤 Text Only (No Icon)","Slot Font":"Slot Font","Panel Default":"Panel Default","Size %":"Size %","Right / Far-End Secondary Icon (Dual Mode)":"Right / Far-End Secondary Icon (Dual Mode)","Slot Visibility / Style":"Slot Visibility / Style","Button Icon Library":"Button Icon Library","Print 1:1 Stencil Sheet":"Print 1:1 Stencil Sheet","Download POD Spec JSON":"Download POD Spec JSON","Save as New Copy":"Save as New Copy","📝 Save WIP Draft":"📝 Save WIP Draft","🚀 Publish & QR Code":"🚀 Publish & QR Code","✅ Save":"✅ Save","🧭 Guided Smart Remote Selector & Auto-Builder":"🧭 Guided Smart Remote Selector & Auto-Builder","Tell us what the remote controls and where it lives — we size the sliders/buttons, pick the best template & generate a live QR or wall stencil!":"Tell us what the remote controls and where it lives — we size the sliders/buttons, pick the best template & generate a live QR or wall stencil!","Step 1 — What is this remote for?":"Step 1 — What is this remote for?","🏠 Specific Room":"🏠 Specific Room","⚡ Functional Group":"⚡ Functional Group","🎛️ Custom Mix":"🎛️ Custom Mix","Step 2 — How will this remote be placed & used?":"Step 2 — How will this remote be placed & used?","🖼️ Wall Panel":"🖼️ Wall Panel","Entryway glass + POD stencil":"Entryway glass + POD stencil","🛋️ Sofa / Bedside":"🛋️ Sofa / Bedside","Handheld or rotary puck":"Handheld or rotary puck","📱 Phone QR Kiosk":"📱 Phone QR Kiosk","Zero-hardware Wi-Fi remote":"Zero-hardware Wi-Fi remote","Pick a preset above or tick controls on the left to build your tailored remote!":"Pick a preset above or tick controls on the left to build your tailored remote!","Clear":"Clear","Wall Mounting":"Wall Mounting","Sofa / Bedside Ergonomics":"Sofa / Bedside Ergonomics","Fullscreen Phone QR":"Fullscreen Phone QR","📱 Publish & Scan QR":"📱 Publish & Scan QR","📂 My Work-In-Progress & Published Remotes":"📂 My Work-In-Progress & Published Remotes","Pick up any saved stencil draft to finish and perfect it, or publish & open its QR code for phones and tablets.":"Pick up any saved stencil draft to finish and perfect it, or publish & open its QR code for phones and tablets.","Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.":"Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.","✅ Ready for Phone / Tablet / Browser Fullscreen":"✅ Ready for Phone / Tablet / Browser Fullscreen","Direct Web Remote Link:":"Direct Web Remote Link:","📋 Copy":"📋 Copy","📱 Launch Fullscreen Web Remote Now":"📱 Launch Fullscreen Web Remote Now","✏️ Continue Editing":"✏️ Continue Editing","🚀 Publish":"🚀 Publish","📱 Open Remote":"📱 Open Remote","🔗 QR Code":"🔗 QR Code","Delete":"Delete","🎯 2. 3D Sandbox Mapper":"🎯 2. 3D Sandbox Mapper","⚡ 3. Real-World Mapper":"⚡ 3. Real-World Mapper","🏠 4. 3D Smart Home":"🏠 4. 3D Smart Home","⚙️ 5. Connection Settings":"⚙️ 5. Connection Settings","🔄 Sync Hub Remotes":"🔄 Sync Hub Remotes","↔ Standard Width":"↔ Standard Width","↔ Wide Width":"↔ Wide Width","1. Registered Remotes":"1. Registered Remotes","Loading configured remotes...":"Loading configured remotes...","Listening to Dual-Radio Hub...":"Listening to Dual-Radio Hub...","Remote Faceplate":"Remote Faceplate","Select a remote on the left":"Select a remote on the left","READY":"READY","Click any button, slice, or press physical remote...":"Click any button, slice, or press physical remote...","🔗 1. Link & Zone Route":"🔗 1. Link & Zone Route","🎛️ 2. Gestures & Segments":"🎛️ 2. Gestures & Segments","🖨️ 3. Stencil & 1:1 POD":"🖨️ 3. Stencil & 1:1 POD","← Back to Plugin Settings":"← Back to Plugin Settings","MiBoxer 3D Smart Home Showcase":"MiBoxer 3D Smart Home Showcase","Live RF + Virtual Sandbox":"Live RF + Virtual Sandbox","🧭 Guided Remote Builder":"🧭 Guided Remote Builder","🧩 Sample Catalog":"🧩 Sample Catalog","🔇 Voice Guide: OFF":"🔇 Voice Guide: OFF","🔊 Voice Guide: ON":"🔊 Voice Guide: ON","🌙 Dark":"🌙 Dark","☀️ Light":"☀️ Light","🏡 Overview":"🏡 Overview","🛋️ Rooms":"🛋️ Rooms","🚗 Garage & Mini":"🚗 Garage & Mini","🌿 Garden & Gate":"🌿 Garden & Gate","☀ Day":"☀ Day","🌅 Sunset":"🌅 Sunset","🌙 Night":"🌙 Night","🎵 Beat Chase":"🎵 Beat Chase","Use This Tab Instead":"Use This Tab Instead","3D Smart Home Is Already Open":"3D Smart Home Is Already Open","Close Duplicate Tab":"Close Duplicate Tab","🎛️ Try Remote":"🎛️ Try Remote","🧭 + Build":"🧭 + Build","📱 Phone QR":"📱 Phone QR","Ready — Drag any curved slider or tap any button!":"Ready — Drag any curved slider or tap any button!","▶ Demo It":"▶ Demo It","← Prev":"← Prev","Next Tip →":"Next Tip →","10 Stateful Smart Home Targets":"10 Stateful Smart Home Targets","↺ Reset House":"↺ Reset House","Drag to Orbit • Scroll to Zoom • Click any 3D Device or Remote Button!":"Drag to Orbit • Scroll to Zoom • Click any 3D Device or Remote Button!","💡 L · LIGHTING STUDIO":"💡 L · LIGHTING STUDIO","🟣 SH · HOMEBRIDGE STUDIO":"🟣 SH · HOMEBRIDGE STUDIO","🩵 SH · HOME ASSISTANT STUDIO":"🩵 SH · HOME ASSISTANT STUDIO","🟣 HB Studio ↗":"🟣 HB Studio ↗","🩵 HA Studio ↗":"🩵 HA Studio ↗","↗ 🟣 HB Studio":"↗ 🟣 HB Studio","↗ 🩵 HA Studio":"↗ 🩵 HA Studio","↗ Promote to SH Remote":"↗ Promote to SH Remote","↗ Promote to 🟣 HB":"↗ Promote to 🟣 HB","↗ Promote to 🩵 HA":"↗ Promote to 🩵 HA","🟣 Promoted to HB Smart Home":"🟣 Promoted to HB Smart Home","🩵 Promoted to HA Smart Home":"🩵 Promoted to HA Smart Home","🏠 Promoted to Smart Home":"🏠 Promoted to Smart Home","↩ Reclaim to L Studio":"↩ Reclaim to L Studio","🧭 L-Studio Guided Path":"🧭 L-Studio Guided Path","🧭 Guided Path ▾":"🧭 Guided Path ▾","1. Pair / Virtual Remote":"1. Pair / Virtual Remote","2. Pick L-Stencil or Blank":"2. Pick L-Stencil or Blank","3. Map Zones & Light Groups":"3. Map Zones & Light Groups","4. Test on Virtual House & Activate":"4. Test on Virtual House & Activate","Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)":"Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)","Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads":"Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads","Minimalist B&W Room Lighting (4-Zone Ring)":"Minimalist B&W Room Lighting (4-Zone Ring)","High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight":"High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight","8-Room Residence + 6-Kelvin & Dimmer Scenes":"8-Room Residence + 6-Kelvin & Dimmer Scenes","Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars":"Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars","Circadian Kelvin & Dimmer Lighting Dial":"Circadian Kelvin & Dimmer Lighting Dial","Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons":"Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons","Dual Straight Sliders: Dimmer (5–100%) + Kelvin CCT":"Dual Straight Sliders: Dimmer (5–100%) + Kelvin CCT","Splits the top touch bar into Brightness (5–100%) and Warm-to-Daylight CCT sliders above 4 room light switches":"Splits the top touch bar into Brightness (5–100%) and Warm-to-Daylight CCT sliders above 4 room light switches","4-Scene Lighting Bar + Room Switches":"4-Scene Lighting Bar + Room Switches","Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches":"Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches"},"patterns":[],"fragments":[]},"zh-CN":{"meta":{"language":"简体中文 (Simplified Chinese)","code":"zh-CN","direction":"ltr","note":"Mainland Mandarin localization using standard Shenzhen smart-home & MiBOXER hardware terminology."},"exact":{"Mi-Light Visual Remote & Panel Studio":"Mi-Light / MiBOXER 可视化遥控与面板定制工坊","1:1 finger-aligned reticles & peelable capacitive stencils (":"1:1 触控精准对齐标线与可粘贴电容面板贴膜（","🟢 Physical RF":"🟢 实体 2.4G 射频","🟠 Virtual UI":"🟠 虚拟界面操控","Live Dispatch":"实时指令下发","🧩 Sample Remotes & Stencils":"🧩 遥控器与贴膜样板库","🪄 Recommend Remote":"🪄 智能选型向导","🩺 Remote Doctor":"🩺 遥控器诊断","REMOTE DOCTOR":"遥控器诊断","🎨 Stencil Studio":"🎨 面板贴膜设计器","🔄 Sync Remotes":"🔄 同步遥控器","⏳ Syncing Hub…":"⏳ 正在同步网关…","Hub #/remotes ↗":"射频网关后台 ↗","🏠 3D Twin ↗":"🏠 3D 数字孪生 ↗","Loading registered remotes...":"正在加载已注册的遥控器...","🧭 What would you like to do today?":"🧭 今天您想体验哪项功能？","👋 What would you like to do today?":"👋 今天您想体验哪项功能？","(Bare Build Walkthrough, Templates, Device Mapping, POD Export)":"（空白面板定制、样板库、设备映射、1:1 印刷导出）","Pick a guided workflow below to jump straight in:":"选择下方任一向导工作流快速开始：","Show 6 Workflows ▾":"展开 6 项工作流 ▾","Hide Options ▴":"收起选项 ▴","Browse Sample Remotes & Stencils":"浏览原厂遥控器与定制贴膜样板","Recommend Remote for My Devices":"根据房间设备智能推荐遥控器","Build Remote from Bare Glass":"从空白玻璃面板从零设计","Map Buttons & Sliders to Devices":"将按键与滑块映射至智能设备","Guided Studio Showcase":"交互式功能导览演示","1:1 Print Sheet & Luminous POD":"1:1 打印校准页与夜光按需印刷 (POD)","Live 2.4 GHz RF vs Virtual Screen Reticles":"2.4 GHz 实体射频与虚拟触控实时对比","Physical MiBoxer wall-panel touches glow Green (RF) while screen clicks/drags glow Amber (UI) with 1:1 finger tracking.":"触摸实体 MiBOXER 面板显示绿色光标 (RF)，屏幕点击/滑动显示橙色光标 (UI)，1:1 还原手指轨迹。","Real-World Peel-Back Custom Stencils":"1:1 定制贴膜掀角透视对比","Visual Button & Gesture Mapper (Zero YAML Required)":"可视化按键与多击手势映射（零 YAML 代码）","Physical Finger Position Calibration":"实体电容色环与滑块手指位置校准","1:1 Millimeter SVG, 10 mm Ruler Print & POD JSON":"1:1 毫米级矢量 SVG、10mm 标尺打印与 POD 导出","Fullscreen Capacitive Stencil Studio":"全屏电容面板贴膜设计工坊","Design custom multi-zone room icons, mask unused buttons, and configure Step-Cycle (1 to 6) + Long-Hold pads.":"自定义多分区房间图标、隐藏闲置按键，并配置 1–6 档循环与长按功能。","Open Stencil Studio":"打开贴膜设计器","◀ Prev":"◀ 上一步","Next ▶":"下一步 ▶","Pulse Live Demo":"演示实时触控","✕ Hide":"✕ 隐藏导览","Test 2x Double Tap":"测试 2x 双击","Highlight Calibration":"高亮校准面板","Download 1:1 SVG":"下载 1:1 SVG","1. Remotes & Stencils":"1. 遥控器与定制面板","🧩 All Samples":"🧩 全部样板","All":"全部","My Hub":"我的网关","✨ Samples":"✨ 精选样板","Capacitive Panel":"电容触控面板","Handheld RF":"手持射频遥控","Idle — press remote or drag faceplate":"待机中 — 请按实体遥控器或点击面板","Hardware Faceplate":"硬件面板交互舞台","Click or drag wheel, sliders, or stencil pads":"点击或拖动色环、滑块或定制按键","🟠 Ready":"🟠 就绪","🟢 RF Touch":"🟢 实体射频触控","🟠 Virtual Click":"🟠 虚拟屏幕点击","🟢 Paired Overlay":"🟢 已绑定贴膜","⇄ Bare":"⇄ 原厂面板","📱 Phone QR & Live 3D":"📱 手机二维码与 3D","🌙 Fullscreen + Glow":"🌙 全屏与夜光预览","📡 Bare Factory Hardware":"📡 查看原厂硬件","🩹 Peel Back Stencil":"🩹 掀开贴膜对比","Peel back custom stencil to see original remote underneath":"掀开定制贴膜一角，透视底部原厂遥控器","Click corner to peel back stencil":"点击边角掀开贴膜","Click corner to peel back custom stencil":"点击边角掀开定制贴膜","🎯 1. Button Mapper":"🎯 1. 按键与滑块映射","🔗 2. Hardware Link & Calibrate":"🔗 2. 实体配对与校准","🖨️ 3. Stencil & 1:1 Print / POD":"🖨️ 3. 面板设计与 1:1 打印","📄 4. YAML":"📄 4. YAML 配置","Click any pad, zone, or wheel slice on the center faceplate to select it.":"请点击中间面板上的任意按键、分区或色环分段进行选择。","Step A — Choose Gesture & Click ▶ Test to Simulate Live":"步骤 A — 选择触控手势并点击 ▶ 测试实时模拟","👆 Single Tap (1x)":"👆 单击 (1x)","👆 Single Tap (1×)":"👆 单击 (1×)","Instant press":"单次轻触立即触发","✌️ Double Tap (2x)":"✌️ 双击 (2x)","✌️ Double Tap (2×)":"✌️ 双击 (2×)","Quick 2-press":"快速连按两次","🤟 Triple Tap (3x)":"🤟 三连击 (3x)","🤟 Triple Tap (3×)":"🤟 三连击 (3×)","3-press scene":"连按三次触发场景","⏱️ Long Hold":"⏱️ 长按 (Hold)","Hold ~0.7s":"按住约 0.7 秒","▶ Test":"▶ 测试","Step B — Target Home Assistant Device & Action":"步骤 B — 选择目标 Home Assistant 设备与动作","💡 Lights":"💡 灯光","🌀 Fans":"🌀 风扇","❄️ Climate":"❄️ 空调/温控","🪟 Covers":"🪟 窗帘/车库门","🔌 Switches":"🔌 开关/插座","🎬 Scenes":"🎬 场景","▶ Test Device":"▶ 测试设备","🔄 Toggle":"🔄 切换开关","🟢 Turn ON":"🟢 开启","⚫ Turn OFF":"⚫ 关闭","⬆️ Open":"⬆️ 打开/升起","⬇️ Close":"⬇️ 关闭/降下","Toggle":"切换开关","Turn On":"开启","Turn Off":"关闭","Open Cover":"打开窗帘/门","Close Cover":"关闭窗帘/门","Optional automation label (auto-named if blank)":"可选自动化名称（留空则自动命名）","✨ Save Mapping to HA":"✨ 保存映射至 HA","💾 Save Mapping to HA":"💾 保存映射至 HA","🔗 Two-Way Physical Panel & Custom Stencil Pairing":"🔗 实体触控面板与定制贴膜双向绑定","Pair a custom stencil exclusively with its matching base hardware shell so physical 2.4 GHz touches animate your custom stencil & peel-back view.":"将定制贴膜与对应的原厂实体面板专属绑定，使 2.4 GHz 实体触摸同步驱动定制贴膜与掀角视图。","🎯 Physical Capacitive Wheel & Slider Calibration":"🎯 实体电容色环与滑块校准","Open Custom View →":"打开定制视图 →","Unlink":"解除绑定","+ New Stencil":"+ 新建贴膜","Link & Open":"绑定并打开","Reset":"重置","12 o'clock (Top)":"12 点钟方向（顶部）","3 o'clock (Right)":"3 点钟方向（右侧）","Left / Bottom End:":"左端 / 底端：","Right / Top End:":"右端 / 顶端：","Lock Left End →":"锁定左端 →","Save Right End ✓":"保存右端 ✓","Finish":"完成","Cancel":"取消","🖨️ Stencil Designer & 1:1 Millimeter Print / POD":"🖨️ 面板贴膜设计器与 1:1 毫米级按需印刷 (POD)","Design full custom stencils or export calibrated 1:1 vector decals.":"自由设计全定制面板贴膜，或导出精准校准的 1:1 毫米级矢量贴纸文件。","🎨 Launch Fullscreen Stencil Studio":"🎨 启动全屏面板贴膜设计器","🎨 Edit Stencil":"🎨 编辑贴膜","Overlay & Accessibility Theme":"面板贴膜与无障碍大字主题","Standard Overlay":"标准面板贴膜","High-Contrast Labels":"高对比度标识","Large-Print / Accessibility":"大字号 / 适老化无障碍模式","Print / Sticker Material":"贴膜 / 贴纸印刷材质","Peelable / Repositionable Matte Vinyl":"可反复揭贴哑光背胶膜","Permanent Matte Vinyl":"永久型哑光背胶膜","Laminated PET Decal":"覆膜耐磨 PET 面板贴","Die-Cut Stencil":"模切镂空面板贴膜","Quick Badge Target":"快捷角标目标键位","Quick Badge Icon & Text":"快捷图标与文字","None":"无","Set":"应用","⬇ Download 1:1 SVG":"⬇ 下载 1:1 SVG","⬇ Download 1:1 Stencil Cut SVG":"⬇ 下载 1:1 模切刀线 SVG","🖨️ Print Sheet (10mm Ruler)":"🖨️ 打印校准页（含 10mm 标尺）","📦 Download POD JSON":"📦 下载 POD 订单 JSON","📋 Copy POD JSON":"📋 复制 POD JSON","10 mm × 10 mm Scale Check Box (Measure with ruler before cutting)":"10 mm × 10 mm 比例校验方框（裁切前请用直尺核对）","Optional Home Assistant Automation YAML (updates live from Tab 1):":"可选 Home Assistant 自动化 YAML（随标签页 1 实时更新）：","📋 Copy YAML":"📋 复制 YAML","📡 Fire Virtual Event":"📡 发送虚拟触发事件","🧩 Sample Remotes & Custom Stencil Lab":"🧩 原厂遥控器与 1:1 定制贴膜样板实验室","Select a factory MiBOXER base remote on the left to inspect its original hardware alongside custom 1:1 mm stencil overlays.":"在左侧选择任意 MiBOXER 原厂基础遥控器，直观对比原厂硬件外观与配套 1:1 毫米级定制面板贴膜。","✕ Close":"✕ 关闭","Close":"关闭","Sliders":"带滑块/旋钮","Zones":"多分区","starter":"基础模板","Factory Base Hardware":"原厂基础硬件","1 Starter Layout":"1 款基础布局模板","✏️ Design Preview":"✏️ 设计预览模式","🧪 Test Sample Interactive":"🧪 交互式样板测试","🎨 Customise & Save for POD":"🎨 深度定制并保存 (POD)","Selected on Stage":"当前舞台展示中","🧪 Test on Stage":"🧪 在舞台测试交互","🧪 Test":"🧪 测试","✏️ Customise & Save":"✏️ 定制并保存","⚖️ Side-by-Side Compare":"⚖️ 原厂与定制并排对比","🎨 Stencil Overlay":"🎨 仅看定制贴膜","+ 1:1 Stencil":"+ 1:1 定制贴膜","Sample stencil template":"定制面板贴膜样板","Default pad and zone layout ready for custom 1:1 mm stencil design":"默认触控键位与分区布局，可直接用于 1:1 毫米级面板定制","Tap buttons, scrub sliders, or toggle between Factory Base & Stencil Overlay.":"点击按键、滑动触控条，或在右侧切换“原厂硬件 / 定制贴膜”对比视图。","1. Design Stencil":"1. 面板贴膜设计","2. Interactive Test":"2. 实时交互测试","✨ Glow All":"✨ 全部夜光","🎛️ Gestures & Segments":"🎛️ 手势与分段","Custom Remote Name:":"定制遥控器名称：","Custom Remote Name":"定制遥控器名称","🧩 Sample":"🧩 样板","🛠️ Work in Progress":"🛠️ 设计草稿","✅ In Production / Configured":"✅ 已投用 / 已配置","Map/Relay to Already Configured Remote:":"映射/转发至已配置的实体遥控器：","Direct (No Relay)":"直连（不转发）","🧼 Bare Panel":"🧼 清空为空白面板","Templates:":"快速模板：","Expand All":"全部展开","Collapse":"全部折叠","1. Segment Wheels & Bars (Buttons or Sliders)":"1. 触控环与滑块分段设置（按键或滑块）","2. Surface Theme & Print Palette":"2. 面板材质主题与印刷配色","Theme Preset":"面板配色预设","Glass":"玻璃底色","Keycap Fill":"按键填充","Cut/Border":"刀线/边框","Icon/Text Ink":"图标/文字油墨","Default Pad Style":"默认按键样式","Filled Keycap":"实心按键块","Crisp Dark Badge (Best on Graphics)":"深色高清徽章（适合图案背景）","Crisp Dark Badge (High Contrast)":"深色高清徽章（高对比度）","Solid White Badge (High Contrast)":"纯白高对比度徽章","Crisp Stencil Outline":"精细线框轮廓","Crisp Outline":"精细线框","Frameless Icon + Label":"无边框图标 + 文字","Icon + Label Only":"仅图标 + 文字","Mask / Blank Unused Slot":"遮蔽 / 留白未用按键","Background Colour":"背景颜色","Boundary Line Colour":"边框线颜色","🖼️ Custom Background Graphic":"🖼️ 自定义背景图案","🎨 Or pick a Built-In Accessible / Showcase Artwork…":"🎨 或选择内置精选 / 无障碍艺术底图…","Fit Mode":"底图适配方式","Cover (Fill Glass)":"铺满整块玻璃 (Cover)","Contain (Whole Image)":"完整显示图片 (Contain)","Stretch 1:1":"1:1 拉伸","Panel Header Title":"面板顶部标题","Default Stencil Font":"默认面板字体","Luminous Glow Ink":"锶铝酸盐夜光油墨 (Glow)","✨ Glow Everything":"✨ 全面板开启夜光","✕ Clear Glow":"✕ 清除夜光","🌙 Test in Dark":"🌙 暗室夜光预览","Outer Boundary":"外框轮廓线","Header / Title":"顶部标题","All Buttons, Wheel & Sliders":"所有按键、色环与滑块","Pure Monochrome / B&W Ink":"纯黑白单色印刷模式","Show Unused / Unconfigured Buttons":"显示未配置的闲置按键","Show Status LED Pinhole":"保留状态指示灯透光孔","📱 Mobile Fullscreen Test QR":"📱 手机全屏测试二维码","Continuous Touch Surface Selected":"已选中连续触控区域","⚡ Split as Variable Sliders":"⚡ 拆分为多段无级滑块","Split as Tap/Hold Buttons":"拆分为独立点按/长按按键","Slot Function & Touch Behaviour":"键位功能与触控行为","🔘 Tap":"🔘 点按","🔀 Toggle":"🔀 开关切换","🔢 Step Cycle":"🔢 多档循环","🎚️ X–Y% Slider":"🎚️ X–Y% 区间滑块","Main Label (Line 1)":"主标签（第 1 行）","Sub-Label (Line 2)":"副标签（第 2 行）","Label & Icon Colour":"文字与图标颜色","Icon Placement":"图标排版位置","⬅️ Left of Text":"⬅️ 文字左侧","➡️ Right of Text":"➡️ 文字右侧","⬆️ Above Text":"⬆️ 文字上方","⬇️ Below Text":"⬇️ 文字下方","🔤 Text Only (No Icon)":"🔤 仅文字（无图标）","Slot Font":"键位字体","Panel Default":"跟随面板默认","Size %":"字号缩放 %","Right / Far-End Secondary Icon (Dual Mode)":"右端 / 远端副图标（双图标模式）","Slot Visibility / Style":"键位显示样式","Button Icon Library":"智能家居图标库","Print 1:1 Stencil Sheet":"打印 1:1 面板校准页","Download POD Spec JSON":"下载 POD 生产规格 JSON","Save as New Copy":"另存为新副本","📝 Save WIP Draft":"📝 保存草稿","🚀 Publish & QR Code":"🚀 发布并生成二维码","✅ Save":"✅ 保存","🧭 Guided Smart Remote Selector & Auto-Builder":"🧭 智能遥控器选型与自动生成向导","Tell us what the remote controls and where it lives — we size the sliders/buttons, pick the best template & generate a live QR or wall stencil!":"选择受控设备与安装场景 — 系统将自动匹配最佳 MiBOXER 原厂型号并生成专属贴膜与手机二维码！","Step 1 — What is this remote for?":"第 1 步 — 此遥控器用于控制什么？","🏠 Specific Room":"🏠 单个房间","⚡ Functional Group":"⚡ 功能设备组","🎛️ Custom Mix":"🎛️ 自由组合","Step 2 — How will this remote be placed & used?":"第 2 步 — 遥控器如何安装与使用？","🖼️ Wall Panel":"🖼️ 墙面触控面板","Entryway glass + POD stencil":"入户钢化玻璃 + 1:1 定制贴膜","🛋️ Sofa / Bedside":"🛋️ 沙发 / 床头随手控","Handheld or rotary puck":"手持遥控器或智能旋钮","📱 Phone QR Kiosk":"📱 手机扫码全屏控","Zero-hardware Wi-Fi remote":"零硬件局域网网页遥控","Pick a preset above or tick controls on the left to build your tailored remote!":"请在上方选择场景预设或在左侧勾选受控设备，立即生成定制遥控方案！","Clear":"清空","Wall Mounting":"墙面暗盒/磁吸安装","Sofa / Bedside Ergonomics":"客厅沙发 / 床头手持","Fullscreen Phone QR":"手机扫码全屏遥控","📱 Publish & Scan QR":"📱 发布并扫码使用","📂 My Work-In-Progress & Published Remotes":"📂 我的草稿箱与已发布网页遥控器","Pick up any saved stencil draft to finish and perfect it, or publish & open its QR code for phones and tablets.":"继续编辑已保存的面板设计草稿，或一键生成局域网手机/平板全屏控制二维码！","Scan the QR code on any phone, tablet, or wall kiosk on your LAN to launch this exact remote full-screen.":"使用局域网内的手机、平板或墙面中控屏扫描二维码，即可全屏打开此定制遥控器（100% 本地运行）。","✅ Ready for Phone / Tablet / Browser Fullscreen":"✅ 已就绪：支持手机 / 平板 / 浏览器全屏遥控","Direct Web Remote Link:":"局域网直连网址：","📋 Copy":"📋 复制","📱 Launch Fullscreen Web Remote Now":"📱 立即全屏打开网页遥控器","✏️ Continue Editing":"✏️ 继续编辑","🚀 Publish":"🚀 发布","📱 Open Remote":"📱 打开遥控","🔗 QR Code":"🔗 二维码","Delete":"删除","🎯 2. 3D Sandbox Mapper":"🎯 2. 3D 沙盒映射器","⚡ 3. Real-World Mapper":"⚡ 3. 实体设备映射","🏠 4. 3D Smart Home":"🏠 4. 3D 智慧家庭","⚙️ 5. Connection Settings":"⚙️ 5. 连接与网关设置","🔄 Sync Hub Remotes":"🔄 同步网关遥控器","↔ Standard Width":"↔ 标准宽度","↔ Wide Width":"↔ 宽屏模式","1. Registered Remotes":"1. 已注册遥控器","Loading configured remotes...":"正在加载已配置的遥控器...","Listening to Dual-Radio Hub...":"正在监听双射频网关实时信号...","Remote Faceplate":"遥控器面板","Select a remote on the left":"请在左侧选择一个遥控器","READY":"就绪","Click any button, slice, or press physical remote...":"点击任意按键、分段，或按下实体遥控器...","🔗 1. Link & Zone Route":"🔗 1. 绑定与分区路由","🎛️ 2. Gestures & Segments":"🎛️ 2. 手势与分段","🖨️ 3. Stencil & 1:1 POD":"🖨️ 3. 贴膜与 1:1 印刷","← Back to Plugin Settings":"← 返回插件设置","MiBoxer 3D Smart Home Showcase":"MiBOXER 3D 全屋智能数字孪生演示厅","Live RF + Virtual Sandbox":"2.4G 实时射频 + 虚拟交互沙盒","🧭 Guided Remote Builder":"🧭 智能遥控选型向导","🧩 Sample Catalog":"🧩 原厂与贴膜样板库","🔇 Voice Guide: OFF":"🔇 语音导览：关","🔊 Voice Guide: ON":"🔊 语音导览：开","🌙 Dark":"🌙 深色","☀️ Light":"☀️ 浅色","🏡 Overview":"🏡 全屋总览","🛋️ Rooms":"🛋️ 室内房间","🚗 Garage & Mini":"🚗 车库与爱车","🌿 Garden & Gate":"🌿 庭院与大门","☀ Day":"☀ 日间模式","🌅 Sunset":"🌅 日落氛围","🌙 Night":"🌙 夜间模式","🎵 Beat Chase":"🎵 音乐律动","Use This Tab Instead":"在此标签页接管显示","3D Smart Home Is Already Open":"3D 智慧家庭已在其他标签页打开","Close Duplicate Tab":"关闭重复标签页","🎛️ Try Remote":"🎛️ 试用遥控","🧭 + Build":"🧭 + 定制","📱 Phone QR":"📱 手机扫码","Ready — Drag any curved slider or tap any button!":"就绪 — 请拖动任意弧形滑块或点击按键！","▶ Demo It":"▶ 自动演示","← Prev":"← 上一条","Next Tip →":"下一条 →","10 Stateful Smart Home Targets":"10 个实时状态同步的全屋智能设备","↺ Reset House":"↺ 重置全屋状态","Drag to Orbit • Scroll to Zoom • Click any 3D Device or Remote Button!":"拖动旋转视角 • 滚轮缩放 • 可直接点击 3D 设备或遥控器按键！","💡 L · LIGHTING STUDIO":"💡 L · 纯灯光工坊","🟣 SH · HOMEBRIDGE STUDIO":"🟣 SH · Homebridge 智能家居工坊","🩵 SH · HOME ASSISTANT STUDIO":"🩵 SH · Home Assistant 智能家居工坊","🟣 HB Studio ↗":"🟣 HB 工坊 ↗","🩵 HA Studio ↗":"🩵 HA 工坊 ↗","↗ 🟣 HB Studio":"↗ 🟣 HB 工坊","↗ 🩵 HA Studio":"↗ 🩵 HA 工坊","↗ Promote to SH Remote":"↗ 移交至智能家居工坊","↗ Promote to 🟣 HB":"↗ 移交至 🟣 HB 工坊","↗ Promote to 🩵 HA":"↗ 移交至 🩵 HA 工坊","🟣 Promoted to HB Smart Home":"🟣 已移交 HB 智能家居工坊","🩵 Promoted to HA Smart Home":"🩵 已移交 HA 智能家居工坊","🏠 Promoted to Smart Home":"🏠 已移交智能家居工坊","↩ Reclaim to L Studio":"↩ 收回至灯光工坊","🧭 L-Studio Guided Path":"🧭 灯光工坊向导路径","🧭 Guided Path ▾":"🧭 向导路径 ▾","1. Pair / Virtual Remote":"1. 配对实体 / 新建虚拟遥控","2. Pick L-Stencil or Blank":"2. 选用灯光样板或空白贴膜","3. Map Zones & Light Groups":"3. 映射分区与多灯编组","4. Test on Virtual House & Activate":"4. 虚拟全屋测试并启用","Circadian & Mood Lighting Suite (6-Kelvin Ring + Scenes)":"昼夜节律与氛围灯光套房面板（6段色温环+场景）","Turns 1-zone B0 into a pure lighting suite controller: 2700K–6500K Kelvin ring, 3 dimmer scenes & bedside reading/night pads":"将单区 B0 打造为纯灯光套房面板：2700K–6500K 六段色温环、三档调光场景及床头阅读/夜灯按键","Minimalist B&W Room Lighting (4-Zone Ring)":"极简高对比黑白房间纯灯光贴膜（四段灯环）","High-contrast monochrome lighting stencil for Main, Bedside, Cove Strip & 1% Nightlight":"高对比单色纯灯光贴膜，涵盖主灯、床头灯、灯带与 1% 起夜微光","8-Room Residence + 6-Kelvin & Dimmer Scenes":"八分区全屋灯光 + 六段色温与调光场景总控","Zones 1-8 mapped to room lights with 6 circadian Kelvin slices and dual Brightness + Warmth bars":"1–8 区对应全屋房间灯组，搭配 6 段色温预设环及亮度/色温双滑条","Circadian Kelvin & Dimmer Lighting Dial":"昼夜节律色温与调光纯灯光旋钮贴膜","Pure lighting outer arcs (Dimmer 5–100%, Warm–Cool CCT, Cove Strip, Night 1%) + 7 instant lighting scene buttons":"纯灯光四段外弧（5–100% 调光、冷暖色温、灯带氛围、1% 夜灯）及 7 键灯光场景直达","Dual Straight Sliders: Dimmer (5–100%) + Kelvin CCT":"顶部双滑条：无级调光 (5–100%) + 冷暖色温","Splits the top touch bar into Brightness (5–100%) and Warm-to-Daylight CCT sliders above 4 room light switches":"将顶部触控条拆分为 5–100% 亮度与 2700K–6500K 冷暖色温双滑条，下方配 4 路房间灯开关","4-Scene Lighting Bar + Room Switches":"四场景灯光触控条 + 房间灯组开关","Top touch bar triggers Bright, Relax, Reading & Nightlight presets across 4 standardised room switches":"顶部触控条一键切换明亮、休闲、阅读与夜灯预设，下方控制 4 路标准房间灯组"},"patterns":[["^(?:\\uD83E\\uDDED\\s*)?GUIDED PATH\\s+(\\d+)\\s+OF\\s+(\\d+)$","🧭 功能导览 第 $1 / $2 步"],["^Synced\\s+(\\d+)\\s+remote\\(s\\)\\s+via\\s+([^\\u2014-]+)[\\u2014-]\\s*drag faceplate or click\\s*(.*)$","已通过 $2 同步 $1 个遥控器 — 可直接操作面板或点击“🎯 实体手指位置校准”！"],["^\\u21B3\\s*Linked Overlay\\s*(?:\\u2192|->)\\s*(.+)$","↳ 已绑定定制贴膜 → $1"],["^\\u21B3\\s*Stencil for\\s+(.+)$","↳ 适配 $1 的贴膜"],["^(?:\\uD83D\\uDCE1\\s*)?Base Hardware\\s*\\((\\d+)\\s+Linked Stencils?\\)$","📡 原厂硬件（已关联 $1 款贴膜）"],["^Trigger event:\\s*(.+)$","触发事件：$1"],["^Peel Back\\s+(.+)\\s+\\((\\d+%)\\)$","掀开 $1 贴膜 ($2)"],["^Peel Back Stencil\\s*\\((\\d+%)\\)$","掀开贴膜 ($1)"],["^Tip\\s+(\\d+)\\s+of\\s+(\\d+)$","演示提示 $1 / $2"],["^1\\. Factory Base Remotes \\((\\d+)\\)$","1. MiBOXER 原厂基础遥控器 ($1)"],["^1\\. Base Remotes \\((\\d+)\\)$","1. 原厂基础遥控器 ($1)"],["^(\\d+) stencils?$","$1 款贴膜"],["^(\\d+) Linked Stencil Samples?$","已关联 $1 款定制贴膜样板"],["^2\\. Custom Stencil Samples Linked to ([A-Za-z0-9_-]+) \\((\\d+)\\)$","2. 适配 $1 的 1:1 定制面板贴膜样板 ($2)"],["^Click a sample card to compare it side-by-side against the factory\\s*([A-Za-z0-9_-]+)\\s*below$","点击任意样板卡片，在下方舞台与原厂 $1 硬件进行 1:1 并排对比"],["^Fits Base: (.+)$","适配原厂型号：$1"],["^🏭 Factory Base \\((.+)\\)$","🏭 仅看原厂硬件 ($1)"],["^Factory Base: (.+)$","原厂硬件：$1"],["^Interactive Stencil: (.+)$","交互式定制贴膜：$1"],["^Unskinned Factory Hardware — (.+)$","未贴膜原厂硬件 — $1"],["^3\\. Interactive Sample Stage \\((Interactive Test Active|Template Preview)\\) — (.+)$","3. 交互式样板测试舞台（$1）— $2"],["^Capacitive Panel Facia & Stencil Studio — (.+)$","电容触控面板与 1:1 贴膜设计工坊 — $1"],["^(\\d+) × (\\d+) mm Glass Stencil • Segment sliders into multi-function device pads & standardised room icons$","$1 × $2 mm 钢化玻璃面板贴膜 • 支持将滑块/色环分段为多设备按键与标准房间图标"],["^3\\. Selected Slot:$","3. 当前选中触控位："],["^📝 Work-In-Progress Drafts \\((\\d+)\\)$","📝 设计草稿箱 ($1)"],["^🚀 Published Live Web Remotes \\((\\d+)\\)$","🚀 已发布的局域网网页遥控器 ($1)"],["^🚀 Published Live Web Remote — (.+)$","🚀 已发布网页遥控器 — $1"],["^Step 3 — Controls Included \\((\\d+)\\)$","第 3 步 — 已包含的受控功能 ($1)"],["^Step 4 — Tailored Remote Recommendations for \"(.+)\"$","第 4 步 — “$1” 专属遥控器推荐方案"],["^✅ Synced \\((\\d+)\\)!$","✅ 已同步 ($1)！"],["^💡 Interactive Tour \\((\\d+)\\)$","💡 交互式导览 ($1)"],["^Pop Out Fullscreen 3D \\(:(\\d+)\\) ↗$","弹出全屏 3D 数字孪生 (:$1) ↗"],["^(?:\\uD83C\\uDF9B\\uFE0F?\\s*)?1\\. Remotes \\((.*)\\)$","🎛️ 1. 遥控器 ($1)"],["^Switched to (.+)$","已切换至 $1"],["^Selected \"(.+)\" for (.+)$","已为 $2 选择“$1”"],["^Testing \"(.+)\" — tap buttons, cycle steps, or scrub sliders\\.$","正在测试“$1” — 可点击按键、循环档位或拖动滑块。"],["^Inspected slot \"(.+)\" on (.+) — click \"Customise & Save for POD\" to edit & save\\.$","已查看 $2 的“$1”键位 — 点击“深度定制并保存 (POD)”可编辑保存。"]],"fragments":[["Calibrate Physical Finger Position!","校准实体手指触控位置！"],["Interactive Test Active","实时交互测试中"],["Template Preview","模板静态预览"],["Sliders & Segments","滑块与分段触控"],["Zone Keys","分区按键"],["Tap / Toggle / Step","点按 / 开关 / 多档循环"],["Capabilities:","硬件触控能力："],["All custom stencils below fit 1:1 over the physical","下方所有定制贴膜均 1:1 精准贴合实体"],["hardware shown on the left.","左侧所示的原厂硬件。"],["Main 8-Zone Remote","主控 8 分区遥控器"],["8-Zone RGB+CCT Handheld","8 分区 RGB+CCT 手持遥控"],["Wall Panel","墙面触控面板"],["Smart Panel (White)","智能触控面板（白色）"],["Smart Panel (Black)","智能触控面板（黑色）"],["Panel (White)","触控面板（白色）"],["Panel (Black)","触控面板（黑色）"],["4-Bar Panel","四联条形面板"],["US Panel (RGB+CCT)","美规面板 (RGB+CCT)"],["US Panel (CCT)","美规面板 (色温)"],["US Panel (Dimmer)","美规面板 (调光)"],["Italian Panel","意规三模块面板"],["(White/Lime)","（白/青柠色）"],["(White)","（白色）"],["(Black)","（黑色）"],["Matte Black","哑光黑"],["RGB+CCT LED Knob","RGB+CCT 智能旋钮面板"],["6-Zone+Scenes","6分区+场景遥控器"],["1:1 Scale","1:1 真实比例"],["[Showcase]","[示范]"],["[Sample]","[样板]"],["[Virtual]","[虚拟]"],["Whole-Home Smart Dial","全屋智能旋钮"],["Accessible Care & Easy-Living Dial","适老化无障碍大图标旋钮"],["Dual-Petal Sunflower Whole-Home Ring","向日葵双层花瓣全屋控制环"],["Z1 Living Curtains","Z1 客厅电动窗帘"],["Z2 Study Blinds & Window","Z2 书房百叶帘与窗户"],["Z3 Bedroom Split AC","Z3 卧室分体空调"],["Z4 Lounge Ceiling Fan","Z4 客厅吊扇"],["Z5 Hall Hydronic Radiator","Z5 门厅暖气片"],["Z6 Garage Sectional Door","Z6 车库卷帘门"],["Z7 Front Sliding Gate","Z7 庭院平移大门"],["Z8 Garden Lawn Sprinklers","Z8 花园草坪喷灌"],["Driveway Bollard Lights","车道庭院柱灯"],["Zone ","分区 "]]}});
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
        --mlrs-primary: #7c3aed !important;
        --mlrs-primary-hover: #6d28d9 !important;
        --mlrs-accent: #8b5cf6 !important;
      }
      :root[data-mlrs-tier="ha"] {
        --mlrs-primary: #0284c7 !important;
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
        --mlrs-hover: #f1f5f9; --mlrs-ring: #0284c7;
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
        border-color: #0284c7 !important; background: #f0f9ff !important; filter: none !important;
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
      .mlrs-peel-btn { padding: 4px 10px; border-radius: 6px; border: 1px solid #0284c7; background: #0284c7; color: #fff; font-weight: 700; font-size: 11.5px; cursor: pointer; }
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
      .mlrs-tour-icon { width: 34px !important; height: 34px !important; border-radius: 9px !important; background: #0284c7 !important; color: #fff !important; display: flex !important; align-items: center !important; justify-content: center !important; font-size: 16px !important; flex-shrink: 0 !important; }
      .mlrs-tour-step-badge { display: inline-flex !important; align-items: center !important; padding: 2px 8px !important; border-radius: 999px !important; background: rgba(2,132,199,0.16) !important; color: #0284c7 !important; font-weight: 800 !important; font-size: 10.5px !important; text-transform: uppercase !important; letter-spacing: 0.04em !important; margin-right: 7px !important; }
      .mlrs-tour-dots { display: inline-flex !important; gap: 4px !important; align-items: center !important; margin-left: 8px !important; vertical-align: middle !important; }
      .mlrs-tour-dot { width: 6px !important; height: 6px !important; border-radius: 999px !important; background: rgba(100,116,139,0.35) !important; }
      .mlrs-tour-dot.on { width: 16px !important; background: #0284c7 !important; }
      .mlrs-tour-nav { display: flex !important; align-items: center !important; gap: 6px !important; flex-wrap: wrap !important; }
      button.mlrs-tour-btn { padding: 5px 11px !important; border-radius: 7px !important; border: 1px solid rgba(100,116,139,0.38) !important; background: #ffffff !important; color: #0f172a !important; font-weight: 700 !important; font-size: 11.5px !important; cursor: pointer !important; }
      button.mlrs-tour-btn.demo { background: #0284c7 !important; border-color: #0284c7 !important; color: #ffffff !important; }
      button.mlrs-tour-reopen { display: inline-flex !important; align-items: center !important; gap: 6px !important; padding: 5px 12px !important; border-radius: 999px !important; border: 1px solid rgba(2,132,199,0.45) !important; background: rgba(2,132,199,0.10) !important; color: #0284c7 !important; font-weight: 700 !important; font-size: 11.5px !important; cursor: pointer !important; }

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
      const col = cOpts.color || (isRf ? '#16a34a' : (isHold ? '#7c3aed' : '#ea580c'));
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
        halo.setAttribute('fill', 'rgba(124, 58, 237, 0.28)');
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

        showFingerPuck(px, py, 'HOLD\u2026', false, 'ui_btn', { persist: true, color: '#f59e0b' });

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

      const fireShortTap = (ev) => {
        if (el.getAttribute('data-blanked') === '1') return;
        const now = Date.now();
        if (now - lastTapMs < 260) return;
        lastTapMs = now;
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
          opts.onAction(baseAct, fixedVal !== null ? fixedVal : 100, zNext, `${shortLbl}: Single Tap (1x)`, { gesture: 'single_tap', padKey: pKey, zoneSelectOnly: baseAct === 'zone' });
        }
      };

      const clr = (ev) => {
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
        body { font-family: Inter, system-ui, sans-serif; color: #0f172a; margin: 0; padding: 16px; background: #f8fafc; }
        .no-print { background: #0f172a; color: #fff; padding: 12px 18px; border-radius: 10px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
        .no-print button { background: #0284c7; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; }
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
        ctrlBar.innerHTML = `<span>${sIdx === 0 ? 'Panel & Artwork Sections' : 'Selected Slot Inspector'}</span><div style="display:flex;gap:6px"><a href="#" data-act="exp" style="color:#0284c7;text-decoration:none">Expand All</a><span>·</span><a href="#" data-act="col" style="color:#64748b;text-decoration:none">Collapse</a></div>`;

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
              <button type="button" class="mlrs-btn" id="mlrsCarouselOpenWipBtn" style="font-weight:700;border-color:#0284c7;color:#0284c7">\u{1F4C2} Saved Drafts (${loadWipDrafts().length})</button>
              <button type="button" class="mlrs-btn" id="mlrsSampleCloseBtn">\u2715 Close</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:minmax(290px, 360px) 1fr;flex:1;min-height:0;overflow:hidden">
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
                  return `<button type="button" class="mlrs-wf-item" data-pick-base="${m.id}" style="display:flex;align-items:center;gap:10px;text-align:left;${isSel ? `border-color:#0284c7 !important;background:${selItemBg} !important;box-shadow:0 0 0 1px #0284c7` : ''}">
                    <span style="width:44px;height:44px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-radius:8px;overflow:hidden;padding:2px">
                      ${miniSvg}
                    </span>
                    <span style="min-width:0;flex:1">
                      <span style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                        <span style="font-size:12.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m.id} — ${m.name || m.id}</span>
                        <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;flex-shrink:0;background:${tplCount ? 'rgba(2,132,199,0.14)' : 'var(--mlrs-muted)'};color:${tplCount ? '#0284c7' : 'var(--mlrs-muted-fg)'}">${tplCount ? `${tplCount} stencil${tplCount > 1 ? 's' : ''}` : 'starter'}</span>
                      </span>
                      <span style="display:block;font-size:10.5px;color:var(--mlrs-muted-fg);margin-top:2px">${d.width_mm}×${d.height_mm} mm • ${mCaps.join(' • ')}</span>
                    </span>
                  </button>`;
                }).join('')}
              </div>
            </div>

            <div style="padding:14px 18px;overflow-y:auto;background:var(--mlrs-muted);display:flex;flex-direction:column;gap:14px">
              <div class="mlrs-box-sub" style="background:var(--mlrs-bg);margin:0;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;border-left:4px solid #0284c7">
                <div style="display:flex;align-items:center;gap:14px;min-width:0;flex:1">
                  <div style="width:124px;height:124px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-radius:10px;padding:6px;overflow:hidden" title="Factory MiBOXER ${selectedModel.id} Hardware">
                    ${heroFactorySvg}
                  </div>
                  <div style="min-width:200px;flex:1">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                      <span style="font-size:10px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:rgba(2,132,199,0.14);color:#0284c7">Factory Base Hardware</span>
                      <span style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--mlrs-muted);color:var(--mlrs-fg)">${rawTemplates.length ? `${rawTemplates.length} Linked Stencil Sample${rawTemplates.length > 1 ? 's' : ''}` : '1 Starter Layout'}</span>
                    </div>
                    <div style="font-size:16px;font-weight:800">${selectedModel.id} — ${selectedModel.name || selectedModel.id} <span style="font-weight:600;font-size:13px;color:var(--mlrs-muted-fg)">(${dims.width_mm}×${dims.height_mm} mm)</span></div>
                    <div style="font-size:11.5px;color:var(--mlrs-muted-fg);margin-top:4px">Capabilities: <b>${caps.join('</b>, <b>')}</b>. All custom stencils below fit 1:1 over the physical <b>${selectedModel.id}</b> hardware shown on the left.</div>
                  </div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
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
                  return `<div data-card-tpl="${idx}" style="cursor:pointer;background:var(--mlrs-bg);border:${isActCard ? '2px solid #0284c7' : '1px solid var(--mlrs-border)'};border-radius:10px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;box-shadow:${isActCard ? '0 4px 12px rgba(2,132,199,0.12)' : 'none'}">
                    <div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px">
                        <span style="font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--mlrs-muted);color:var(--mlrs-muted-fg)">Fits Base: ${selectedModel.id}</span>
                        ${isActCard ? `<span style="font-size:10px;font-weight:800;padding:1px 7px;border-radius:999px;background:#0284c7;color:#fff">Selected on Stage</span>` : ''}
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
                  <div style="display:grid;grid-template-columns:minmax(220px, 1fr) auto minmax(260px, 1.25fr);align-items:center;gap:14px;background:var(--mlrs-muted);border-radius:10px;padding:14px">
                    <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                      <span style="font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;padding:2px 9px;border-radius:999px;background:var(--mlrs-bg);border:1px solid var(--mlrs-border)">Factory Base: ${selectedModel.id}</span>
                      <div style="display:flex;align-items:center;justify-content:center;min-height:280px;width:100%">
                        ${stageFactorySvg}
                      </div>
                    </div>
                    <div style="display:flex;flex-direction:column;align-items:center;gap:4px;color:#0284c7;font-weight:800;font-size:12px;text-align:center">
                      <span style="font-size:22px;line-height:1">➔</span>
                      <span>+ 1:1 Stencil</span>
                    </div>
                    <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                      <span style="font-size:10.5px;font-weight:800;padding:2px 10px;border-radius:999px;background:#0284c7;color:#fff">Interactive Stencil: ${activeTpl.name}</span>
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
              <div style="background:#ffffff;padding:12px;border-radius:14px;border:2px solid #0284c7;box-shadow:0 8px 24px rgba(2,132,199,0.16)">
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
            <div style="background:var(--mlrs-bg);border:1.5px solid #0284c7;border-radius:12px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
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
                          <button type="button" class="mlrs-btn" data-wip-test="${d.id}" style="flex:1;justify-content:center;font-size:11.5px;padding:5px 8px;border-color:#7c3aed;color:#7c3aed;font-weight:700" title="Open directly in Single-Stencil Interactive Test Bench">\u{1F9EA} Test</button>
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
                      <div style="background:var(--mlrs-bg);border:1.5px solid #0284c7;border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px">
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
                <button type="button" class="mlrs-btn ${mode === 'test' ? 'active-tab' : ''}" id="mlrsModeTest" style="font-size:12px;font-weight:800;${mode === 'test' ? 'background:#7c3aed;border-color:#7c3aed;color:#fff;' : ''}">3. \u{1F9EA} Test Stencil</button>
              </div>
              <span style="font-size:12px;color:var(--mlrs-muted-fg);font-weight:600">${dims.width_mm} &times; ${dims.height_mm} mm Glass Overlay</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <span id="mlrsAutoSaveBadge" style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background:${lastAutoSaveShort ? '#dcfce7' : 'rgba(2,132,199,0.1)'};color:${lastAutoSaveShort ? '#166534' : '#0284c7'}">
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
                <div style="background:var(--mlrs-muted);border:1px solid var(--mlrs-border);border-left:3px solid var(--mlrs-primary);border-radius:6px;padding:7px 9px;margin-bottom:9px;font-size:11px;line-height:1.42;color:var(--mlrs-fg)">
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
              </div><div data-left-pane="artwork" style="${leftPanelTab === 'artwork' ? '' : 'display:none'}"><div class="mlrs-box-sub" style="margin-bottom:10px;border-left:3px solid #0284c7">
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
                      <input type="range" min="40" max="250" step="2" id="mlrsBgImgScale" value="${draft.bgImage.scale ?? 100}" style="width:100%;accent-color:#0284c7"/>
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">
                    <div>
                      <label style="font-size:10.5px;font-weight:600">Pan X (${draft.bgImage.x ?? 0}%)</label>
                      <input type="range" min="-60" max="60" step="1" id="mlrsBgImgX" value="${draft.bgImage.x ?? 0}" style="width:100%;accent-color:#0284c7"/>
                    </div>
                    <div>
                      <label style="font-size:10.5px;font-weight:600">Pan Y (${draft.bgImage.y ?? 0}%)</label>
                      <input type="range" min="-60" max="60" step="1" id="mlrsBgImgY" value="${draft.bgImage.y ?? 0}" style="width:100%;accent-color:#0284c7"/>
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                    <div>
                      <label style="font-size:10.5px;font-weight:600" title="Opacity of the background artwork">Image Opacity (${draft.bgImage.opacity ?? 88}%)</label>
                      <input type="range" min="10" max="100" step="2" id="mlrsBgImgOp" value="${draft.bgImage.opacity ?? 88}" style="width:100%;accent-color:#0284c7"/>
                    </div>
                    <div>
                      <label style="font-size:10.5px;font-weight:600" title="0% = transparent button outlines over photo; 100% = solid keycaps">Button Backing (${draft.bgImage.padAlpha ?? 72}%)</label>
                      <input type="range" min="0" max="100" step="4" id="mlrsBgImgPadAlpha" value="${draft.bgImage.padAlpha ?? 72}" style="width:100%;accent-color:#0284c7"/>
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
                ${mode === 'test' ? `<label style="display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;background:var(--mlrs-bg);border:1px solid #0284c7;color:var(--mlrs-fg);font-size:11px;font-weight:700;cursor:pointer" title="Keeps the orange/purple finger-press reticle frozen on screen so you can take screenshots effortlessly!"><input type="checkbox" id="mlrsPinPuckChk" ${pinTouchPuck ? 'checked' : ''}/> &#128204; Pin Touch Reticle (Screenshot Hold)</label>` : ''}
              </div>
              ${mode === 'edit' ? (() => {
                const slotList = countConfiguredStencilSlots(baseModel, draft, tz, Cat).keys;
                const curIdx = Math.max(0, slotList.indexOf(selectedPadKey));
                const curLbl = (draft.pads && draft.pads[selectedPadKey] && draft.pads[selectedPadKey].label) || selectedPadKey;
                return `<div style="display:inline-flex;align-items:center;gap:6px;background:var(--mlrs-bg);border:1px solid var(--mlrs-border);border-radius:999px;padding:3px 8px;margin-bottom:8px;box-shadow:0 1px 4px rgba(15,23,42,0.05)">
                  <button type="button" class="mlrs-btn" id="mlrsPrevSlotBtn" style="padding:2px 9px;font-size:11px;border-radius:999px">&larr; Prev</button>
                  <span style="font-size:11.5px;font-weight:800;color:#0284c7;padding:0 6px">Slot ${curIdx + 1} of ${slotList.length || 1}: ${curLbl}</span>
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
                <code style="padding:2px 7px;border-radius:5px;font-size:11.5px;font-weight:800;background:rgba(2,132,199,0.1);color:#0284c7">${selectedPadKey}</code>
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
                    return `<div class="mlrs-box-sub" style="margin-bottom:10px;border-left:3px solid var(--mlrs-primary);background:rgba(2,132,199,0.05)">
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
                  return `<div class="mlrs-box-sub" style="margin-bottom:10px;border-left:3px solid #0284c7;background:rgba(2,132,199,0.05)">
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
                    <div style="font-size:11px;color:var(--mlrs-muted-fg);margin-bottom:6px">Short tap steps <b>1 → N</b> (e.g. Fan Speed / Blind Pos); <b>Long Hold</b> toggles OFF.</div>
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
                    <label style="display:block;margin-bottom:4px;font-size:11px;font-weight:700;color:#0284c7">Slider Visual Graphic Overlay (Wordless Scale)</label>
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
                  <div class="mlrs-box-sub" style="margin-bottom:6px;border-left:3px solid #7c3aed">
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
                <div style="${(showExportDrawer || opts.initialWorkflow === 'export_pod') ? 'display:flex' : 'display:none'};position:absolute;bottom:calc(100% + 8px);left:0;background:var(--mlrs-bg);border:1.5px solid #0284c7;border-radius:12px;padding:10px;box-shadow:0 12px 32px rgba(15,23,42,0.22);flex-direction:column;gap:6px;min-width:240px;z-index:40">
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
                ? `<button type="button" class="mlrs-btn" id="mlrsFooterNextTestBtn" style="padding:7px 14px;font-weight:800;border-color:#7c3aed;color:#7c3aed">Next: \u{1F9EA} Test Stencil &rarr;</button>`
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
              b.style.borderColor = testLiveTxEnabled ? '#059669' : '#7c3aed';
              b.style.background = testLiveTxEnabled ? '#ecfdf5' : '#f5f3ff';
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
          benchEl.style.cssText = 'margin-top:8px;width:100%;background:var(--mlrs-bg);border:1.5px solid #7c3aed;border-radius:10px;padding:9px 11px;box-shadow:0 3px 10px rgba(124,58,237,0.10);font-size:11.5px;';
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
              <button type="button" class="mlrs-btn" id="mlrsToggleLiveTxBtn" style="padding:2px 8px;font-size:10.5px;font-weight:800;${testLiveTxEnabled ? 'background:#059669;border-color:#059669;color:#fff;' : 'background:#f5f3ff;border-color:#7c3aed;color:#5b21b6;'}" title="Toggle between isolated dry-run testing and live RF / 3D stage command firing">
                ${testLiveTxEnabled ? '\u{1F4E1} Live Hardware / 3D TX: ON' : '\u{1F512} Sandbox Dry-Run (Safe)'}
              </button>
              <button type="button" class="mlrs-btn" id="mlrsResetTestCovBtn" style="padding:2px 7px;font-size:10.5px">\u21BA Reset</button>
              
            </div>
          </div>
          <div style="height:5px;background:var(--mlrs-muted);border-radius:999px;overflow:hidden;margin-bottom:7px">
            <div style="height:100%;width:${pct}%;background:${pct === 100 ? '#059669' : '#7c3aed'};transition:width .18s"></div>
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
              setTimeout(() => { if (freshBtn.isConnected) { freshBtn.textContent = '📝 Save WIP Draft'; freshBtn.style.background = ''; freshBtn.style.color = '#0284c7'; freshBtn.style.borderColor = '#0284c7'; } }, 2400);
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
      // Even within `light.*`, only keep unlocked if clearly a Mi-Light entity; otherwise treat explicit HA third-party lights as Smart Home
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
          <input type="range" min="0" max="100" value="${peelPct}" data-role="peel-range" style="width:105px;cursor:pointer;accent-color:#0284c7"/>
          <span data-role="peel-lbl" style="font-weight:700;min-width:110px;text-align:left">Stencil On (0%)</span>
          <span style="color:#0284c7;font-weight:700">${linkedTitle}</span>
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
                  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;margin-bottom:4px;border-radius:6px;background:var(--mlrs-bg);border:1px solid ${checked ? '#0284c7' : 'var(--mlrs-border)'}">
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
                    return `<div style="background:var(--mlrs-bg);border:${rIdx === 0 ? '2px solid #0284c7' : '1px solid var(--mlrs-border)'};border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 3px 10px rgba(15,23,42,0.06)">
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
      .mlrs-doc-live-ztile:hover { border-color: #0284c7; transform: translateY(-1px); box-shadow: 0 3px 8px rgba(2,132,199,0.12); }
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
      .mlrs-doc-tab.active { background:#0284c7; color:#fff; border-color:#0284c7; box-shadow:0 3px 10px rgba(2,132,199,0.28); }
      .mlrs-doc-body { padding:14px 18px; overflow-y:auto; flex:1; background:#f8fafc; display:flex; flex-direction:column; gap:12px; }
      .mlrs-dual-cockpit { display:grid; grid-template-columns: 68px minmax(280px, 1fr) 138px minmax(310px, 1.15fr); gap:0; min-height:540px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:16px; overflow:hidden; }
      @media (max-width: 980px) { .mlrs-dual-cockpit { grid-template-columns:1fr; min-height:auto; } }
      .mlrs-vrail { background:#f1f5f9; border-right:1px solid #e2e8f0; color:#0f172a; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding:8px 4px; user-select:none; }
      .mlrs-vdot { width:54px; height:68px; border-radius:10px; background:#ffffff; border:1.5px solid #cbd5e1; color:#334155; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:3px 2px; gap:1px; font-size:9px; font-weight:700; cursor:pointer; transition:all .14s; box-shadow:0 1px 2px rgba(15,23,42,0.06); overflow:hidden; }
      .mlrs-vdot.active { background:#eff6ff; border:2px solid #0284c7; color:#0369a1; box-shadow:0 0 0 3px rgba(2,132,199,0.18); transform:scale(1.03); }
      .mlrs-stage-pane { background:#ffffff; border:1.5px solid #cbd5e1; border-radius:18px; padding:12px 14px; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 4px 14px rgba(15,23,42,0.05); position:relative; }
      .mlrs-stage-pane.tgt-hw { border-color:#0ea5e9; background:linear-gradient(180deg,#f0f9ff 0%,#ffffff 26%); }
      .mlrs-stage-pane.tgt-stencil { border-color:#8b5cf6; background:linear-gradient(180deg,#f5f3ff 0%,#ffffff 26%); }
      .mlrs-svg-host { flex:1; min-height:320px; max-height:430px; display:flex; align-items:center; justify-content:center; padding:6px; overflow:visible; }
      .mlrs-svg-host svg { max-height:395px !important; width:auto !important; max-width:100% !important; filter:drop-shadow(0 10px 20px rgba(15,23,42,0.14)); }
      .mlrs-bridge-col { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; text-align:center; padding:8px; background:#f1f5f9; border:1px dashed #94a3b8; border-radius:16px; }
      .mlrs-hud-bar { background:linear-gradient(135deg,#0f172a,#1e293b); color:#f8fafc; border-radius:14px; padding:11px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; border:1px solid #334155; }
      .mlrs-chip-list { display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; max-height:78px; overflow-y:auto; }
      .mlrs-map-chip { padding:4px 9px; border-radius:8px; background:#f1f5f9; border:1px solid #cbd5e1; font-size:11.5px; font-weight:700; color:#1e293b; cursor:pointer; transition:all .12s; }
      .mlrs-map-chip:hover, .mlrs-map-chip.hot { background:#0284c7; color:#fff; border-color:#0284c7; }
      .mlrs-btn { padding:7px 12px; border-radius:9px; border:1px solid #cbd5e1; background:#fff; color:#0f172a; font-weight:700; font-size:12px; cursor:pointer; display:inline-flex; align-items:center; gap:5px; }
      .mlrs-btn:hover { background:#f1f5f9; }
      .mlrs-btn.primary { background:#0284c7; color:#fff; border-color:#0284c7; }
      .mlrs-btn.danger { background:#fee2e2; color:#b91c1c; border-color:#fca5a5; }
      .mlrs-btn.emerald { background:#059669; color:#fff; border-color:#059669; }
      .mlrs-pill { display:inline-flex; align-items:center; gap:4px; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:800; }
      .mlrs-step-box { background:#fff; border:1px solid #cbd5e1; border-radius:14px; padding:15px; margin-bottom:12px; }
      @keyframes mlrsPipePulse { 0% { transform:scale(1); color:#0284c7; } 50% { transform:scale(1.18); color:#10b981; } 100% { transform:scale(1); color:#0284c7; } }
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
                <span class="mlrs-pill" style="background:#0284c7;color:#fff;">${surfaceBadge}</span>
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
            <div style="font-family:monospace;font-size:12.5px;color:#0284c7;font-weight:800;">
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
        <div id="docBridgeArrow" style="font-size:30px;font-weight:900;color:${tgtCount ? '#0284c7' : '#94a3b8'};letter-spacing:-2px;">════▶</div>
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
              ${directZones.length ? '💡 Direct Paired Mi-Light Bulb Zones' : 'Unlinked — Stand-Alone Remote'}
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
            <label style="padding:10px;border-radius:10px;border:2px solid ${state.role === 'live' ? '#0284c7' : '#cbd5e1'};background:${state.role === 'live' ? '#f0f9ff' : '#fff'};cursor:pointer;font-weight:700;font-size:12.5px;">
              <input type="radio" name="wizRole" value="live" ${state.role === 'live' ? 'checked' : ''}/> �� Hardware RF Lights Only (Offline-Safe C++ zone_bridges)
            </label>
            <label style="padding:10px;border-radius:10px;border:2px solid ${state.role === 'both' ? '#0284c7' : '#cbd5e1'};background:${state.role === 'both' ? '#f0f9ff' : '#fff'};cursor:pointer;font-weight:700;font-size:12.5px;">
              <input type="radio" name="wizRole" value="both" ${state.role === 'both' ? 'checked' : ''}/> ⚡ Both (Hardware RF Lights + Smart Home MQTT)
            </label>
            <label style="padding:10px;border-radius:10px;border:2px solid ${state.role === 'smart' ? '#0284c7' : '#cbd5e1'};background:${state.role === 'smart' ? '#f0f9ff' : '#fff'};cursor:pointer;font-weight:700;font-size:12.5px;">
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
      openRemoteDoctorWizard,
      openRemoteDoctor: openRemoteDoctorWizard
    });
    globalScope.MiBoxerStudio = globalScope.MiLightRemoteStudio;
    globalScope.openRemoteDoctorWizard = openRemoteDoctorWizard;
    globalScope.openRemoteDoctor = openRemoteDoctorWizard;
  }
  attachApi();

  function injectDoctorButtons() {
    attachApi();
    const roots = [document];
    const haPanel = document.querySelector('milight-remote-studio-panel');
    if (haPanel && haPanel.shadowRoot) roots.push(haPanel.shadowRoot);

    roots.forEach(rootNode => {
      if (rootNode === document && document.querySelector('[data-hub-cockpit="1"]')) {
        const hubDocBtn = rootNode.querySelector('#openRemoteDoctorBtn, [data-mlrs-doctor-btn="1"]');
        if (hubDocBtn && !hubDocBtn._mlrsBound) {
          hubDocBtn._mlrsBound = true;
          hubDocBtn.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); openRemoteDoctorWizard(); };
        }
        return;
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
        wbBtn.style.cssText = 'background:#6d28d9;color:#ffffff;border:1px solid #7c3aed;font-weight:800;border-radius:9px;padding:6px 12px;cursor:pointer;margin-right:6px;';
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
        border: 1.5px solid #0284c7;
        box-shadow: 1px 2px 5px rgba(2,132,199,0.22);
      }
      .mlrs-stack-backing.base-relay {
        background: linear-gradient(145deg, #ccfbf1 0%, #99f6e4 100%);
        border: 1.5px solid #0d9488;
        box-shadow: 1px 2px 5px rgba(13,148,136,0.25);
      }
      .mlrs-stack-backing.base-virt {
        background: repeating-linear-gradient(135deg, rgba(245,243,255,0.95) 0px, rgba(245,243,255,0.95) 4px, rgba(237,233,254,0.95) 4px, rgba(237,233,254,0.95) 8px);
        border: 1.5px dashed #8b5cf6;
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
        position: absolute !important; top: 0 !important; right: 6px !important; width: 22px !important; height: 22px !important; min-width: 0 !important; min-height: 0 !important; z-index: 6 !important;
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
      .mlrs-base-tag-mini.base-phys { background: #0284c7; color: #ffffff; }
      .mlrs-base-tag-mini.base-relay { background: #0d9488; color: #ffffff; }
      .mlrs-base-tag-mini.base-virt { background: #7c3aed; color: #ffffff; }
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
        background: rgba(139, 92, 246, 0.09); border: 1px dashed rgba(139, 92, 246, 0.45); color: #5b21b6;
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
          <div id="bbzStatus" style="min-height:18px;font-size:12px;font-weight:700;color:#0284c7;"></div>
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
      stEl.style.color = "#0284c7";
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
      stEl.style.color = "#0284c7";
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
            <span id="masHubState" style="font-family:monospace;font-weight:700;color:#0284c7;">${hubIp} (Checking...)</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "MQTT 消息总线" : "MQTT Broker"}</span>
            <span id="masMqttState" style="font-weight:700;color:#059669;">${opts.mqttText || "Connected / Active"}</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "2.4 GHz 射频层" : "2.4 GHz RF Radio"}</span>
            <span style="font-weight:700;color:#059669;">● Live (Dual-Protocol Ready)</span>

            <span style="color:#64748b;font-weight:700;">${isZh ? "灯具与遥控统计" : "Zones & Remotes"}</span>
            <span id="masCounts" style="font-weight:700;color:#334155;">${opts.countsText || "Loading..."}</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:6px;">
            <a href="http://${hubIp}/#/dashboard" target="_blank" rel="noopener" style="color:#0284c7;font-weight:700;text-decoration:none;font-size:12px;">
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
