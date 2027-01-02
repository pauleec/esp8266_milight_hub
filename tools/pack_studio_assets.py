#!/usr/bin/env python3
import gzip
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def find_esbuild() -> str | None:
    candidates = [
        ROOT / "web2" / "node_modules" / ".bin" / "esbuild.cmd",
        ROOT / "web2" / "node_modules" / ".bin" / "esbuild",
        ROOT / "node_modules" / ".bin" / "esbuild.cmd",
        ROOT / "node_modules" / ".bin" / "esbuild",
        ROOT.parent / "twincraft" / "node_modules" / ".bin" / "esbuild.cmd",
        ROOT.parent / "homebridge-gsh" / "node_modules" / ".bin" / "esbuild.cmd",
    ]
    for c in candidates:
        if c.exists():
            return str(c)
    return shutil.which("esbuild")


def replace_js_function_with_stub(text: str, fn_header: str, stub: str) -> tuple[str, bool]:
    """Brace-matched replacement of a JS function declaration with a tiny stub."""
    idx = text.find(fn_header)
    if idx < 0:
        return text, False
    brace_start = text.find("{", idx)
    if brace_start < 0:
        return text, False
    depth = 0
    in_str = None
    esc = False
    i = brace_start
    n = len(text)
    while i < n:
        ch = text[i]
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
        else:
            if ch in ("'", '"', "`"):
                in_str = ch
            elif ch == "/" and i + 1 < n and text[i + 1] == "/":
                nl = text.find("\n", i + 2)
                if nl < 0:
                    break
                i = nl
            elif ch == "/" and i + 1 < n and text[i + 1] == "*":
                end_c = text.find("*/", i + 2)
                if end_c < 0:
                    break
                i = end_c + 1
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    return text[:idx] + stub + text[i + 1:], True
        i += 1
    return text, False


def collapse_svg_template_ws(text: str) -> str:
    """Safely collapse inter-tag whitespace inside backtick SVG template blocks."""
    return re.sub(r">\s{2,}<", "><", text)


def strip_object_literals_with_pattern(text: str, start_marker: str, end_marker: str, field_re: str, exclude_re: str | None = None) -> tuple[str, int]:
    """Inside [start_marker, end_marker), drop balanced {...}, array entries matching field_re (skipping exclude_re)."""
    s_idx = text.find(start_marker)
    if s_idx < 0:
        return text, 0
    e_idx = text.find(end_marker, s_idx + len(start_marker))
    if e_idx < 0:
        return text, 0
    body = text[s_idx:e_idx]
    pat = re.compile(field_re)
    ex_pat = re.compile(exclude_re) if exclude_re else None
    removed = 0
    search_from = 0
    while True:
        m = pat.search(body, search_from)
        if not m:
            break
        # Walk backwards to opening '{' of this object literal at brace depth 0 relative to match
        pos = m.start()
        depth = 0
        obj_start = -1
        while pos >= 0:
            ch = body[pos]
            if ch == "}":
                depth += 1
            elif ch == "{":
                if depth == 0:
                    obj_start = pos
                    break
                depth -= 1
            pos -= 1
        if obj_start < 0:
            search_from = m.end()
            continue
        # Walk forwards to matching '}' respecting strings/comments
        depth = 0
        in_str = None
        esc = False
        i = obj_start
        obj_end = -1
        while i < len(body):
            ch = body[i]
            if in_str:
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == in_str:
                    in_str = None
            else:
                if ch in ("'", '"', "`"):
                    in_str = ch
                elif ch == "/" and i + 1 < len(body) and body[i + 1] == "/":
                    nl = body.find("\n", i + 2)
                    i = len(body) if nl < 0 else nl
                    continue
                elif ch == "/" and i + 1 < len(body) and body[i + 1] == "*":
                    ec = body.find("*/", i + 2)
                    i = len(body) if ec < 0 else ec + 1
                    continue
                elif ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        obj_end = i + 1
                        break
            i += 1
        if obj_end < 0:
            search_from = m.end()
            continue
        if ex_pat and ex_pat.search(body[obj_start:obj_end]):
            search_from = obj_end
            continue
        # Also consume trailing comma + whitespace (or leading comma if last item)
        after = obj_end
        while after < len(body) and body[after] in " \t\r\n":
            after += 1
        if after < len(body) and body[after] == ",":
            obj_end = after + 1
        else:
            before = obj_start - 1
            while before >= 0 and body[before] in " \t\r\n":
                before -= 1
            if before >= 0 and body[before] == ",":
                obj_start = before
        body = body[:obj_start] + body[obj_end:]
        search_from = obj_start
        removed += 1
    return text[:s_idx] + body + text[e_idx:], removed


def minify_css_in_function(text: str, fn_header: str) -> str:
    idx = text.find(fn_header)
    if idx < 0:
        return text
    b_start = text.find("`", idx)
    if b_start < 0:
        return text
    b_end = text.find("`", b_start + 1)
    if b_end < 0 or (b_end - b_start) > 60000:
        return text
    css = text[b_start + 1:b_end]
    css = re.sub(r"/\*[\s\S]*?\*/", "", css)
    css = re.sub(r"\s+", " ", css)
    css = re.sub(r"\s*([{}:;,>+~])\s*", r"\1", css)
    css = css.replace(";}", "}")
    return text[:b_start + 1] + css.strip() + text[b_end:]


def strip_svg_noise(text: str) -> str:
    text = re.sub(r"<title>[^<]{0,120}</title>", "", text)
    text = re.sub(r"<!--(?![\[\]])[^-]{0,200}-->", "", text)
    text = re.sub(r">\s+<", "><", text)
    return text


def collapse_template_html_ws(text: str) -> str:
    """Safely collapse redundant whitespace inside HTML/SVG/CSS template literals (run AFTER esbuild removes JS comments)."""
    text = re.sub(r">\s+<", "><", text)
    text = re.sub(r"\n[ \t]*", " ", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r";[ \t]+(?=[a-z\-]+:)", ";", text)
    return text


def verify_js_syntax(js_bytes: bytes, label: str) -> None:
    node_bin = shutil.which("node")
    if not node_bin:
        return
    with tempfile.NamedTemporaryFile(suffix=".js", delete=False) as tf:
        tf.write(js_bytes)
        tmp = Path(tf.name)
    try:
        res = subprocess.run([node_bin, "--check", str(tmp)], capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"[pack_studio_assets] Syntax check FAILED on {label}:\n{res.stderr[:800]}")
    finally:
        tmp.unlink(missing_ok=True)


def minify_js_bytes(src_path: Path, strip_ha_hb_workbench: bool = False, strip_certified_profiles: bool = False) -> bytes:
    raw = src_path.read_bytes()
    text = raw.decode("utf-8")

    if strip_certified_profiles:
        # Keep compact header stubs, strip CERTIFIED_HARDWARE_PHYSICS & CERTIFIED_REMOTE_PROFILES on ESP32 (0 refs in web2/remote_studio)
        p_start = text.find("var CERTIFIED_HARDWARE_PHYSICS = {")
        if p_start < 0:
            p_start = text.find("var CERTIFIED_REMOTE_PROFILES = {")
        p_end = text.find("var CERTIFIED_OPCODE_RULES = [")
        if p_start >= 0 and p_end > p_start:
            text = text[:p_start] + "var CERTIFIED_HARDWARE_PHYSICS = {};\n  var CERTIFIED_REMOTE_PROFILES = {};\n  " + text[p_end:]
            print(f"[pack_studio_assets] Cleared CERTIFIED_HARDWARE_PHYSICS + CERTIFIED_REMOTE_PROFILES ({p_end - p_start} B)")
        # Clear dead legacy procedural artwork presets on ESP32 (renderDynamicStencilThemeSvg/buildDynamicFaciaArtwork are already stubbed)
        text = re.sub(
            r"const STENCIL_DYNAMIC_THEMES = \[[\s\S]*?\n  \];",
            "const STENCIL_DYNAMIC_THEMES = [];",
            text,
            count=1,
        )
        text = re.sub(
            r"const FACIA_BG_GALLERY = STENCIL_DYNAMIC_THEMES\.map[\s\S]*?\n  \]\);",
            "const FACIA_BG_GALLERY = [];",
            text,
            count=1,
        )
        # Clear EXCLUDED_SPI_MODELS entries in embedded ESP32 flash copy (SPI models are out-of-scope)
        # Clear unused k6HueCalibration & k6DisplayFormats tables on ESP32 (k6HueToColor stays intact)
        text = re.sub(
            r"k6DisplayFormats:\s*\{[^\n]*\},",
            "k6DisplayFormats: {},",
            text,
            count=1,
        )
        text = re.sub(
            r"k6HueCalibration:\s*\[[\s\S]*?\],",
            "k6HueCalibration: [],",
            text,
            count=1,
        )
        text = re.sub(
            r"const EXCLUDED_SPI_MODELS = \{[\s\S]*?\n  \};",
            "const EXCLUDED_SPI_MODELS = {};",
            text,
            count=1,
        )
        # Drop dead b6 / c_spi SVG renderer branches on ESP32
        text = re.sub(
            r"    if\(m\.layout === 'b6'\)\{[\s\S]*?(?=    if\(m\.layout === 'push3'\)\{)",
            "",
            text,
            count=1,
        )
        text = re.sub(
            r"    if\(m\.layout === 'c_spi'\)\{[\s\S]*?(?=    // ---------------- 8\. FUT100)",
            "",
            text,
            count=1,
        )
        # Wave 31 Option B: Keep full 19-cue MiBoxerCueEngine, haptics & Action HUD on ESP32;
        # replace heavy 19-row audition popover HTML with a 1-tap profile cycler (< +4.5 KB gz total).
        text, _ = replace_js_function_with_stub(
            text,
            "function openAuditionPopover(",
            "function openAuditionPopover(){var a=['mechanical','glass','haptic_only','mute'];var n=a[(a.indexOf(profile)+1)%a.length];setProfile(n);play(n==='glass'?'temp_mode_arm':'button_tap_on',{force:true});return null;}",
        )
        text = re.sub(
            r"var CATS = \[\[[\s\S]*?\]\];",
            "var CATS = [];",
            text,
            count=1,
        )
        # Keep only terse HUD CSS rules on ESP32 flash copy (popover UI is stubbed to 1-tap profile cycler)
        text = re.sub(
            r"function ensureCss\(\) \{[\s\S]*?document\.head\.appendChild\(s\);\s*\}",
            "function ensureCss(){if(!document.getElementById('mlrsCueCss')){var s=document.createElement('style');s.id='mlrsCueCss';s.textContent='.mc-t{border:1px solid #38bdf8;background:#fff;color:#0369a1;border-radius:99px;padding:0 6px;font:800 10px sans-serif}.mc-hud{position:relative;display:flex;align-items:center;gap:6px;min-height:26px;padding:0 8px;border-radius:99px;overflow:hidden;width:100%;box-sizing:border-box;font:800 10px sans-serif;border:1px solid #38bdf8;background:#f0f9ff;color:#0c4a6e}.mc-hud>span:first-child{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mc-hud.dk{background:#0f172a;color:#e0f2fe}.mc-bar{position:absolute;left:0;bottom:0;height:3px;width:0;background:#0284c7}.mc-sec{display:none;font:800 10px monospace;padding:1px 5px;border-radius:99px;background:#0284c7;color:#fff}';document.head.appendChild(s);}}",
            text,
            count=1,
        )
        # Drop unused audition-popover label strings on ESP32 flash copy (preserves all 19 cue IDs, recipes & haptics)
        text = re.sub(
            r"(\['(?:button_|zone_|mode_|dial_|slider_|wheel_|temp_mode_)[a-z_]+',\s*'[a-z_]+',\s*)'[^']*',\s*'[^']*'",
            r"\1'',''",
            text,
        )
        # Slim getProfileMeta long labels on ESP32 copy using brace-matched replacement
        text, _ = replace_js_function_with_stub(
            text,
            "function getProfileMeta(",
            "function getProfileMeta(p,zh){p=p||profile;var t=p==='glass'?['✨',zh?'晶润':'Glass']:p==='haptic_only'?['📳',zh?'震动':'Haptics']:p==='mute'?['🔇',zh?'静音':'Mute']:['🔊',zh?'机械':'Tactile'];return{id:p,icon:t[0],short:t[1],label:t[1]};}",
        )
        # Remove unused CATS declaration & duplicate CJK temp-mode hints on ESP32 flash copy
        # (HA/HB/QR Twins retain full bilingual hints; ESP32 web2 keeps compact EN/icon HUD under +4.5 KB gz)
        text = text.replace("var CATS = [];", "")
        # Clear CERTIFIED_OPCODE_RULES on ESP32 (C++ decoders handle RF opcodes directly)
        op_s = text.find("var CERTIFIED_OPCODE_RULES = [")
        if op_s >= 0:
            op_e = text.find("];", op_s)
            if op_e > op_s:
                text = text[:op_s] + "var CERTIFIED_OPCODE_RULES = [];" + text[op_e + 2:]
                print(f"[pack_studio_assets] Cleared CERTIFIED_OPCODE_RULES ({op_e + 2 - op_s} B -> 32 B)")
        # Stub HA/HB-only catalog helpers (verified 0 refs in web2/; Wave 53 restores the 5 core stencil/rotary/multizone helpers)
        cat_stubs = [
            ("function createSmartSceneToggleEngine(", "function createSmartSceneToggleEngine(){return {getState:function(){return {};},toggle:function(){return {};}};}"),
            ("function buildSceneInactiveActions(", "function buildSceneInactiveActions(){return [];}"),
            ("function formatSceneOffLabel(", "function formatSceneOffLabel(){return '';}"),
            ("function rankSniffCandidates(", "function rankSniffCandidates(){return [];}"),
            ("function buildDynamicFaciaArtwork(", "function buildDynamicFaciaArtwork(){return '';}"),
            ("function buildAiPromptForLayout(", "function buildAiPromptForLayout(){return '';}"),
            ("function renderDynamicStencilThemeSvg(", "function renderDynamicStencilThemeSvg(id,lm){var x=lm&&lm.gx||0,y=lm&&lm.gy||0,w=lm&&lm.gw||200,h=lm&&lm.gh||200;return '<rect x=\"'+x+'\" y=\"'+y+'\" width=\"'+w+'\" height=\"'+h+'\" fill=\"#0f172a\"/>';}"),
            ("function extractStencilLayoutMetrics(", "function extractStencilLayoutMetrics(){return {gx:0,gy:0,gw:200,gh:200,cx:100,cy:100,padBoxes:[],safeZones:[]};}"),
            ("function radialPetalPath(", "function radialPetalPath(){return '';}"),
            ("function getCutStickerSheet(", "function getCutStickerSheet(){return null;}"),
            ("function renderCutStickerSheetSvg(", "function renderCutStickerSheetSvg(){return '';}"),
            ("function getModelHardwareTruth(", "function getModelHardwareTruth(x){var r=typeof x==='string'?(MODELS.find(function(y){return y.id===x;})||FACTORY_MODELS[0]):(x||FACTORY_MODELS[0]),m=resolveBaseModel(r)||r;return{silentZoneLatchPads:Boolean(m.silentZoneLatchPads),zones:Number(m.zones||1),proto:String(m.proto||'fut089')};}"),
            ("function armKnobZero(", "function armKnobZero(){return false;}"),
            ("function startHalfTurnScale(", "function startHalfTurnScale(){return null;}"),
            ("function lockHalfTurnScale(", "function lockHalfTurnScale(){return {ok:false};}"),
        ]
        for hdr, stb in cat_stubs:
            text, ok = replace_js_function_with_stub(text, hdr, stb)
            if ok:
                print(f"[pack_studio_assets] Catalog stubbed {hdr.split('(')[0]}")
        # Strip non-essential presets from getSamplePresetsForModel on ESP32 (preserve all 3 CUST_ showcase seeds so MODELS.length === 85)
        text, sh_removed = strip_object_literals_with_pattern(
            text,
            "function getSamplePresetsForModel(",
            "\n  function resolveBaseModel(",
            r"tier:\s*['\"](?:smarthome|lighting)['\"]",
            exclude_re=r"id:\s*['\"](?:b8_4room_switcher|b8_hybrid_arc_and_bar_sliders|strip_dual_dim_cct_lighting)['\"]",
        )
        if sh_removed:
            print(f"[pack_studio_assets] Stripped {sh_removed} non-core presets from getSamplePresetsForModel")
        text, _ = replace_js_function_with_stub(
            text,
            "function buildAiPromptForLayout(",
            "function buildAiPromptForLayout(){return '';}",
        )
        text = text.replace("'🎡 色温滚轮模式'", "'🎡 CCT Wheel'")
        text = text.replace("'↩ 默认亮度模式'", "'↩ Brightness'")
        text = text.replace("'🎡 色温触控环模式'", "'🎡 CCT Ring'")
        text = text.replace("'🎨 彩光滑条模式'", "'🎨 RGB Slider'")
        text = text.replace("'🎡 色温滑条模式'", "'🎡 CCT Slider'")
        # Strip long desc prose inside the 3 remaining ESP32 core presets (keeps id, tier, name & pad configs intact)
        text = re.sub(r"desc:\s*'[^']{25,}'", "desc:''", text)
        text = re.sub(r'desc:\s*"[^"]{25,}"', 'desc:""', text)
        text = re.sub(r"physicalNote:\s*'[^']{20,}'", "physicalNote:''", text)
        text = re.sub(r'physicalNote:\s*"[^"]{20,}"', 'physicalNote:""', text)
        text = re.sub(r"sub:'[^']{22,}'", "sub:''", text)
        text = re.sub(r"note:'[^']{20,}'", "note:''", text)
        text = text.replace(' font-family="Inter,system-ui,sans-serif"', '')
        # Drop dead rotary motif artwork block (STENCIL_DYNAMIC_THEMES is [] on ESP32)
        text, motif_ok = replace_js_function_with_stub(
            text,
            "if (skirtPrinted && dynTh && !o.stencilMode) {",
            "/* motifs stripped on ESP32 */",
        )
        if motif_ok:
            print("[pack_studio_assets] Stripped dead rotary motif artwork block")
        # Clear CUT_LABEL_ZONES_BY_ID on ESP32 (getCutStickerSheet is stubbed & web2 has 0 stencilCutZones refs)
        text, clz_ok = replace_js_function_with_stub(
            text,
            "const CUT_LABEL_ZONES_BY_ID = {",
            "const CUT_LABEL_ZONES_BY_ID = {};",
        )
        if clz_ok:
            print("[pack_studio_assets] Cleared CUT_LABEL_ZONES_BY_ID")
        # Clear ROOM_PANEL_THEMES on ESP32 (0 refs in remote_studio/web2)
        text, rpt_ok = replace_js_function_with_stub(
            text,
            "const ROOM_PANEL_THEMES = {",
            "const ROOM_PANEL_THEMES = {};",
        )
        if rpt_ok:
            print("[pack_studio_assets] Cleared ROOM_PANEL_THEMES")
        # Slim FACIA_THEMES to 4 core finishes on ESP32 (HA/HB keep all themes)
        text, ft_ok = replace_js_function_with_stub(
            text,
            "const FACIA_THEMES = {",
            "const FACIA_THEMES={pure_white:{name:'White',bg:'#f1f5f9',glass:'#fff',bezel:'#cbd5e1',padFill:'#f8fafc',padStroke:'#cbd5e1',ink:'#0f172a',subInk:'#64748b',accent:'#0284c7',mono:false},matte_black:{name:'Black',bg:'#0f1115',glass:'#171a21',bezel:'#2d3340',padFill:'#212631',padStroke:'#384152',ink:'#f8fafc',subInk:'#94a3b8',accent:'#38bdf8',mono:false},ink_bw:{name:'B&W Print',bg:'#fff',glass:'#fff',bezel:'#0f172a',padFill:'#fff',padStroke:'#0f172a',ink:'#000',subInk:'#334155',accent:'#000',mono:true},reverse_bw:{name:'White on Black',bg:'#000',glass:'#09090b',bezel:'#fff',padFill:'#121215',padStroke:'#d4d4d8',ink:'#fff',subInk:'#a1a1aa',accent:'#fff',mono:true}};",
        )
        if ft_ok:
            print("[pack_studio_assets] Slimmed FACIA_THEMES to 4 core finishes")
        # Clear FACIA_ICONS to empty object on ESP32 (HA/HB keep full icon library)
        fi_s = text.find("const FACIA_ICONS = {")
        fi_e = text.find("\n  const FACIA_FONTS =", fi_s) if fi_s >= 0 else -1
        if fi_s >= 0 and fi_e > fi_s:
            fi_blk = text[fi_s:fi_e]
            text = text[:fi_s] + "const FACIA_ICONS = {};\n" + text[fi_e:]
            print(f"[pack_studio_assets] Cleared FACIA_ICONS on ESP32 ({len(fi_blk)} B -> 24 B)")
        # Slim FACIA_FONTS to 1 clean default on ESP32 (HA/HB keep full font picker)
        text, ff_ok = replace_js_function_with_stub(
            text,
            "const FACIA_FONTS = {",
            "const FACIA_FONTS={sans:{name:'Sans',stack:'Inter,system-ui,sans-serif'}};",
        )
        if ff_ok:
            print("[pack_studio_assets] Slimmed FACIA_FONTS to sans on ESP32")
        # Slim SLIDER_GRAPHICS labels on ESP32 (keeps all keys valid)
        sg_s = text.find("const SLIDER_GRAPHICS = {")
        sg_e = text.find("\n  const ROOM_PANEL_THEMES =", sg_s) if sg_s >= 0 else -1
        if sg_s >= 0 and sg_e > sg_s:
            sg_blk = text[sg_s:sg_e]
            sg_slim = re.sub(r"name:\s*'[^']*'", "name:''", sg_blk)
            if len(sg_slim) < len(sg_blk):
                text = text[:sg_s] + sg_slim + text[sg_e:]
                print(f"[pack_studio_assets] Slimmed SLIDER_GRAPHICS labels ({len(sg_blk) - len(sg_slim)} B)")
        # Shorten redundant long data-k0-rocker-geometry / data-k0-variant attrs on ESP32 copy only
        text = text.replace('data-k0-variant="${isZone ? \'4z_split_rocker\' : \'4scene_split_rocker\'}" ', '')
        text = text.replace('data-k0-rocker-geometry="split_top_bottom"', '')
        text = text.replace('letter-spacing="0.4" font-family="Inter,system-ui,sans-serif"', '')
        # Shorten verbose rf_latch prose inside getSamplePresetsForModel on ESP32
        text = text.replace("rf_latch_scope: 'Zone-Scoped (latches to active zone)',", "rf_latch_scope: '',")
        text = text.replace("rf_latch_warning: 'Physical Mi-Boxer multi-zone RF hardware latches shared sliders/wheel/mode keys to the last-selected zone (active group_id).'", "rf_latch_warning: ''")
        text = text.replace("scopeNote: 'Zone-Scoped (latches to active zone)'", "scopeNote: ''")
        text = re.sub(r",?\s*regions:\s*\[[^\]]*\]", "", text)
        text = re.sub(r",\s*partialStencilZones:\s*\{[^}]*\}", "", text)
        text = re.sub(r",\s*altProtos:\s*\[[^\]]*\]", "", text)
        text = re.sub(r'\s*data-label="[^"]+"', "", text)
        text = re.sub(r'\s*title="[^"]{8,}"', "", text)
        text = strip_svg_noise(text)
        text = collapse_svg_template_ws(text)

    if strip_ha_hb_workbench:
        # Deterministic marker stripping for HA/HB-only blocks (canonical remote_studio.js remains 100% intact)
        skip_re = re.compile(r"/\*\s*===\s*ESP32_SKIP_START\s*===\s*\*/[\s\S]*?/\*\s*===\s*ESP32_SKIP_END\s*===\s*\*/")
        skip_count = len(skip_re.findall(text))
        if skip_count:
            before_skip = len(text)
            text = skip_re.sub("", text)
            print(f"[pack_studio_assets] Stripped {skip_count} ESP32_SKIP blocks ({before_skip - len(text)} B)")

        # Slim [MLRS_HUB_PROXY_FETCH_V1] to a same-origin fetch shim on ESP32
        prx_s = text.find("// [MLRS_HUB_PROXY_FETCH_V1]")
        prx_e = text.find("// [WAVE20_SHARED_SMART_DEVICE_CURATION_V1]")
        if prx_s >= 0 and prx_e > prx_s:
            prx_stub = "window.mlrsHubFetch=function(b,p,i){return fetch((b?String(b).replace(/\\/+$/,''):'')+'/'+String(p||'').replace(/^\\/+/, ''),i);};\n"
            text = text[:prx_s] + prx_stub + text[prx_e:]
            print(f"[pack_studio_assets] Slimmed MLRS_HUB_PROXY_FETCH_V1 ({prx_e - prx_s} B -> {len(prx_stub)} B)")

        # Strip duplicate [MLRS_QR_IDLE_SOCKET_GUARD_V1] (web2/src/index.tsx already provides it)
        ig_s = text.find("// [MLRS_QR_IDLE_SOCKET_GUARD_V1]")
        ig_e = text.find("/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_START === */")
        if ig_s >= 0 and ig_e > ig_s:
            text = text[:ig_s] + text[ig_e:]
            print(f"[pack_studio_assets] Stripped duplicate MLRS_QR_IDLE_SOCKET_GUARD_V1 ({ig_e - ig_s} B)")

        k_start = "/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_START === */"
        k_end = "/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_END === */"
        ks = text.find(k_start)
        ke = text.find(k_end)
        if ks >= 0 and ke > ks:
            text = text[:ks] + text[ke + len(k_end):]

        # Strip HA/HB-only Wave 22 Guided Fork & Concierge block (keeps ESP32 Flash < 88.0%)
        w22_s = text.find("/* === WAVE22_GUIDED_FORK_AND_CONCIERGE_START === */")
        w22_e = text.find("/* === WAVE22_GUIDED_FORK_AND_CONCIERGE_END === */")
        if w22_s >= 0 and w22_e > w22_s:
            w22_stub = (
                "/* === WAVE22_GUIDED_FORK_AND_CONCIERGE_START === */\n"
                "  function w22BuildStoreUrl(s,r,st){return 'https://go.smartspaces.dev/buy?sku='+encodeURIComponent(s||'B8')+'&region='+encodeURIComponent(r||'AU')+'&store='+encodeURIComponent(st||'amazon');}\n"
                "  function scoreCatalogRemotesForConcierge(){return {topMatches:[],allCompatible:[],verdict:'optional_native_fit',verdictReason:'',verdictReasonZh:''};}\n"
                "  function openGuidedRemoteConcierge(){return null;}\n"
                "  function openGuidedAddRemoteFork(){return null;}\n"
                "  function openStencilDecisionConcierge(){return null;}\n"
                "  function openRemoteCapabilityQuickLook(){return null;}\n"
                "  function mlrsAutoNarrowShellsForRf(){return{narrowed:[],allNonSpi:[]};}\n"
                "  function mlrsCollectHubPromoteCandidates(){return [];}\n"
                "  function mlrsFetchHubPromoteInbox(){return Promise.resolve({candidates:[],hubUrl:'',fetchedAt:0});}\n"
                "  function openLiveRfSniffModal(){return null;}\n"
                "  function openStudioDayZeroResetModal(){return null;}\n"
                "/* === WAVE22_GUIDED_FORK_AND_CONCIERGE_END === */"
            )
            text = text[:w22_s] + w22_stub + text[w22_e + len("/* === WAVE22_GUIDED_FORK_AND_CONCIERGE_END === */"):]
            print(f"[pack_studio_assets] Stripped WAVE22_GUIDED_FORK_AND_CONCIERGE ({w22_e - w22_s} B -> {len(w22_stub)} B)")

        w25_s = text.find("/* === WAVE25_COACH_READINESS_XRAY_DOCTOR_START === */")
        w25_e = text.find("/* === WAVE25_COACH_READINESS_XRAY_DOCTOR_END === */")
        if w25_s >= 0 and w25_e > w25_s:
            w25_stub = (
                "/* === WAVE25_COACH_READINESS_XRAY_DOCTOR_START === */\n"
                "  function mlrsIsVirtualEntity(x){return Boolean(x&&(x.isVirtual||x.isVirtualTryOut||x.isSample||x.world==='3d'));}\n"
                "  function w25SanitizeRawToken(s){return String(s||'').replace(/(hue|sat|bri|cct)_seg_\\d+|left_bar_\\d+|right_bar_\\d+/gi,'Unassigned');}\n"
                "  function mlrsFriendlySlotReadout(p,c,a,z){return (c&&c.label)||a||('Z'+(z||1));}\n"
                "  function mlrsShowCoachPrompt(){return null;}\n"
                "  function open3dReadinessGateIfNeeded(o){if(o&&o.onProceedTo3d)o.onProceedTo3d(null);return null;}\n"
                "  function openRemoteSetupInspector(){return null;}\n"
                "  function openRemoteDoctorSandbox(){return null;}\n"
                "/* === WAVE25_COACH_READINESS_XRAY_DOCTOR_END === */"
            )
            text = text[:w25_s] + w25_stub + text[w25_e + len("/* === WAVE25_COACH_READINESS_XRAY_DOCTOR_END === */"):]
            print(f"[pack_studio_assets] Stripped WAVE25_COACH_READINESS_XRAY_DOCTOR ({w25_e - w25_s} B -> {len(w25_stub)} B)")

        w26_s = text.find("/* === WAVE26_SMART_SCENES_START === */")
        w26_e = text.find("/* === WAVE26_SMART_SCENES_END === */")
        if w26_s >= 0 and w26_e > w26_s:
            w26_stub = (
                "/* === WAVE26_SMART_SCENES_START === */\n"
                "  function loadSmartScenes(){return [];}\n"
                "  function saveSmartScene(s){return s||null;}\n"
                "  function deleteSmartScene(){return false;}\n"
                "  function getSmartSceneUsage(){return [];}\n"
                "  function getActiveSceneState(){return 'inactive';}\n"
                "  function setActiveSceneState(){return 'inactive';}\n"
                "  function w26FormatActionSummary(){return '';}\n"
                "  function executeSmartScene(){return Promise.resolve({ok:false});}\n"
                "  function mlrsExecuteSmartSceneBinding(){return Promise.resolve({ok:false});}\n"
                "  function mlrsSetVirtualDeviceState(){return null;}\n"
                "  function mlrsGetVirtualDeviceState(){return null;}\n"
                "  function w37GetSceneEngine(){return null;}\n"
                "  function loadVirtualTryOutRemotes(){return [];}\n"
                "  function saveVirtualTryOutRemote(r){return r||null;}\n"
                "  function renderDeviceCapabilityConfiguratorTile(){return null;}\n"
                "  function openGuidedSceneComposer(){return null;}\n"
                "  function mlrsGetDeviceProfiles(){return {};}\n"
                "  function mlrsHydrateDeviceProfiles(){return {};}\n"
                "  function mlrsResolveCoverProfile(){return {subtype:'roller',controlMode:'up_stop_down',source:'auto'};}\n"
                "  function mlrsCoverProfileLabel(){return 'Roller';}\n"
                "  function mlrsSaveCoverProfile(){return Promise.resolve({});}\n"
                "  function mlrsRenderAnimatedCoverSvg(){return '';}\n"
                "  function openBlindTypePickerSheet(){return null;}\n"
                "  function openBlindTypesManagerModal(){return null;}\n"
                "  function mlrsIntrospectDeviceCapabilities(d){const z=()=>0;return{kind:(d&&d.kind)||'switch',fan:{mode:'binary',speedCount:0,speedButtons:[],speedPresets:[],modePresets:[],speedOptions:[],speedIndexToPct:z,pctToSpeedIndex:z,resolveCurrentSpeed:z},light:{colorModes:[],lightCap:'onoff',minKelvin:2700,maxKelvin:6500,effectList:[],isOnOffOnly:true},cover:{subtype:'roller',controlMode:'up_stop_down',canOpen:true,canClose:true,canStop:true},climate:{hvacModes:['off','cool','heat'],fanModes:[],swingModes:[],minTemp:16,maxTemp:30,tempStep:.5,canTargetTemp:true},media:{canPlayPause:true,canVolumeSet:true,canVolumeMute:true,sourceList:[]},lock:{},valve:{}};}\n"
                "  function mlrsFormatFanSpeedStatus(){return '';}\n"
                "  function mlrsDispatchFanCommand(){return {service:'noop',payload:{}};}\n"
                "  function mlrsCategorizeLightEffects(){return {all:[],favorites:[],dynamic:[],whiteMood:[],customSlots:[],isDynamicEffect:()=>false};}\n"
                "  function mlrsBuildLightEffectsStudioHtml(){return '';}\n"
                "  function mlrsResolveMediaNowPlaying(){return {};}\n"
                "  function mlrsBuildMediaNowPlayingPillHtml(){return '';}\n"
                "  function mlrsBuildMediaHeroHtml(){return '';}\n"
                "/* === WAVE26_SMART_SCENES_END === */"
            )
            text = text[:w26_s] + w26_stub + text[w26_e + len("/* === WAVE26_SMART_SCENES_END === */"):]
            print(f"[pack_studio_assets] Stripped WAVE26_SMART_SCENES ({w26_e - w26_s} B -> {len(w26_stub)} B)")

        # Slice openStencilVersionsSheet .. w23DownloadSafeZoneGuidePng cleanly (avoids nested template-literal brace issues)
        vs_s = text.find("function openStencilVersionsSheet(")
        vs_e = text.find("const W23_ICON_CATS = [", vs_s) if vs_s >= 0 else -1
        if vs_s >= 0 and vs_e > vs_s:
            vs_stub = (
                "function openStencilVersionsSheet(){return null;}\n"
                "  function w23ValidateBgUpload(){return {kb:0,effDpi:300,imgW:800,imgH:800,checks:[]};}\n"
                "  function w23AutoFitBgUpload(d){return Promise.resolve({dataUrl:d||'',w:0,h:0});}\n"
                "  function w23DownloadSafeZoneGuidePng(){return false;}\n  "
            )
            text = text[:vs_s] + vs_stub + text[vs_e:]
            print(f"[pack_studio_assets] Stripped openStencilVersionsSheet + w23Bg helpers ({vs_e - vs_s} B -> {len(vs_stub)} B)")

        # Strip redundant HA/HB-only functions with safe stubs
        stubs = [
            ("function mlrsResolveBuiltInSampleEntry(", "function mlrsResolveBuiltInSampleEntry(){return null;}"),
            ("async function mlrsDispatchTo3dTwin(", "async function mlrsDispatchTo3dTwin(){return null;}"),
            ("function openWipDraftsManager(", "function openWipDraftsManager(){return null;}"),
            ("function mountWorkflowLauncher(", "function mountWorkflowLauncher(){return null;}"),
            ("window.mlrsCurateSmartDevices = function mlrsCurateSmartDevices(", "window.mlrsCurateSmartDevices=function(a){return{curated:a||[],others:[],virtual3d:[]};}"),
            ("function synthesizeRemoteForDevices(", "function synthesizeRemoteForDevices(){return null;}"),
            ("function buildPlumbingGraph(", "function buildPlumbingGraph(){return '';}"),
            ("function scoreCatalogRemotesForConcierge(", "function scoreCatalogRemotesForConcierge(){return {topMatches:[],allCompatible:[],verdict:'optional_native_fit',verdictReason:'',verdictReasonZh:''};}"),
            ("function openGuidedRemoteConcierge(", "function openGuidedRemoteConcierge(){return null;}"),
            ("function openGuidedAddRemoteFork(", "function openGuidedAddRemoteFork(){return null;}"),
            ("function openStencilDecisionConcierge(", "function openStencilDecisionConcierge(){return null;}"),
            ("function mlrsSummarizeRemoteControls(", "function mlrsSummarizeRemoteControls(){return {total:0,summary:'',items:[]};}"),
            ("function mountPublishedWebRemoteView(", "function mountPublishedWebRemoteView(){return null;}"),
            ("function mlrsBuildMobileQrSvg(", "function mlrsBuildMobileQrSvg(){return '';}"),
            ("function submitPostDownloadForm(", "function submitPostDownloadForm(){return false;}"),
            ("function openPublishQrModal(", "function openPublishQrModal(){return null;}"),
            ("function compressImageFileToDataUrl(", "function compressImageFileToDataUrl(){return Promise.resolve('');}"),
            ("function applyCollapsibleSidebarCards(", "function applyCollapsibleSidebarCards(){}"),
            ("function openGuidedActionsDrawer(", "function openGuidedActionsDrawer(){return null;}"),
            ("function openReplacePhysicalRemoteModal(", "function openReplacePhysicalRemoteModal(){return null;}"),
            ("function openStudioDayZeroResetModal(", "function openStudioDayZeroResetModal(){return null;}"),
            ("function openLiveRfSniffModal(", "function openLiveRfSniffModal(){return null;}"),
            ("function mlrsEnsureLiveStudioInventory(", "function mlrsEnsureLiveStudioInventory(){return Promise.resolve({});}"),
            ("function openRemoteSetupInspector(", "function openRemoteSetupInspector(){return null;}"),
            ("function mountShowcaseTour(", "function mountShowcaseTour(){return null;}"),
            ("function openSampleRemotesBrowser(", "function openSampleRemotesBrowser(){return null;}"),
            ("function installMlrs3dVirtualRemoteDock(", "function installMlrs3dVirtualRemoteDock(){}"),
            ("function mount3dVirtualRemoteDock(", "function mount3dVirtualRemoteDock(){return null;}"),
            ("function installMlrsResponsiveRedesignV10(", "function installMlrsResponsiveRedesignV10(){}"),
            ("function initMbxServiceAdaptiveDeck(", "function initMbxServiceAdaptiveDeck(){}"),
            ("function initMbxUxClarityIsolationAndIcons(", "function initMbxUxClarityIsolationAndIcons(){}"),
            ("function initMiBoxerKineticTiles(", "function initMiBoxerKineticTiles(){}"),
            ("function attachCrystalSmartDevicePicker(", "function attachCrystalSmartDevicePicker(){return null;}"),
            ("function adaptiveCrystalPickerV2(", "function adaptiveCrystalPickerV2(){return null;}"),
            ("function attachSmartHomeRemoteWorkbench(", "function attachSmartHomeRemoteWorkbench(){return null;}"),
            ("function mountSmartHomeWorkbench(", "function mountSmartHomeWorkbench(){return null;}"),
            ("function openStencilTestActivateModal(", "function openStencilTestActivateModal(){return null;}"),
            ("function openPrintSheetWindow(", "function openPrintSheetWindow(){return null;}"),
            ("function mlrsMountLiveInteractiveFaceplate(", "function mlrsMountLiveInteractiveFaceplate(){return null;}"),
        ]
        for hdr, stb in stubs:
            text, ok = replace_js_function_with_stub(text, hdr, stb)
            if ok:
                print(f"[pack_studio_assets] Stubbed {hdr.split('(')[0]}")

        # Minify CSS inside injectStudioStyles on ESP32 copy and drop HA/HB-only concierge/POD selectors
        text = minify_css_in_function(text, "function injectStudioStyles(")
        # Also minify remaining inline <style> and .textContent = `...` CSS blocks on ESP32 copy
        def _minify_css_str(css: str) -> str:
            css = re.sub(r"/\*[\s\S]*?\*/", "", css)
            css = re.sub(r"\s+", " ", css)
            css = re.sub(r"\s*([{}:;,>+~])\s*", r"\1", css)
            css = re.sub(r"\s*!important\b", "!important", css)
            css = css.replace(";}", "}")
            return css.strip()
        text = re.sub(
            r"(\.textContent\s*=\s*`)([^`$]{120,})(`)",
            lambda m: m.group(1) + _minify_css_str(m.group(2)) + m.group(3) if "{" in m.group(2) and ":" in m.group(2) else m.group(0),
            text,
        )
        text = re.sub(
            r"(<style[^>]*>)([^<$]{120,})(</style>)",
            lambda m: m.group(1) + _minify_css_str(m.group(2)) + m.group(3),
            text,
        )
        text = re.sub(r"\.w22-s4-(?:hwbox|warn|pills|pill|ctas)[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.w22-(?:conc|fork|path|ql)[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.w2[45679]-?[a-z0-9_-]*[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.w30-?[a-z0-9_-]*[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.w(?:3[4-9]|4[0-9]|5[0-9]|6[0-9])-[a-z0-9_-]*[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.mlrs-qr-[a-z0-9_-]*[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.mlrs-(?:doc|ga|rep|wb|3d|sc)-[a-z0-9_-]*[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.mlrs-tour-[a-z0-9_-]*[^{]*\{[^}]*\}", "", text)
        text = re.sub(r"\.mlrs-(?:wf|launcher)[^{]*\{[^}]*\}", "", text)
        text = text.replace(" !important", "!important")
        text = strip_svg_noise(text)

        # Slice openDeviceRecommenderWizard up to mountWorkflowLauncher (nested template literals!)
        rw_s = text.find("function openDeviceRecommenderWizard(")
        rw_e = text.find("function mountWorkflowLauncher(")
        if rw_s >= 0 and rw_e > rw_s:
            text = text[:rw_s] + "function openDeviceRecommenderWizard(){return null;}\n  " + text[rw_e:]
            print("[pack_studio_assets] Stubbed function openDeviceRecommenderWizard")

        # Replace standalone Remote Doctor wizard with lightweight hash redirect to native ESP32 React Doctor (#/sniffer)
        d_start = "/* === MLRS_REMOTE_DOCTOR_WIZARD_START === */"
        d_end = "/* === MLRS_REMOTE_DOCTOR_WIZARD_END === */"
        ds = text.find(d_start)
        de = text.find(d_end)
        if ds >= 0 and de > ds:
            doc_stub = (
                "/* === MLRS_REMOTE_DOCTOR_WIZARD_START === */\n"
                "  window.openRemoteDoctorWizard = function(){ try{ location.hash='#/sniffer'; }catch(_e){} };\n"
                "  if(window.MiLightRemoteStudio){ window.MiLightRemoteStudio.openRemoteDoctorWizard = window.openRemoteDoctorWizard; }\n"
                "/* === MLRS_REMOTE_DOCTOR_WIZARD_END === */"
            )
            text = text[:ds] + doc_stub + text[de + len(d_end):]
            print("[pack_studio_assets] Stubbed MLRS_REMOTE_DOCTOR_WIZARD -> #/sniffer")

        # Replace redundant MLRS_NLS_I18N runtime (MutationObserver + TreeWalker + DICTS) on ESP32
        # with a slim compatible shim (web2 already ships native React useI18n en/zh-CN.json)
        i18n_s = text.find("// [MLRS_NLS_I18N_START]")
        i18n_e = text.find("// [MLRS_NLS_I18N_END]")
        if i18n_s >= 0 and i18n_e > i18n_s:
            i18n_stub = (
                "// [MLRS_NLS_I18N_START]\n"
                ";(function(r){var L='en';try{L=localStorage.getItem('mlrs_ui_lang_v1')||'en';}catch(_e){}"
                "r.MLRS_I18N={__v:2,t:function(s){return String(s||'');},getLanguage:function(){return L;},"
                "setLanguage:function(l){L=l||'en';try{localStorage.setItem('mlrs_ui_lang_v1',L);}catch(_e){}},"
                "observeTarget:function(){},dictionaries:{}};})(typeof window!=='undefined'?window:globalThis);\n"
                "// [MLRS_NLS_I18N_END]"
            )
            text = text[:i18n_s] + i18n_stub + text[i18n_e + len("// [MLRS_NLS_I18N_END]"):]
            print(f"[pack_studio_assets] Replaced MLRS_NLS_I18N runtime with slim ESP32 shim ({i18n_e - i18n_s} B -> {len(i18n_stub)} B)")

        # Stub buildPodOrderPayload & buildOneToOnePrintSvg on ESP32 (HA/HB-only Print-On-Demand checkout metadata)
        text, pod_ok = replace_js_function_with_stub(text, "function buildPodOrderPayload(", "function buildPodOrderPayload(){return {};}")
        if pod_ok:
            print("[pack_studio_assets] Stubbed function buildPodOrderPayload")
        ps_s = text.find("function buildOneToOnePrintSvg(")
        ps_e = text.find("function openPrintSheetWindow(", ps_s) if ps_s >= 0 else -1
        if ps_s >= 0 and ps_e > ps_s:
            text = text[:ps_s] + "function buildOneToOnePrintSvg(){return '';}\n  " + text[ps_e:]
            print(f"[pack_studio_assets] Stubbed function buildOneToOnePrintSvg ({ps_e - ps_s} B)")
        # Stub dead applyDynamicPresetContrastAndSync on ESP32 (STENCIL_DYNAMIC_THEMES is [] on ESP32)
        ad_s = text.find("const applyDynamicPresetContrastAndSync = (presetId) => {")
        ad_e = text.find("const pushUndo = () => {", ad_s) if ad_s >= 0 else -1
        if ad_s >= 0 and ad_e > ad_s:
            text = text[:ad_s] + "const applyDynamicPresetContrastAndSync=()=>{};\n    " + text[ad_e:]
            print(f"[pack_studio_assets] Stubbed applyDynamicPresetContrastAndSync ({ad_e - ad_s} B)")
        # Slice dead Print/POD/BG-upload handlers inside openFaciaDesigner (backing helpers are all stubbed on ESP32)
        pe_s = text.find("// Print & Export")
        pe_e = text.find("// Glow Everything / Clear Glow handlers", pe_s) if pe_s >= 0 else -1
        if pe_s >= 0 and pe_e > pe_s:
            text = text[:pe_s] + "/* Print/POD/BG handlers stripped on ESP32 */\n      " + text[pe_e:]
            print(f"[pack_studio_assets] Stripped Print/POD/BG handlers ({pe_e - pe_s} B)")
        # Slice dead WIP Draft handlers inside openFaciaDesigner (openWipDraftsManager is stubbed on ESP32)
        wd_s = text.find("// Save & Resume Work-in-Progress (WIP) Draft handlers")
        wd_e = text.find("const nameInp = backdrop.querySelector('#mlrsCustomModelName');", wd_s) if wd_s >= 0 else -1
        if wd_s >= 0 and wd_e > wd_s:
            text = text[:wd_s] + "/* WIP handlers stripped on ESP32 */\n      " + text[wd_e:]
            print(f"[pack_studio_assets] Stripped WIP Draft handlers ({wd_e - wd_s} B)")
        # Stub dead WIP auto-save helpers inside openFaciaDesigner
        for _fn, _stb in [
            ("function commitWipSnapshotNow(", "function commitWipSnapshotNow(){}"),
            ("function scheduleWipAutoSave(", "function scheduleWipAutoSave(){}"),
            ("function saveWipDraftRecord(", "function saveWipDraftRecord(){return{ok:false};}"),
            ("function deleteWipDraftRecord(", "function deleteWipDraftRecord(){}"),
            ("function loadWipDrafts(", "function loadWipDrafts(){return[];}"),
            ("function saveStencilVersions(", "function saveStencilVersions(){}"),
            ("function w23LivePublishActiveVersion(", "function w23LivePublishActiveVersion(){}"),
            ("function loadStencilVersions(", "function loadStencilVersions(){return[];}"),
        ]:
            text, _ok = replace_js_function_with_stub(text, _fn, _stb)
            if _ok:
                print(f"[pack_studio_assets] Stubbed {_fn[:-1]}")
        # Drop dead AI prompt generator textarea text / sunflower_auto preset note on ESP32 copy
        text = text.replace("if (draft.bgImage.presetId === 'sunflower_auto')", "if (false)")
        # Collapse leftover title="..." & aria-label="..." hints >= 18 chars in ESP32 remote_studio.js copy
        text = re.sub(r'\s*title="[^"$]{18,}"', "", text)
        text = re.sub(r'\s*aria-label="[^"$]{18,}"', "", text)
        text = text.replace(": 0px", ":0").replace(":0px", ":0")

        marker = "// [CRYSTAL_SMART_DEVICE_PICKER_V1]"
        idx = text.find(marker)
        if idx < 0:
            idx = text.find("// [SMART_HOME_REMOTE_WORKBENCH_V1]")
        if idx > 0:
            text = text[:idx] + "\n"

        text = collapse_svg_template_ws(text)

    work_bytes = text.encode("utf-8")
    verify_js_syntax(work_bytes, src_path.name + " (pre-min)")

    esb = find_esbuild()
    if not esb:
        return work_bytes
    try:
        with tempfile.NamedTemporaryFile(suffix=".src.js", delete=False) as sf:
            sf.write(work_bytes)
            src_tmp = Path(sf.name)
        with tempfile.NamedTemporaryFile(suffix=".min.js", delete=False) as tf:
            out_tmp = Path(tf.name)
        cmd = [
            esb,
            str(src_tmp),
            "--minify",
            "--target=es2020",
            "--pure:console.log",
            "--pure:console.debug",
            "--legal-comments=none",
            "--charset=utf8",
            f"--outfile={out_tmp}",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        src_tmp.unlink(missing_ok=True)
        if res.returncode == 0 and out_tmp.exists() and out_tmp.stat().st_size > 0:
            minified = out_tmp.read_bytes()
            out_tmp.unlink(missing_ok=True)
            # Collapse leftover HTML/SVG/CSS whitespace inside backtick template literals (esbuild already removed JS comments)
            def _compact_tpl(m):
                return m.group(0) if m.group(0).startswith(('"', "'")) else re.sub(r"[ \t]{2,}", " ", re.sub(r">\s+<", "><", m.group(0).replace("\n", " ")))
            if strip_ha_hb_workbench or strip_certified_profiles:
                min_txt = minified.decode("utf-8")
                min_txt = re.sub(r"`(?:\\.|[^`\\])*`", lambda m: re.sub(r";[ \t]+(?=[a-z\-]+:)", ";", re.sub(r"[ \t]{2,}", " ", re.sub(r">\s+<", "><", m.group(0).replace("\r\n", "\n").replace("\n", " ")))), min_txt)
                minified = min_txt.encode("utf-8")
            verify_js_syntax(minified, src_path.name + " (minified)")
            if len(minified) < len(work_bytes):
                return minified
        out_tmp.unlink(missing_ok=True)
    except Exception as exc:
        print(f"[pack_studio_assets] esbuild note on {src_path.name}: {exc}")
        raise
    return work_bytes


def verify_studio_vm_load(js_bytes: bytes, label: str):
    """Execute packed remote_studio.js in an isolated Node VM to catch ReferenceErrors."""
    node = shutil.which("node")
    if not node:
        raise RuntimeError(f"[pack_studio_assets] node not found; cannot run VM load gate for {label}")
    with tempfile.NamedTemporaryFile(suffix=".vmcheck.js", delete=False) as tf:
        tf.write(js_bytes)
        tmp_path = Path(tf.name)
    checker = (
        "const fs = require('fs');\n"
        "const vm = require('vm');\n"
        "const code = fs.readFileSync(process.argv[1], 'utf8');\n"
        "const noop = () => {};\n"
        "const ctx = {\n"
        "  addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,\n"
        "  document: {\n"
        "    createElement: () => ({ style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop } }),\n"
        "    head: { appendChild: noop }, body: { appendChild: noop },\n"
        "    documentElement: { style: {}, dataset: {}, getAttribute: () => null },\n"
        "    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],\n"
        "    addEventListener: noop, hidden: true\n"
        "  },\n"
        "  navigator: { userAgent: 'node', vibrate: noop },\n"
        "  location: { protocol: 'http:', host: '127.0.0.1', hostname: '127.0.0.1', port: '', pathname: '/', hash: '' },\n"
        "  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },\n"
        "  sessionStorage: { getItem: () => null, setItem: noop },\n"
        "  AbortController: class { constructor(){ this.signal = {}; } abort(){} },\n"
        "  console, setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,\n"
        "  URL, URLSearchParams, CustomEvent: class {}, Event: class {},\n"
        "  requestAnimationFrame: () => 0, cancelAnimationFrame: noop,\n"
        "  performance: { now: () => 0 },\n"
        "  matchMedia: () => ({ matches: false, addEventListener: noop })\n"
        "};\n"
        "ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;\n"
        "vm.runInNewContext(code, ctx, { filename: process.argv[2] });\n"
        "if (!ctx.MiLightRemoteStudio || typeof ctx.MiLightRemoteStudio.mountInteractiveStage !== 'function') {\n"
        "  console.error('VM_GATE_FAIL: MiLightRemoteStudio.mountInteractiveStage missing');\n"
        "  process.exit(2);\n"
        "}\n"
        "console.log('VM_GATE_OK methods=' + Object.keys(ctx.MiLightRemoteStudio).length);\n"
    )
    try:
        res = subprocess.run([node, "-e", checker, str(tmp_path), label], capture_output=True, text=True)
    finally:
        tmp_path.unlink(missing_ok=True)
    if res.returncode != 0:
        raise RuntimeError(f"[pack_studio_assets] VM load gate FAILED for {label}:\n{res.stdout}\n{res.stderr}")
    print(f"[pack_studio_assets] {label}: {res.stdout.strip()}")


def verify_catalog_vm_load(js_bytes: bytes, label: str):
    """Execute packed miboxer_catalog.js in an isolated Node VM to verify catalog & live mirror APIs."""
    node = shutil.which("node")
    if not node:
        raise RuntimeError(f"[pack_studio_assets] node not found; cannot run catalog VM load gate for {label}")
    with tempfile.NamedTemporaryFile(suffix=".catcheck.js", delete=False) as tf:
        tf.write(js_bytes)
        tmp_path = Path(tf.name)
    checker = (
        "const fs = require('fs');\n"
        "const vm = require('vm');\n"
        "const code = fs.readFileSync(process.argv[1], 'utf8');\n"
        "const noop = () => {};\n"
        "const ctx = {\n"
        "  addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,\n"
        "  document: {\n"
        "    createElement: () => ({ style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], classList: { add: noop, remove: noop, toggle: noop } }),\n"
        "    createElementNS: () => ({ style: {}, setAttribute: noop, appendChild: noop, removeAttribute: noop }),\n"
        "    head: { appendChild: noop }, body: { appendChild: noop },\n"
        "    documentElement: { style: {}, dataset: {}, getAttribute: () => null },\n"
        "    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],\n"
        "    addEventListener: noop, hidden: true\n"
        "  },\n"
        "  navigator: { userAgent: 'node', vibrate: noop },\n"
        "  location: { protocol: 'http:', host: '127.0.0.1', hostname: '127.0.0.1', port: '', pathname: '/', hash: '' },\n"
        "  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },\n"
        "  sessionStorage: { getItem: () => null, setItem: noop },\n"
        "  console, setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,\n"
        "  URL, URLSearchParams, CustomEvent: class {}, Event: class {},\n"
        "  requestAnimationFrame: () => 0, cancelAnimationFrame: noop, performance: { now: () => 0 },\n"
        "  matchMedia: () => ({ matches: false, addEventListener: noop })\n"
        "};\n"
        "ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;\n"
        "vm.runInNewContext(code, ctx, { filename: process.argv[2] });\n"
        "const C = ctx.MiBoxerCatalog, M = ctx.MiBoxerLivePhysicalMirror;\n"
        "if (!C || !Array.isArray(C.MODELS) || C.MODELS.length < 80) throw new Error('CATALOG_VM_FAIL: MODELS length ' + (C && C.MODELS ? C.MODELS.length : 0));\n"
        "for (const fn of ['renderModelSvg','getSamplePresetsForModel','applyLiveRfPacketToSvg','describeRfPacketHuman']) {\n"
        "  if (typeof C[fn] !== 'function') throw new Error('CATALOG_VM_FAIL: missing MiBoxerCatalog.' + fn);\n"
        "}\n"
        "if (!M || typeof M.mountKnobCalibrationBar !== 'function' || typeof M.startHalfTurnScale !== 'function' || typeof M.lockHalfTurnScale !== 'function') {\n"
        "  throw new Error('CATALOG_VM_FAIL: missing MiBoxerLivePhysicalMirror calibration methods');\n"
        "}\n"
        "for (const id of ['K0','K0S','K1','FUT089','B8','K6']) {\n"
        "  const svg = C.renderModelSvg(id, { size: 'full', facia: null });\n"
        "  if (!svg || !svg.includes('<svg')) throw new Error('CATALOG_VM_FAIL: empty svg for ' + id);\n"
        "  if ((id === 'K0' || id === 'K0S' || id === 'K1') && (!svg.includes('data-rotary-dial=\"1\"') || !svg.includes('data-led-indicator=\"1\"') || !svg.includes('data-led-hidden-rest=\"1\"') || !svg.includes('<rect data-led-indicator=\"1\"') && !svg.includes('data-cct-blink-led=\"1\" data-led-indicator=\"1\" data-led-hidden-rest=\"1\"'))) throw new Error('CATALOG_VM_FAIL: ' + id + ' missing dial or hidden-rest rect LED');\n"
        "  if ((id === 'K0' || id === 'K0S' || id === 'K1') && svg.includes('data-knob-notch')) throw new Error('CATALOG_VM_FAIL: ' + id + ' must not contain data-knob-notch');\n"
        "}\n"
        "if (M.getRotaryDetentsPerRev('K0') !== 30 || M.getRotaryDetentsPerRev('K0S') !== 30 || M.getRotaryDetentsPerRev('K1') !== 30) throw new Error('CATALOG_VM_FAIL: K0/K0S/K1 must be 30 detents');\n"
        "console.log('CATALOG_VM_GATE_OK models=' + C.MODELS.length);\n"
    )
    try:
        res = subprocess.run([node, "-e", checker, str(tmp_path), label], capture_output=True, text=True)
    finally:
        tmp_path.unlink(missing_ok=True)
    if res.returncode != 0:
        raise RuntimeError(f"[pack_studio_assets] Catalog VM load gate FAILED for {label}:\n{res.stdout}\n{res.stderr}")
    print(f"[pack_studio_assets] {label}: {res.stdout.strip()}")


def compress_gzip_best(payload: bytes) -> bytes:
    try:
        import zopfli.gzip as zgzip
        return zgzip.compress(payload, numiterations=60)
    except Exception:
        return gzip.compress(payload, compresslevel=9, mtime=0)


def pack_js(src_path: Path, header_path: Path, var_name: str, strip_ha_hb_workbench: bool = False, strip_certified_profiles: bool = False):
    raw = src_path.read_bytes()
    payload = minify_js_bytes(src_path, strip_ha_hb_workbench=strip_ha_hb_workbench, strip_certified_profiles=strip_certified_profiles)
    if strip_certified_profiles:
        verify_catalog_vm_load(payload, src_path.name)
    if strip_ha_hb_workbench:
        verify_studio_vm_load(payload, src_path.name)
    gz = compress_gzip_best(payload)
    hex_lines = []
    for i in range(0, len(gz), 20):
        chunk = ", ".join(f"0x{b:02x}" for b in gz[i:i + 20])
        hex_lines.append("  " + chunk + ",")
    header = (
        "#pragma once\n"
        "#include <Arduino.h>\n\n"
        f"const size_t {var_name}_len = {len(gz)};\n"
        f"const char {var_name}[] PROGMEM = {{\n"
        + "\n".join(hex_lines)
        + "\n};\n"
    )
    header_path.write_text(header, encoding="utf-8")
    print(f"Packed {src_path.name}: raw={len(raw)} B -> min={len(payload)} B -> gz={len(gz)} B => {header_path.name}")


if __name__ == "__main__":
    cat_js = ROOT / "miboxer_catalog.js"
    if cat_js.exists():
        pack_js(cat_js, ROOT / "lib" / "WebServer" / "MiBoxerCatalogAsset.h", "miboxer_catalog_js_gz", strip_certified_profiles=True)
    studio_js = ROOT / "remote_studio.js"
    if studio_js.exists():
        pack_js(studio_js, ROOT / "lib" / "WebServer" / "RemoteStudioAsset.h", "remote_studio_js_gz", strip_ha_hb_workbench=True)
