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
        # Keep compact CERTIFIED_HARDWARE_PHYSICS & CERTIFIED_OPCODE_RULES, strip excluded SPI dead dict entries
        p_start = text.find("var CERTIFIED_REMOTE_PROFILES = {")
        p_end = text.find("var CERTIFIED_OPCODE_RULES = [")
        if p_start >= 0 and p_end > p_start:
            text = text[:p_start] + "var CERTIFIED_REMOTE_PROFILES = {};\n  " + text[p_end:]
        # Clear EXCLUDED_SPI_MODELS entries in embedded ESP32 flash copy (SPI models are out-of-scope)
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
        text = collapse_svg_template_ws(text)

    if strip_ha_hb_workbench:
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
                "  function getActiveSceneState(){return 'inactive';}\n"
                "  function setActiveSceneState(){return 'inactive';}\n"
                "  function w26FormatActionSummary(){return '';}\n"
                "  function executeSmartScene(){return Promise.resolve({ok:false});}\n"
                "  function renderDeviceCapabilityConfiguratorTile(){return null;}\n"
                "  function openGuidedSceneComposer(){return null;}\n"
                "/* === WAVE26_SMART_SCENES_END === */"
            )
            text = text[:w26_s] + w26_stub + text[w26_e + len("/* === WAVE26_SMART_SCENES_END === */"):]
            print(f"[pack_studio_assets] Stripped WAVE26_SMART_SCENES ({w26_e - w26_s} B -> {len(w26_stub)} B)")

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
        ]
        for hdr, stb in stubs:
            text, ok = replace_js_function_with_stub(text, hdr, stb)
            if ok:
                print(f"[pack_studio_assets] Stubbed {hdr.split('(')[0]}")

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

        # Stub buildPodOrderPayload on ESP32 if present (HA/HB-only Print-On-Demand checkout metadata)
        text, pod_ok = replace_js_function_with_stub(text, "function buildPodOrderPayload(", "function buildPodOrderPayload(){return {};}")
        if pod_ok:
            print("[pack_studio_assets] Stubbed function buildPodOrderPayload")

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
            "--legal-comments=none",
            "--charset=utf8",
            f"--outfile={out_tmp}",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        src_tmp.unlink(missing_ok=True)
        if res.returncode == 0 and out_tmp.exists() and out_tmp.stat().st_size > 0:
            minified = out_tmp.read_bytes()
            out_tmp.unlink(missing_ok=True)
            verify_js_syntax(minified, src_path.name + " (minified)")
            if len(minified) < len(work_bytes):
                return minified
        out_tmp.unlink(missing_ok=True)
    except Exception as exc:
        print(f"[pack_studio_assets] esbuild note on {src_path.name}: {exc}")
        raise
    return work_bytes


def pack_js(src_path: Path, header_path: Path, var_name: str, strip_ha_hb_workbench: bool = False, strip_certified_profiles: bool = False):
    raw = src_path.read_bytes()
    payload = minify_js_bytes(src_path, strip_ha_hb_workbench=strip_ha_hb_workbench, strip_certified_profiles=strip_certified_profiles)
    gz = gzip.compress(payload, compresslevel=9, mtime=0)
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
